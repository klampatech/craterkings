# Spike 003 — input parity (bead 00i)

**Verdict: VALIDATED.** The same mouse position maps to the same world point
and sends the same `angle`/`power` in both paths. The flag changes rendering
only; input binding (`bindInput`) is shared and untouched.

## Measured (2026-12-27, `test/three-spike.mjs`, server `:3811`)

- Pinned state (player at 600,400 facing right; camera/zoom fixed; weapon
  `s1`), real `mousemove` dispatched at a fixed client offset:
  `mouseWorld = (-100.0, -200.0)`, `aimDeg = 50` — **identical in both
  paths** (2D baseline and `?renderer=three`).
- Firing with pinned charge (`charging=true, power=60`, one synchronous
  evaluate so no frame ramps the power in between): both paths send
  `{t:'shot', shot:'s1', angle:0.8726646259971648, power:60}` —
  **identical payload**, captured by wrapping `WebSocket.prototype.send`
  in the page (`window.__sent`).
- The GL overlay canvas is `pointer-events:none`, so mouse events land on the
  same 2D canvas in both paths — input parity is structural, not tuned.

## Why it holds

`updateAim()`/`fireShot()`/`send()` are the same code in both paths; the
three branch only mirrors the rendered frame. The first run of this spike
drifted to `power:62` because a frame ran between the charge-set and the
release evaluates — fixed by doing both in one synchronous evaluate; the
drift was a test artefact, not a gameplay difference.