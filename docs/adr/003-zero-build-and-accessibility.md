# ADR 003: Zero-Build Module Architecture and Unified Accessibility

- **Status:** Accepted
- **Date:** 2026-12-10
- **Scope:** `game/` runtime modules, `game/game.css`, and shell integration on `simonives.com`

## Context

`simonives.com` deploys straight from static files to GitHub Pages with no bundler, no transpiler, and a strict Content Security Policy targeting `style-src 'self'`. On the homepage, `home-boot.js` enforces a `4000ms` boot timeout: if the game shell fails to signal readiness within four seconds, the page restores the standard editorial view automatically. At the same time, a Canvas 2D RPG must remain fully operable via keyboard, screen reader, touch, 200% desktop zoom (`640x400`), and narrow mobile viewports (`360x640`).

## Decision

1. **Cap runtime scripts at six flat, zero-build ES modules (`<= 6` files, import depth `<= 2`):**
   Runtime execution uses vanilla ES modules served directly with zero build step:
   - `game.js`: mount and unmount adapter between the homepage shell and the game loop
   - `engine.js`: canonical state selectors, 5-space grid movement, fixed-timestep loop, input dispatch
   - `storage.js`: lazy `localStorage` adapter and `VEIL-XXXXXX` save codec
   - `render.js`: Canvas 2D floorplan renderer, narrative HUD, semantic hotspot controls, live region
   - `content.js`: world data (`Halcyon-Turbator`), five spaces, dialogue graph, cross-room ripples, endings
   - `audio.js`: muted-by-default procedural Web Audio cues and optional lazy-loaded ambient loop
   Keeping the module graph flat prevents HTTP/2 waterfall stalls on cold mobile caches and protects the `4000ms` boot window.
2. **Prohibit inline CSS and `data:` SVG URIs:**
   Runtime scripts never mutate `.style.` or call `setAttribute('style', ...)`. All layout, spacing, colour tokens, and state styles live in `game/game.css` (and `home-game.css` for the outer shell), keeping compatibility with `style-src 'self'` CSP hardening.
3. **Pair Canvas 2D navigation with unified semantic DOM hotspots:**
   Every room hotspot and exit renders as a focusable semantic `<button>` beneath the canvas alongside WASD, arrow-key, and pointer tap-to-walk movement. Activating a hotspot button moves the avatar to the target coordinate and opens the interaction. Canvas movement keys pause while focus sits inside dialogue choices or the save-code form.
4. **Support layered `Escape`, reduced motion, and responsive reflow:**
   Pressing `Escape` closes an open inspection or save drawer first; pressing `Escape` at the Veil root exits cleanly to `/#site`. Under `prefers-reduced-motion: reduce`, typewriter character streaming disables, narrative blocks render atomically before concise `aria-live` announcements, and perimeter code stays static. Body copy stays `>= 16px` left-aligned, interactive targets stay `>= 44px`, and layouts reflow cleanly at `640x400` and `360x640`.

## Consequences

- First-paint boot requires fetching only the tiny shell script and six flat ES modules; optional audio assets never block boot and load only after an explicit Sound On click.
- Keyboard-only, screen-reader, and switch-device players have full functional parity with pointer and WASD navigation.
- Automated checks in `game/test/privacy.test.js` and `game/test/prose.test.js` verify zero inline style mutations, zero `data:` SVG URIs, and clean public copy in CI.
