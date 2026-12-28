# Scorecard — Bead 136 — improvement cycle: stamina HUD drain / per-turn reset

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/stamina-hud.mjs` **4/4**.

## Acceptance

- [x] stamina drain + reset asserted — 4/4: turn start bar full (100%);
      one move drains to 75% (Marlo stamina 4); skip → bot acts → next my
      turn → full again (per-turn reset); no page errors. Screenshot
      `test/screenshots/v136/00-drained.png` shows the drained bar.
      NOTE: the model is a per-turn budget (moveUsed resets each turn),
      not a time regen — the brief's "regenerates at rest" is the
      per-turn reset; asserted as such.
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 7/7 · flow 5/5 ·
      matrix 122/122 · results-buttons 4/4 · controls-help 8/8 ·
      three-spike 23/23 (gate-run 21/23 and the standalone 7/8 were load
      flakes — the 15 s myTurn wait timed out under contention; re-run
      green) · reload-live 6/6 · turn-timer 6/6 · skip-turn 4/4 ·
      quick-match 5/5 · loadout-rules 5/5 · stamina-hud 4/4 ·
      playthrough-ws CLEAN.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Decisions taken

- **Per-turn reset, not time regen.** `staminaFill = (ch.stamina −
  moveUsed)/ch.stamina`; moveUsed resets each turn. The assertion follows
  the real contract: full at turn start, −1 step per move, full again next
  turn.