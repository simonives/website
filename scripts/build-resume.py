#!/usr/bin/env python3
"""Static generator for the simonives.com Direct-Link Resume and Global Skills Matrix.

Compiles data/resume/{frameworks,resume,skills-matrix}.json into:
  1. resume/index.html
  2. resume/skills-matrix.html
  3. resume/simon-ives-resume.md
  4. resume/simon-ives-skills-matrix.md
  5. docs/superpowers/artifacts/resume-print/resume-print.html
  6. docs/superpowers/artifacts/resume-print/skills-matrix-print.html
  7. docs/superpowers/artifacts/resume-print/combined-print.html
"""

from __future__ import annotations

import base64
import datetime as dt
import hashlib
import html
import json
import re
import urllib.parse
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent

THEME_SCRIPT_RE = re.compile(
    r"<script>(\s*\(function \(\) \{\s*var s = localStorage.*?\)\(\);\s*)</script>",
    re.S,
)

STANDARDS_LINK_KEYS = (
    "sfia",
    "ahrcf",
    "cipd",
    "lightcast",
    "esco",
    "onet",
    "nist_ai_rmf",
    "iso_42001",
    "au_ai_ethics",
    "eu_ai_act",
)

ONTOLOGY_DOMAIN_ORDER = [
    "AI Governance and Responsible AI",
    "Digital and Technology Governance",
    "HR Technology Strategy and Architecture",
    "Portfolio and Transformation Delivery",
    "Enterprise HR Platforms",
    "Data and People Analytics",
    "Organisational Design and Change",
    "Strategic HR and Workforce Capability",
    "Workforce Planning and Talent Intelligence",
    "Learning and Capability Development",
    "Employee and Industrial Relations",
]


def esc(text: str) -> str:
    return html.escape(text, quote=True)


def md_cell(text: str) -> str:
    return " ".join(text.replace("|", "\\|").splitlines()).strip()


def format_au_date(iso_date: str) -> str:
    parsed = dt.date.fromisoformat(iso_date)
    return f"{parsed.day} {parsed.strftime('%B %Y')}"


def esco_portal_url(uri: str) -> str:
    return f"https://esco.ec.europa.eu/en/classification/skill?uri={urllib.parse.quote(uri, safe='')}"


def ext_link_html(url: str, label: str, css_class: str = "") -> str:
    cls_attr = f' class="{esc(css_class)}"' if css_class else ""
    if url.startswith("https://") and not url.startswith("https://simonives.com"):
        return (
            f'<a href="{esc(url)}"{cls_attr} target="_blank" rel="noopener noreferrer">'
            f'{esc(label)}<span aria-hidden="true"> \u2197</span>'
            f'<span class="sr-only"> (opens in new tab)</span></a>'
        )
    return f'<a href="{esc(url)}"{cls_attr}>{esc(label)}</a>'


def extract_verified_theme_script(root: Path) -> str:
    source_html = (root / "track-record.html").read_text(encoding="utf-8")
    match = THEME_SCRIPT_RE.search(source_html)
    if not match:
        raise RuntimeError("Inline theme script not found in track-record.html")
    script_inner = match.group(1)
    recorded_hash = (root / "scripts" / "csp-hashes.txt").read_text(encoding="utf-8").strip()
    computed_digest = base64.b64encode(hashlib.sha256(script_inner.encode("utf-8")).digest()).decode("ascii")
    computed_hash = f"sha256-{computed_digest}"
    if computed_hash != recorded_hash:
        raise RuntimeError(
            f"Inline theme script CSP hash mismatch: computed {computed_hash}, recorded {recorded_hash}"
        )
    return script_inner


def load_data(root: Path) -> tuple[dict[str, Any], dict[str, Any], list[dict[str, Any]]]:
    data_dir = root / "data" / "resume"
    frameworks = json.loads((data_dir / "frameworks.json").read_text(encoding="utf-8"))
    resume = json.loads((data_dir / "resume.json").read_text(encoding="utf-8"))
    matrix = json.loads((data_dir / "skills-matrix.json").read_text(encoding="utf-8"))
    return frameworks, resume, matrix


