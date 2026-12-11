# ADR 002: Privacy-First Persistence, Lazy Local Storage, and Retro Save Codes

- **Status:** Accepted
- **Date:** 2026-12-10
- **Scope:** `game/storage.js` and client-side state on `simonives.com`

## Context

`simonives.com` operates with zero client-side analytics, zero cookies, and zero third-party telemetry. Introducing a multi-room narrative RPG raises two competing needs: visitors should be able to pause mid-run or share progress across devices, while passive visitors arriving at `/` must incur zero unprompted storage writes and zero network requests.

## Decision

1. **Persist state strictly on-device with lazy `localStorage` writes:**
   Game state is stored under the key `simonives.veil.v1`. The storage adapter performs zero writes when `/` loads passively. Persistence begins only after the visitor executes their first explicit in-game action.
2. **Encode portable progress as 30-bit Crockford Base32 + CRC-8 save codes (`VEIL-XXXXXX`):**
   Portable save codes pack canonical progress facts into 30 bits rendered as six Crockford Base32 characters (`0-9`, `A-H`, `J-K`, `M-N`, `P-T`, `V-Z`, excluding `I`, `L`, `O`, and `U` to prevent low-vision glyph confusion):
   - `version`: 3 bits (schema version `1`)
   - `room`: 3 bits (`0` to `4` across the five Precinct spaces)
   - `choices`: 6 bits (three decision spaces at 2 bits each: pending, ordinary, burdened)
   - `clues`: 5 bits (bitmask of discovered evidence)
   - `endingsSeen`: 5 bits (bitmask of reached endings)
   - `crc8`: 8 bits (CRC-8 integrity checksum over the preceding 22 bits)
3. **Validate strictly without `JSON.parse` on user-supplied codes:**
   Decoding verifies character length, Crockford Base32 alphabet membership, and the CRC-8 checksum, then clamps every unpacked field to valid integer bounds. Malformed or corrupted codes fail cleanly with inline validation text linked via `aria-describedby`.
4. **Provide transparent user control and accessible form markup:**
   The HUD displays a plain disclosure ("Saved locally on your device after you start playing. Zero cookies, zero tracking."), an explicit one-click `Clear local save` control, and a save-code input paired with a visible `<label for="veil-save-code">` above the field.
5. **Ban cookies and network telemetry across runtime modules:**
   Runtime scripts contain zero `XMLHttpRequest`, `WebSocket`, `navigator.sendBeacon`, or `document.cookie` calls, and zero `fetch()` calls outside lazy audio loading in `audio.js`.

## Consequences

- Visitors who immediately lift the Veil from `/` leave zero `simonives.veil.v1` footprint on their device.
- Derived outcomes (fatigue, compliance status, audit count, cross-room ripples, and ending resolution) remain deterministic functions of canonical state in `game/engine.js`, eliminating state drift.
- Automated checks in `game/test/privacy.test.js` enforce the ban on cookies, tracking APIs, and unexpected `fetch()` calls in CI.
