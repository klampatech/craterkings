# Scorecard — Bead 138 — improvement cycle: loadout submit button state

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/loadout-submit.mjs` **4/4**.

## Acceptance

- [x] submit-button state asserted per real contract — 4/4: 0 selected →
      disabled ("0/6"); 6 selected → enabled ("6/6"); 5 selected → disabled
      again ("5/6"); no page errors. Screenshot
      `test/screenshots/v138/00-submit-state.png`. Real contract read from
      `updateSubmitBtn`: ready = selLoadout.length === 6 (non-beacon/quick).
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 7/7 · flow 5/5 ·
      matrix 122/122 · results-buttons 5/5 · controls-help 8/8 ·
      three-spike 23/23 · reload-live 6/6 · turn-timer 6/6 ·
      skip-turn 4/4 · quick-match 5/5 · loadout-rules 5/5 ·
      stamina-hud 4/4 · loadout-submit 4/4 · playthrough-ws CLEAN.
      (All green in a single contended run this time — no flakes.)
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Decisions taken

- **Contract read from the code, not guessed:** `updateSubmitBtn` gates on
  exactly 6 for non-beacon/non-quick; the assertion follows it (0 → off,
  6 → on, 5 → off). The quick/beacon branches (always-on / ≤3) are out of
  this bead's scope and left unasserted, recorded here.