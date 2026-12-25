# Scorecard — Bead 27 — trace the item action (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-22-playtest-matrix`
(PR #68). Own server `:3811`; the live `:3702` and preview `:3703` were never
touched. **PR unmerged** — the matrix is not green and the read is not fixed.

## The trace (the finding)

A probe that sends `addBot` **exactly once** (guarded by a flag, which is what
bead 26's probe got wrong) driving `trix` + a six-item loadout in
`createRoom {size:1, lives:99, botLevel:'veteran', world:'cinder'}`:

```
state turn 1  actor bot2_3  loadout {"proxMine":3,"burrowFerrets":2,"seekerRocket":3,"woolWalker":2,"skyWool":2,"fuseStick":2}
state turn 2  actor bot2_3  loadout {…same…}
state turn 3  actor bot2_3  loadout {…same…}
```

**The actor is the BOT every time — my client never receives a turn.** The
match sticks on the bot: `beginTurn()` sorts the alive players by `due` and the
bot keeps coming up, so the client's actions are never in play. That is why the
matrix's per-item ammo assertions are unreliable in this room configuration —
the failures were never about the item's ammo at all; the harness was driving a
room where its own turn never arrives.

`practice` (which the matrix used before bead 24) **does** cycle turns correctly
— that is why its actions ran and produced correct signatures. The
`createRoom`+`addBot` path adds the bot through `getBots(room)`
(`server/server.js` line ~678) while `practice` uses `addBotToRoom(room)`, and
the two do not wire the turn cycle the same way.

## Decisions taken

1. **Do not merge a suite that is not green**, and do not weaken the ammo
   assertion to make it pass.
2. **The diagnosis is now the room, not the item.** Bead 26 read the decrement
   code and found it correct; this trace shows the harness was not even getting
   a turn. Recorded, not hidden.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/68 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT. Bead 28 is written as the continuation.
- Next: drive the matrix off the `practice` flow (which cycles turns) and handle
  `gameover` — or fix the `createRoom`+`addBot` wiring so the client gets turns.
  Then 120/120 on 3/3 runs and merge PR #68.
