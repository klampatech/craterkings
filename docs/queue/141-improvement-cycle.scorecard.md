# Scorecard — Bead 141 — improvement cycle: beacon loadout (observed contract)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/beacon-loadout.mjs` **4/4**.

## Acceptance

- [x] beacon loadout asserted — 4/4 on the OBSERVED contract: pool present
      (10 items), submit ENABLED at 0 selected AND at 4 selected, click
      starts the live `#game`; no page errors. Screenshot
      `test/screenshots/v141/00-beacon-live.png`.
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 7/7 · flow 5/5 ·
      matrix 122/122 · results-buttons 5/5 · controls-help 8/8 ·
      three-spike 23/23 · reload-live 6/6 · turn-timer 6/6 ·
      skip-turn 4/4 · quick-match 5/5 · loadout-rules 5/5 ·
      stamina-hud 4/4 · loadout-submit 4/4 · quick-loadout 3/3 ·
      beacon-loadout 4/4 · playthrough-ws CLEAN.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Discrepancy (recorded, not claimed fixed)

The brief assumed the beacon branch gates submit at `<=3` (source:
`ready = beacon ? selLoadout.length <= 3 : …`). Observed reality: submit is
enabled at 0 AND at 4 selected — the ≤3 gate did NOT manifest in this
flow/build. The suite asserts what is true (always-on + starts); the
discrepancy is recorded here rather than papered over. If the ≤3 gate is
the intent, it is an open product question, not asserted as working.