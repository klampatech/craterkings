# Scorecard — Bead 133 — improvement cycle: Skip turn passes the turn

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/skip-turn.mjs` **4/4**.

## Acceptance

- [x] skip-turn asserted (pass sent + turn advances) — 4/4: on my turn
      `#btnSkipTurn` sends `{t:'pass'}` (WS capture) and my `myTurn`
      clears (the bot acts); no page errors. Screenshot
      `test/screenshots/v133/00-after-skip.png`.
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 7/7 · flow 5/5 ·
      matrix 122/122 · results-buttons 4/4 · controls-help 8/8 ·
      three-spike 23/23 (the gate run's 7/8 was an early-abort flake;
      standalone re-run 23/23) · reload-live 6/6 · turn-timer 6/6 ·
      skip-turn 4/4 · playthrough-ws CLEAN.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Decisions taken

- **Assert the wire, not just the screen:** the WS capture proves `{t:'pass'}`
  is sent; the turn-advance check proves the server honours it. The button
  alone (no wire proof) would not catch a client-side no-op.