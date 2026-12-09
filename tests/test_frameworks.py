import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FRAMEWORKS_PATH = ROOT / "data" / "resume" / "frameworks.json"


class TestFrameworksRegistry(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(FRAMEWORKS_PATH.read_text(encoding="utf-8"))

    def test_top_level_keys_present(self):
        for key in ("sfia9", "cipd", "ontologies", "links"):
            self.assertIn(key, self.data)
        for onto in ("lightcast", "esco", "onet"):
            self.assertIn(onto, self.data["ontologies"])
            self.assertGreaterEqual(len(self.data["ontologies"][onto]), 10)

    def test_sfia9_entries_valid(self):
        seen = set()
        for item in self.data["sfia9"]:
            code = item["code"]
            self.assertRegex(code, r"^[A-Z]{3,4}$")
            self.assertNotIn(code, seen)
            seen.add(code)
            self.assertTrue(item["name"].strip())
            self.assertTrue(item["levels"])
            self.assertTrue(all(isinstance(l, int) and 1 <= l <= 7 for l in item["levels"]))
            self.assertTrue(item["url"].startswith("https://sfia-online.org/en/sfia-9/"))

    def test_cipd_entries_valid(self):
        self.assertGreaterEqual(len(self.data["cipd"]), 8)
        for item in self.data["cipd"]:
            self.assertRegex(item["id"], r"^cipd-[a-z0-9-]+$")
            self.assertTrue(item["area"].strip())
            self.assertIn(item["impact_level"], ("Foundation", "Associate", "Chartered Member", "Chartered Fellow"))
            self.assertTrue(item["url"].startswith("https://www.cipd.org/"))

    def test_ontology_entries_have_canonical_ids_and_urls(self):
        for item in self.data["ontologies"]["lightcast"]:
            self.assertRegex(item["id"], r"^(KS|BG|ES)[A-Z0-9]+$")
            self.assertTrue(item["name"].strip())
            self.assertTrue(item["url"].startswith("https://"))
        for item in self.data["ontologies"]["esco"]:
            self.assertTrue(item["uri"].startswith("http://data.europa.eu/esco/"))
            self.assertTrue(item["label"].strip())
        for item in self.data["ontologies"]["onet"]:
            self.assertRegex(item["code"], r"^[0-9A-Za-z.\-]+$")
            self.assertTrue(item["name"].strip())
            self.assertIn(item["category"], ("Skill", "Knowledge", "Work Activity", "Occupation"))
            self.assertTrue(item["url"].startswith("https://www.onetonline.org/"))

    def test_external_links_use_https_and_never_www_simonives(self):
        self.assertGreaterEqual(len(self.data["links"]), 15)
        for key, item in self.data["links"].items():
            self.assertTrue(item["label"].strip())
            self.assertTrue(item["url"].startswith("https://"))
            self.assertNotIn("www.simonives.com", item["url"])
            self.assertNotIn("\u2014", item["label"])
