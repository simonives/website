# simonives.com Design Principles

Visual, interaction, and accessibility standards for `simonives.com`, implemented across `fonts.css`, `tokens.css`, `components.css`, and `home-game.css`.

## Visual Language

- **Material Design 3 token layer:** Seeded from Aurum (`#C4962A`) with stepped tonal surfaces (`tokens.css`):
  - **Light theme:** Parchment base (`#F7F4EE`), Midnight ink (`#1D1832`, 14.5:1), Slate secondary (`#4A4468`, 8.1:1), darkened Aurum primary (`#78590C`, 5.8:1) for text and small UI labels. Raw `#C4962A` is reserved for hairlines, the Phi mark, and watermarks because it fails AA contrast for text on Parchment.
  - **Dark theme:** Controlled exclusively via `html.dark` (never `@media (prefers-color-scheme: dark)`), stepping upward from Midnight (`#1D1832`) with `#F4F1EB` ink (14.2:1) and `#DFB65A` inverse primary (8.5:1).
- **Typography:** Self-hosted `Cormorant Garamond` for display headings and pull quotes; self-hosted `Inter` for body copy, navigation, and UI; system monospace where needed. Do not introduce extra typeface families.
- **Colour is never the sole signal:** Interactive states, errors, links, and active navigation pair colour with weight, borders, labels, or icons.

## Interaction & Motion

- **Restrained motion:** Use tokenised M3 curves and durations (`--md-motion-standard`, 200ms to 500ms) and honour `prefers-reduced-motion`.
- **Keyboard & focus:** All interactive controls (navigation, mobile menu toggle, `#theme-toggle`, and the `game/` micro-RPG) must be fully operable by keyboard with visible `:focus-visible` indicators.
- **Semantic structure:** Preserve single `<h1>` hierarchy, landmark elements (`<header>`, `<nav>`, `<main>`, `<footer>`), and explicit `alt` / `aria-label` attributes.

## Accessibility Bar

- Strict **WCAG 2.2 Level AA** compliance across both light and dark modes (`>= 4.5:1` normal text, `>= 3:1` large text and UI indicators, minimum `16px` body text, minimum `1.5` line height).
- Verify any new colour pair before introducing it into `tokens.css` or `components.css`.

## Design Mockups & Prototyping (Google Stitch)

- **Tool:** **Google Stitch** via MCP for layout exploration, component drafts, and visual iteration before changing production HTML or CSS.
- **Where it is connected:** Google AGY (CLI), Google Antigravity (Desktop), Claude Code (CLI), and Claude Desktop (**local sessions only**). It is not available in remote or cloud sessions.
- **Workflow:**
  1. Seed or update the Stitch project's design system from this file (`docs/DESIGN.md`) and `tokens.css` so mockups inherit the palette, typography, and WCAG 2.2 AA constraints.
  2. Explore and iterate on layout drafts in Stitch first.
  3. Treat Stitch HTML and screenshots as **reference mockups**, not drop-in production code. Hand-implement approved changes using `tokens.css` custom properties, self-hosted fonts, `html.dark` theme rules, and CSP-safe inline scripts.
- **Artefact storage:** Keep raw exploratory screenshots and rejected mockups outside GitHub.

## Testing Expectations for UI Changes

- Run the repo's check scripts (`./scripts/csp-hashes.sh`, `python3 -I -m unittest discover -s tests -p "test_*.py" -v`, and `node --test test/*.test.js` inside `game/`).
- Verify light mode, dark mode, keyboard navigation, and console cleanliness in a real browser via **Claude in Chrome** before merging.
