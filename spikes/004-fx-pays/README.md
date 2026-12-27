# Spike 004 — fx pays (bead 00i)

**Verdict: the GPU explosion reads better; real-GPU cost UNMEASURED (no GPU
in this harness).** One explosion, both paths, captured and looked at with
the lane's own eyes.

## Captures (2026-12-27, `test/three-spike.mjs`, server `:3811`)

- `spikes/004-fx-pays/gpu-explosion.png` — three.js path: white-hot core,
  orange debris sparks thrown on arcs, soft grey smoke puffs rising,
  UnrealBloomPass halo (strength 1.15, radius 0.6, threshold 0.85 so only
  the additive core blooms — the pastel sky stays crisp), captured 350 ms
  into the flash (core fading, sparks + smoke alive).
- `spikes/004-fx-pays/canvas2d-burst-*.png` — canvas 2D path: the real
  impact FX (ellipse + dot ring) across the shot's impact, 8-frame burst.
  (The burst lands on the desert world's flight/impact frames; the impact
  FX itself is the modest ellipse-and-dots the 2D path always drew.)

## The lane's eyes (native vision, no MCP)

The GPU explosion is **better**: the core reads hotter, the debris sparks
carry motion and glow, the smoke gives mass, and the bloom halo sells the
energy. The 2D impact is a flat ellipse + dots — serviceable, but it does
not read as an explosion so much as a stamp. The GPU version is the one a
player would call "boom".

## Frame cost (recorded, with the CPU/GPU split stated honestly)

- 2D path: **60 fps** over 1 s (rAF-limited).
- three + bloom: **2.9–4 fps** over 1 s on **ANGLE/Vulkan SwiftShader — a
  software rasteriser**. There is no GPU in this harness, so the
  CPU/GPU split on real hardware is **UNMEASURED**; the 3 fps figure is the
  software cost of bloom + particle sprites, not a player-machine number.
  Kyle plays on Firefox on a MacBook — Firefox is **UNVERIFIED** here (no
  WebDriver BiDi attach in this lane; the lane drives Chromium only).
  Both gaps are carried into the follow-up build bead (`126`).

## What decides SHIP vs DROP

The FX layer demonstrably pays visually (above). The open question is cost
on real GPUs and Firefox — measurable only outside this harness. Hence the
verdict is SHIP-behind-the-flag with a follow-up bead that measures on real
hardware before the three path ever becomes default.