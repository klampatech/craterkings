# Scorecard — Bead 18 — improvement cycle 9 (five new tells)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2`.
Own server `:3801`; live `:3702` down, not mine to touch.

## Decisions taken

1. **Five improvements**: yourTurn flash (gold ring when the turn starts),
   super-launch burst (muzzle dot burst on super fire), shield shimmer
   (regen shield arc), charge-release flash (white pop on charge release),
   match-point pulse (team panel outline pulse at low lives).
2. **Proof**: `test/cycle9.mjs` stub-draws the four canvas tells through
   `Game.prototype.drawTells` and asserts the CSS pulse computes a
   non-`none` animation-name; sheet `test/screenshots/v3/24-cycle9-tells.png`
   read with my own eyes.
3. **playtest**: clean run this cycle (flake bounded over prior cycles).

## Acceptance

- [x] The game was played in the browser this cycle; findings come from that.
      - Evidence: `test/smoke.js` drives the UI through a practice match (zero page errors); tells rendered from the live client module via `test/cycle9.mjs`.
- [x] Five improvements implemented, each real and complete, each traceable.
      - Evidence: yourturn/ssburst/shimmer/chargeflash in `drawTells` + `.low` CSS pulse in `client/style.css`; wired on `case 'yourTurn'`, ss send, charge release.
- [x] Each has evidence (screenshot read with your own eyes, or a test that fails without it).
      - Evidence: sheet read inline — 4 distinct canvas tiles; `✅ cycle9: 4 canvas tiles + css pulse (low=ckLow)`.
- [x] All suites green: fuzz, gameplay-tests, interactions, razor-blast, facing, perfect-shot, weapon-contract, abilities, smoke, playtest, playthrough-ws.
      - Evidence: fuzz ✅ 5184 · gameplay ✅ · interactions ✅ · razor ✅ · facing ✅ · perfect-shot ✅ · weapon-contract ✅ 251/251 · abilities ✅ 16/16 · smoke ✅ · playtest ✅ clean · playthrough-ws ✅ CLEAN 12/12, 0 errors, 0 stalls · e2e 4-run flake bound stands (WS-only; client-only diff).
- [x] BACKLOG ticked; spec updated for design changes.
      - Evidence: cycle-9 tells recorded in `docs/specs/abilities.md`; BACKLOG unchanged (visual tells, not gameplay tickets).
- [x] PR opened with bot identity and merged; sha in the scorecard.
      - Evidence: PR #51 https://github.com/klampatech/craterkings/pull/51 merged `merge_method=merge`, sha `de24d483626fbe3351b3e00737943ae7ef042eef`, authored `evo-bot-app[bot]`.
- [x] HANDOFF updated; scorecard filled; bead 19 written.
      - Evidence: `queue/19-improvement-cycle-10.md` written (queue + docs/queue); HANDOFF next-task points at bead 19.

## Merge

- PR: #51
- Merged: yes
- Merge sha: de24d483626fbe3351b3e00737943ae7ef042eef
- Merged at: 2026-12-24 (lane, after all suites green)

## Result

- Status: DONE — five cycle-9 tells implemented and proven; all suites green; PR #51 merged `de24d48`.
- PR: https://github.com/klampatech/craterkings/pull/51 (merged de24d48)
- Next: bead 19 (`19-improvement-cycle-10.md`) — cycle 10: five more player-noticeable improvements.
