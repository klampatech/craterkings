# Bead 126 — three-renderer build: real-hardware verification + production FX

Follow-up to bead 00i (verdict SHIP behind `?renderer=three`). This bead
carries the two UNMEASURED gaps and builds the production FX + mount layer.
Default stays canvas 2D; the three path stays flag-gated.

## Real-hardware fps — UNMEASURED (recorded with the reason)

- The ssh tunnel to Kyle's box (`kylelampa@100.79.235.118`, `-L 9223`)
  reaches the machine, but `curl localhost:9223/json/version` over the
  tunnel returns nothing — **no Chrome DevTools endpoint is running there**;
  Chrome is not launched with remote debugging, and launching it on Kyle's
  live machine is not this lane's call.
- Firefox is **not installed on this machine** (`which firefox` empty;
  only chromium present), so the BiDi route is unavailable here.
- Measured instead (software rasteriser, recorded as such): 2D 60 fps vs
  three+bloom 3.2 fps over 1 s on ANGLE/Vulkan SwiftShader. The real-GPU
  number stays UNMEASURED until a machine with a GPU (and a CDP/BiDi
  endpoint) is in the loop. **The flag stays off for players until then.**

## Firefox — UNVERIFIED (recorded with the reason)

Not installed here; no BiDi attach available in this lane. Not claimed.

## Production FX pass (under the flag)

- `client/js/three-path.js` hooks `game.renderEvent`: every REAL
  `impact` event spawns the GPU explosion (core flash + debris + smoke +
  bloom) at its screen point — `game.sx(ev.x), game.sy(ev.y)`. The 2D
  impact stamp is untouched on the default path.
- Capture: `spikes/126-three-renderer-build/mount-rider.png` shows the
  impact starburst + glowing debris on the three path mid-match.
- Lane's eyes (native vision): the GPU burst reads as an explosion; the 2D
  stamp reads as a stamp. (See `spikes/004-fx-pays/README.md`.)

## Mount points (§3.0) + placeholder rider

- `window.__ckMounts` exposes one anchor per living player:
  `{pid, x, y, facing, seat:{dx: facing*2, dy: -34}}` — the seat line the
  aim solve already uses (`me.y - 34`), so a rider attached later sits
  where the muzzle does.
- Placeholder rider silhouette (ink head + torso sprite) renders at the
  seat, facing-flipped; `mount-rider.png` shows it riding.
- Parity is measured with the rider OFF (it sits at the actor, i.e. in the
  centre region) — same-frame parity stays 0/120000.

## Verification

- `test/three-spike.mjs` 20/20 green on `:3811` (flag on and off).
- Full gate re-run green on `:3811` (in-process + browser suites).
- Nothing weakened; default 2D untouched.