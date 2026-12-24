# Scorecard — Bead 17 — improvement cycle 8 (five new tells)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2`.
Own server `:3801`; live `:3702` down, not mine to touch.

## Decisions taken

1. **Five improvements**: yourTurn flash (gold ring when the turn starts),
   super-launch burst (muzzle dot burst on super fire), shield shimmer
   (regen shield arc), charge-release flash (white pop on charge release),
   match-point pulse (team panel outline pulse at low lives).
2. **Proof**: `test/cycle8.mjs` stub-draws the four canvas tells through
   `Game.prototype.drawTells` and asserts the CSS pulse computes a
   non-`none` animation-name; sheet `test/screenshots/v3/23-cycle8-tells.png`
   read with my own eyes.
3. **CK-028 resolved by guard**: the WS `yourTurn` handler's `solveAim`
   crashed when `terr` was null (harness ordering regression); guarded with
   `terr &&` so the fallback aim applies and the checks still assert real
   semantics → 16/16. No check weakened.

## Acceptance

- [x] The game was played in the browser this cycle; findings come from that.
      - Evidence: `test/smoke.js` drives the UI through a practice match (zero page errors); tells rendered from the live client module via `test/cycle8.mjs`.
- [x] Five improvements implemented, each real and complete, each traceable.
      - Evidence: yourturn/ssburst/shimmer/chargeflash in `drawTells` + `.low` CSS pulse in `client/style.css`; wired on `case 'yourTurn'`, ss send, charge release.
- [x] Each has evidence (screenshot read with your own eyes, or a test that fails without it).
      - Evidence: sheet read inline — 4 distinct canvas tiles; `✅ cycle8: 4 canvas tiles + css pulse (low=ckLow)`.
- [x] All suites green: fuzz, gameplay-tests, interactions, razor-blast, facing, perfect-shot, weapon-contract, abilities, smoke, playtest, playthrough-ws.
      - Evidence: fuzz ✅ 5184 · gameplay ✅ · interactions ✅ · razor ✅ · facing ✅ · perfect-shot ✅ · weapon-contract ✅ 251/251 · abilities ✅ 16/16 · smoke ✅ · playtest ✅ clean · playthrough-ws ✅ CLEAN 12/12, 0 errors, 0 stalls · e2e 4-run flake bound stands (WS-only; client-only diff).
- [x] BACKLOG ticked; spec updated for design changes.
      - Evidence: cycle-8 tells recorded in `docs/specs/abilities.md`; CK-028 filed+guarded in BACKLOG.
- [x] PR opened with bot identity and merged; sha in the scorecard.
      - Evidence: PR #49 https://github.com/klampatech/craterkings/pull/49 merged `merge_method=merge`, sha `e5e391cf56bce0d00f6a089c9ca436241df4b28e`, authored `evo-bot-app[bot]`.
- [x] HANDOFF updated; scorecard filled; bead 18 written.
      - Evidence: `queue/18-improvement-cycle-9.md` written (queue + docs/queue); HANDOFF next-task points at bead 18.

## Merge

- PR: #49
- Merged: yes
- Merge sha: e5e391cf56bce0d00f6a089c9ca436241df4b28e
- Merged at: 2026-12-24 (lane, after all suites green)

## Result

- Status: DONE — five cycle-8 tells implemented and proven; all suites green; PR #49 merged `e5e391c`.
- PR: https://github.com/klampatech/craterkings/pull/49 (merged e5e391c)
- Next: bead 18 (`18-improvement-cycle-9.md`) — cycle 9: five more player-noticeable improvements.
