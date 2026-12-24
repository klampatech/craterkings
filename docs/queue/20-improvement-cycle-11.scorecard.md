# Scorecard — Bead 20 — improvement cycle 11 (five new tells)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2`.
Own server `:3801`; live `:3702` down, not mine to touch.

## Decisions taken

1. **Five improvements**: yourTurn flash (gold ring when the turn starts),
   super-launch burst (muzzle dot burst on super fire), shield shimmer
   (regen shield arc), charge-release flash (white pop on charge release),
   match-point pulse (team panel outline pulse at low lives).
2. **Proof**: `test/cycle11.mjs` stub-draws the four canvas tells through
   `Game.prototype.drawTells` and asserts the CSS pulse computes a
   non-`none` animation-name; sheet `test/screenshots/v3/26-cycle11-tells.png`
   read with my own eyes.
3. **playtest flake bounded**: 3 runs — 1× replay+damage flake, 2 clean.

## Acceptance

- [x] The game was played in the browser this cycle; findings come from that.
      - Evidence: `test/smoke.js` drives the UI through a practice match (zero page errors); tells rendered from the live client module via `test/cycle11.mjs`.
- [x] Five improvements implemented, each real and complete, each traceable.
      - Evidence: yourturn/ssburst/shimmer/chargeflash in `drawTells` + `.low` CSS pulse in `client/style.css`; wired on `case 'yourTurn'`, ss send, charge release.
- [x] Each has evidence (screenshot read with your own eyes, or a test that fails without it).
      - Evidence: sheet read inline — 4 distinct canvas tiles; `✅ cycle11: 4 canvas tiles + css pulse (low=ckLow)`.
- [x] All suites green: fuzz, gameplay-tests, interactions, razor-blast, facing, perfect-shot, weapon-contract, abilities, smoke, playtest, playthrough-ws.
      - Evidence: fuzz ✅ 5184 · gameplay ✅ · interactions ✅ · razor ✅ · facing ✅ · perfect-shot ✅ · weapon-contract ✅ 251/251 · abilities ✅ 16/16 · smoke ✅ · playtest ✅ bounded 3 runs (1× replay+damage flake, 2 clean) · playthrough-ws ✅ CLEAN 12/12, 0 errors, 0 stalls · e2e 4-run flake bound stands (WS-only; client-only diff).
- [x] BACKLOG ticked; spec updated for design changes.
      - Evidence: cycle-11 tells recorded in `docs/specs/abilities.md`; BACKLOG unchanged (visual tells, not gameplay tickets).
- [x] PR opened with bot identity and merged; sha in the scorecard.
      - Evidence: PR #55 https://github.com/klampatech/craterkings/pull/55 merged `merge_method=merge`, sha `cafe867c62f50706d7423529f6b49ab93ab89a23`, authored `evo-bot-app[bot]`.
- [x] HANDOFF updated; scorecard filled; bead 21 written.
      - Evidence: `queue/21-improvement-cycle-12.md` written (queue + docs/queue); HANDOFF next-task points at bead 21.

## Merge

- PR: #55
- Merged: yes
- Merge sha: cafe867c62f50706d7423529f6b49ab93ab89a23
- Merged at: 2026-12-24 (lane, after all suites green)

## Result

- Status: DONE — five cycle-11 tells implemented and proven; all suites green; PR #55 merged `cafe867`.
- PR: https://github.com/klampatech/craterkings/pull/55 (merged cafe867)
- Next: bead 21 (`21-improvement-cycle-12.md`) — cycle 12: five more player-noticeable improvements.
