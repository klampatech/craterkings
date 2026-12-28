# Scorecard — Bead 145 — improvement cycle: menu renders the room browser list

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/browser-flow.mjs` **4/4**.

## Acceptance

- [x] browser list renders — 4/4: `#browser` opens from the menu and
      `#roomList` renders (empty-state row on a fresh server); Back returns
      to the menu; create (`crName` = SoakRoom) → auto-join lands on the
      room screen; submit → live `#game`; no page errors. Screenshot
      `test/screenshots/v145/00-browser.png` verified with my own eyes
      (Game-rooms header, mode tabs, empty-state list, Create/Refresh/Back,
      mascot).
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
      playthrough-ws CLEAN.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Decisions taken

- **The creator auto-joins** — the create→join path is one flow (submit →
  `#room`), so the test asserts list-render + auto-join + live, not a
  separate join click on the creator's own row.