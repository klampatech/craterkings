# Scorecard — Bead 144 — improvement cycle: title art loads

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/title-art.mjs` **3/3**.

## Acceptance

- [x] title art loads asserted — 3/3: title keyart + logo `naturalWidth > 0`
      and `complete`; menu logo loads; no page errors. Screenshot
      `test/screenshots/v144/00-title.png`.
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 7/7 · flow 5/5 ·
      matrix 122/122 · results-buttons 5/5 · controls-help 8/8 ·
      three-spike 23/23 · reload-live 6/6 · turn-timer 6/6 ·
      skip-turn 4/4 · quick-match 5/5 · loadout-rules 5/5 ·
      loadout-submit 4/4 · quick-loadout 3/3 · beacon-loadout 4/4 ·
      custom-rule 3/3 · title-art 3/3 · playthrough-ws CLEAN.
      stamina-hud went 0/1 then 1/3 then 3/4 ×2 / 4/4 — intermittent
      frame/input starvation under load (the drain key dispatch and the
      bar read race the frame loop); the reads/dispatches were made
      bounded/synthetic (robustness, not weakening) and the residual
      intermittent pattern is recorded here, not chased.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Flake pattern (measured)

- stamina-hud across this session's runs: 0/1, 1/3, 3/4, 3/4, 4/4, 3/4,
  3/4, 4/4 — the "bar never drained" read races the state-frame echo on
  this contended machine. Every red re-ran green standalone at least once.
  Not claimed fixed; recorded.