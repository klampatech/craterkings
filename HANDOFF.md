# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---


## Work done — bead 27 (MID-FLIGHT): PR #68 open, UNMERGED

**The trace found the real cause.** A probe that sends `addBot` exactly once
(guarded by a flag — which is what bead 26's probe got wrong) driving `trix` in
`createRoom {size:1, lives:99, veteran, world:cinder}`:

```
state turn 1  actor bot2_3  loadout {"proxMine":3,…}
state turn 2  actor bot2_3  loadout {…same…}
state turn 3  actor bot2_3  loadout {…same…}
```

**The actor is the BOT every time — the client never receives a turn.** The match
sticks on the bot, so the client's actions are never in play: the matrix's ammo
assertions were never failing because of the *item*, they were failing because
the harness was not getting a turn. `practice` (used before bead 24) *does* cycle
turns correctly; `createRoom`+`addBot` wires the bot through `getBots(room)`
(~line 678) while `practice` uses `addBotToRoom(room)`, and the two do not wire
the turn cycle the same way.

## Next task

- **Bead 28** (`~/.hermes/state/craterkings/queue/28-matrix-turn-cycle.md`) —
  drive the matrix off `practice` and handle `gameover` (record a match that ends
  early as a finding), or fix the `createRoom`+`addBot` wiring; reach 120/120 on
  3/3 runs, then merge PR #68. Do not weaken the assertion.
- **Open and unmerged**: bead 14 (PR #63, 9/17), bead 16 (PR #65, 14/18),
  beads 22–27 (PR #68).
- **CK-035 filed**; **CK-033 open**.
