# Bead 13 — improvement cycle 4 (five more player-noticeable tells)

**Goal:** one more open cycle of five player-noticeable improvements
(GunBound × Worms), each complete and proven, suites green, PR merged.

**Candidates (pick five, play first):**
- respawn beacon — glow on the spawn point while a dead player respawns;
- wind-gust pulse — the wind arrow pulses when wind rerolls at round start;
- low-HP pulse — red vignette/outline pulse under 25% HP;
- super-ready pulse — ss button halo while `ssReady`;
- crate-variant tint — pickup floatText tinted per crate payload (ammo / health / super).

**Method:** implement each in `client/js/game.js` (drawTells / HUD), prove
with a stub-drawn tile sheet read with your own eyes (`test/cycle4.mjs`) or
a test that fails without it; run all suites; file BACKLOG ticks; PR + merge.

**Do not:** weaken tests; touch `:3702`; `pkill`; merge over a red suite.

## Acceptance criteria

- [ ] Five improvements implemented, each complete and proven (sheet read with your own eyes or a failing-without-it test).
- [ ] All suites green: fuzz, gameplay-tests, interactions, razor-blast, facing, perfect-shot, weapon-contract, abilities, smoke, playtest, playthrough-ws (playtest flake bounded over 3 runs).
- [ ] BACKLOG ticked; spec updated for design changes.
- [ ] PR opened with bot identity and merged; sha in the scorecard.
- [ ] HANDOFF updated; scorecard filled; bead 14 written so the lane continues.