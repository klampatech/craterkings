# Scorecard — Bead 132 — improvement cycle: in-match turn timer countdown

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/turn-timer.mjs` **6/6**.

## Acceptance

- [x] countdown visible/ticking + auto-fire asserted — 6/6: on my turn
      `#timerBox` shows the server turnTime (**20** — `TURN_TIME` in
      `shared/data.js`; the brief's "30 s" was wrong and is corrected in
      the brief), ticks down (20 → 19), goes `.urgent` at ≤5 (screenshot
      `00-urgent.png` shows the red 5 chip), and the server auto-fires on
      expiry (replay plays); no page errors.
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 7/7 · flow 5/5 ·
      matrix 122/122 · results-buttons 4/4 · controls-help 8/8 ·
      three-spike 23/23 · reload-live 6/6 · turn-timer 6/6 ·
      playthrough-ws CLEAN (0 err, 0 stall).
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Decisions taken

- **The countdown is the server's `turnTime`, not a client constant.**
  `this.timer = m.turnTime` on `yourTurn`; `TURN_TIME = 20`. Asserting
  "20" pins the server value; the brief's 30 s was stale.
- **Auto-fire observed via the replay**, not via a socket tap: the client
  plays the server-shot replay (`playing` true) — that is what a player
  sees when the timer expires, and it is what keeps the match from
  wedging.