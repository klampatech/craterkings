# Bead 20 — improvement cycle 11 (five more player-noticeable tells)

**Goal:** one more open cycle of five player-noticeable improvements
(GunBound × Worms), each complete and proven, suites green, PR merged.

**Method:** play first (browser, own port); pick the five highest-value
findings; implement each in `client/js/game.js` / `client/style.css`; prove
with a stub-drawn tile sheet read with your own eyes (`test/cycle11.mjs`) or
a test that fails without it; run all suites; file BACKLOG ticks; PR + merge.

**Do not:** weaken tests; touch `:3702`; `pkill`; merge over a red suite.

## Acceptance criteria

- [ ] Five improvements implemented, each complete and proven (sheet read with your own eyes or a failing-without-it test).
- [ ] All suites green: fuzz, gameplay-tests, interactions, razor-blast, facing, perfect-shot, weapon-contract, abilities, smoke, playtest (flake bounded over 3 runs), playthrough-ws.
- [ ] BACKLOG ticked; spec updated for design changes.
- [ ] PR opened with bot identity and merged; sha in the scorecard.
- [ ] HANDOFF updated; scorecard filled; bead 21 written so the lane continues.
