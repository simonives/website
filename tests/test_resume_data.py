import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data" / "resume"

BANNED_LEGACY_TERMS = [
    "monopoly engine",
    "unyielding operational moats",
    "systemic dominance",
    "structural intervention",
    "unapologetic",
    "maximize aggregate workforce utility",
    "maximise aggregate workforce utility",
    "winning productivity uplift",
    "chief architectural officer of the human asset",
    "weaponise",
    "weaponize",
]

BHP_BANNED_IT_ASSETS = [
    "azure ai foundry",
    "successfactors",
    "servicenow",
    "snowflake",
    "mulesoft",
    "workday",
    "accenture",
    "bos mcp",
    "tiger team",
    "talent intelligence hub",
]

BANNED_INTERNAL_STRINGS = [
    "head of hr governance holds the veto",
    "starting in january",
    "two roles approved",
    "two direct-report roles are approved",
    "dylan payton",
    "private/",
    "practising",
    "embedding",
    "oei",
]

EXPECTED_AHRCF_LEVELS = {
    "B1": "Expert", "B2": "Expert", "B3": "Expert", "B4": "Expert", "B5": "Expert",
    "B6": "Expert", "B7": "Expert", "B8": "Expert", "B9": "Expert", "B10": "Expert",
    "S01": "Expert", "S02": "Expert", "S03": "Expert",
    "S04": "Advanced", "S05": "Advanced", "S06": "Expert", "S07": "Expert", "S08": "Expert",
    "S09": "Proficient", "S10": "Proficient", "S11": "Proficient", "S12": "Proficient",
    "S13": "Advanced", "S14": "Advanced", "S15": "Proficient",
    "S16": "Expert", "S17": "Advanced", "S18": "Advanced", "S19": "Proficient",
    "S20": "Proficient", "S21": "Advanced", "S22": "Advanced", "S23": "Proficient",
    "S24": "Proficient", "S25": "Proficient",
    "S26": "Expert", "S27": "Expert", "S28": "Advanced",
}


def iter_strings(obj):
    if isinstance(obj, str):
        yield obj
    elif isinstance(obj, list):
        for item in obj:
            yield from iter_strings(item)
    elif isinstance(obj, dict):
        for val in obj.values():
            yield from iter_strings(val)


