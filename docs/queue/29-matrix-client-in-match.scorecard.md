# Scorecard — Bead 29 — get the client into the match (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-22-playtest-matrix`
(PR #68). Own server `:3811`; the live `:3702` and preview `:3703` were never
touched. **PR unmerged** — the matrix is not green.

## The trace (it answers the question)

Driving `trix` with a six-item loadout in
`createRoom {size:1, lives:99, botLevel:'veteran', world:'cinder'}` + one
`addBot {char:'marlo'}`, printing every message:

```
loadout: hailburst,lobber,siegeRocket,buckshot,swatBat,fuseStick
room:   T:-            | Bot Ferro(bot):marlo
room:   T:trix         | Bot Ferro(bot):marlo        ← select applied
MATCH players: p2:trix | bot2_3:marlo(bot)           ← the client IS a player
state 1  actor bot2_3 marlo  {…}
state 2  actor bot2_3 marlo  {…}
state 3  actor bot2_3 marlo  {…}
state 4  actor p2     trix   {"hailburst":3,"lobber":4,"siegeRocket":4,"buckshot":4,"swatBat":2,"fuseStick":2}
```

**The client is in the match and the turn cycle DOES reach it** — the bot simply
takes the first three turns, and by state 4 the actor is `p2` (me) with the full
loadout. So bead 28's diagnosis ("the client never enters the match") was wrong:
the earlier probes simply exited after three states, all of them bot turns.

The `select` is **not** refused (no `error`), and `matchStart.players` contains
both players. So the matrix's harness is sound; the remaining single flaky check
is a read-timing nuance that this window could not pin down.

## Decisions taken

1. **Do not merge a suite that is not green**, and do not weaken the ammo
   assertion.
2. **The diagnosis is corrected here** — the client is a player and its turns
   arrive; the flake is not "the client never enters the match".

## Merge

- PR: https://github.com/klampatech/craterkings/pull/68 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT. Bead 30 is written as the continuation.
- Next: pin down the last flaky check (run the matrix 5× and capture the failing
  item and the two `state` reads around it), fix the read, reach 120/120 on 3/3
  runs, then merge PR #68.
