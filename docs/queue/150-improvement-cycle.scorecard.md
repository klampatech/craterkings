# Scorecard — Bead 150 — improvement cycle: settings overlay open/close

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/settings-overlay.mjs` **3/3**.

## Acceptance

- [x] settings open/close asserted — 3/3: menu gear FAB (`#btnSettingsOpen`)
      opens `#settings` (visible); `#btnSettingsBack` returns to `#menu`
      with settings hidden; no page errors. Screenshot
      `test/screenshots/v150/00-settings.png`.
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
      portrait-load 2/2 · settings-overlay 3/3 · playthrough-ws CLEAN.
      ALL 31 suites green in a single run, zero reds — no flakes this run.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).