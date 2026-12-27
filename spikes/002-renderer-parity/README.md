# Spike 002 — renderer parity (bead 00i)

**Verdict: VALIDATED.** The same match state renders identically through
`?renderer=three`: pixel-exact mirror of the canvas-2D frame, and the 2D
path's own output is unchanged.

## Measured (2026-12-27, `test/three-spike.mjs`, server `:3811`)

- **Same-frame pixel parity: 0 / 120000 px differ** (centre 400×300 region,
  bloom disabled for the measurement, scene settled: replay finished, camera
  at target, no particles/flashes). The GL canvas is a texture mirror of the
  2D canvas — same characters, same terrain craters, same HUD.
- Same-frame visual evidence: `spikes/002-renderer-parity/same-frame-2d.png`
  and `same-frame-three.png` — one frame, both renderers, visually identical
  (lava world, both fighters, craters; the only delta between the two
  captures is the 1 s timer tick).
- Composition evidence (projectiles/flight): `2d-inflight.png` (trajectory
  arc + shot) and `three-inflight.png` (impact starburst through the mirror).
- **The 2D path is unchanged**: with the flag off `three-path.js` is never
  imported (`import()` is inside the `?renderer=three` branch), the input
  binding and draw code are untouched, and every existing suite stays green
  (full gate: fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
  tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
  perfect-shot 24/24 · smoke · chat-hud 4/4 · flow 5/5 · matrix 122/122 ·
  playthrough-ws CLEAN).
- Reverse-fix sanity: the probes are flag-gated — without
  `?renderer=three` there is no `#gameCanvasGL` and the same-frame probes
  fail, so the comparison is sensitive to the switch.

## What it proves

The architectural claim the whole idea rests on holds: the sim is
server-authoritative, the client only renders state, and a three.js renderer
consumes the same state with zero gameplay change. The mirror is exact
because the 2D canvas IS the texture (`CanvasTexture`, `flipY=false`,
`colorSpace=SRGBColorSpace` — see the surprises in the scorecard).