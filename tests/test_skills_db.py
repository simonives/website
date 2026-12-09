import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RESUME_DIR = ROOT / "resume"
DATA_DIR = ROOT / "data" / "resume"
PRIVATE_GUARDRAILS_PATH = ROOT / "docs" / "superpowers" / "sdd" / "private-guardrails.json"


def load_restricted_assets() -> list[str]:
    if PRIVATE_GUARDRAILS_PATH.is_file():
        return json.loads(PRIVATE_GUARDRAILS_PATH.read_text(encoding="utf-8")).get("bhp_banned_it_assets", [])
    return []


class TestSkillsDatabaseOutputs(unittest.TestCase):
    def setUp(self):
        self.jsonld_path = RESUME_DIR / "simon-ives-skills-matrix.jsonld"
        self.ndjson_path = RESUME_DIR / "simon-ives-skills-matrix.ndjson"
        self.source_matrix = json.loads((DATA_DIR / "skills-matrix.json").read_text(encoding="utf-8"))
        self.source_resume = json.loads((DATA_DIR / "resume.json").read_text(encoding="utf-8"))
        self.restricted_assets = load_restricted_assets()

    def test_jsonld_schema_graph_and_parity(self):
        self.assertTrue(self.jsonld_path.is_file(), "Missing simon-ives-skills-matrix.jsonld")
        raw = self.jsonld_path.read_text(encoding="utf-8")
        self.assertNotIn("\u2014", raw)
        self.assertNotIn("www.simonives.com", raw)
        self.assertNotIn("@gmail", raw.lower())
        self.assertIsNone(re.search(r"\$\s*\d", raw))

        doc = json.loads(raw)
        self.assertEqual(doc["@type"], "Dataset")
        self.assertEqual(doc["@id"], "https://simonives.com/resume/simon-ives-skills-matrix.jsonld")
        self.assertIn("@context", doc)
        self.assertEqual(doc["subject"]["name"], self.source_resume["name"])
        self.assertEqual(doc["subject"]["engineeringNote"], self.source_resume["engineering_note"])
        self.assertEqual(len(doc["roles"]), len(self.source_resume["roles"]))
        self.assertEqual(len(doc["governanceAndAdvisory"]), len(self.source_resume["advisory"]))

        caps = doc["capabilities"]
        self.assertEqual(len(caps), len(self.source_matrix))
        seen_ids = set()
        for cap, src in zip(caps, self.source_matrix):
            self.assertNotIn(cap["@id"], seen_ids)
            seen_ids.add(cap["@id"])
            self.assertEqual(cap["code"], src["code"])
            self.assertEqual(cap["framework"], src["framework"])
            self.assertEqual(cap["level"], str(src["level"]))
            self.assertEqual(cap["evidence"], src["evidence"])
            if src["framework"] == "AHRCF":
                self.assertTrue(cap["cipdCrosswalk"], f"Missing resolved CIPD on {cap['code']}")
            if self.restricted_assets and "bhp" in cap["primaryRole"].lower():
                check_blob = json.dumps(
                    {"evidence": cap["evidence"], "ontologies": cap["ontologies"]}
                ).lower()
                for asset in self.restricted_assets:
                    self.assertNotIn(asset, check_blob, f"Restricted vendor leaked in JSON-LD {cap['code']}: {asset}")

        self.assertEqual(doc["stats"]["totalCapabilities"], 57)
        self.assertEqual(doc["stats"]["sfia9Count"], 19)
        self.assertEqual(doc["stats"]["ahrcfBehaviourCount"], 10)
        self.assertEqual(doc["stats"]["ahrcfSkillCount"], 28)

    def test_ndjson_streaming_documents_and_parity(self):
        self.assertTrue(self.ndjson_path.is_file(), "Missing simon-ives-skills-matrix.ndjson")
        raw = self.ndjson_path.read_text(encoding="utf-8")
        self.assertNotIn("\u2014", raw)
        self.assertNotIn("www.simonives.com", raw)
        self.assertIsNone(re.search(r"\$\s*\d", raw))

        lines = [line for line in raw.splitlines() if line.strip()]
        self.assertGreaterEqual(len(lines), 140)
        docs = [json.loads(line) for line in lines]

        ids = [d["id"] for d in docs]
        self.assertEqual(len(ids), len(set(ids)), "Duplicate id found in NDJSON")

        by_type = {}
        for d in docs:
            self.assertIn("doc_type", d)
            by_type.setdefault(d["doc_type"], []).append(d)

        self.assertEqual(len(by_type["metadata"]), 1)
        self.assertEqual(len(by_type["profile"]), 1)
        self.assertEqual(len(by_type["methodology"]), 1)
        self.assertEqual(len(by_type["role"]), len(self.source_resume["roles"]))
        self.assertEqual(len(by_type["earlier_career"]), 1)
        self.assertEqual(len(by_type["advisory"]), len(self.source_resume["advisory"]))
        self.assertEqual(len(by_type["capability"]), len(self.source_matrix))
        self.assertEqual(len(by_type["ontology_domain"]), 11)
        self.assertEqual(len(by_type["glossary"]), len(self.source_resume["glossary"]))

        if self.restricted_assets:
            for cap in by_type["capability"]:
                if "bhp" in cap["primaryRole"].lower():
                    check_blob = json.dumps(
                        {"evidence": cap["evidence"], "ontologies": cap["ontologies"]}
                    ).lower()
                    for asset in self.restricted_assets:
                        self.assertNotIn(asset, check_blob, f"Restricted vendor leaked in NDJSON {cap['code']}: {asset}")


if __name__ == "__main__":
    unittest.main()
