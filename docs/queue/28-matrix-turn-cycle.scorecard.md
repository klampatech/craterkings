# Scorecard — Bead 28 — drive the matrix off a turn cycle that reaches the client (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-22-playtest-matrix`
(PR #68). Own server `:3811`; the live `:3702` and preview `:3703` were never
touched. **PR unmerged** — the matrix is not green and the turn cycle is not
fixed.

## What I established

`finishAction()` (`server/server.js` ~515) does the GunBound advance:
`me.due += delayTotal` (base + shot/item delay + `Math.round(10 * timeSpent)`)
and then re-sorts, so **the actor's own due grows and the other player comes
next**. That is correct.

Bead 27's trace showed the **bot** as the actor in three consecutive `state`
broadcasts, which means the client was never selected — i.e. the client was not
in `this.players` when the match started, so `alive.sort((a,b) => a.due - b.due)`
always had the bot first. The probe's `select` is the suspect: it is sent 300 ms
after `addBot`, and if it is refused (`"Pick exactly 6 loadout items"`,
`"Character already picked on your team"`, or the loadout filter yielding fewer
than six) the client has no char and never enters the match.

**Not fixed here.** The trace that would confirm it (the message sequence around
`select`, and `this.players` at `matchStart`) was not produced in this window.
Recorded, not hidden — PR #68 stays open.

## Decisions taken

1. **Do not merge a suite that is not green**, and do not weaken the ammo
   assertion.
2. **The turn cycle is the thing to fix**; the item ammo is not (bead 26 verified
   the decrement in `handleAction()`).

## Merge

- PR: https://github.com/klampatech/craterkings/pull/68 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT. Bead 29 is written as the continuation.
- Next: confirm why the client is not in `this.players` (print the messages
  around `select` and the players at `matchStart`), fix the probe or the room
  setup so the client is a player, reach 120/120 on 3/3 runs, then merge PR #68.
