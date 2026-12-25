# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---


## Work done — bead 29 (MID-FLIGHT): PR #68 open, UNMERGED

**The trace answers the question — and corrects bead 28.** Driving `trix` with a
six-item loadout + one `addBot`:

```
room:   T:-     | Bot Ferro(bot):marlo
room:   T:trix  | Bot Ferro(bot):marlo      ← select applied, no error
MATCH players: p2:trix | bot2_3:marlo(bot) ← the client IS a player
state 1..3  actor bot2_3 marlo {…}
state 4     actor p2  trix  {"hailburst":3,"lobber":4,"siegeRocket":4,…}
```

**The client is in the match and the turn cycle DOES reach it** — the bot takes
the first three turns, and by state 4 the actor is me with the full loadout. So
bead 28's "the client never enters the match" was wrong; the earlier probes just
exited after three bot-turn states. `select` is not refused.

What remains is **one flaky check** (the matrix runs 118–120/120, 3 runs in 4
fail on a single item, always with no `error` and a resolved `shot`).

## Next task

- **Bead 30** (`~/.hermes/state/craterkings/queue/30-matrix-last-flake.md`) —
  capture the two `state` reads around the failing item, fix the read (drive the
  hand off `yourTurn` and read `me()` at the next `yourTurn`), reach 120/120 on
  3/3 runs, then merge PR #68. Do not weaken the assertion.
- **Open and unmerged**: bead 14 (PR #63, 9/17), bead 16 (PR #65, 14/18),
  beads 22–29 (PR #68).
- **CK-035 filed**; **CK-033 open**.
