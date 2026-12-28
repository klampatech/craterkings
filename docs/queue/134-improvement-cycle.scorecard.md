# Scorecard — Bead 134 — improvement cycle: quick-match flow reaches a live match

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/quick-match.mjs` **5/5**.

## Acceptance

- [x] quick-match flow asserted (queue → live frame) — 5/5: `queued` ack
      (key + count) via WS capture; queue backfills bots (15 s) → room →
      select/loadout as usual → live `#game` frame with round HUD within
      the bounded wait; no page errors. Screenshot
      `test/screenshots/v134/00-quick-live.png` shows the full live HUD
      (turn order, Round 1, timer 20, wind arrow, both fighters, loadout).
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 7/7 · flow 5/5 ·
      matrix 122/122 · results-buttons 4/4 · controls-help 8/8 ·
      three-spike 23/23 (gate-run 7/8 and skip-turn 2/4 were load flakes;
      standalone re-runs green) · reload-live 6/6 · turn-timer 6/6 ·
      skip-turn 4/4 · quick-match 5/5 · playthrough-ws CLEAN.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Decisions taken

- **The quick flow keeps the client's select/loadout steps.** The server
  queues and backfills bots, but the client still picks a character and
  submits a loadout before the match starts — the test walks that path
  (room → tc-action → select → pick → loadout → submit) inside the bounded
  wait rather than waiting straight for `#game`.
- **Queued ack asserted on the wire** (WS capture), not via a toast — the
  ack is the contract that the queue accepted the join.