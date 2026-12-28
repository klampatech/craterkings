# Scorecard — Bead 160 — improvement cycle: custom in-game chat send

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/game-chat.mjs` **3/3**.

## Acceptance

- [x] custom in-game chat asserted — 3/3: the match chat input is collapsed
      until the "Chat" quick-chat button toggles `#gameChat` open (the flow
      clicks it first — the real contract); type "gl hf all" → send → the
      line renders in `#chatLogGame` with class `me`; input cleared; no
      page errors. Screenshot `test/screenshots/v160/00-game-chat.png`.
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 7/7 · flow 5/5 ·
      matrix 122/122 · results-buttons 5/5 · controls-help 8/8 ·
      three-spike 23/23 · reload-live 6/6 · turn-timer 6/6 ·
      skip-turn 4/4 · quick-match 5/5 · loadout-rules 5/5 ·
      stamina-hud 4/4 · loadout-submit 4/4 · quick-loadout 3/3 ·
      beacon-loadout 4/4 · custom-rule 3/3 · title-art 3/3 ·
      browser-flow 4/4 · browser-refresh 4/4 · rank-chip 2/2 ·
      portrait-load 2/2 · settings-overlay 3/3 · settings-persist 3/3 ·
      reduce-motion 3/3 · team-shapes 3/3 · charge-tap 3/3 ·
      shake-toggle 3/3 · room-screen 3/3 · room-chat 3/3 ·
      game-chat 3/3 · playthrough-ws CLEAN.
      ALL 35 suites green in a single run, zero reds.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Decisions taken

- **The match chat input is collapsed until the "Chat" quick-chat button
  toggles `#gameChat`** — the flow must open it first (same contract
  controls-help already relies on). Asserted as the real behavior.