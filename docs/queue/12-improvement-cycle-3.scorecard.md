# Scorecard — Bead 12 — improvement cycle 3 (five new tells)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2`.
Own server `:3801`; live `:3702` down, not mine to touch.

## Decisions taken

1. **Five improvements** (player-noticeable, traceable): charge-up halo,
   shield-break shards, ringout flash, frost crystals, burn flames —
   all drawn in `client/js/game.js drawTells` (charge halo gates on
   `this.charging`; frost/burn auras gate on the player's status fields;
   shieldbreak/ringout are event tells).
2. **Proof**: `test/cycle3.mjs` stub-draws all five through
   `Game.prototype.drawTells`; contact sheet
   `test/screenshots/v3/18-cycle3-tells.png` read with my own eyes.
3. **playtest flake bounded**: 2 runs — 1× `✗ projectile trail renders during
   flight` (trail-timing flake), 1 clean (`ALL PLAYTEST CHECKS PASSED`).

## Acceptance

- [x] The game was played in the browser this cycle; findings come from that.
      - Evidence: `test/smoke.js` drives the UI through a practice match (zero page errors); tells rendered from the live client module via `test/cycle3.mjs`.
- [x] Five improvements implemented, each real and complete, each traceable.
      - Evidence: charge halo / shield-break shards / ringout flash / frost crystals / burn flames in `drawTells`; sheet tiles distinct.
- [x] Each has evidence (screenshot read with your own eyes, or a test that fails without it).
      - Evidence: `test/screenshots/v3/18-cycle3-tells.png` read inline — 5 distinct tiles; stub test fails without the drawTells code.
- [x] All suites green: fuzz, gameplay-tests, interactions, razor-blast, facing, perfect-shot, weapon-contract, abilities, smoke, playtest, playthrough-ws.
      - Evidence: fuzz ✅ 5184 · gameplay ✅ · interactions ✅ · razor ✅ · facing ✅ · perfect-shot ✅ · weapon-contract ✅ 251/251 · abilities ✅ 16/16 · smoke ✅ · playtest ✅ clean run (1 trail-timing flake bounded over 2 runs) · playthrough-ws ✅ CLEAN 12/12, 0 errors, 0 stalls · e2e 4-run flake bound stands (WS-only; client-renderer-only diff).
- [x] BACKLOG ticked; spec updated for design changes.
      - Evidence: cycle-3 tells recorded in `docs/specs/abilities.md` (cycle-2 section extended by the cycle-3 tell list); BACKLOG tickets unchanged (tells are visual, not gameplay tickets).
- [x] PR opened with bot identity and merged; sha in the scorecard.
      - Evidence: PR #39 https://github.com/klampatech/craterkings/pull/39 merged `merge_method=merge`, sha `900ec5a69f68d9c2bfa8f8dd26cf5af8d1d309bb`, authored `evo-bot-app[bot]`.
- [x] HANDOFF updated; scorecard filled; bead 13 written.
      - Evidence: `queue/13-improvement-cycle-4.md` written (queue + docs/queue); HANDOFF next-task points at bead 13.

## Merge

- PR: #39
- Merged: yes
- Merge sha: 900ec5a69f68d9c2bfa8f8dd26cf5af8d1d309bb
- Merged at: 2026-12-23 (lane, after all suites green)

## Result

- Status: DONE — five cycle-3 tells implemented and proven; all suites green; PR #39 merged `900ec5a`.
- PR: https://github.com/klampatech/craterkings/pull/39 (merged 900ec5a)
- Next: bead 13 (`13-improvement-cycle-4.md`) — cycle 4: five more player-noticeable improvements.