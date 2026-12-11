# ADR 001: Isolated Cyberpunk Terminal Palette and Visual Separation

- **Status:** Accepted
- **Date:** 2026-12-10
- **Scope:** `game/` overlay on `simonives.com`

## Context

*After the Veil* (`Halcyon-Turbator // Precinct 04`) mounts as a 3-to-5-minute top-down narrative puzzle micro-RPG resting over the `simonives.com` editorial homepage. The editorial site underneath uses a restrained four-colour system defined in `tokens.css` (Midnight `#1D1832`, Parchment `#F7F4EE`, Aurum `#C4962A`, and Slate `#4A4468`) with Cormorant Garamond and Inter typography.

When the game opens as an overlay above the homepage, a visitor needs to recognise two distinct visual layers immediately: the nocturnal fictional Veil above and the calm editorial publication waiting beneath. Using the exact editorial palette inside the game blurs that boundary, and inverting the game surface between light and dark OS themes undermines phosphor terminal contrast.

## Decision

1. **Maintain an isolated Cyberpunk Terminal Palette inside `game/`:**
   The `game/` surface holds an explicit palette carve-out under `.veil-root` custom properties in `game/game.css`, leaving `tokens.css` strictly locked to the four editorial brand colours. Canvas rendering reads computed custom properties from `.veil-root` on mount so raw hex literals stay out of rendering logic.
2. **Lock the Veil interior to dark terminal grounds:**
   The overlay stays fixed on terminal void black (`#06070B`) and elevated 80s dark slate (`#171520` and `#1A1836`) regardless of whether `simonives.com` underneath is in light Parchment or dark Midnight mode. System colour-scheme media queries are prohibited in `game/game.css`.
3. **Separate the layers with an opaque dimming scrim and stepped perimeter:**
   Before mount readiness and beneath the active frame, a dark scrim (`>= 80%` opacity) dims the underlying homepage below `2:1` background contrast to prevent contour crowding. The frayed perimeter uses pure CSS `clip-path: polygon(...)` with `>= 24px` solid inner padding, zero `data:` SVG URIs, and zero `backdrop-filter: blur()`.
4. **Enforce non-colour redundancy (WCAG 2.2 SC 1.4.1):**
   Every status indicator pairs colour with explicit text labels and distinct geometry (such as `[GREEN // SLA MET]`, `[! VARIANCE >6.0s]`, and `[BURDEN: ASYMMETRIC TRIAGE]`).

## Contrast Verification (WCAG 2.2 AA/AAA)

All foreground tokens are verified programmatically in `game/test/palette.test.js` using the WCAG relative luminance formula against `void` (`#06070B`) and `panel` (`#171520`), with supplementary verification on `slab` (`#1A1836`).

| Token | Hex | Semantic Role | On `#06070B` | On `#171520` | On `#1A1836` | WCAG Level |
|---|---|---|---|---|---|---|
| `--veil-void` | `#06070B` | Canvas ground and primary backdrop | Base | - | - | - |
| `--veil-panel` | `#171520` | Elevated narrative column and top bar | - | Base | - | - |
| `--veil-slab` | `#1A1836` | Choice cards, drawers, floorplan interior | - | - | Base | - |
| `--veil-white` | `#F0F6F2` | Spoken dialogue and narrative copy | `18.38:1` | `16.46:1` | `15.61:1` | AAA |
| `--veil-green` | `#50FA7B` | Terminal chrome, headers, compliant state | `14.67:1` | `13.14:1` | `12.46:1` | AAA |
| `--veil-green-bright` | `#00FF66` | Active cursor and sparse edge accents | `14.86:1` | `13.31:1` | `12.62:1` | AAA |
| `--veil-cyan` | `#8BE9FD` | Interactive hotspots and focus outlines | `14.55:1` | `13.03:1` | `12.36:1` | AAA |
| `--veil-pink` | `#FF79C6` | Burdened virtue cues and solidarity state | `8.44:1` | `7.56:1` | `7.17:1` | AAA |
| `--veil-amber` | `#FFB86C` | Executive ledger voice and corporate plaques | `11.82:1` | `10.58:1` | `10.04:1` | AAA |
| `--veil-violet` | `#BD93F9` | Architectural walls and secondary metadata | `8.35:1` | `7.48:1` | `7.09:1` | AAA |
| `--veil-red` | `#FF5555` | Variance demerits and audit lock alerts | `6.41:1` | `5.74:1` | `5.44:1` | AA |

## Consequences

- Every foreground token except alert red exceeds `7.0:1` (WCAG AAA) on both `void` and `panel`; alert red reaches `6.41:1` on `void` and `5.74:1` on `panel`, comfortably clearing `4.5:1` (WCAG AA).
- Automated checks in `game/test/palette.test.js` and `game/test/privacy.test.js` fail CI if any contrast threshold regresses or if system colour-scheme media queries or `data:` SVG URIs enter `game/game.css`.
