# simonives.com Product Principles

Personal website of Simon Ives (FCPHR, MBA), serving as a static professional credibility hub alongside Phronesis on Substack and LinkedIn.

## Core Audience & Purpose

- **Primary users:** Senior enterprise leaders, conference organisers, peers, and automated readers (`llms.txt`, `simonives.md`) seeking clear positioning across workforce strategy, AI governance, and organisational design.
- **Core promise:** Fast, accessible, philosophically grounded essays and identity pages with zero tracking, zero CMS bloat, and verifiable machine-readable records.

## Product Invariants

1. **Canonical apex host:** Every canonical link, Open Graph URL, sitemap entry, `llms.txt`, `simonives.md`, `robots.txt`, and JSON-LD block uses `https://simonives.com` (never `www`). Enforced by `.github/workflows/check-canonical-host.yml`.
2. **Allowlisted static deploy:** GitHub Pages serves an explicit allowlist staged in `.github/workflows/deploy-pages.yml`. No server-side processing, no client-side analytics trackers, and no stray build artefacts.
3. **Public/direct-link separation:** Public navigation covers `index.html`, `doctrine.html`, `track-record.html`, `now.html`, and footer-only `governance.html`. Direct-link `/resume/` artefacts stay unlinked from main navigation and `sitemap.xml`, carry `noindex, follow`, and remain strictly synced with `data/resume/*.json` via `scripts/build-resume.py`.
4. **Machine-readable parity:** Substantive changes on public HTML pages stay aligned with `simonives.md` and `llms.txt`, keeping `robots.txt` open to all crawlers including AI agents.
5. **CSP integrity:** Inline theme script hashes match `scripts/csp-hashes.txt` via `./scripts/csp-hashes.sh`.

## Non-Goals

- Acting as a consulting-firm lead-generation funnel or portfolio of client work samples.
- Duplicating the Phronesis publication (Substack hosts long-form issues; this site points to it).
- Introducing heavy JS frameworks, external tracking scripts, or runtime build pipelines.

## Decision Rubric

When trade-offs arise, prioritise in this order:

1. **Accessibility (WCAG 2.2 AA) & factual accuracy** over visual novelty.
2. **Canonical clarity & machine-readable consistency** over clever markup.
3. **Editorial restraint & speed** over feature expansion.
4. **Static durability (allowlisted HTML/CSS/vanilla JS)** over tooling convenience.
