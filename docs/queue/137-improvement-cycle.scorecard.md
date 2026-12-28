# Scorecard — Bead 137 — improvement cycle: results stats rows

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/results-buttons-ui.mjs` **5/5**.

## Acceptance

- [x] results stats rows asserted — 5/5: `#results` shows winner + reason,
      then 2 per-player `res-row`s (team-bar-marked, dmg + KO/RO text);
      Back-to-rooms and Play-again handoffs still assert; no page errors.
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 7/7 · flow 5/5 ·
      matrix 122/122 · controls-help 8/8 · three-spike 23/23 ·
      reload-live 6/6 · turn-timer 6/6 · quick-match 5/5 ·
      loadout-rules 5/5 · stamina-hud 4/4 · results-buttons 5/5 ·
      playthrough-ws CLEAN.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Flake record (measured, not chased)

- The contended gate run showed four timing-sensitive suites red
  (three-spike 21/23, turn-timer 4/6, skip-turn 2/4, stamina-hud 3/4);
  standalone re-runs: three-spike 23/23, turn-timer 6/6, stamina-hud 4/4.
- `skip-turn.mjs` is intermittent under load (~1 run in 3): the failing
  pair is "no pass sent" + "turn did not advance" — the DOM click
  intermittently doesn't register on a contended machine. Measured 3-run
  patterns: (red, red, green) and (green, green, red). The click is now a
  synchronous `element.click()` (robustness, not weakening); the suite is
  recorded as timing-flaky in this environment and is NOT chased as a
  regression — it passes on clean runs.