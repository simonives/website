# After the Veil (`game/`)

*After the Veil* (`Halcyon-Turbator // Precinct 04`) is a 3-to-5-minute cyberpunk retro top-down narrative puzzle micro-RPG serving as the interactive opening overlay on [simonives.com](https://simonives.com).

Visitors navigate five contiguous Precinct spaces, examine work-system evidence, weigh compliant throughput against burdened human judgement, and trigger deterministic endings before lifting the Veil to read the editorial site beneath.

## Architecture

The runtime uses six flat, zero-build vanilla ES modules so cold-cache mobile loads complete comfortably inside the `4000ms` boot timeout:

| File | Responsibility |
|---|---|
| `game.js` | Shell mount and unmount adapter for the homepage overlay |
| `engine.js` | Canonical state selectors, 5-space movement grid, fixed-step loop, input handling |
| `storage.js` | Lazy `localStorage` persistence (`simonives.veil.v1`) and 30-bit Crockford Base32 + CRC-8 codec (`VEIL-XXXXXX`) |
| `render.js` | Canvas 2D floorplan renderer, narrative HUD, semantic DOM hotspot buttons, `aria-live` announcements |
| `content.js` | Precinct rooms, dialogue graph, cross-room ripples, and ending matrix |
| `audio.js` | Muted-by-default procedural Web Audio cues and optional lazy-loaded ambient bed |
| `game.css` | `.veil-root` Cyberpunk Terminal Palette tokens, stepped frame, and responsive reflow rules |

## Precinct Spaces

1. **The Turnstile:** Biometric entry gate, Tier-4 Contingent Pass, Corporate Charter Plaque, and initial awakening.
2. **The Floor:** Veteran operator Maren under a 4.2-second SLA (`Compliant Cadence` vs `Asymmetric Triage`).
3. **The Access Desk:** Twelve-year analyst Tomas facing algorithmic pace exclusion and the cross-room batch ripple.
4. **The Study Alcove:** Student Nadia logging graduate intake rejections beside an archived margin memo.
5. **The Glass Lift:** Audit terminal resolving the four outcome states from canonical choices and clues.

## Architecture Decision Records

- [ADR 001: Isolated Cyberpunk Terminal Palette and Visual Separation](../docs/adr/001-veil-visual-separation.md)
- [ADR 002: Privacy-First Persistence, Lazy Local Storage, and Retro Save Codes](../docs/adr/002-privacy-and-local-state.md)
- [ADR 003: Zero-Build Module Architecture and Unified Accessibility](../docs/adr/003-zero-build-and-accessibility.md)

## Running Tests

Run the full Node test suite from `game/` (requires Node 22+):

```bash
cd game
node --test test/*.test.js
```

Run the governance and accessibility checks directly:

```bash
cd game
node --test test/palette.test.js test/prose.test.js test/privacy.test.js
```

## Governance Guarantees

- **Zero build step:** Served directly by GitHub Pages as vanilla ES modules.
- **WCAG 2.2 AA/AAA contrast:** Terminal foreground tokens verified programmatically in `test/palette.test.js`.
- **Zero cookies or tracking:** Verified statically in `test/privacy.test.js`; `localStorage` writes happen only after an explicit player action.
- **Zero inline CSS:** No `.style.` mutations or `style=` attributes in runtime code.
- **Prose hygiene:** Australian English, zero em or en dashes, zero negation-corrections, and zero internal file leaks verified in `test/prose.test.js`.
