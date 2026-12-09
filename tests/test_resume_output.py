import base64
import hashlib
import json
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RESUME_DIR = ROOT / "resume"
DATA_DIR = ROOT / "data" / "resume"


class StructuralParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.lang = None
        self.headings = []
        self.landmarks = set()
        self.tables = []
        self._table = None
        self.external_links = []
        self.has_index_follow = False
        self.has_skip_link = False
        self.canonical = None
        self.scroll_regions = 0

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == "html":
            self.lang = d.get("lang")
        if tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
            self.headings.append(int(tag[1]))
        if tag in ("header", "nav", "main", "footer"):
            self.landmarks.add(tag)
        if tag == "meta" and d.get("name") == "robots" and d.get("content", "") == "index, follow":
            self.has_index_follow = True
        if tag == "link" and d.get("rel") == "canonical":
            self.canonical = d.get("href")
        if tag == "div" and d.get("role") == "region" and d.get("tabindex") == "0":
            self.scroll_regions += 1
        if tag == "a":
            href = d.get("href", "")
            if d.get("class") == "skip-link":
                self.has_skip_link = True
            if href.startswith("https://") and not href.startswith("https://simonives.com"):
                self.external_links.append(d)
        if tag == "table":
            self._table = {"caption": False, "thead": False, "th_col": 0, "th_row": 0}
            self.tables.append(self._table)
        if self._table is not None:
            if tag == "caption":
                self._table["caption"] = True
            elif tag == "thead":
                self._table["thead"] = True
            elif tag == "th":
                if d.get("scope") == "col":
                    self._table["th_col"] += 1
                elif d.get("scope") == "row":
                    self._table["th_row"] += 1

    def handle_endtag(self, tag):
        if tag == "table":
            self._table = None


class TestResumeOutput(unittest.TestCase):
    def test_generated_files_exist(self):
        for rel in (
            "resume/index.html",
            "resume/skills-matrix.html",
            "resume/resume.css",
            "resume/skills-filter.js",
            "resume/simon-ives-resume.md",
            "resume/simon-ives-skills-matrix.md",
            "resume/simon-ives-resume.pdf",
            "resume/simon-ives-skills-matrix.pdf",
            "resume/simon-ives-resume-and-skills.pdf",
            "scripts/resume-print.css",
            "scripts/build-resume-pdfs.sh",
            "docs/superpowers/artifacts/resume-print/resume-print.html",
            "docs/superpowers/artifacts/resume-print/skills-matrix-print.html",
            "docs/superpowers/artifacts/resume-print/combined-print.html",
        ):
            self.assertTrue((ROOT / rel).is_file(), f"Missing generated file: {rel}")
        for pdf_rel in (
            "resume/simon-ives-resume.pdf",
            "resume/simon-ives-skills-matrix.pdf",
            "resume/simon-ives-resume-and-skills.pdf",
        ):
            raw = (ROOT / pdf_rel).read_bytes()
            self.assertTrue(raw.startswith(b"%PDF-"), f"Invalid PDF header in {pdf_rel}")
            self.assertGreater(len(raw), 100_000, f"Unexpectedly small PDF: {pdf_rel}")

    def test_wcag_structure_and_metadata_on_both_pages(self):
        expected_canon = {
            "index.html": "https://simonives.com/resume/",
            "skills-matrix.html": "https://simonives.com/resume/skills-matrix.html",
        }
        for fname, canon in expected_canon.items():
            html_text = (RESUME_DIR / fname).read_text(encoding="utf-8")
            self.assertNotIn("\u2014", html_text)
            self.assertNotIn("www.simonives.com", html_text)
            p = StructuralParser()
            p.feed(html_text)
            self.assertEqual(p.lang, "en-AU")
            self.assertEqual(p.headings.count(1), 1, f"{fname} must have exactly one h1")
            for prev, curr in zip(p.headings, p.headings[1:]):
                self.assertLessEqual(curr - prev, 1, f"Skipped heading level in {fname}: h{prev} -> h{curr}")
            self.assertEqual(p.landmarks, {"header", "nav", "main", "footer"})
            self.assertTrue(p.has_skip_link)
            self.assertTrue(p.has_index_follow)
            self.assertEqual(p.canonical, canon)
            self.assertGreater(len(p.external_links), 5, f"Expected external links in {fname}")
            for link in p.external_links:
                self.assertEqual(link.get("target"), "_blank", f"External link missing target=_blank: {link}")
                self.assertIn("noopener", link.get("rel", ""))
                self.assertIn("noreferrer", link.get("rel", ""))
            for tbl in p.tables:
                self.assertTrue(tbl["caption"], f"Table missing caption in {fname}")
                self.assertTrue(tbl["thead"], f"Table missing thead in {fname}")
                self.assertGreater(tbl["th_col"], 0, f"Table missing th[scope=col] in {fname}")
                self.assertGreater(tbl["th_row"], 0, f"Table missing th[scope=row] in {fname}")
            if fname == "skills-matrix.html":
                self.assertGreaterEqual(p.scroll_regions, 4, "Skills matrix tables must have keyboard-focusable scroll wrappers")

    def test_csp_inline_theme_script_hash_matches_recorded(self):
        recorded = (ROOT / "scripts" / "csp-hashes.txt").read_text(encoding="utf-8").strip()
        pattern = re.compile(r"<script>(\s*\(function \(\) \{\s*var s = localStorage.*?\)\(\);\s*)</script>", re.S)
        for fname in ("index.html", "skills-matrix.html"):
            html_text = (RESUME_DIR / fname).read_text(encoding="utf-8")
            m = pattern.search(html_text)
            self.assertIsNotNone(m, f"Missing inline theme script in {fname}")
            digest = base64.b64encode(hashlib.sha256(m.group(1).encode("utf-8")).digest()).decode("ascii")
            self.assertEqual(f"sha256-{digest}", recorded, f"CSP hash mismatch in {fname}")

    def test_resume_css_uses_tokens_and_wcag_print_rules(self):
        css = (RESUME_DIR / "resume.css").read_text(encoding="utf-8")
        self.assertNotIn("\u2014", css)
        self.assertNotIn("text-align: justify", css)
        self.assertNotIn("@media (prefers-color-scheme: dark)", css)
        self.assertIn("@media print", css)
        self.assertIn("12pt", css)
        self.assertIn(":focus-visible", css)
        screen_css = css.split("@media print")[0]
        self.assertIsNone(re.search(r"#[0-9a-fA-F]{3,6}\b", screen_css), "Hard-coded hex in screen resume.css")

    def test_html_and_markdown_content_parity(self):
        matrix = json.loads((DATA_DIR / "skills-matrix.json").read_text(encoding="utf-8"))
        resume_data = json.loads((DATA_DIR / "resume.json").read_text(encoding="utf-8"))
        res_html = (RESUME_DIR / "index.html").read_text(encoding="utf-8")
        res_md = (RESUME_DIR / "simon-ives-resume.md").read_text(encoding="utf-8")
        mat_html = (RESUME_DIR / "skills-matrix.html").read_text(encoding="utf-8")
        mat_md = (RESUME_DIR / "simon-ives-skills-matrix.md").read_text(encoding="utf-8")

        self.assertNotIn("\u2014", res_md)
        self.assertNotIn("\u2014", mat_md)
        for role in resume_data["roles"]:
            self.assertIn(role["employer"], res_html)
            self.assertIn(role["employer"], res_md)
        for row in matrix:
            self.assertIn(row["code"], mat_html)
            self.assertIn(row["code"], mat_md)