def build_indexes(frameworks: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return {
        "sfia9": {item["code"]: item for item in frameworks["sfia9"]},
        "cipd": {item["id"]: item for item in frameworks["cipd"]},
        "lightcast": {item["id"]: item for item in frameworks["ontologies"]["lightcast"]},
        "esco": {item["uri"]: item for item in frameworks["ontologies"]["esco"]},
        "onet": {item["code"]: item for item in frameworks["ontologies"]["onet"]},
        "links": frameworks["links"],
    }


def render_person_json_ld(resume: dict[str, Any]) -> str:
    same_as = [
        item["url"]
        for item in resume["public_links"]
        if item["url"].startswith("https://") and not item["url"].startswith("https://simonives.com")
    ]
    payload = {
        "@context": "https://schema.org",
        "@type": "Person",
        "name": resume["name"],
        "honorificSuffix": resume["postnominals"],
        "jobTitle": resume["title"],
        "description": (
            "Simon Ives (FCPHR, MBA), Manager Digital Integrity at BHP, governing HR technology "
            "investment and HR AI governance, executive advisor to SAP and ServiceNow, and author "
            "of Phronesis on Substack."
        ),
        "url": "https://simonives.com",
        "sameAs": same_as,
        "knowsAbout": [
            "AI Governance",
            "HR Technology Strategy",
            "Digital Integrity",
            "HR Capital Governance",
            "Enterprise Transformation",
            "Workforce Strategy",
            "Organisational Design",
        ],
        "worksFor": {"@type": "Organization", "name": "BHP"},
    }
    raw = json.dumps(payload, indent=6, ensure_ascii=False)
    indented = "\n".join(f"    {line}" for line in raw.splitlines())
    return f'    <script type="application/ld+json">\n{indented}\n    </script>'


def render_head(
    *,
    title: str,
    description: str,
    canonical_url: str,
    theme_script_inner: str,
    resume: dict[str, Any],
) -> str:
    return f"""<!DOCTYPE html>
<html lang="en-AU">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <script>{theme_script_inner}</script>
    <meta name="robots" content="noindex, follow">
    <meta name="description" content="{esc(description)}">
    <meta property="og:title" content="{esc(title)}">
    <meta property="og:description" content="{esc(description)}">
    <meta property="og:url" content="{esc(canonical_url)}">
    <meta property="og:type" content="website">
    <meta property="og:image" content="https://simonives.com/og-image.png">
    <meta property="og:site_name" content="Simon Ives">
    <link rel="canonical" href="{esc(canonical_url)}">
    <link rel="llms" href="/llms.txt" type="text/plain" />
    <title>{esc(title)}</title>
    <link rel="icon" type="image/svg+xml" href="../favicon/phi-mark.svg">
    <link rel="icon" type="image/png" sizes="32x32" href="../favicon/favicon-32.png">
    <link rel="icon" type="image/png" sizes="16x16" href="../favicon/favicon-16.png">
    <link rel="apple-touch-icon" sizes="180x180" href="../apple-touch-icon.png">
    <link rel="author" type="text/markdown" href="/simonives.md">
    <link rel="me" href="https://mastodon.social/@simonives">
    <link rel="preload" as="font" type="font/woff2" href="../fonts/cormorant-garamond/CormorantGaramond-Medium.woff2" crossorigin>
    <link rel="preload" as="font" type="font/woff2" href="../fonts/cormorant-garamond/CormorantGaramond-SemiBold.woff2" crossorigin>
    <link rel="stylesheet" href="../fonts.css">
    <link rel="stylesheet" href="../tokens.css">
    <link rel="stylesheet" href="../components.css">
    <link rel="stylesheet" href="resume.css">
{render_person_json_ld(resume)}
</head>"""


def render_site_header() -> str:
    return """    <a href="#main-content" class="skip-link">Skip to content</a>

    <header class="site-header">
        <nav class="container">
            <a href="/#site" class="logo">Simon Ives <span class="phi-mark">\u03a6</span></a>

            <button class="menu-toggle" aria-label="Toggle Menu" aria-expanded="false">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
                    <line x1="4" y1="6" x2="20" y2="6"></line>
                    <line x1="4" y1="12" x2="20" y2="12"></line>
                    <line x1="4" y1="18" x2="20" y2="18"></line>
                </svg>
            </button>

            <div class="nav-container">
                <ul class="nav-links">
                    <li><a href="/#site">Home</a></li>
                    <li><a href="/doctrine.html">Approach</a></li>
                    <li><a href="/track-record.html">Track Record</a></li>
                    <li><a href="/now.html">Now</a></li>
                    <li><a href="https://enterprisephronesis.substack.com" target="_blank" rel="noopener noreferrer" class="phronesis-link">Phronesis<span aria-hidden="true"> \u2197</span><span class="sr-only"> (opens in new tab)</span></a></li>
                </ul>
                <div class="nav-divider"></div>
                <button id="theme-toggle" aria-label="Toggle colour theme">\u25d0</button>
                <div class="header-social">
                    <a href="https://www.linkedin.com/in/simonives" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg>
                    </a>
                    <a href="https://enterprisephronesis.substack.com" target="_blank" rel="noopener noreferrer" aria-label="Substack">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22.534 8.285H1.466V0h21.068v8.285zM1.466 10.812V24L12 18.11 22.534 24V10.812H1.466z"/></svg>
                    </a>
                    <a href="https://github.com/simonives" target="_blank" rel="noopener noreferrer" aria-label="GitHub">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg>
                    </a>
                </div>
            </div>
            <a href="/" class="skate-link">I'd rather be skating</a>
        </nav>
    </header>"""


def render_site_footer(extra_scripts: str = "") -> str:
    return f"""    <footer class="site-footer on-midnight">
        <div class="container footer-band">
            <p class="footer-tagline">Practical wisdom for enterprise transformation.</p>
            <p class="footer-orient">
                <a href="https://enterprisephronesis.substack.com" target="_blank" rel="noopener noreferrer">Read Phronesis<span aria-hidden="true"> \u2197</span><span class="sr-only"> (opens in new tab)</span></a>
                <span aria-hidden="true"> \u00b7 </span>
                <a href="https://www.linkedin.com/in/simonives" target="_blank" rel="noopener noreferrer">Connect on LinkedIn<span aria-hidden="true"> \u2197</span><span class="sr-only"> (opens in new tab)</span></a>
            </p>
            <div class="phi-break" aria-hidden="true"><span>\u03a6</span></div>
            <div class="footer-content">
                <div class="footer-copy">
                    <p>&copy; 2026 Simon Ives. All rights reserved.</p>
                    <p><a href="/governance.html">Information Governance</a></p>
                    <p><a href="/llms.txt">Machine-readable</a></p>
                </div>
                <div class="social-links">
                    <a href="https://www.linkedin.com/in/simonives" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg></a>
                    <a href="https://enterprisephronesis.substack.com" target="_blank" rel="noopener noreferrer" aria-label="Substack"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22.534 8.285H1.466V0h21.068v8.285zM1.466 10.812V24L12 18.11 22.534 24V10.812H1.466z"/></svg></a>
                    <a href="https://github.com/simonives" target="_blank" rel="noopener noreferrer" aria-label="GitHub"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg></a>
                </div>
            </div>
        </div>
    </footer>

    <button class="back-to-top" aria-label="Back to top">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="12" y1="19" x2="12" y2="5"></line>
            <polyline points="5 12 12 5 19 12"></polyline>
        </svg>
    </button>

    <script defer src="/site.js"></script>{extra_scripts}
</body>
</html>
"""


def render_engineering_note_html(note: str) -> str:
    escaped = esc(note)
    link_html = ext_link_html("https://github.com/simonives", "github.com/simonives")
    return escaped.replace("github.com/simonives", link_html)


def render_provider_html(item: dict[str, Any], links: dict[str, Any]) -> str:
    provider = item["provider"]
    primary_key = item.get("link_key", "")
    secondary_key = item.get("secondary_link_key", "")
    if primary_key and secondary_key and primary_key in links and secondary_key in links:
        primary_link = links[primary_key]
        secondary_link = links[secondary_key]
        p_label = primary_link["label"]
        s_label = secondary_link["label"]
        rendered = esc(provider)
        if p_label in provider:
            rendered = rendered.replace(esc(p_label), ext_link_html(primary_link["url"], p_label), 1)
        if s_label in provider:
            rendered = rendered.replace(esc(s_label), ext_link_html(secondary_link["url"], s_label), 1)
        return rendered
    if primary_key and primary_key in links:
        link = links[primary_key]
        if primary_key == "training_gov":
            return (
                f"{esc(provider)} "
                f'({ext_link_html(link["url"], "National Register of VET")})'
            )
        return ext_link_html(link["url"], provider)
    return esc(provider)


def render_edu_note_html(item: dict[str, Any], links: dict[str, Any]) -> str:
    note = item.get("note", "")
    if not note:
        return ""
    rendered = esc(note)
    for lkey in item.get("provider_links", []):
        if lkey in links:
            lbl = links[lkey]["label"]
            if lbl in note:
                rendered = rendered.replace(esc(lbl), ext_link_html(links[lkey]["url"], lbl), 1)
    return f'\n                            <p class="edu-note">{rendered}</p>'


def render_edu_note_md(item: dict[str, Any], links: dict[str, Any]) -> str:
    note = item.get("note", "")
    if not note:
        return ""
    rendered = note
    for lkey in item.get("provider_links", []):
        if lkey in links:
            lbl = links[lkey]["label"]
            if lbl in rendered:
                rendered = rendered.replace(lbl, f'[{lbl}]({links[lkey]["url"]})', 1)
    return rendered


def render_provider_md(item: dict[str, Any], links: dict[str, Any]) -> str:
    provider = item["provider"]
    primary_key = item.get("link_key", "")
    secondary_key = item.get("secondary_link_key", "")
    if primary_key and secondary_key and primary_key in links and secondary_key in links:
        primary_link = links[primary_key]
        secondary_link = links[secondary_key]
        p_label = primary_link["label"]
        s_label = secondary_link["label"]
        rendered = provider
        if p_label in rendered:
            rendered = rendered.replace(p_label, f'[{p_label}]({primary_link["url"]})', 1)
        if s_label in rendered:
            rendered = rendered.replace(s_label, f'[{s_label}]({secondary_link["url"]})', 1)
        return rendered
    if primary_key and primary_key in links:
        link = links[primary_key]
        if primary_key == "training_gov":
            return f'{provider} ([National Register of VET]({link["url"]}))'
        return f'[{provider}]({link["url"]})'
    return provider


def render_print_header_html(
    resume: dict[str, Any],
    *,
    heading_text: str,
    subtitle_text: str,
    use_h1: bool,
    extra_class: str = "",
) -> str:
    tag = "h1" if use_h1 else 'p class="print-doc-title"'
    end_tag = "h1" if use_h1 else "p"
    links_html = " \u00b7 ".join(
        ext_link_html(item["url"], item["label"]) for item in resume["public_links"]
    )
    updated = format_au_date(resume["last_updated"])
    cls = f"print-header {extra_class}".strip()
    return f"""        <div class="{esc(cls)}">
            <{tag}>{esc(heading_text)}</{end_tag}>
            <p class="print-header-title">{esc(subtitle_text)}</p>
            <p class="print-header-meta">{esc(resume["location"])} \u00b7 {links_html} \u00b7 Updated <time datetime="{esc(resume["last_updated"])}">{esc(updated)}</time></p>
        </div>"""


def render_resume_body_sections(
    resume: dict[str, Any],
    idx: dict[str, dict[str, Any]],
    *,
    logo_prefix: str = "",
) -> str:
    links = idx["links"]

    # Executive Profile
    profile_paragraphs = "\n".join(f"                    <p>{esc(p)}</p>" for p in resume["profile"])
    eng_html = render_engineering_note_html(resume["engineering_note"])

    # Career History
    role_blocks: list[str] = []
    for role in resume["roles"]:
        link_key = role.get("link_key", "")
        if link_key and link_key in links:
            employer_html = ext_link_html(links[link_key]["url"], role["employer"])
        else:
            employer_html = esc(role["employer"])

        logo_rel = role.get("logo", "")
        if logo_rel:
            logo_html = (
                f'<span class="employer-logo-badge">'
                f'<img src="{esc(logo_prefix + logo_rel)}" alt="" class="employer-logo" loading="eager">'
                f"</span>"
            )
        else:
            logo_html = ""

        has_subroles = bool(role.get("subroles"))
        block_cls = "role-block role-block--multi" if has_subroles else "role-block"

        inner_parts: list[str] = [
            f"""                    <div class="role-header">
                        <div class="role-title-wrap">
                            {logo_html}
                            <h3>{employer_html}</h3>
                        </div>
                        <span class="role-dates">{esc(role["dates"])}</span>
                    </div>"""
        ]

        if has_subroles:
            for sub in role["subroles"]:
                acc_items = "\n".join(
                    f"                            <li>{esc(item)}</li>"
                    for item in sub["accountabilities"]
                )
                rep_lvl = sub.get("reporting_level", "")
                lvl_badge = (
                    f' <span class="reporting-badge" title="Reporting level relative to CEO">{esc(rep_lvl)}</span>'
                    if rep_lvl
                    else ""
                )
                inner_parts.append(
                    f"""                    <div class="subrole-block">
                        <div class="subrole-header">
                            <h4>{esc(sub["title"])}{lvl_badge}</h4>
                            <span class="subrole-dates">{esc(sub["dates"])}</span>
                        </div>
                        <p class="subrole-summary">{esc(sub["summary"])}</p>
                        <ul class="accountabilities-list">
{acc_items}
                        </ul>
                    </div>"""
                )
        else:
            pos_levels = role.get("position_levels", [])
            pos_lines: list[str] = []
            for p_idx, pos in enumerate(role["positions"]):
                rep_lvl = pos_levels[p_idx] if p_idx < len(pos_levels) else ""
                lvl_badge = (
                    f' <span class="reporting-badge" title="Reporting level">{esc(rep_lvl)}</span>'
                    if rep_lvl
                    else ""
                )
                pos_lines.append(f"                        <li>{esc(pos)}{lvl_badge}</li>")
            pos_items = "\n".join(pos_lines)
            acc_items = "\n".join(
                f"                        <li>{esc(item)}</li>" for item in role["accountabilities"]
            )
            inner_parts.append(
                f"""                    <ul class="positions-list">
{pos_items}
                    </ul>
                    <ul class="accountabilities-list">
{acc_items}
                    </ul>"""
            )

        role_blocks.append(
            f'                <article class="{block_cls}">\n' + "\n".join(inner_parts) + "\n                </article>"
        )

    role_blocks.append(
        f"""                <article class="role-block earlier-career-block">
                    <div class="role-header">
                        <h3>Earlier Career</h3>
                        <span class="role-dates">2004 to 2009</span>
                    </div>
                    <p>{esc(resume["earlier_career"])}</p>
                </article>"""
    )

    # Advisory roles
    advisory_items: list[str] = []
    for item in resume["advisory"]:
        lkey = item.get("link_key", "")
        org_html = (
            ext_link_html(links[lkey]["url"], item["organisation"])
            if lkey and lkey in links
            else esc(item["organisation"])
        )
        status = item["status"]
        badge_cls = "status-badge status-badge--current" if status == "Current" else "status-badge status-badge--past"
        advisory_items.append(
            f"""                    <li class="advisory-item">
                        <div class="advisory-top">
                            <span class="advisory-role">{esc(item["role"])}</span>
                            <span class="{badge_cls}">{esc(status)}</span>
                        </div>
                        <div class="advisory-meta">
                            <span>{org_html}</span>
                            <span aria-hidden="true">\u00b7</span>
                            <span>{esc(item["dates"])}</span>
                        </div>
                    </li>"""
        )

    # Education groups
    edu_groups_html: list[str] = []
    for group in resume["education"]:
        items_html: list[str] = []
        for item in group["items"]:
            prov_html = render_provider_html(item, links)
            note_html = render_edu_note_html(item, links)
            items_html.append(
                f"""                        <li class="edu-item">
                            <span class="edu-title">{esc(item["title"])}</span>
                            <span class="edu-provider">{prov_html} ({esc(item["year"])})</span>{note_html}
                        </li>"""
            )
        edu_groups_html.append(
            f"""                <div class="edu-group">
                    <h3>{esc(group["heading"])}</h3>
                    <ul class="edu-grid">
{chr(10).join(items_html)}
                    </ul>
                </div>"""
        )

    languages_text = " \u00b7 ".join(resume["languages"])

    return f"""        <section class="section-padding resume-section" aria-labelledby="profile-heading">
            <div class="container">
                <div class="resume-prose resume-prose--centered">
                    <h2 id="profile-heading">Executive Profile</h2>
{profile_paragraphs}
                    <div class="engineering-callout" role="note" aria-label="Personal engineering practice">
                        <span class="engineering-callout-label">Personal Engineering Practice</span>
                        <p>{eng_html}</p>
                    </div>
                </div>
            </div>
        </section>

        <section class="section-padding alternate-bg resume-section" aria-labelledby="career-heading">
            <div class="container">
                <h2 id="career-heading">Career History</h2>
                <div class="role-list">
{chr(10).join(role_blocks)}
                </div>
            </div>
        </section>

        <section class="section-padding resume-section" aria-labelledby="advisory-heading">
            <div class="container">
                <h2 id="advisory-heading">Governance, Advisory and Board Roles</h2>
                <ul class="advisory-list">
{chr(10).join(advisory_items)}
                </ul>
            </div>
        </section>

        <section class="section-padding alternate-bg resume-section" aria-labelledby="education-heading">
            <div class="container">
                <h2 id="education-heading">Education, Designations and Certifications</h2>
{chr(10).join(edu_groups_html)}
                <div class="languages-block">
                    <h3>Languages</h3>
                    <p class="languages-line">{esc(languages_text)}</p>
                </div>
            </div>
        </section>"""


def render_resume_html(
    frameworks: dict[str, Any],
    resume: dict[str, Any],
    theme_script_inner: str,
) -> str:
    idx = build_indexes(frameworks)
    full_name = f'{resume["name"]}, {resume["postnominals"]}'
    updated_display = format_au_date(resume["last_updated"])

    meta_parts = [f'<span>{esc(resume["location"])}</span>']
    for item in resume["public_links"]:
        meta_parts.append('<span class="meta-sep" aria-hidden="true">\u00b7</span>')
        meta_parts.append(ext_link_html(item["url"], item["label"]))
    meta_parts.append('<span class="meta-sep" aria-hidden="true">\u00b7</span>')
    meta_parts.append(
        f'<span>Updated <time datetime="{esc(resume["last_updated"])}">{esc(updated_display)}</time></span>'
    )

    head = render_head(
        title="Executive Resume | Simon Ives",
        description=(
            "Direct-link executive resume for Simon Ives (FCPHR, MBA), Manager Digital Integrity at BHP, "
            "covering HR technology portfolio governance, enterprise AI governance, and people transformation."
        ),
        canonical_url="https://simonives.com/resume/",
        theme_script_inner=theme_script_inner,
        resume=resume,
    )

    print_header = render_print_header_html(
        resume,
        heading_text=full_name,
        subtitle_text=resume["title"],
        use_h1=False,
        extra_class="print-only",
    )

    body_sections = render_resume_body_sections(resume, idx)

    return f"""{head}
<body>

{render_site_header()}

    <main id="main-content">
        <section class="hero on-midnight resume-hero">
            <span class="phi-watermark" aria-hidden="true">\u03a6</span>
            <div class="container hero-content">
                <span class="eyebrow">Executive Resume</span>
                <h1>{esc(full_name)}</h1>
                <p class="lead resume-hero-title">{esc(resume["title"])}</p>
                <div class="resume-meta-strip">
                    {" ".join(meta_parts)}
                </div>
                <div class="resume-action-bar" role="group" aria-label="Resume navigation and downloads">
                    <a href="/resume/skills-matrix.html" class="btn-filled">View Global Skills Matrix \u2192</a>
                    <a href="simon-ives-resume.pdf" class="btn-outlined" download>Resume (PDF)</a>
                    <a href="simon-ives-resume.md" class="btn-outlined" download>Resume (Markdown)</a>
                    <a href="simon-ives-resume-and-skills.pdf" class="btn-outlined" download>Combined Pack (PDF)</a>
                </div>
            </div>
        </section>

        <div class="container">
{print_header}
        </div>

{body_sections}
    </main>

{render_site_footer()}"""


def render_ontology_chips_html(
    ontology_refs: dict[str, list[str]],
    idx: dict[str, dict[str, Any]],
) -> str:
    groups: list[str] = []

    lc_ids = ontology_refs.get("lightcast", [])
    if lc_ids:
        chips = []
        for lid in lc_ids:
            item = idx["lightcast"][lid]
            chips.append(ext_link_html(item["url"], f'{item["name"]} ({item["id"]})', css_class="ontology-chip"))
        groups.append(
            f'<li><span class="ontology-group-label">Lightcast</span>'
            f'<div class="ontology-chip-wrap">{"".join(chips)}</div></li>'
        )

    esco_uris = ontology_refs.get("esco", [])
    if esco_uris:
        chips = []
        for uri in esco_uris:
            item = idx["esco"][uri]
            chips.append(ext_link_html(esco_portal_url(uri), item["label"], css_class="ontology-chip"))
        groups.append(
            f'<li><span class="ontology-group-label">ESCO</span>'
            f'<div class="ontology-chip-wrap">{"".join(chips)}</div></li>'
        )

    onet_codes = ontology_refs.get("onet", [])
    if onet_codes:
        chips = []
        for code in onet_codes:
            item = idx["onet"][code]
            chips.append(ext_link_html(item["url"], f'{item["code"]} {item["name"]}', css_class="ontology-chip"))
        groups.append(
            f'<li><span class="ontology-group-label">O*NET</span>'
            f'<div class="ontology-chip-wrap">{"".join(chips)}</div></li>'
        )

    return f'<ul class="ontology-list">{"".join(groups)}</ul>'


def render_cipd_links_html(cipd_refs: list[str], idx: dict[str, dict[str, Any]]) -> str:
    items = []
    for cid in cipd_refs:
        entry = idx["cipd"][cid]
        items.append(
            f'<li>{ext_link_html(entry["url"], entry["area"])}'
            f'<span class="cipd-impact">{esc(entry["category"])}</span></li>'
        )
    return f'<ul class="cipd-list">{"".join(items)}</ul>'


def collect_ontology_domains(frameworks: dict[str, Any]) -> list[tuple[str, dict[str, list[dict[str, Any]]]]]:
    by_domain: dict[str, dict[str, list[dict[str, Any]]]] = {}
    for onto_key in ("lightcast", "esco", "onet"):
        for item in frameworks["ontologies"][onto_key]:
            domain = item["domain"]
            if domain not in by_domain:
                by_domain[domain] = {"lightcast": [], "esco": [], "onet": []}
            by_domain[domain][onto_key].append(item)

    ordered_names = [d for d in ONTOLOGY_DOMAIN_ORDER if d in by_domain]
    for domain in by_domain:
        if domain not in ordered_names:
            ordered_names.append(domain)
    return [(domain, by_domain[domain]) for domain in ordered_names]


def render_skills_matrix_body_sections(
    frameworks: dict[str, Any],
    resume: dict[str, Any],
    matrix: list[dict[str, Any]],
    *,
    include_filter_bar: bool,
    open_details: bool,
    section_heading_level: int = 2,
) -> str:
    idx = build_indexes(frameworks)
    method = resume["method"]
    sfia_level_names = {lvl["level"]: lvl["name"] for lvl in method["sfia_levels"]}

    h_tag = f"h{section_heading_level}"
    details_open = " open" if open_details else ""

    sfia_rows = [r for r in matrix if r["framework"] == "SFIA9"]
    ahrcf_behaviours = [r for r in matrix if r["framework"] == "AHRCF" and r["kind"] == "behaviour"]
    ahrcf_skills = [r for r in matrix if r["framework"] == "AHRCF" and r["kind"] == "skill"]
    ontology_domains = collect_ontology_domains(frameworks)

    # Methodology paragraphs & official standards strip
    method_paras = "\n".join(f"                    <p>{esc(p)}</p>" for p in method["paragraphs"])
    standards_items = "\n".join(
        f'                        <li>{ext_link_html(idx["links"][k]["url"], idx["links"][k]["label"], css_class="standards-link")}</li>'
        for k in STANDARDS_LINK_KEYS
        if k in idx["links"]
    )

    # Rating scale legend tables
    sfia_legend_rows = "\n".join(
        f'                                    <tr><th scope="row">Level {esc(l["level"])}</th>'
        f'<td>{esc(l["name"])}</td><td>{esc(l["summary"])}</td></tr>'
        for l in method["sfia_levels"]
    )
    ahrcf_legend_rows = "\n".join(
        f'                                    <tr><th scope="row">{esc(l["level"])}</th>'
        f'<td>{esc(l["summary"])}</td></tr>'
        for l in method["ahrcf_levels"]
    )
    cipd_legend_html = ""
    if method.get("cipd_levels"):
        cipd_legend_rows = "\n".join(
            f'                                    <tr><th scope="row">{esc(l["level"])}</th>'
            f'<td>{esc(l["summary"])}</td></tr>'
            for l in method["cipd_levels"]
        )
        cipd_legend_html = f"""
                    <details class="scale-disclosure"{details_open}>
                        <summary>CIPD Profession Map Impact Levels</summary>
                        <div class="table-scroll" tabindex="0" role="region" aria-label="CIPD Profession Map Impact Levels">
                            <table class="matrix-table">
                                <caption>Chartered Institute of Personnel and Development Profession Map impact levels.</caption>
                                <thead>
                                    <tr>
                                        <th scope="col">Impact Level</th>
                                        <th scope="col">Scope of Practice</th>
                                    </tr>
                                </thead>
                                <tbody>
{cipd_legend_rows}
                                </tbody>
                            </table>
                        </div>
                    </details>"""

    # Filter bar (screen web page only)
    filter_bar_html = ""
    if include_filter_bar:
        total_rows = len(matrix) + len(ontology_domains)
        filter_bar_html = f"""        <section class="alternate-bg filter-section no-print" aria-label="Filter capability matrix">
            <div class="container">
                <div class="filter-toolbar">
                    <div class="filter-controls-row">
                        <div class="filter-buttons" role="group" aria-label="Filter matrix by framework section">
                            <button type="button" class="filter-btn" data-filter="all" aria-pressed="true">All</button>
                            <button type="button" class="filter-btn" data-filter="sfia9" aria-pressed="false">SFIA 9</button>
                            <button type="button" class="filter-btn" data-filter="ahrcf-behaviours" aria-pressed="false">AHRCF Behaviours</button>
                            <button type="button" class="filter-btn" data-filter="ahrcf-skills" aria-pressed="false">AHRCF Skills</button>
                            <button type="button" class="filter-btn" data-filter="ontology" aria-pressed="false">Ontology Index</button>
                        </div>
                        <div class="search-field">
                            <label for="skills-search" class="search-label">Search skills, codes, evidence, or ontologies</label>
                            <input id="skills-search" type="search" class="search-input" placeholder="e.g. GOVN, AI governance, Lightcast ID, Glencore..." autocomplete="off">
                        </div>
                    </div>
                    <p id="skills-filter-status" class="filter-status" aria-live="polite">Showing {total_rows} rows across all sections ({len(matrix)} capability entries and {len(ontology_domains)} ontology domains).</p>
                </div>
            </div>
        </section>"""

    # Table 1: SFIA 9
    sfia_trs: list[str] = []
    for row in sfia_rows:
        sfia_meta = idx["sfia9"][row["code"]]
        level_num = str(row["level"])
        level_name = sfia_level_names.get(level_num, "")
        badge_cls = "level-badge" if int(level_num) >= 6 else "level-badge level-badge--secondary"
        onto_html = render_ontology_chips_html(row["ontology_refs"], idx)
        sfia_trs.append(
            f"""                            <tr>
                                <th scope="row">
                                    <span class="skill-code">{esc(row["code"])}</span>
                                    {ext_link_html(sfia_meta["url"], row["name"])}
                                </th>
                                <td>
                                    <span class="{badge_cls}">Level {esc(level_num)}</span>
                                    <span class="level-descriptor">{esc(level_name)}</span>
                                </td>
                                <td><p class="evidence-text">{esc(row["evidence"])}</p></td>
                                <td>
                                    <span class="role-citation">{esc(row["role"])}</span>
                                    <p class="earlier-support">{esc(row["earlier_support"])}</p>
                                </td>
                                <td>{onto_html}</td>
                            </tr>"""
        )

    # Table 2: AHRCF Core Behaviours (B1 to B10)
    beh_trs: list[str] = []
    for row in ahrcf_behaviours:
        cipd_html = render_cipd_links_html(row["cipd_refs"], idx)
        beh_trs.append(
            f"""                            <tr>
                                <th scope="row">
                                    <span class="skill-code">{esc(row["code"])}</span>
                                    {esc(row["name"])}
                                </th>
                                <td><span class="level-badge">{esc(row["level"])}</span></td>
                                <td>{cipd_html}</td>
                                <td>
                                    <p class="evidence-text">{esc(row["evidence"])}</p>
                                    <span class="role-citation">{esc(row["role"])}</span>
                                    <p class="earlier-support">{esc(row["earlier_support"])}</p>
                                </td>
                            </tr>"""
        )

    # Table 3: AHRCF Capabilities, Skills and Knowledge Areas (S01 to S28)
    skill_trs: list[str] = []
    for row in ahrcf_skills:
        badge_cls = "level-badge" if row["level"] == "Expert" else "level-badge level-badge--secondary"
        cipd_html = render_cipd_links_html(row["cipd_refs"], idx)
        onto_html = render_ontology_chips_html(row["ontology_refs"], idx)
        skill_trs.append(
            f"""                            <tr>
                                <th scope="row">
                                    <span class="skill-code">{esc(row["code"])}</span>
                                    {esc(row["name"])}
                                    <span class="capability-area-tag">{esc(row["capability_area"])}</span>
                                </th>
                                <td><span class="{badge_cls}">{esc(row["level"])}</span></td>
                                <td>{cipd_html}</td>
                                <td>
                                    <p class="evidence-text">{esc(row["evidence"])}</p>
                                    <span class="role-citation">{esc(row["role"])}</span>
                                    <p class="earlier-support">{esc(row["earlier_support"])}</p>
                                </td>
                                <td>{onto_html}</td>
                            </tr>"""
        )

    # Table 4: Open Skills Ontology Index
    onto_trs: list[str] = []
    for domain, groups in ontology_domains:
        lc_items = "".join(
            f'<li>{ext_link_html(o["url"], o["name"])} <code class="ontology-id">{esc(o["id"])}</code></li>'
            for o in groups["lightcast"]
        )
        esco_items = "".join(
            f'<li>{ext_link_html(esco_portal_url(o["uri"]), o["label"])} '
            f'<code class="ontology-id">{esc(o["uri"])}</code></li>'
            for o in groups["esco"]
        )
        onet_items = "".join(
            f'<li><code class="ontology-id">{esc(o["code"])}</code> '
            f'{ext_link_html(o["url"], o["name"])} ({esc(o["category"])})</li>'
            for o in groups["onet"]
        )
        lc_cell = f'<ul class="ontology-index-list">{lc_items}</ul>' if lc_items else '<span class="earlier-support">Cross-referenced via adjacent domains</span>'
        esco_cell = f'<ul class="ontology-index-list">{esco_items}</ul>' if esco_items else '<span class="earlier-support">Cross-referenced via adjacent domains</span>'
        onet_cell = f'<ul class="ontology-index-list">{onet_items}</ul>' if onet_items else '<span class="earlier-support">Cross-referenced via adjacent domains</span>'
        onto_trs.append(
            f"""                            <tr>
                                <th scope="row">{esc(domain)}</th>
                                <td>{lc_cell}</td>
                                <td>{esco_cell}</td>
                                <td>{onet_cell}</td>
                            </tr>"""
        )

    # Glossary Table
    glossary_trs = "\n".join(
        f'                            <tr><th scope="row">{esc(entry["term"])}</th><td>{esc(entry["meaning"])}</td></tr>'
        for entry in resume["glossary"]
    )

    return f"""        <section class="section-padding resume-section" aria-labelledby="methodology-heading">
            <div class="container">
                <div class="resume-prose">
                    <{h_tag} id="methodology-heading">Methodology and Rating Scales</{h_tag}>
{method_paras}
                </div>
                <ul class="standards-links" aria-label="Published reference standards">
{standards_items}
                </ul>
                <div class="scale-disclosures">
                    <details class="scale-disclosure"{details_open}>
                        <summary>SFIA 9 Levels of Responsibility (Levels 1 to 7)</summary>
                        <div class="table-scroll" tabindex="0" role="region" aria-label="SFIA 9 Levels of Responsibility">
                            <table class="matrix-table">
                                <caption>SFIA 9 generic levels of responsibility from Level 1 (Follow) to Level 7 (Set Strategy, Inspire, Mobilise).</caption>
                                <thead>
                                    <tr>
                                        <th scope="col">Level</th>
                                        <th scope="col">Descriptor</th>
                                        <th scope="col">Scope of Responsibility</th>
                                    </tr>
                                </thead>
                                <tbody>
{sfia_legend_rows}
                                </tbody>
                            </table>
                        </div>
                    </details>

                    <details class="scale-disclosure"{details_open}>
                        <summary>AHRCF Individual Capability Levels</summary>
                        <div class="table-scroll" tabindex="0" role="region" aria-label="AHRCF Individual Capability Levels">
                            <table class="matrix-table">
                                <caption>Australian HR Capability Framework individual proficiency levels from the AHRI Capability Analysis tool.</caption>
                                <thead>
                                    <tr>
                                        <th scope="col">Level</th>
                                        <th scope="col">Benchmark Description</th>
                                    </tr>
                                </thead>
                                <tbody>
{ahrcf_legend_rows}
                                </tbody>
                            </table>
                        </div>
                    </details>{cipd_legend_html}
                </div>
            </div>
        </section>

{filter_bar_html}

        <section class="section-padding resume-section" data-matrix-section="sfia9" aria-labelledby="sfia9-heading">
            <div class="container">
                <{h_tag} id="sfia9-heading">SFIA 9 Digital, Architecture and Governance Skills</{h_tag}>
                <div class="table-scroll" tabindex="0" role="region" aria-label="SFIA 9 Digital, Architecture and Governance Skills table">
                    <table class="matrix-table">
                        <caption>SFIA 9 skills ({len(sfia_rows)} entries) aligned to verified executive roles, personal engineering practice, and open skills ontologies.</caption>
                        <thead>
                            <tr>
                                <th scope="col">Code &amp; Skill</th>
                                <th scope="col">Level</th>
                                <th scope="col">Evidence</th>
                                <th scope="col">Role, Education &amp; Earlier Support</th>
                                <th scope="col">Open Ontology Links</th>
                            </tr>
                        </thead>
                        <tbody>
{chr(10).join(sfia_trs)}
                        </tbody>
                    </table>
                </div>
            </div>
        </section>

        <section class="section-padding alternate-bg resume-section" data-matrix-section="ahrcf-behaviours" aria-labelledby="ahrcf-behaviours-heading">
            <div class="container">
                <{h_tag} id="ahrcf-behaviours-heading">AHRCF Core Behaviours (B1 to B10)</{h_tag}>
                <div class="table-scroll" tabindex="0" role="region" aria-label="AHRCF Core Behaviours table">
                    <table class="matrix-table">
                        <caption>Australian HR Capability Framework Core Behaviours ({len(ahrcf_behaviours)} entries), matched and levelled by custom algorithmic capability-assessment software across documented career evidence and monitored work, with CIPD Profession Map area crosswalk.</caption>
                        <thead>
                            <tr>
                                <th scope="col">Behaviour</th>
                                <th scope="col">Level</th>
                                <th scope="col">CIPD Crosswalk</th>
                                <th scope="col">Evidence &amp; Role</th>
                            </tr>
                        </thead>
                        <tbody>
{chr(10).join(beh_trs)}
                        </tbody>
                    </table>
                </div>
            </div>
        </section>

        <section class="section-padding resume-section" data-matrix-section="ahrcf-skills" aria-labelledby="ahrcf-skills-heading">
            <div class="container">
                <{h_tag} id="ahrcf-skills-heading">AHRCF Capabilities, Skills and Knowledge Areas (S01 to S28)</{h_tag}>
                <div class="table-scroll" tabindex="0" role="region" aria-label="AHRCF Capabilities, Skills and Knowledge Areas table">
                    <table class="matrix-table">
                        <caption>Australian HR Capability Framework Capabilities, Skills and Knowledge Areas ({len(ahrcf_skills)} entries) with CIPD crosswalk and open ontology links.</caption>
                        <thead>
                            <tr>
                                <th scope="col">Capability &amp; Skill</th>
                                <th scope="col">Level</th>
                                <th scope="col">CIPD Crosswalk</th>
                                <th scope="col">Evidence &amp; Role</th>
                                <th scope="col">Open Ontology Links</th>
                            </tr>
                        </thead>
                        <tbody>
{chr(10).join(skill_trs)}
                        </tbody>
                    </table>
                </div>
            </div>
        </section>

        <section class="section-padding alternate-bg resume-section" data-matrix-section="ontology" aria-labelledby="ontology-heading">
            <div class="container">
                <{h_tag} id="ontology-heading">Open Skills Ontology Index</{h_tag}>
                <div class="table-scroll" tabindex="0" role="region" aria-label="Open Skills Ontology Index table">
                    <table class="matrix-table">
                        <caption>Consolidated open skills ontology index listing all verified Lightcast Open Skills IDs, ESCO URIs, and O*NET codes grouped by capability domain.</caption>
                        <thead>
                            <tr>
                                <th scope="col">Capability Domain</th>
                                <th scope="col">Lightcast Open Skills</th>
                                <th scope="col">ESCO Classification</th>
                                <th scope="col">O*NET Reference</th>
                            </tr>
                        </thead>
                        <tbody>
{chr(10).join(onto_trs)}
                        </tbody>
                    </table>
                </div>
            </div>
        </section>

        <section class="section-padding resume-section" aria-labelledby="glossary-heading">
            <div class="container">
                <{h_tag} id="glossary-heading">Glossary</{h_tag}>
                <div class="table-scroll" tabindex="0" role="region" aria-label="Glossary of terms and acronyms">
                    <table class="matrix-table">
                        <caption>Acronyms and technical terms referenced across the Executive Resume and Global Skills Matrix.</caption>
                        <thead>
                            <tr>
                                <th scope="col">Term</th>
                                <th scope="col">Meaning</th>
                            </tr>
                        </thead>
                        <tbody>
{glossary_trs}
                        </tbody>
                    </table>
                </div>
            </div>
        </section>"""


def render_skills_matrix_html(
    frameworks: dict[str, Any],
    resume: dict[str, Any],
    matrix: list[dict[str, Any]],
    theme_script_inner: str,
) -> str:
    full_name = f'{resume["name"]}, {resume["postnominals"]}'
    sfia_count = sum(1 for r in matrix if r["framework"] == "SFIA9")
    beh_count = sum(1 for r in matrix if r["framework"] == "AHRCF" and r["kind"] == "behaviour")
    skill_count = sum(1 for r in matrix if r["framework"] == "AHRCF" and r["kind"] == "skill")

    head = render_head(
        title="Global Skills Matrix | Simon Ives",
        description=(
            f"Global Skills Matrix for Simon Ives (FCPHR, MBA): {len(matrix)} evidence-backed entries "
            f"across SFIA 9 ({sfia_count}), AHRCF Behaviours ({beh_count}), AHRCF Skills ({skill_count}), "
            "CIPD Profession Map, Lightcast Open Skills, ESCO, and O*NET."
        ),
        canonical_url="https://simonives.com/resume/skills-matrix.html",
        theme_script_inner=theme_script_inner,
        resume=resume,
    )

    print_header = render_print_header_html(
        resume,
        heading_text=f"Global Skills Matrix: {full_name}",
        subtitle_text=resume["title"],
        use_h1=False,
        extra_class="print-only",
    )

    body_sections = render_skills_matrix_body_sections(
        frameworks,
        resume,
        matrix,
        include_filter_bar=True,
        open_details=False,
        section_heading_level=2,
    )

    hero_lead = resume["method"].get("hero_lead") or (
        f'Evidence-backed capability register for {full_name} ({resume["title"]}), mapping {len(matrix)} entries '
        f"across SFIA 9 ({sfia_count} skills), the Australian HR Capability Framework ({beh_count} behaviours and "
        f"{skill_count} skills), the CIPD Profession Map, Lightcast Open Skills, ESCO, and O*NET."
    )

    return f"""{head}
<body>

{render_site_header()}

    <main id="main-content">
        <section class="hero on-midnight resume-hero">
            <span class="phi-watermark" aria-hidden="true">\u03a6</span>
            <div class="container hero-content">
                <span class="eyebrow">Global Skills Matrix</span>
                <h1>Global Skills Matrix</h1>
                <p class="lead">
                    {esc(hero_lead)}
                </p>
                <div class="resume-action-bar" role="group" aria-label="Skills matrix navigation and downloads">
                    <a href="/resume/" class="btn-filled">\u2190 Back to Executive Resume</a>
                    <a href="simon-ives-skills-matrix.pdf" class="btn-outlined" download>Skills Matrix (PDF)</a>
                    <a href="simon-ives-skills-matrix.md" class="btn-outlined" download>Skills Matrix (Markdown)</a>
                    <a href="simon-ives-skills-matrix.jsonld" class="btn-outlined" download>Database (JSON-LD)</a>
                    <a href="simon-ives-skills-matrix.ndjson" class="btn-outlined" download>Database (NDJSON)</a>
                    <a href="simon-ives-resume-and-skills.pdf" class="btn-outlined" download>Combined Pack (PDF)</a>
                </div>
            </div>
        </section>

        <div class="container">
{print_header}
        </div>

{body_sections}
    </main>

{render_site_footer(extra_scripts='\n    <script defer src="skills-filter.js"></script>')}"""


def render_print_doc_shell(
    title: str,
    body_html: str,
    *,
    body_class: str = "print-doc",
    updated_display: str = "",
) -> str:
    date_override = ""
    if updated_display:
        safe_date = updated_display.replace('"', "")
        date_override = f"""    <style>
        @page {{ @bottom-left {{ content: "simonives.com/resume/  \\00b7  Updated {safe_date}"; }} }}
        @page matrix-standalone {{ @bottom-left {{ content: "simonives.com/resume/skills-matrix.html  \\00b7  Updated {safe_date}"; }} }}
        @page combined-resume {{ @bottom-left {{ content: "simonives.com/resume/  \\00b7  Executive Capability Pack  \\00b7  {safe_date}"; }} }}
        @page combined-matrix {{ @bottom-left {{ content: "simonives.com/resume/skills-matrix.html  \\00b7  Executive Capability Pack  \\00b7  {safe_date}"; }} }}
    </style>"""
    return f"""<!DOCTYPE html>
<html lang="en-AU">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="robots" content="noindex, nofollow">
    <title>{esc(title)}</title>
    <link rel="stylesheet" href="../../../../fonts.css">
    <link rel="stylesheet" href="../../../../scripts/resume-print.css">
{date_override}
</head>
<body class="{esc(body_class)}">
    <main id="main-content">
{body_html}
    </main>
</body>
</html>
"""


def render_pdf_masthead_html(
    resume: dict[str, Any],
    *,
    eyebrow: str,
    heading: str,
    subtitle: str,
    lead: str = "",
) -> str:
    links_html = '<span class="pdf-meta-sep" aria-hidden="true">\u00b7</span>'.join(
        ext_link_html(item["url"], item["label"]) for item in resume["public_links"]
    )
    updated = format_au_date(resume["last_updated"])
    lead_html = f'\n                <p class="pdf-masthead-lead">{esc(lead)}</p>' if lead else ""
    return f"""        <header class="pdf-masthead">
            <span class="pdf-phi-watermark" aria-hidden="true">\u03a6</span>
            <div class="pdf-masthead-inner">
                <span class="pdf-eyebrow">{esc(eyebrow)}</span>
                <h1>{esc(heading)}</h1>
                <p class="pdf-masthead-subtitle">{esc(subtitle)}</p>{lead_html}
                <p class="pdf-masthead-meta">
                    <span>{esc(resume["location"])}</span>
                    <span class="pdf-meta-sep" aria-hidden="true">\u00b7</span>
                    {links_html}
                    <span class="pdf-meta-sep" aria-hidden="true">\u00b7</span>
                    <span>Updated <time datetime="{esc(resume["last_updated"])}">{esc(updated)}</time></span>
                </p>
            </div>
        </header>"""


def render_pdf_cover_html(resume: dict[str, Any], matrix: list[dict[str, Any]]) -> str:
    full_name = f'{resume["name"]}, {resume["postnominals"]}'
    updated = format_au_date(resume["last_updated"])
    sfia_count = sum(1 for r in matrix if r["framework"] == "SFIA9")
    beh_count = sum(1 for r in matrix if r["framework"] == "AHRCF" and r["kind"] == "behaviour")
    skill_count = sum(1 for r in matrix if r["framework"] == "AHRCF" and r["kind"] == "skill")
    links_html = '<span class="pdf-meta-sep" aria-hidden="true">\u00b7</span>'.join(
        ext_link_html(item["url"], item["label"]) for item in resume["public_links"]
    )
    return f"""        <section class="pack-cover-zone" aria-label="Document cover">
            <div class="pdf-cover">
                <span class="pdf-cover-watermark" aria-hidden="true">\u03a6</span>
                <div class="pdf-cover-top">
                    <div class="pdf-cover-brand">
                        <span class="pdf-cover-brand-name">Simon Ives <span class="phi">\u03a6</span></span>
                        <span class="pdf-cover-date">{esc(updated)}</span>
                    </div>
                    <span class="pdf-cover-eyebrow">Executive Capability Pack</span>
                    <h1>{esc(full_name)}</h1>
                    <p class="pdf-cover-role">{esc(resume["title"])}<br>{esc(resume["location"])}</p>
                    <div class="pdf-cover-rule" aria-hidden="true"></div>
                    <p class="pdf-cover-summary">
                        Complete Executive Resume and Global Skills Matrix combining twenty years of leadership across global mining, public health, local government, and vocational education with {len(matrix)} evidence-backed capability entries mapped across SFIA 9, AHRCF, the CIPD Profession Map, Lightcast Open Skills, ESCO, and O*NET.
                    </p>
                    <nav class="pdf-cover-toc" aria-label="Pack contents">
                        <span class="pdf-cover-toc-label">Contents</span>
                        <ul class="pdf-cover-toc-list">
                            <li>
                                <a href="#pack-part-1">Part 1: Executive Resume (A4 Portrait)</a>
                                <span class="pdf-cover-toc-desc">Executive Profile, Career History across BHP, Townsville City Council, Glencore, Queensland Health, Coforma, The Spectrum Organization, and isaSKILLS, Governance and Advisory Boards, Education and Accredited Qualifications, and Languages.</span>
                            </li>
                            <li>
                                <a href="#pack-part-2">Part 2: Global Skills Matrix (A4 Landscape)</a>
                                <span class="pdf-cover-toc-desc">Algorithmic Assessment Methodology, SFIA 9 ({sfia_count} skills), AHRCF Core Behaviours ({beh_count}) and Skills ({skill_count}) with CIPD Profession Map crosswalk, Open Skills Ontology Index (Lightcast, ESCO, O*NET), and Glossary.</span>
                            </li>
                        </ul>
                    </nav>
                </div>
                <div class="pdf-cover-footer">
                    <p class="pdf-cover-links">{links_html}</p>
                    <p class="pdf-cover-note">Canonical editions: https://simonives.com/resume/ and https://simonives.com/resume/skills-matrix.html</p>
                </div>
            </div>
        </section>"""


def render_resume_print_html(frameworks: dict[str, Any], resume: dict[str, Any]) -> str:
    idx = build_indexes(frameworks)
    full_name = f'{resume["name"]}, {resume["postnominals"]}'
    updated = format_au_date(resume["last_updated"])
    masthead = render_pdf_masthead_html(
        resume,
        eyebrow="Executive Resume",
        heading=full_name,
        subtitle=resume["title"],
    )
    sections = render_resume_body_sections(resume, idx, logo_prefix="../../../../resume/")
    return render_print_doc_shell(
        f"Executive Resume | {full_name}",
        f"{masthead}\n{sections}",
        body_class="print-doc doc-resume",
        updated_display=updated,
    )


def render_skills_matrix_print_html(
    frameworks: dict[str, Any],
    resume: dict[str, Any],
    matrix: list[dict[str, Any]],
) -> str:
    full_name = f'{resume["name"]}, {resume["postnominals"]}'
    updated = format_au_date(resume["last_updated"])
    masthead = render_pdf_masthead_html(
        resume,
        eyebrow="Global Skills Matrix",
        heading=f"Global Skills Matrix: {full_name}",
        subtitle=resume["title"],
        lead=resume["method"].get("hero_lead", ""),
    )
    sections = render_skills_matrix_body_sections(
        frameworks,
        resume,
        matrix,
        include_filter_bar=False,
        open_details=True,
        section_heading_level=2,
    )
    return render_print_doc_shell(
        f"Global Skills Matrix | {full_name}",
        f"{masthead}\n{sections}",
        body_class="print-doc doc-matrix",
        updated_display=updated,
    )


def render_combined_print_html(
    frameworks: dict[str, Any],
    resume: dict[str, Any],
    matrix: list[dict[str, Any]],
) -> str:
    idx = build_indexes(frameworks)
    full_name = f'{resume["name"]}, {resume["postnominals"]}'
    updated = format_au_date(resume["last_updated"])
    cover = render_pdf_cover_html(resume, matrix)
    resume_sections = render_resume_body_sections(resume, idx, logo_prefix="../../../../resume/")
    matrix_sections = render_skills_matrix_body_sections(
        frameworks,
        resume,
        matrix,
        include_filter_bar=False,
        open_details=True,
        section_heading_level=3,
    )
    part1_html = f"""        <div class="pack-resume-zone">
            <div class="pdf-part-banner" id="pack-part-1">
                <span class="pdf-phi-watermark" aria-hidden="true">\u03a6</span>
                <div class="pdf-masthead-inner">
                    <span class="pdf-eyebrow">Part 1 of 2</span>
                    <h2>Executive Resume</h2>
                    <p class="pdf-masthead-meta">{esc(full_name)} \u00b7 {esc(resume["title"])}</p>
                </div>
            </div>
{resume_sections}
        </div>"""
    part2_html = f"""        <div class="pack-matrix-zone">
            <div class="pdf-part-banner" id="pack-part-2">
                <span class="pdf-phi-watermark" aria-hidden="true">\u03a6</span>
                <div class="pdf-masthead-inner">
                    <span class="pdf-eyebrow">Part 2 of 2</span>
                    <h2>Global Skills Matrix</h2>
                    <p class="pdf-masthead-lead">{esc(resume["method"].get("hero_lead", ""))}</p>
                </div>
            </div>
{matrix_sections}
        </div>"""
    return render_print_doc_shell(
        f"Executive Capability Pack | {full_name}",
        f"{cover}\n{part1_html}\n{part2_html}",
        body_class="print-doc doc-combined",
        updated_display=updated,
    )


def render_resume_markdown(frameworks: dict[str, Any], resume: dict[str, Any]) -> str:
    idx = build_indexes(frameworks)
    links = idx["links"]
    full_name = f'{resume["name"]}, {resume["postnominals"]}'
    public_links_md = " | ".join(f'[{item["label"]}]({item["url"]})' for item in resume["public_links"])
    eng_md = resume["engineering_note"].replace(
        "github.com/simonives", "[github.com/simonives](https://github.com/simonives)"
    )

    lines: list[str] = [
        "---",
        f'title: "Executive Resume: {full_name}"',
        f'role: "{resume["title"]}"',
        f'location: "{resume["location"]}"',
        'canonical_url: "https://simonives.com/resume/"',
        'skills_matrix_url: "https://simonives.com/resume/skills-matrix.html"',
        f'last_updated: "{resume["last_updated"]}"',
        "---",
        "",
        f"# {full_name}",
        "",
        f'**{resume["title"]}**  ',
        f'{resume["location"]}  ',
        public_links_md,
        "",
        "Companion capability register: [Global Skills Matrix](https://simonives.com/resume/skills-matrix.html) ([Markdown](simon-ives-skills-matrix.md))",
        "",
        "## Executive Profile",
        "",
    ]

    for para in resume["profile"]:
        lines.append(para)
        lines.append("")

    lines.append(f"> **Personal Engineering Practice:** {eng_md}")
    lines.append("")
    lines.append("## Career History")
    lines.append("")

    for role in resume["roles"]:
        lkey = role.get("link_key", "")
        employer_md = f'[{role["employer"]}]({links[lkey]["url"]})' if lkey and lkey in links else role["employer"]
        lines.append(f'### {employer_md} ({role["dates"]})')
        lines.append("")
        if role.get("subroles"):
            for sub in role["subroles"]:
                rep_lvl = sub.get("reporting_level", "")
                lvl_md = f" [{rep_lvl}]" if rep_lvl else ""
                lines.append(f'#### {sub["title"]} ({sub["dates"]}){lvl_md}')
                lines.append("")
                lines.append(sub["summary"])
                lines.append("")
                for acc in sub["accountabilities"]:
                    lines.append(f"- {acc}")
                lines.append("")
        else:
            pos_levels = role.get("position_levels", [])
            for p_idx, pos in enumerate(role["positions"]):
                rep_lvl = pos_levels[p_idx] if p_idx < len(pos_levels) else ""
                lvl_md = f" [{rep_lvl}]" if rep_lvl else ""
                lines.append(f"- **{pos}**{lvl_md}")
            lines.append("")
            for acc in role["accountabilities"]:
                lines.append(f"- {acc}")
            lines.append("")

    lines.append("### Earlier Career (2004 to 2009)")
    lines.append("")
    lines.append(resume["earlier_career"])
    lines.append("")

    lines.append("## Governance, Advisory and Board Roles")
    lines.append("")
    lines.append("| Role | Organisation | Status | Dates |")
    lines.append("| --- | --- | --- | --- |")
    for item in resume["advisory"]:
        lkey = item.get("link_key", "")
        org_md = f'[{item["organisation"]}]({links[lkey]["url"]})' if lkey and lkey in links else item["organisation"]
        lines.append(
            f'| {md_cell(item["role"])} | {md_cell(org_md)} | {md_cell(item["status"])} | {md_cell(item["dates"])} |'
        )
    lines.append("")

    lines.append("## Education, Designations and Certifications")
    lines.append("")
    for group in resume["education"]:
        lines.append(f'### {group["heading"]}')
        lines.append("")
        for item in group["items"]:
            prov_md = render_provider_md(item, links)
            lines.append(f'- **{item["title"]}**, {prov_md} ({item["year"]})')
            note_md = render_edu_note_md(item, links)
            if note_md:
                lines.append(f"  - *{note_md}*")
        lines.append("")

    lines.append("### Languages")
    lines.append("")
    lines.append(", ".join(resume["languages"]))
    lines.append("")

    return "\n".join(lines)


def format_ontology_refs_md(ontology_refs: dict[str, list[str]], idx: dict[str, dict[str, Any]]) -> str:
    parts: list[str] = []
    lc_ids = ontology_refs.get("lightcast", [])
    if lc_ids:
        lc_md = ", ".join(
            f'[{idx["lightcast"][lid]["name"]} (`{lid}`)]({idx["lightcast"][lid]["url"]})'
            for lid in lc_ids
        )
        parts.append(f"**Lightcast:** {lc_md}")
    esco_uris = ontology_refs.get("esco", [])
    if esco_uris:
        esco_md = ", ".join(
            f'[{idx["esco"][uri]["label"]}]({esco_portal_url(uri)}) (`{uri}`)'
            for uri in esco_uris
        )
        parts.append(f"**ESCO:** {esco_md}")
    onet_codes = ontology_refs.get("onet", [])
    if onet_codes:
        onet_md = ", ".join(
            f'[`{code}` {idx["onet"][code]["name"]}]({idx["onet"][code]["url"]})'
            for code in onet_codes
        )
        parts.append(f"**O*NET:** {onet_md}")
    return "; ".join(parts)


def format_cipd_refs_md(cipd_refs: list[str], idx: dict[str, dict[str, Any]]) -> str:
    return "; ".join(
        f'[{idx["cipd"][cid]["area"]}]({idx["cipd"][cid]["url"]}) ({idx["cipd"][cid]["category"]})'
        for cid in cipd_refs
    )


def render_skills_matrix_markdown(
    frameworks: dict[str, Any],
    resume: dict[str, Any],
    matrix: list[dict[str, Any]],
) -> str:
    idx = build_indexes(frameworks)
    method = resume["method"]
    full_name = f'{resume["name"]}, {resume["postnominals"]}'
    sfia_level_names = {lvl["level"]: lvl["name"] for lvl in method["sfia_levels"]}

    sfia_rows = [r for r in matrix if r["framework"] == "SFIA9"]
    ahrcf_behaviours = [r for r in matrix if r["framework"] == "AHRCF" and r["kind"] == "behaviour"]
    ahrcf_skills = [r for r in matrix if r["framework"] == "AHRCF" and r["kind"] == "skill"]
    ontology_domains = collect_ontology_domains(frameworks)

    lines: list[str] = [
        "---",
        f'title: "Global Skills Matrix: {full_name}"',
        f'role: "{resume["title"]}"',
        'canonical_url: "https://simonives.com/resume/skills-matrix.html"',
        'resume_url: "https://simonives.com/resume/"',
        f'last_updated: "{resume["last_updated"]}"',
        f"total_entries: {len(matrix)}",
        "frameworks:",
        '  - "SFIA 9"',
        '  - "AHRCF"',
        '  - "CIPD Profession Map"',
        '  - "Lightcast Open Skills"',
        '  - "ESCO"',
        '  - "O*NET"',
        "---",
        "",
        f"# Global Skills Matrix: {full_name}",
        "",
        f'**{resume["title"]}**  ',
        "Companion resume: [Executive Resume](https://simonives.com/resume/) ([Markdown](simon-ives-resume.md))  ",
        "NoSQL database editions: [JSON-LD Graph](simon-ives-skills-matrix.jsonld) | [NDJSON Stream](simon-ives-skills-matrix.ndjson)",
        "",
        *(
            [method["hero_lead"], ""]
            if method.get("hero_lead")
            else []
        ),
        "## Methodology and Rating Scales",
        "",
    ]

    for para in method["paragraphs"]:
        lines.append(para)
        lines.append("")

    lines.append("### Published Reference Standards")
    lines.append("")
    for key in STANDARDS_LINK_KEYS:
        if key in idx["links"]:
            link = idx["links"][key]
            lines.append(f'- [{link["label"]}]({link["url"]})')
    lines.append("")

    lines.append("### SFIA 9 Levels of Responsibility (Levels 1 to 7)")
    lines.append("")
    lines.append("| Level | Descriptor | Scope of Responsibility |")
    lines.append("| --- | --- | --- |")
    for lvl in method["sfia_levels"]:
        lines.append(f'| Level {md_cell(lvl["level"])} | {md_cell(lvl["name"])} | {md_cell(lvl["summary"])} |')
    lines.append("")

    lines.append("### AHRCF Individual Capability Levels")
    lines.append("")
    lines.append("| Level | Benchmark Description |")
    lines.append("| --- | --- |")
    for lvl in method["ahrcf_levels"]:
        lines.append(f'| {md_cell(lvl["level"])} | {md_cell(lvl["summary"])} |')
    lines.append("")

    if method.get("cipd_levels"):
        lines.append("### CIPD Profession Map Impact Levels")
        lines.append("")
        lines.append("| Impact Level | Scope of Practice |")
        lines.append("| --- | --- |")
        for lvl in method["cipd_levels"]:
            lines.append(f'| {md_cell(lvl["level"])} | {md_cell(lvl["summary"])} |')
        lines.append("")

    lines.append("## SFIA 9 Digital, Architecture and Governance Skills")
    lines.append("")
    lines.append("| Code & Skill | Level | Evidence | Role, Education & Earlier Support | Open Ontology Links |")
    lines.append("| --- | --- | --- | --- | --- |")
    for row in sfia_rows:
        sfia_meta = idx["sfia9"][row["code"]]
        lvl_num = str(row["level"])
        lvl_name = sfia_level_names.get(lvl_num, "")
        code_skill = f'`{row["code"]}` [{row["name"]}]({sfia_meta["url"]})'
        role_support = f'**{row["role"]}**. {row["earlier_support"]}'
        onto_md = format_ontology_refs_md(row["ontology_refs"], idx)
        lines.append(
            f"| {md_cell(code_skill)} | Level {md_cell(lvl_num)} ({md_cell(lvl_name)}) "
            f'| {md_cell(row["evidence"])} | {md_cell(role_support)} | {md_cell(onto_md)} |'
        )
    lines.append("")

    lines.append("## AHRCF Core Behaviours (B1 to B10)")
    lines.append("")
    lines.append("| Behaviour | Level | CIPD Crosswalk | Evidence & Role |")
    lines.append("| --- | --- | --- | --- |")
    for row in ahrcf_behaviours:
        beh_label = f'`{row["code"]}` {row["name"]}'
        cipd_md = format_cipd_refs_md(row["cipd_refs"], idx)
        ev_role = f'{row["evidence"]} **{row["role"]}**. {row["earlier_support"]}'
        lines.append(
            f'| {md_cell(beh_label)} | {md_cell(row["level"])} | {md_cell(cipd_md)} | {md_cell(ev_role)} |'
        )
    lines.append("")

    lines.append("## AHRCF Capabilities, Skills and Knowledge Areas (S01 to S28)")
    lines.append("")
    lines.append("| Capability & Skill | Level | CIPD Crosswalk | Evidence & Role | Open Ontology Links |")
    lines.append("| --- | --- | --- | --- | --- |")
    for row in ahrcf_skills:
        cap_skill = f'`{row["code"]}` {row["name"]} ({row["capability_area"]})'
        cipd_md = format_cipd_refs_md(row["cipd_refs"], idx)
        ev_role = f'{row["evidence"]} **{row["role"]}**. {row["earlier_support"]}'
        onto_md = format_ontology_refs_md(row["ontology_refs"], idx)
        lines.append(
            f'| {md_cell(cap_skill)} | {md_cell(row["level"])} | {md_cell(cipd_md)} '
            f"| {md_cell(ev_role)} | {md_cell(onto_md)} |"
        )
    lines.append("")

    lines.append("## Open Skills Ontology Index")
    lines.append("")
    lines.append("| Capability Domain | Lightcast Open Skills | ESCO Classification | O*NET Reference |")
    lines.append("| --- | --- | --- | --- |")
    for domain, groups in ontology_domains:
        lc_md = "; ".join(
            f'[{o["name"]}]({o["url"]}) (`{o["id"]}`)' for o in groups["lightcast"]
        ) or "Cross-referenced via adjacent domains"
        esco_md = "; ".join(
            f'[{o["label"]}]({esco_portal_url(o["uri"])}) (`{o["uri"]}`)' for o in groups["esco"]
        ) or "Cross-referenced via adjacent domains"
        onet_md = "; ".join(
            f'[`{o["code"]}` {o["name"]}]({o["url"]}) ({o["category"]})' for o in groups["onet"]
        ) or "Cross-referenced via adjacent domains"
        lines.append(
            f"| {md_cell(domain)} | {md_cell(lc_md)} | {md_cell(esco_md)} | {md_cell(onet_md)} |"
        )
    lines.append("")

    lines.append("## Glossary")
    lines.append("")
    lines.append("| Term | Meaning |")
    lines.append("| --- | --- |")
    for entry in resume["glossary"]:
        lines.append(f'| {md_cell(entry["term"])} | {md_cell(entry["meaning"])} |')
    lines.append("")

    return "\n".join(lines)


def slugify_id(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or "item"


def build_denormalised_db_model(
    frameworks: dict[str, Any],
    resume: dict[str, Any],
    matrix: list[dict[str, Any]],
) -> dict[str, Any]:
    idx = build_indexes(frameworks)
    links = idx["links"]
    method = resume["method"]
    sfia_level_names = {lvl["level"]: lvl["name"] for lvl in method["sfia_levels"]}
    base_jsonld_url = "https://simonives.com/resume/simon-ives-skills-matrix.jsonld"
    base_ndjson_url = "https://simonives.com/resume/simon-ives-skills-matrix.ndjson"

    standards = [
        {"key": k, "label": links[k]["label"], "url": links[k]["url"]}
        for k in STANDARDS_LINK_KEYS
        if k in links
    ]

    roles_out: list[dict[str, Any]] = []
    for pos_idx, role in enumerate(resume["roles"], 1):
        lkey = role.get("link_key", "")
        role_id = f"role-{slugify_id(role['employer'])}"
        pos_levels = role.get("position_levels", [])
        positions_structured = [
            {
                "title": pos,
                "reportingLevel": pos_levels[i] if i < len(pos_levels) else "",
            }
            for i, pos in enumerate(role.get("positions", []))
        ]
        roles_out.append(
            {
                "@id": f"{base_jsonld_url}#{role_id}",
                "@type": "OrganizationRole",
                "id": role_id,
                "order": pos_idx,
                "employer": role["employer"],
                "employerUrl": links[lkey]["url"] if lkey and lkey in links else "",
                "dates": role["dates"],
                "subroles": role.get("subroles", []),
                "positions": role.get("positions", []),
                "positionsWithLevels": positions_structured,
                "accountabilities": role.get("accountabilities", []),
            }
        )

    advisory_out: list[dict[str, Any]] = []
    for adv_idx, item in enumerate(resume["advisory"], 1):
        lkey = item.get("link_key", "")
        adv_id = f"advisory-{adv_idx:02d}"
        advisory_out.append(
            {
                "@id": f"{base_jsonld_url}#{adv_id}",
                "@type": "Role",
                "id": adv_id,
                "order": adv_idx,
                "role": item["role"],
                "organisation": item["organisation"],
                "organisationUrl": links[lkey]["url"] if lkey and lkey in links else "",
                "status": item["status"],
                "dates": item["dates"],
            }
        )

    qualifications_out: list[dict[str, Any]] = []
    qual_order = 0
    for group in resume["education"]:
        for item in group["items"]:
            qual_order += 1
            qual_id = f"qual-{qual_order:02d}"
            lkey = item.get("link_key", "")
            provider_links = [
                {"key": pk, "label": links[pk]["label"], "url": links[pk]["url"]}
                for pk in item.get("provider_links", [])
                if pk in links
            ]
            qualifications_out.append(
                {
                    "@id": f"{base_jsonld_url}#{qual_id}",
                    "@type": "EducationalOccupationalCredential",
                    "id": qual_id,
                    "order": qual_order,
                    "group": group["heading"],
                    "title": item["title"],
                    "provider": item["provider"],
                    "providerUrl": links[lkey]["url"] if lkey and lkey in links else "",
                    "year": item["year"],
                    "note": item.get("note", ""),
                    "providerLinks": provider_links,
                }
            )

    capabilities_out: list[dict[str, Any]] = []
    for cap_idx, row in enumerate(matrix, 1):
        fw = row["framework"]
        code = row["code"]
        cap_id = f"{fw.lower()}-{code}"
        level_str = str(row["level"])
        sfia_meta = idx["sfia9"].get(code) if fw == "SFIA9" else None

        cipd_resolved = [
            {
                "id": cid,
                "area": idx["cipd"][cid]["area"],
                "category": idx["cipd"][cid]["category"],
                "url": idx["cipd"][cid]["url"],
            }
            for cid in row.get("cipd_refs", [])
            if cid in idx["cipd"]
        ]

        ont_refs = row.get("ontology_refs", {})
        lc_resolved = [
            {
                "id": lid,
                "name": idx["lightcast"][lid]["name"],
                "domain": idx["lightcast"][lid]["domain"],
                "url": idx["lightcast"][lid]["url"],
            }
            for lid in ont_refs.get("lightcast", [])
            if lid in idx["lightcast"]
        ]
        esco_resolved = [
            {
                "uri": uri,
                "label": idx["esco"][uri]["label"],
                "domain": idx["esco"][uri]["domain"],
                "portalUrl": esco_portal_url(uri),
            }
            for uri in ont_refs.get("esco", [])
            if uri in idx["esco"]
        ]
        onet_resolved = [
            {
                "code": ocode,
                "name": idx["onet"][ocode]["name"],
                "category": idx["onet"][ocode]["category"],
                "domain": idx["onet"][ocode]["domain"],
                "url": idx["onet"][ocode]["url"],
            }
            for ocode in ont_refs.get("onet", [])
            if ocode in idx["onet"]
        ]

        same_as: list[str] = []
        if sfia_meta:
            same_as.append(sfia_meta["url"])
        same_as.extend(o["url"] for o in lc_resolved)
        same_as.extend(o["url"] for o in onet_resolved)
        same_as.extend(c["url"] for c in cipd_resolved)

        capabilities_out.append(
            {
                "@id": f"{base_jsonld_url}#{cap_id}",
                "@type": "DefinedTerm",
                "id": cap_id,
                "order": cap_idx,
                "framework": fw,
                "frameworkName": (
                    links["sfia"]["label"]
                    if fw == "SFIA9"
                    else links["ahrcf"]["label"]
                ),
                "kind": row["kind"],
                "code": code,
                "name": row["name"],
                "capabilityArea": row.get("capability_area", ""),
                "level": level_str,
                "levelDescriptor": (
                    sfia_level_names.get(level_str, "")
                    if fw == "SFIA9"
                    else level_str
                ),
                "url": sfia_meta["url"] if sfia_meta else links["ahrcf"]["url"],
                "sfiaSummary": sfia_meta.get("summary", "") if sfia_meta else "",
                "sfiaAvailableLevels": sfia_meta.get("levels", []) if sfia_meta else [],
                "evidence": row["evidence"],
                "primaryRole": row["role"],
                "roleEducationAndEarlierSupport": row["earlier_support"],
                "cipdCrosswalk": cipd_resolved,
                "ontologies": {
                    "lightcast": lc_resolved,
                    "esco": esco_resolved,
                    "onet": onet_resolved,
                },
                "skos:exactMatch": [o["uri"] for o in esco_resolved],
                "sameAs": same_as,
            }
        )

    ontology_index_out: list[dict[str, Any]] = []
    for dom_idx, (domain, groups) in enumerate(collect_ontology_domains(frameworks), 1):
        dom_id = f"ontology-{dom_idx:02d}-{slugify_id(domain)}"
        ontology_index_out.append(
            {
                "@id": f"{base_jsonld_url}#{dom_id}",
                "@type": "DefinedTermSet",
                "id": dom_id,
                "order": dom_idx,
                "domain": domain,
                "lightcast": [
                    {"id": o["id"], "name": o["name"], "url": o["url"]}
                    for o in groups["lightcast"]
                ],
                "esco": [
                    {"uri": o["uri"], "label": o["label"], "portalUrl": esco_portal_url(o["uri"])}
                    for o in groups["esco"]
                ],
                "onet": [
                    {"code": o["code"], "name": o["name"], "category": o["category"], "url": o["url"]}
                    for o in groups["onet"]
                ],
            }
        )

    glossary_out: list[dict[str, Any]] = []
    for gl_idx, entry in enumerate(resume["glossary"], 1):
        gl_id = f"glossary-{slugify_id(entry['term'])}"
        glossary_out.append(
            {
                "@id": f"{base_jsonld_url}#{gl_id}",
                "@type": "DefinedTerm",
                "id": gl_id,
                "order": gl_idx,
                "term": entry["term"],
                "meaning": entry["meaning"],
            }
        )

    sfia_count = sum(1 for r in matrix if r["framework"] == "SFIA9")
    beh_count = sum(1 for r in matrix if r["framework"] == "AHRCF" and r["kind"] == "behaviour")
    skill_count = sum(1 for r in matrix if r["framework"] == "AHRCF" and r["kind"] == "skill")

    return {
        "base_jsonld_url": base_jsonld_url,
        "base_ndjson_url": base_ndjson_url,
        "standards": standards,
        "roles": roles_out,
        "advisory": advisory_out,
        "qualifications": qualifications_out,
        "capabilities": capabilities_out,
        "ontology_index": ontology_index_out,
        "glossary": glossary_out,
        "stats": {
            "totalCapabilities": len(capabilities_out),
            "sfia9Count": sfia_count,
            "ahrcfBehaviourCount": beh_count,
            "ahrcfSkillCount": skill_count,
            "roleCount": len(roles_out),
            "advisoryCount": len(advisory_out),
            "qualificationCount": len(qualifications_out),
            "ontologyDomainCount": len(ontology_index_out),
            "lightcastCount": len(frameworks["ontologies"]["lightcast"]),
            "escoCount": len(frameworks["ontologies"]["esco"]),
            "onetCount": len(frameworks["ontologies"]["onet"]),
            "glossaryCount": len(glossary_out),
        },
    }


def render_skills_matrix_jsonld(
    frameworks: dict[str, Any],
    resume: dict[str, Any],
    matrix: list[dict[str, Any]],
) -> str:
    model = build_denormalised_db_model(frameworks, resume, matrix)
    full_name = f'{resume["name"]}, {resume["postnominals"]}'
    payload = {
        "@context": {
            "@vocab": "https://schema.org/",
            "skos": "http://www.w3.org/2004/02/skos/core#",
            "dct": "http://purl.org/dc/terms/",
        },
        "@id": model["base_jsonld_url"],
        "@type": "Dataset",
        "name": f"Global Skills Matrix and Capability Database: {full_name}",
        "description": resume["method"].get("hero_lead", ""),
        "version": "1.0.0",
        "inLanguage": "en-AU",
        "dateModified": resume["last_updated"],
        "url": "https://simonives.com/resume/skills-matrix.html",
        "isBasedOn": [
            "https://simonives.com/resume/",
            "https://simonives.com/resume/skills-matrix.html",
        ],
        "distribution": [
            {
                "@type": "DataDownload",
                "name": "JSON-LD Document Graph",
                "encodingFormat": "application/ld+json",
                "contentUrl": model["base_jsonld_url"],
            },
            {
                "@type": "DataDownload",
                "name": "NDJSON Streaming Document Collection",
                "encodingFormat": "application/x-ndjson",
                "contentUrl": model["base_ndjson_url"],
            },
        ],
        "subject": {
            "@id": "https://simonives.com/#person",
            "@type": "Person",
            "name": resume["name"],
            "honorificSuffix": resume["postnominals"],
            "jobTitle": resume["title"],
            "location": resume["location"],
            "url": "https://simonives.com",
            "publicLinks": resume["public_links"],
            "profile": resume["profile"],
            "engineeringNote": resume["engineering_note"],
            "languages": resume["languages"],
        },
        "methodology": {
            "heading": resume["method"]["heading"],
            "heroLead": resume["method"].get("hero_lead", ""),
            "paragraphs": resume["method"]["paragraphs"],
            "standards": model["standards"],
            "ratingScales": {
                "sfia9": resume["method"]["sfia_levels"],
                "ahrcf": resume["method"]["ahrcf_levels"],
            },
        },
        "roles": model["roles"],
        "earlierCareer": {
            "@id": f"{model['base_jsonld_url']}#earlier-career",
            "dates": "2004 to 2009",
            "summary": resume["earlier_career"],
        },
        "governanceAndAdvisory": model["advisory"],
        "qualifications": model["qualifications"],
        "capabilities": model["capabilities"],
        "ontologyIndex": model["ontology_index"],
        "glossary": model["glossary"],
        "stats": model["stats"],
    }
    return json.dumps(payload, indent=2, ensure_ascii=False) + "\n"


def render_skills_matrix_ndjson(
    frameworks: dict[str, Any],
    resume: dict[str, Any],
    matrix: list[dict[str, Any]],
) -> str:
    model = build_denormalised_db_model(frameworks, resume, matrix)
    full_name = f'{resume["name"]}, {resume["postnominals"]}'
    records: list[dict[str, Any]] = [
        {
            "id": "meta",
            "doc_type": "metadata",
            "name": f"Global Skills Matrix and Capability Database: {full_name}",
            "version": "1.0.0",
            "inLanguage": "en-AU",
            "dateModified": resume["last_updated"],
            "canonicalResumeUrl": "https://simonives.com/resume/",
            "canonicalMatrixUrl": "https://simonives.com/resume/skills-matrix.html",
            "jsonldUrl": model["base_jsonld_url"],
            "ndjsonUrl": model["base_ndjson_url"],
            "stats": model["stats"],
        },
        {
            "id": "profile",
            "doc_type": "profile",
            "name": resume["name"],
            "postnominals": resume["postnominals"],
            "title": resume["title"],
            "location": resume["location"],
            "publicLinks": resume["public_links"],
            "profile": resume["profile"],
            "engineeringNote": resume["engineering_note"],
            "languages": resume["languages"],
        },
        {
            "id": "methodology",
            "doc_type": "methodology",
            "heading": resume["method"]["heading"],
            "heroLead": resume["method"].get("hero_lead", ""),
            "paragraphs": resume["method"]["paragraphs"],
            "standards": model["standards"],
            "sfiaLevels": resume["method"]["sfia_levels"],
            "ahrcfLevels": resume["method"]["ahrcf_levels"],
        },
    ]

    for role in model["roles"]:
        rec = {k: v for k, v in role.items() if not k.startswith("@")}
        rec["doc_type"] = "role"
        records.append(rec)

    records.append(
        {
            "id": "earlier-career",
            "doc_type": "earlier_career",
            "dates": "2004 to 2009",
            "summary": resume["earlier_career"],
        }
    )

    for adv in model["advisory"]:
        rec = {k: v for k, v in adv.items() if not k.startswith("@")}
        rec["doc_type"] = "advisory"
        records.append(rec)

    for qual in model["qualifications"]:
        rec = {k: v for k, v in qual.items() if not k.startswith("@")}
        rec["doc_type"] = "qualification"
        records.append(rec)

    for cap in model["capabilities"]:
        rec = {k: v for k, v in cap.items() if not k.startswith("@")}
        rec["doc_type"] = "capability"
        records.append(rec)

    for dom in model["ontology_index"]:
        rec = {k: v for k, v in dom.items() if not k.startswith("@")}
        rec["doc_type"] = "ontology_domain"
        records.append(rec)

    for gl in model["glossary"]:
        rec = {k: v for k, v in gl.items() if not k.startswith("@")}
        rec["doc_type"] = "glossary"
        records.append(rec)

    return "\n".join(json.dumps(rec, ensure_ascii=False, separators=(",", ":")) for rec in records) + "\n"


def write_checked(path: Path, content: str) -> Path:
    if "\u2014" in content:
        raise ValueError(f"Em dash found in generated output for {path}")
    if "www.simonives.com" in content:
        raise ValueError(f"Legacy www.simonives.com URL found in generated output for {path}")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")
    return path


def build_all(root: Path = ROOT) -> dict[str, Path]:
    frameworks, resume, matrix = load_data(root)
    theme_script_inner = extract_verified_theme_script(root)

    resume_dir = root / "resume"
    print_dir = root / "docs" / "superpowers" / "artifacts" / "resume-print"

    outputs = {
        "resume_html": write_checked(
            resume_dir / "index.html",
            render_resume_html(frameworks, resume, theme_script_inner),
        ),
        "skills_matrix_html": write_checked(
            resume_dir / "skills-matrix.html",
            render_skills_matrix_html(frameworks, resume, matrix, theme_script_inner),
        ),
        "resume_md": write_checked(
            resume_dir / "simon-ives-resume.md",
            render_resume_markdown(frameworks, resume),
        ),
        "skills_matrix_md": write_checked(
            resume_dir / "simon-ives-skills-matrix.md",
            render_skills_matrix_markdown(frameworks, resume, matrix),
        ),
        "skills_matrix_jsonld": write_checked(
            resume_dir / "simon-ives-skills-matrix.jsonld",
            render_skills_matrix_jsonld(frameworks, resume, matrix),
        ),
        "skills_matrix_ndjson": write_checked(
            resume_dir / "simon-ives-skills-matrix.ndjson",
            render_skills_matrix_ndjson(frameworks, resume, matrix),
        ),
        "resume_print_html": write_checked(
            print_dir / "resume-print.html",
            render_resume_print_html(frameworks, resume),
        ),
        "skills_matrix_print_html": write_checked(
            print_dir / "skills-matrix-print.html",
            render_skills_matrix_print_html(frameworks, resume, matrix),
        ),
        "combined_print_html": write_checked(
            print_dir / "combined-print.html",
            render_combined_print_html(frameworks, resume, matrix),
        ),
    }
    return outputs


def main() -> None:
    outputs = build_all(ROOT)
    for key, path in outputs.items():
        print(f"Generated {key}: {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
