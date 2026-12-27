# Scorecard — Bead 131 — improvement cycle: reload-mid-match clean + fresh restart

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/reload-live.mjs` **6/6**.

## Acceptance

- [x] reload-mid-match: menu up, no stuck overlays, no errors; restart fresh —
      6/6: first live frame; reload lands on `#menu` with `#game`/`#results`
      hidden (socket close → leaveRoom → abortMatch ends the old match —
      the brief's "reload shows the live match" premise was wrong and is
      corrected in the brief); Practice restarts a fresh live frame with the
      round HUD; no page errors. Screenshots `test/screenshots/v131/`.
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 7/7 · flow 5/5 ·
      matrix 122/122 · results-buttons 4/4 · controls-help 8/8 ·
      three-spike 23/23 (payload capture made turn-order-proof: bounded
      retry keyed on myTurn; 2 consecutive runs 23/23) ·
      reload-live 6/6 · playthrough-ws CLEAN.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Decisions taken

- **The brief's premise was wrong; corrected, not chased.** Nothing resumes
  a half-run practice match on reload: socket close aborts the match and
  deletes the bot-only room. The deterministic truth asserted is: reload →
  clean menu (no stuck overlay), Practice → fresh live frame.
- **Payload capture is turn-order-proof.** Random turn order made a single
  fire land on the bot's turn (refused, null payload). The fire is now a
  bounded retry keyed on `myTurn` — deterministic, not weakened.