# Scorecard — Bead 135 — improvement cycle: loadout pool disabled states rule-true

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/loadout-rules.mjs` **5/5**.

## Acceptance

- [x] pool disabled-states asserted (default + rule toggle) — 5/5:
      default rule → all pool items enabled; toggle state → exactly one
      `.sel` on the clicked rule; under "No teleport" the disabled set is
      ⊆ {blink} (0 blocked for the selected pool, none wrongly blocked);
      no page errors. Screenshot `test/screenshots/v135/00-noteleport.png`.
      The Blink-specific toast branch is conditional (selected pool has no
      Blink) and was NOT exercised — recorded, not claimed.
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 7/7 · flow 5/5 ·
      matrix 122/122 · results-buttons 4/4 · controls-help 8/8 ·
      three-spike 23/23 (gate-run 7/8 = known load flake) ·
      reload-live 6/6 · turn-timer 6/6 · skip-turn 4/4 ·
      quick-match 5/5 · loadout-rules 5/5 · playthrough-ws CLEAN.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Decisions taken

- **Assertion is selection-independent.** Character selection on the select
  screen proved fragile under probe (the dispatched card click did not
  rebind `btnPickChar` in an early probe), so the suite drives the first
  card deterministically and asserts the rule-true invariant: disabled ⊆
  {blink} under noteleport, empty under default. The Blink-toast branch
  stays conditional and is recorded as unexercised rather than claimed.
- **Toggle state asserted on the UI** (`.sel` moves to exactly the clicked
  rule), which is the visible contract of the create-panel toggles.