class TestResumeData(unittest.TestCase):
    def setUp(self):
        self.frameworks = json.loads((DATA_DIR / "frameworks.json").read_text(encoding="utf-8"))
        self.resume = json.loads((DATA_DIR / "resume.json").read_text(encoding="utf-8"))
        self.matrix = json.loads((DATA_DIR / "skills-matrix.json").read_text(encoding="utf-8"))
        self.sfia_by_code = {s["code"]: s for s in self.frameworks["sfia9"]}
        self.cipd_ids = {c["id"] for c in self.frameworks["cipd"]}
        self.lightcast_by_id = {o["id"]: o for o in self.frameworks["ontologies"]["lightcast"]}
        self.esco_by_uri = {o["uri"]: o for o in self.frameworks["ontologies"]["esco"]}
        self.onet_by_code = {o["code"]: o for o in self.frameworks["ontologies"]["onet"]}

    def test_zero_em_dashes_or_pii_or_currency_numerals(self):
        all_text = "\n".join(list(iter_strings(self.resume)) + list(iter_strings(self.matrix)))
        self.assertNotIn("\u2014", all_text, "Em dash found in resume data")
        self.assertNotIn("www.simonives.com", all_text)
        self.assertNotIn("@", all_text, "Email address or @ symbol found")
        self.assertIsNone(re.search(r"\+61|\b04\d{2}[\s-]?\d{3}[\s-]?\d{3}\b", all_text), "Phone number found")
        self.assertIsNone(re.search(r"\$\s*\d", all_text), "Currency numeral found")
        self.assertIsNone(
            re.search(r"\b\d+(?:\.\d+)?\s*(?:m|million|billion)\s*(?:usd|aud|dollars)\b", all_text, re.I),
            "Specific monetary amount found",
        )

    def test_zero_legacy_terms_or_internal_mechanics(self):
        combined = "\n".join(list(iter_strings(self.resume)) + list(iter_strings(self.matrix)))
        lower = combined.lower()
        for term in BANNED_LEGACY_TERMS:
            self.assertNotIn(term, lower, f"Prohibited legacy term found: {term}")
        for phrase in BANNED_INTERNAL_STRINGS:
            self.assertNotIn(phrase, lower, f"Internal BHP detail leaked: {phrase}")
        self.assertIsNone(
            re.search(r"\bP(?:[1-9]|1[0-4])\b", combined),
            "Internal BOS practice code found",
        )

    def test_zero_bhp_it_asset_attribution(self):
        for role in self.resume["roles"]:
            if "bhp" in role.get("employer", "").lower():
                bhp_text = "\n".join(iter_strings(role)).lower()
                for asset in BHP_BANNED_IT_ASSETS:
                    self.assertNotIn(asset, bhp_text, f"BHP IT asset attributed in resume: {asset}")
        for row in self.matrix:
            if "bhp" in row.get("role", "").lower():
                ont = row.get("ontology_refs", {})
                resolved_ont = [self.lightcast_by_id[i]["name"] for i in ont.get("lightcast", []) if i in self.lightcast_by_id]
                resolved_ont += [self.esco_by_uri[u]["label"] for u in ont.get("esco", []) if u in self.esco_by_uri]
                resolved_ont += [self.onet_by_code[c]["name"] for c in ont.get("onet", []) if c in self.onet_by_code]
                check_text = (row["evidence"] + "\n" + "\n".join(resolved_ont)).lower()
                for asset in BHP_BANNED_IT_ASSETS:
                    self.assertNotIn(
                        asset, check_text, f"BHP IT asset attributed in matrix row {row['code']}: {asset}"
                    )

    def test_australian_programme_spelling(self):
        all_text = "\n".join(list(iter_strings(self.resume)) + list(iter_strings(self.matrix)))
        for match in re.finditer(r"\bProgram(?:s|me)?\b", all_text):
            word = match.group(0)
            if word in ("Program", "Programs"):
                self.fail(
                    f"Non-Australian 'Program' spelling found: {all_text[max(0, match.start()-30):match.end()+30]}"
                )

    def test_matrix_evidence_and_framework_integrity(self):
        sfia_rows = [r for r in self.matrix if r["framework"] == "SFIA9"]
        behaviours = [r for r in self.matrix if r["framework"] == "AHRCF" and r["kind"] == "behaviour"]
        skills = [r for r in self.matrix if r["framework"] == "AHRCF" and r["kind"] == "skill"]
        self.assertGreaterEqual(len(sfia_rows), 15)
        self.assertEqual(len(behaviours), 10, "Must include all 10 AHRCF behaviours")
        self.assertEqual(len(skills), 28, "Must include all 28 AHRCF skills")

        for row in self.matrix:
            self.assertGreaterEqual(len(row["evidence"].split()), 12, f"Thin evidence on {row['code']}")
            self.assertTrue(row["role"].strip(), f"Missing role on {row['code']}")
            if row["framework"] == "SFIA9":
                self.assertIn(row["code"], self.sfia_by_code)
                self.assertIn(int(row["level"]), self.sfia_by_code[row["code"]]["levels"])
            else:
                self.assertEqual(
                    row["level"],
                    EXPECTED_AHRCF_LEVELS[row["code"]],
                    f"AHRCF level mismatch on {row['code']}",
                )
                self.assertTrue(row.get("cipd_refs"), f"Missing CIPD crosswalk on {row['code']}")
                for cid in row["cipd_refs"]:
                    self.assertIn(cid, self.cipd_ids)
            ont = row.get("ontology_refs", {})
            for lid in ont.get("lightcast", []):
                self.assertIn(lid, self.lightcast_by_id)
            for euri in ont.get("esco", []):
                self.assertIn(euri, self.esco_by_uri)
            for ocode in ont.get("onet", []):
                self.assertIn(ocode, self.onet_by_code)

    def test_philosophy_study_accuracy_and_no_duplicate_qualifications(self):
        edu_text = "\n".join(iter_strings(self.resume["education"])).lower()
        self.assertIn("macquarie university", edu_text)
        self.assertIn("university of queensland", edu_text)
        self.assertIn("non-award", edu_text)
        titles = [item["title"] for grp in self.resume["education"] for item in grp["items"]]
        self.assertEqual(len(titles), len(set(titles)), "Duplicate qualification title found in education")

    def test_glossary_terms_actually_used(self):
        resume_without_glossary = {k: v for k, v in self.resume.items() if k != "glossary"}
        corpus = "\n".join(list(iter_strings(resume_without_glossary)) + list(iter_strings(self.matrix)))
        for entry in self.resume["glossary"]:
            term = entry["term"]
            self.assertRegex(
                corpus,
                rf"(?<![A-Za-z0-9]){re.escape(term)}(?![A-Za-z0-9])",
                f"Unused glossary term: {term}",
            )
