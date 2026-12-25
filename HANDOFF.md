# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---


## Work done — bead 23 (MID-FLIGHT): PR #68 open, UNMERGED

Bead 23 tried to finish bead 22's matrix and could not. The stall is a
**turn-discipline** problem, not an assertion problem: every action that runs
resolves correctly with its own event signature and a decrementing ammo counter
(`✓ colonel/siegeRocket ammo 4->3, trail+impact+terr+boom`), but the turn stops
coming back part-way through a hand.

Two attempts, both recorded and both **reverted** (the branch is back to the
state PR #68 describes):
1. drive off `yourTurn` instead of polling `st.currentPid` — the actions that do
   run became correct (8 distinct signatures across `voltaire`'s 9), but the run
   still stops after ~6 actions;
2. a SCORE room with `lives: 99` so a KO cannot end the match — that did not
   take: `addBot` added **five** bots and `select` never applied (`char: null`),
   so the match never started.

**The finding:** the practice room is random-world, random-bot, `lives: 1`, so a
nine-action hand cannot be driven deterministically — the match ends as soon as
someone is KO'd. The matrix needs a **deterministic room** before its 108
assertions mean anything.

Beads 14 (PR #63), 16 (PR #65) and 22 (PR #68) are all open and unmerged,
recorded as mid-flight. **Do not describe any of them as done.**

## Next task

- **Bead 24** (`~/.hermes/state/craterkings/queue/24-playtest-matrix-deterministic.md`)
  — give the matrix a deterministic room (fixed world + seed, pinned bot, endless
  lives), complete 108/108, write the twelve-section report, then merge.
- **Open and unmerged**: bead 14 (PR #63, 9/17), bead 16 (PR #65, 14/18),
  bead 22/23 (PR #68, matrix stalls).
- **CK-033 open**: `facing.mjs` and `e2e.js` TEST 2 random-terrain coin flips.
