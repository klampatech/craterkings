# Spike 001 — harness WebGL (bead 00i)

**Verdict: VALIDATED.** The visual-verification browser CAN run the WebGL path,
and the captured in-match frame is non-blank — under the swiftshader flags.

## Measured (2026-12-27, `test/three-spike.mjs`, server `:3811`)

- Launch args: `--no-sandbox --disable-gpu --use-gl=swiftshader
  --enable-unsafe-swiftshader --window-size=1600,900`, headless `new`.
- `document.createElement('canvas').getContext('webgl2')` → **non-null** with
  the flags (red-on-prefix: without them it is null — measured on `main` per
  the brief; the suite launches WITH the flags, so the assertion passes only
  when the flags are present).
- The app's own contexts: `#gameCanvasGL.getContext('webgl2')` returns a live
  context (`WebKit / WebKit WebGL` — ANGLE/Vulkan SwiftShader, i.e. a
  **software rasteriser**; the screenshot is NOT what a real GPU shows).
- Frame counters move: rAF +3 and the three mirror +3 in 600 ms
  (`__ckGame.__threeFrames`), i.e. the loop ticks and the mirror renders.
- Non-blank: 120000/120000 px lit, ≥5700 unique colours in the centre
  400×300 region; captured PNG: `spikes/001-harness-webgl/in-match-three.png`
  (full in-match frame: sky, terrain, fighter, HUD). A blank capture FAILS
  the test (6 retry attempts; all-blank → ✗), it is not skipped.

## Trap obeyed

- The throwaway-canvas probe creates at most one extra WebGL context per run;
  the app's own context is queried by asking the existing canvas
  (`getContext` returns the existing context), never by making a new one.
- SwiftShader is a software rasteriser — recorded here so no
  software-rendered screenshot stands in for what Kyle sees.

## What this unblocks

002/003/004 could not run before this gate; with WebGL available under the
flags the mirror, the parity probes and the FX demo all execute in the same
suite (`test/three-spike.mjs`, 20/20 green).