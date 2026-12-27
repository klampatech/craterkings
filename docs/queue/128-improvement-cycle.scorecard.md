# Scorecard — Bead 128 — improvement cycle: mount anchors (§3.0)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/three-spike.mjs` **23/23**.

## Acceptance

- [x] mount anchor probe green — anchor tracks the LIVE player (x/y/facing
      equal live values, seat dy = -34); facing flips with the real `face`
      key action (q → facing=-1); x follows after a real `move` (d). The
      probe drives real key actions, not client-side mutations: server
      `state` packets overwrite client mutations, so a pinned probe is not
      valid (first attempt proved it — anchor read 127 while live read 143
      one frame apart).
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 4/4 · flow 5/5 ·
      matrix 122/122 · results-buttons 4/4 · three-spike 23/23 ·
      playthrough-ws CLEAN (0 err, 0 stall).
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Decisions taken

- **Probe drives real actions, not pinned state.** An earlier probe mutated
  `players[]` client-side and read the anchor — server `state` packets
  overwrite client mutations, so the anchor legitimately lagged/differed.
  Real `q`/`d` key actions + live-state comparison is the honest probe.
- **Anchor catch-up wait 900 ms** after a move (two mirror frames at the
  ~3 fps software raster) so the x assertion compares like with like.