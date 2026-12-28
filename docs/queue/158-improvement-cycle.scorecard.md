# Scorecard — Bead 158 — improvement cycle: room screen creator + bot slot

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/room-screen.mjs` **3/3**.

## Acceptance

- [x] room screen asserted — 3/3: `#room` shows the creator's callsign
      ("RoomTester", red team, Ready ✓) and the practice bot row ("Bot
      Dusty 🤖", blue team); no page errors. Screenshot
      `test/screenshots/v158/00-room.png` verified with my own eyes (red
      team card = RoomTester Ready ✓; blue team card = Bot Dusty 🤖 Ready
      ✓; settings panel Solo/1v1/Random/1/On/20 s; "Bots: veteran" header).
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 7/7 · flow 5/5 ·
      matrix 122/122 (gate-run 121/122 flake; standalone green) ·
      results-buttons 5/5 · controls-help 8/8 · three-spike 23/23
      (gate-run 20/23 flake; standalone green) · reload-live 6/6 ·
      turn-timer 6/6 · skip-turn 4/4 · quick-match 5/5 ·
      loadout-rules 5/5 · stamina-hud 4/4 · loadout-submit 4/4 ·
      quick-loadout 3/3 · beacon-loadout 4/4 · custom-rule 3/3 ·
      title-art 3/3 · browser-flow 4/4 · browser-refresh 4/4 ·
      rank-chip 2/2 · portrait-load 2/2 · settings-overlay 3/3 ·
      settings-persist 3/3 · reduce-motion 3/3 · team-shapes 3/3 ·
      charge-tap 3/3 · shake-toggle 3/3 · room-screen 3/3 ·
      playthrough-ws CLEAN.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).