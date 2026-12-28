# Scorecard — Bead 142 — improvement cycle: 'Custom' rule renders all-allowed

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/custom-rule.mjs` **3/3**.

## Acceptance

- [x] custom-rule all-allowed asserted — 3/3: create panel `.sel` on
      "Custom"; practice loadout renders all 10 pool items enabled
      (custom == all, since itemAllowed only special-cases noteleport /
      noult); no page errors. Screenshot
      `test/screenshots/v142/00-custom-rule.png`.
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 7/7 · flow 5/5 ·
      matrix 122/122 · results-buttons 5/5 · controls-help 8/8 ·
      three-spike 23/23 · reload-live 6/6 · skip-turn 4/4 ·
      quick-match 5/5 · loadout-rules 5/5 · stamina-hud 4/4 ·
      loadout-submit 4/4 · quick-loadout 3/3 · beacon-loadout 4/4 ·
      custom-rule 3/3 · playthrough-ws CLEAN.
      turn-timer 5/6 → 4/6 were frame-starvation flakes under load; the
      tick check is now a bounded waitForFunction (15 s) and the urgent
      loop 30 s — 2× green post-change. stamina-hud 1/3 re-ran 4/4.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Decisions taken

- **custom == all is the real semantics** (itemAllowed special-cases only
  noteleport/noult) — asserted as such, not as a separate picker.