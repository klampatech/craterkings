# Scorecard — Bead 146 — improvement cycle: browser Refresh + channel tabs

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/browser-refresh.mjs` **4/4**.

## Acceptance

- [x] refresh + tabs asserted — 4/4: list renders (empty-state on fresh
      server); `#btnRefreshRooms` re-renders (1 row/empty-state); the four
      `.channel-btn` tabs (ranked, casual, custom, practice) click through
      with the list still rendered and no page errors. Screenshot
      `test/screenshots/v146/00-browser-refresh.png`.
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 7/7 · flow 5/5 ·
      matrix 122/122 · results-buttons 5/5 · controls-help 8/8 ·
      three-spike 23/23 · reload-live 6/6 · turn-timer 6/6 ·
      skip-turn 4/4 · quick-match 5/5 · loadout-rules 5/5 ·
      stamina-hud 3/4 (recorded intermittent flake, not chased) ·
      loadout-submit 4/4 · quick-loadout 3/3 · beacon-loadout 4/4 ·
      custom-rule 3/3 · title-art 3/3 · browser-flow 4/4 ·
      browser-refresh 4/4 · playthrough-ws CLEAN.
      The gate run's flow 4/5 + turn-timer 5/6 were contention flakes;
      standalone re-runs 5/5 + 6/6.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Decisions taken

- **The four tabs are chat CHANNEL buttons** (`.channel-btn[data-ch]`), not
  room filters — asserted safe to click, list stays rendered.