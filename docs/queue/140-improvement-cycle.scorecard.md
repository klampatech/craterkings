# Scorecard — Bead 140 — improvement cycle: quick (Crate Rush) loadout always-on

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/quick-loadout.mjs` **3/3**.

## Acceptance

- [x] quick loadout always-on asserted — 3/3: Crate Rush mode (`quickMode`
      = `quick`) → loadout shows NO pool, submit labeled "To battle!" and
      ENABLED at 0 selected; clicking it starts the live `#game`. Screenshot
      `test/screenshots/v140/00-quick-loadout.png` verified with my own
      eyes (crate-rush hint panel + enabled "To battle!").
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 7/7 · flow 5/5 ·
      matrix 122/122 · results-buttons 5/5 · controls-help 8/8 ·
      three-spike 23/23 (gate-run 22/23 + turn-timer 4/6 were
      contention flakes; standalone re-runs green) · reload-live 6/6 ·
      turn-timer 6/6 · skip-turn 4/4 · quick-match 5/5 ·
      loadout-rules 5/5 · stamina-hud 4/4 · loadout-submit 4/4 ·
      quick-loadout 3/3 · playthrough-ws CLEAN.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Decisions taken

- **Crate Rush is mode `quick`, not the default.** The default `quickMode`
  option is `score`; the always-on branch only runs for mode `quick`. The
  test selects it explicitly — asserting the default mode's loadout would
  assert the wrong contract.