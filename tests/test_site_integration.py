import re
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_GUI_PAGES = [
    "index.html",
    "doctrine.html",
    "track-record.html",
    "portfolio.html",
    "now.html",
    "governance.html",
    "404.html",
]


class TestSiteIntegration(unittest.TestCase):
    def test_no_gui_links_to_resume_on_main_pages(self):
        resume_href_re = re.compile(r'href=["\'](?:\.?/)?resume(?:/|["\'])', re.I)
        for page in PUBLIC_GUI_PAGES:
            content = (ROOT / page).read_text(encoding="utf-8")
            self.assertNotIn("/resume", content, f"Found /resume link in GUI page {page}")
            self.assertIsNone(resume_href_re.search(content), f"Found relative resume href in GUI page {page}")

    def test_sitemap_ai_first_and_complete(self):
        import xml.etree.ElementTree as ET

        sitemap_text = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
        self.assertNotIn("\u2014", sitemap_text)
        self.assertNotIn("www.simonives.com", sitemap_text)
        root = ET.fromstring(sitemap_text)
        ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        locs = [el.text.strip() for el in root.findall("sm:url/sm:loc", ns)]
        self.assertEqual(len(locs), 19)
        self.assertEqual(locs[0], "https://simonives.com/llms.txt")
        self.assertEqual(locs[1], "https://simonives.com/simonives.md")
        self.assertNotIn("https://simonives.com/404.html", locs)
        self.assertNotIn("https://simonives.com/portfolio.html", locs)
        for url in locs:
            rel = url.removeprefix("https://simonives.com/")
            target = ROOT / ("index.html" if rel == "" else (f"{rel}index.html" if rel.endswith("/") else rel))
            self.assertTrue(target.is_file(), f"Sitemap URL missing on disk: {url} -> {target}")

    def test_robots_remains_open(self):
        robots = (ROOT / "robots.txt").read_text(encoding="utf-8")
        self.assertIn("User-agent: *", robots)
        self.assertIn("Allow: /", robots)
        self.assertIn("Content-Signal: search=yes, ai-input=yes, ai-train=yes", robots)
        self.assertIn("Sitemap: https://simonives.com/sitemap.xml", robots)
        for endpoint in (
            "https://simonives.com/llms.txt",
            "https://simonives.com/simonives.md",
            "https://simonives.com/resume/simon-ives-resume.md",
            "https://simonives.com/resume/simon-ives-skills-matrix.md",
            "https://simonives.com/resume/simon-ives-skills-matrix.jsonld",
            "https://simonives.com/resume/simon-ives-skills-matrix.ndjson",
        ):
            self.assertIn(endpoint, robots, f"Missing AI fast-path comment in robots.txt: {endpoint}")
        self.assertNotIn("Disallow:", robots)
        self.assertNotIn("\u2014", robots)
        self.assertNotIn("www.simonives.com", robots)

    def test_llms_txt_indexes_all_seven_resume_urls(self):
        llms = (ROOT / "llms.txt").read_text(encoding="utf-8")
        simonives_md = (ROOT / "simonives.md").read_text(encoding="utf-8")
        matrix_html = (ROOT / "resume" / "skills-matrix.html").read_text(encoding="utf-8")
        expected_urls = [
            "https://simonives.com/resume/",
            "https://simonives.com/resume/skills-matrix.html",
            "https://simonives.com/resume/simon-ives-resume.pdf",
            "https://simonives.com/resume/simon-ives-resume.md",
            "https://simonives.com/resume/simon-ives-skills-matrix.pdf",
            "https://simonives.com/resume/simon-ives-skills-matrix.md",
            "https://simonives.com/resume/simon-ives-skills-matrix.jsonld",
            "https://simonives.com/resume/simon-ives-skills-matrix.ndjson",
            "https://simonives.com/resume/simon-ives-resume-and-skills.pdf",
        ]
        for url in expected_urls:
            self.assertIn(url, llms, f"Missing URL in llms.txt: {url}")
            self.assertIn(url, simonives_md, f"Missing URL in simonives.md: {url}")
        self.assertIn('href="simon-ives-skills-matrix.jsonld"', matrix_html)
        self.assertIn('href="simon-ives-skills-matrix.ndjson"', matrix_html)
        self.assertNotIn("\u2014", llms)
        self.assertNotIn("\u2014", simonives_md)
        self.assertNotIn("www.simonives.com", llms)
        self.assertNotIn("www.simonives.com", simonives_md)

    def test_csp_hashes_script_covers_resume_pages(self):
        hashes_file = ROOT / "scripts" / "csp-hashes.txt"
        committed_hash = hashes_file.read_text(encoding="utf-8").strip()
        proc = subprocess.run(
            ["bash", str(ROOT / "scripts" / "csp-hashes.sh")],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(proc.returncode, 0, f"csp-hashes.sh failed: {proc.stderr}")
        self.assertIn("resume/index.html: sha256-", proc.stdout)
        self.assertIn("resume/skills-matrix.html: sha256-", proc.stdout)
        self.assertEqual(
            hashes_file.read_text(encoding="utf-8").strip(),
            committed_hash,
            "csp-hashes.sh changed scripts/csp-hashes.txt unexpectedly",
        )

    def test_zero_inline_style_attributes_across_html_pages(self):
        pages = PUBLIC_GUI_PAGES + ["resume/index.html", "resume/skills-matrix.html"]
        for page in pages:
            html_text = (ROOT / page).read_text(encoding="utf-8")
            self.assertIsNone(
                re.search(r"\bstyle\s*=", html_text, re.I),
                f"Inline style attribute found in {page}; move styling to CSS to allow strict style-src 'self'",
            )
