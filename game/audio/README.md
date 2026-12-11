# After the Veil Audio Stems (`game/audio/`)

Layer 2 generative ambient music stems for *After the Veil* (`Halcyon-Turbator // Precinct 04`). The two-stem Web Audio scheduler blends underneath Layer 1's procedural analogue-TV rain and 58 Hz server hum without competing with reading clarity or interface cues.

## Five-Layer Fusion and Alternating Cycle

The soundtrack runs at 112 BPM across an exact polymetric grid (21 bars of 4/4 aligned with 24 bars of 7/8 = 84 beats = 45.0 seconds for the looping base bed, paired into a 120.0-second alternating macro cycle) and fuses five idioms into one nocturnal industrial pulse:

1. **80s underground club:** Muted 4-on-the-floor analogue kick, gated warehouse snare on beats 2 and 4, and low-level off-beat metallic hi-hats.
2. **90s grunge:** Soft-clipped dropped-D fuzz bass and power-chord drone (`D2 -> F2 -> C2 -> Db2`), low-pass sculpted between 480 Hz and 760 Hz for weight without harsh treble fatigue.
3. **7/8 math-rock:** Interlocking 7/8 plucked arpeggios panned across left and right channels, cycling against the 4/4 club kick across a 7-bar polymetric phrase.
4. **19-EDO micro-tonal:** 19-EDO intervals (neutral thirds at 316 cents, flattened fifths at 632 cents, and a micro-tonal sub-tonic shadow at -94.74 cents) woven through both the plucked guitars and a ghosted dark club pad.
5. **80s underground punk keytar overlay:** A standalone D-minor pentatonic sawtooth keytar crescendo firing at `0:45-1:00` on Pass 1 of every `120.0s` alternating cycle. Pass 2 (`1:00-2:00`) plays 60 full seconds of pure base bed without the keytar before the 2-minute cycle repeats cleanly.

## Live-Coding Source (`veil-loop.strudel`)

`veil-loop.strudel` contains the playable live-coding pattern for [Strudel](https://strudel.cc). To listen or remix it directly in your browser:

1. Open [strudel.cc](https://strudel.cc).
2. Copy the full contents of `game/audio/veil-loop.strudel` into the editor.
3. Press `Ctrl+Enter` (or `Cmd+Enter`) to start playback, then adjust filter cutoffs, 19-EDO steps, keytar timing, or delay feedback in real time.

## Privacy and Lazy-Loading Guarantee

- **Zero fetch before Sound On:** Passive visitors trigger zero audio network requests. `game/audio.js` stays muted and performs zero `fetch()` calls until `enable()` succeeds inside an explicit Sound On click.
- **Two-stem format fallback and exact sizes:**
  - Base loop stem (`45.000s` gapless bed): resolves `veil-loop.m4a` (AAC LC, `463,617 B` / `452.8 KiB`) first and falls back automatically to `veil-loop.mp3` (MP3, `450,656 B` / `440.1 KiB`) if fetch or `decodeAudioData()` fails.
  - Keytar overlay stem (Pass 1 `0:45-1:00` crescendo): resolves `veil-keytar.m4a` (AAC LC, `198,191 B` / `193.5 KiB`) first and falls back automatically to `veil-keytar.mp3` (MP3, `195,335 B` / `190.8 KiB`) if fetch or `decodeAudioData()` fails.
- **Graceful degradation:** If offline or if either stem fails to decode, remaining audio layers (the base bed and Layer 1 procedural ambience and cues) continue unaffected.

## Loudness, Gapless Scheduling, and Ducking Targets

- **Base loop timing:** Sample-locked `loopStart = 0` and `loopEnd = 45.0` stereo (`44.1 kHz`) with circularly wrapped oscillator phases, delay taps, and reverb tails for a click-free boundary.
- **Overlay scheduling:** Anchored to the base loop start time with a lookahead scheduler firing at `anchor + k * 120.0 + 45.0` (`+45s`, `+165s`, and so on) so Pass 1 includes the keytar solo and Pass 2 stays pure base.
- **Master level:** `-4.8 dBFS` true peak (below `-3.0 dBFS` ceiling), `-15.7 LUFS` integrated loudness, `0.8 LU` loudness range on the base loop.
- **Runtime mix and ducking:** Both stems route through the shared `musicGain` node (`0.28` gain) into the shared dynamics compressor (`-14 dB` threshold, `6:1` ratio) and duck together smoothly to `55%` over `15ms` (restoring over `240ms`) whenever turnstile, compliance, variance, burden, or lift cues fire.
