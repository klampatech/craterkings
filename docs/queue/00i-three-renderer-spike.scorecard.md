# Scorecard — Bead 00i — three.js renderer spike: validate or kill, behind a flag

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`
(worktree `~/Development/craterkings-agent`); own server `:3811`; live
`:3702` is the systemd unit — not touched. Suite: `test/three-spike.mjs`
(20/20 green). Harness: Chromium headless `new` + `--use-gl=swiftshader
--enable-unsafe-swiftshader`.

## Verdict: **SHIP** (behind `?renderer=three`; default stays canvas 2D).
Follow-up build bead written: `126-three-renderer-build.md`.

The idea is validated: the renderer swap touches no gameplay (sim is
server-authoritative), input is identical, the GL mirror is pixel-exact, and
the GPU explosion reads better. The two open gaps — real-GPU cost and
Firefox — are UNMEASURED here and carried into bead 126; the default stays
2D until that lands.

## Acceptance

- [x] `spikes/001-harness-webgl/README.md` — **VALIDATED**. Measured:
      `getContext('webgl2')` non-null on a throwaway canvas under the GL
      flags (red-on-prefix: null without them, per brief's measured fact);
      app's own context alive (`WebKit WebGL`); frame counters move (rAF +3,
      `__ckGame.__threeFrames` +3 in 600 ms); non-blank capture
      `spikes/001-harness-webgl/in-match-three.png` (120000/120000 px lit,
      ≥5700 unique colors). Blank would FAIL (6-attempt retry; all-blank = ✗).
- [x] Visual test launches with the GL flags; blank capture fails, not skips
      (`test/three-spike.mjs` args + retry loop).
- [x] `spikes/002-renderer-parity/README.md` — **VALIDATED**. Same-frame
      pixel parity **0/120000 px differ** (bloom off, scene settled);
      `same-frame-2d.png` / `same-frame-three.png` visually identical (same
      fighters, craters, HUD); `2d-inflight.png` / `three-inflight.png`
      show the flight/impact composition through both paths.
- [x] Canvas 2D output unchanged — the flag-off path never imports
      `three-path.js`; the only client-code delta is the inert
      `?renderer=three` conditional + `window.__ckGame`; same-frame parity
      0/120000; full gate green (below).
- [x] three.js vendored with MIT licence, offline, no CDN —
      `client/vendor/three.module.js` (r170) + `client/vendor/jsm/`
      (EffectComposer/Pass/ShaderPass/MaskPass/RenderPass/UnrealBloomPass +
      CopyShader/LuminosityHighPassShader) + `three-LICENSE.txt`; local
      import map in `client/index.html`; game runs with network off.
- [x] `spikes/003-input-parity/README.md` — **VALIDATED**. Same mouse
      position → same `mouseWorld` (-100,-200) / `aimDeg` 50 and identical
      `{t:'shot', shot:'s1', angle:0.8726646259971648, power:60}` payload
      in both paths (WS send captured in-page).
- [x] `spikes/004-fx-pays/README.md` — one GPU explosion (debris + smoke +
      UnrealBloomPass halo) captured (`gpu-explosion.png`) next to the 2D
      impact burst (`canvas2d-burst-*.png`); lane's native eyes: GPU
      **better** (hot core, glowing debris, mass, halo). Frame cost recorded
      with the split stated: 2D 60 fps vs three+bloom 2.9–4 fps on
      ANGLE/Vulkan SwiftShader (software) — real-GPU cost UNMEASURED (no GPU
      in this harness).
- [x] Verdict **SHIP** written with evidence + surprises (below); follow-up
      build bead `126-three-renderer-build.md` written into the queue.
- [x] Firefox: **UNVERIFIED** — no WebDriver BiDi attach in this lane (it
      drives Chromium only); recorded, not claimed.
- [x] Full gate green on `:3811`, suites untouched, nothing weakened:
      fuzz 5184 ✅ · gameplay 64 ✅ · interactions 105 ✅ · razor 4 ✅ ·
      tells-dedupe 34 ✅ · abilities 19/19 ✅ · weapon-contract 251/251 ✅ ·
      perfect-shot 24/24 ✅ · smoke ✅ · chat-hud 4/4 ✅ · flow 5/5 ✅ ·
      matrix 122/122 ✅ · playthrough-ws CLEAN (867 s, 0 err, 0 stall) ✅ ·
      three-spike 20/20 ✅.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — **pending at commit time**; sha recorded in this scorecard
      post-merge (queue copy is the signal).

## Surprises (recorded)

- Canvas texture needed `flipY=false` and `colorSpace=SRGBColorSpace`; with
  defaults the mirror rendered upside-down and washed-out (sampled linear,
  output-converted to sRGB).
- Bloom (threshold 0.32) lifts the bright sky — parity must be measured on a
  **settled, bloom-off** frame, or every pixel differs.
- The first run's `power:62` drift was a test artefact (a frame ramped the
  charge between two evaluates); fixed by one synchronous evaluate.
- SwiftShader renders the three path at ~3 fps — a software cost, not a
  player-machine number; carried into bead 126.

## Decisions taken

- **SHIP behind the flag, not to players.** Default stays 2D; the three path
  is opt-in via `?renderer=three` until bead 126 measures real hardware +
  Firefox. Smallest, safest, reversible.
- **Parity measured pixel-exact, not eyeballed.** 0/120000 on the settled
  bloom-off frame is the no-regression proof; the side-by-side PNGs are the
  visual record.
- **FX judged with native eyes**, no vision MCP: the GPU explosion reads
  hotter and more alive than the 2D stamp — the FX layer pays.
- **Follow-up bead 126** carries real-hardware fps, Firefox BiDi (or
  UNVERIFIED record), production FX pass and mount points (§3.0).