# Scorecard — Bead 23 — finish the matrix and write the report (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-22-playtest-matrix`
(PR #68). Own server `:3811`; the live `:3702` and preview `:3703` were never
touched. **PR unmerged** — the matrix does not complete and the report is not
written.

## What was tried

The stall is a turn-discipline problem, not an assertion problem: each action
that runs resolves correctly with its own event signature and a decrementing
ammo counter (`✓ colonel/siegeRocket ammo 4->3, trail+impact+terr+boom`), but
the turn stops coming back part-way through a hand.

Two attempts, both recorded, both reverted:

1. **Drive off `yourTurn`** instead of polling `st.currentPid` (the poll races
   the 250 ms re-broadcast and produced `Not your turn` refusals). That made the
   actions that *do* run correct — 8 distinct signatures across `voltaire`'s 9
   actions — but the run still stops after ~6 actions.
2. **A SCORE room with `lives: 99`** so a KO cannot end the match mid-hand
   (`createRoom {size:1, lives:99}` + `addBot {char:'marlo'}`). That did not
   take: `addBot` in the probe added *several* bots and `select` never applied
   (`char: null` in the room broadcast), so the match never started.

Neither experiment is left in the tree — `test/playtest-matrix.mjs` is back to
the state PR #68 describes.

## What is actually wrong (the finding)

The practice room is **random-world, random-bot, `lives: 1`**, so a nine-action
hand cannot be driven deterministically: the match ends or the turn cycle stops
as soon as someone is KO'd. A matrix test needs a **deterministic room** — fixed
world seed, fixed bot character, and a match that cannot end mid-hand — before
its 108 assertions mean anything. That is what bead 24 is for.

## Decisions taken

1. **Do not merge a matrix that does not complete.** 6 of 108 combinations ran;
   the remaining 102 never executed, so nothing is proven.
2. **Do not write a twelve-character report from six observations.** A report
   that covers half the roster and files no tickets is not the deliverable.
3. **Revert the failed experiments** rather than leave a non-working harness on
   the branch.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/68 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, unmerged. Bead 24 is written as the continuation.
- Next: give the matrix a deterministic room (fixed seed, fixed bot, endless
  lives), complete 108/108, write `docs/playtest-report.md` for all twelve, then
  merge.
