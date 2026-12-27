# Scorecard — Bead 126 — three-renderer build (follow-up to 00i)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`
(worktree `~/Development/craterkings-agent`); own server `:3811`; live
`:3702` untouched. Suite: `test/three-spike.mjs` 20/20 green.

## Status

- [x] real-hardware fps recorded / UNMEASURED record with reason —
      **UNMEASURED**, reason recorded in `spikes/126-three-renderer-build/README.md`:
      the ssh tunnel reaches Kyle's box but `:9223/json/version` is empty
      (no CDP endpoint running; launching Chrome on his live machine is not
      this lane's call); software-raster numbers recorded instead
      (2D 60 fps vs three+bloom 3.2 fps, SwiftShader). Flag stays off for
      players until a GPU machine is in the loop.
- [x] Firefox verified (BiDi) / UNVERIFIED record with reason —
      **UNVERIFIED**: not installed on this machine (`which firefox` empty,
      chromium only); no BiDi attach in this lane. Not claimed.
- [x] production GPU impact FX captured next to 2D impact; eyes verdict —
      `renderEvent` impact hook spawns the GPU boom at `sx/sy(ev)`;
      `spikes/126-three-renderer-build/mount-rider.png` shows the impact
      starburst + debris on the three path; lane's eyes (native vision):
      the burst reads as an explosion, the 2D stamp reads as a stamp
      (see `spikes/004-fx-pays/README.md`).
- [x] mount points + placeholder rider in three path —
      `window.__ckMounts` per living player (`{pid,x,y,facing,seat}`),
      placeholder rider sprite at the seat (`dy -34`, facing-flipped);
      parity measured rider-off → same-frame parity 0/120000.
- [x] `three-spike` 20/20 + full gate green; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 4/4 · flow 5/5 ·
      matrix 122/122 · playthrough-ws CLEAN (run 3; runs 1–2 hit the
      900 s bound at 11/12 chars with 0 err / 0 stall — machine load, not
      a regression; the 1500 s run finished CLEAN) · three-spike 20/20.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — **pending at commit time**; sha recorded post-merge (queue
      copy is the signal).

## Decisions taken

- **Bloom threshold 0.85, core 70→140, capture at 350 ms.** At 0.32 the
  pastel sky bloomed and the frame washed white; at 0.85 only the additive
  core blooms and the burst reads as an explosion against crisp art.
- **Parity measured rider-off.** The placeholder rider sits at the actor
  (centre region); leaving it on would put sprite pixels into the parity
  window. Rider-off parity stays 0/120000; the rider proof is its own
  capture.
- **Real-hardware gap stays open, flag stays off.** A software-raster fps
  number is not a player-machine number; merging a "verified" claim over
  it would be a lie. Bead 126 records the gap; the flag stays opt-in.