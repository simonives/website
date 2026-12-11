# After the Veil Audio Stem (`game/audio/`)

Layer 2 generative ambient music stem for *After the Veil* (`Halcyon-Turbator // Precinct 04`). The loop blends underneath Layer 1's procedural analogue-TV rain and 58 Hz server hum without competing with reading clarity or interface cues.

## Four-Genre Composition

The 45.0-second stereo loop runs at 112 BPM across an exact polymetric grid (21 bars of 4/4 aligned with 24 bars of 7/8 = 84 beats) and fuses four idioms into one nocturnal industrial pulse:

- **80s underground club:** Muted 4-on-the-floor analogue kick, gated warehouse snare on beats 2 and 4, and low-level off-beat metallic hi-hats.
- **90s grunge:** Soft-clipped dropped-D fuzz bass and power-chord drone (`D2 -> F2 -> C2 -> Db2`), low-pass sculpted between 480 Hz and 760 Hz for weight without harsh treble fatigue.
- **Math-rock:** Interlocking 7/8 plucked arpeggios panned across left and right channels, cycling against the 4/4 club kick across a 7-bar polymetric phrase.
- **Micro-tonal:** 19-EDO intervals (neutral thirds at 316 cents, flattened fifths at 632 cents, and micro-tonal sub-tonic shadow (-94.74 cents)) woven through both the plucked guitars and a ghosted dark club pad.

## Live-Coding Source (`veil-loop.strudel`)

`veil-loop.strudel` contains the playable live-coding pattern for [Strudel](https://strudel.cc). To listen or remix it directly in your browser:

1. Open [strudel.cc](https://strudel.cc).
2. Copy the full contents of `game/audio/veil-loop.strudel` into the editor.
3. Press `Ctrl+Enter` (or `Cmd+Enter`) to start playback, then adjust filter cutoffs, 19-EDO steps, or delay feedback in real time.

## Privacy and Lazy-Loading Guarantee

- **Zero fetch on load:** Passive visitors trigger zero audio network requests. `game/audio.js` stays muted and performs zero `fetch()` calls until `enable()` succeeds inside an explicit Sound On click.
- **Format fallback:** Runtime audio resolves `veil-loop.m4a` (AAC LC, 452.8 KiB) first and falls back automatically to `veil-loop.mp3` (MP3, 440.1 KiB) if fetch or `decodeAudioData()` fails.
- **Graceful degradation:** If offline or if both stems fail to decode, Layer 1 procedural ambience and cues continue unaffected.

## Loudness, Seamless Loop, and Ducking Targets

- **Loop length:** Exact `45.000s` stereo (`44.1 kHz`) with circularly wrapped oscillator phases, delay taps, and reverb tails for a click-free boundary.
- **Master level:** `-4.8 dBFS` true peak (below `-3.0 dBFS` ceiling), `-15.7 LUFS` integrated loudness, `0.8 LU` loudness range.
- **Runtime mix and ducking:** Played at `0.28` gain into the shared dynamics compressor (`-14 dB` threshold, `6:1` ratio) and ducked smoothly to `55%` over `15ms` (restoring over `240ms`) whenever turnstile, compliance, variance, burden, or lift cues fire.
