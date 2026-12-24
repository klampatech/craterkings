# Bead 12 — improvement cycle 3 (resolve CK-027, then five more tells)

**Goal:** close cycle 2's open finding (CK-027: `test/abilities.mjs`
hit-dependent checks red on `main`), then run one more open cycle of five
player-noticeable improvements.

**Order:**
1. **CK-027 first.** `test/abilities.mjs` 4 checks (timber split booms, mo
   single boom, polarity kb, thor stack) fire fixed-aim shots that miss the
   bot, so the hit-gated asserts never fire. Fix = make those aims
   deterministic (solve angle/power onto the target with the existing
   `findAim` helper), NOT weaker asserts. Abilities must reach 16/16 on
   `main`-semantics before anything merges.
2. Then five new improvements (play first, pick from: charge-up tell,
   shield-break shard readability, ringout tell, frost/burn status tells,
   respawn tell), each complete and proven (test that fails without it, or
   screenshot read with your own eyes).
3. All suites green (incl. abilities 16/16), BACKLOG ticked, spec updated
   for design changes, PR opened with bot identity and merged, HANDOFF +
   scorecard filled, bead 13 written.

**Do not:** weaken tests; touch `:3702`; `pkill`; merge over a red suite.

## Acceptance criteria

- [ ] CK-027 resolved: `node test/abilities.mjs` → 16/16 with deterministic aims.
- [ ] Five improvements implemented and each proven (test or eyes-on screenshot).
- [ ] All suites green: fuzz, gameplay-tests, interactions, razor-blast, facing, perfect-shot, weapon-contract, abilities, smoke, playtest, playthrough-ws.
- [ ] BACKLOG ticked; spec updated for design changes.
- [ ] PR opened with bot identity and merged; sha in scorecard.
- [ ] HANDOFF updated; scorecard filled; bead 13 written.