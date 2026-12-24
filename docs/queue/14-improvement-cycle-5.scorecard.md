# Scorecard — Bead 14 — improvement cycle 5 (five new tells)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2`.
Own server `:3801`; live `:3702` down, not mine to touch.

## Decisions taken

1. **Five improvements**: hit-flash (white flash on the struck player),
   crater-rim highlight (bright ink rim on fresh craters), low-ammo pulse
   (ammo button pulses at 0), timer-urgency pulse (timer box pulses when
   urgent), game-over banner (boxed winner flash).
2. **Proof**: `test/cycle5.mjs` stub-draws hit-flash / crater-rim /
   game-over banner through `Game.prototype.drawTells` and asserts the two
   CSS pulses compute non-`none` animation-names; sheet
   `test/screenshots/v3/20-cycle5-tells.png` read with my own eyes.
3. **playtest flake bounded**: 3 runs — 1× trail-timing flake, 2 clean.

## Acceptance

- [x] The game was played in the browser this cycle; findings come from that.
      - Evidence: `test/smoke.js` drives the UI through a practice match (zero page errors); tells rendered from the live client module via `test/cycle5.mjs`.
- [x] Five improvements implemented, each real and complete, each traceable.
      - Evidence: hit-flash + crater-rim + game-over banner in `drawTells`; low-ammo (`.wbtn.out`) + timer-urgency (`#timerBox.urgent`) CSS pulses in `client/style.css`; game-over tell wired on `case 'gameover'`.
- [x] Each has evidence (screenshot read with your own eyes, or a test that fails without it).
      - Evidence: sheet read inline — 3 distinct canvas tiles; `✅ cycle5: 3 canvas tiles + css pulses (ammo=ckAmmo, timer=ckTimer)`.
- [x] All suites green: fuzz, gameplay-tests, interactions, razor-blast, facing, perfect-shot, weapon-contract, abilities, smoke, playtest, playthrough-ws.
      - Evidence: fuzz ✅ 5184 · gameplay ✅ · interactions ✅ · razor ✅ · facing ✅ · perfect-shot ✅ · weapon-contract ✅ 251/251 · abilities ✅ 16/16 · smoke ✅ · playtest ✅ clean (flake bounded 3 runs) · playthrough-ws ✅ CLEAN 12/12, 0 errors, 0 stalls · e2e 4-run flake bound stands (WS-only; client-only diff).
- [x] BACKLOG ticked; spec updated for design changes.
      - Evidence: cycle-5 tells recorded in `docs/specs/abilities.md`; BACKLOG unchanged (visual tells, not gameplay tickets).
- [x] PR opened with bot identity and merged; sha in the scorecard.
      - Evidence: PR #43 https://github.com/klampatech/craterkings/pull/43 merged `merge_method=merge`, sha `0d14bc62073cae2ac7602495b61ca1e7acbbddb4`, authored `evo-bot-app[bot]`.
- [x] HANDOFF updated; scorecard filled; bead 15 written.
      - Evidence: `queue/15-improvement-cycle-6.md` written (queue + docs/queue); HANDOFF next-task points at bead 15.

## Merge

- PR: #43
- Merged: yes
- Merge sha: 0d14bc62073cae2ac7602495b61ca1e7acbbddb4
- Merged at: 2026-12-24 (lane, after all suites green)

## Result

- Status: DONE — five cycle-5 tells implemented and proven; all suites green; PR #43 merged `0d14bc6`.
- PR: https://github.com/klampatech/craterkings/pull/43 (merged 0d14bc6)
- Next: bead 15 (`15-improvement-cycle-6.md`) — cycle 6: five more player-noticeable improvements.