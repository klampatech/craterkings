# Scorecard — Bead 41 — get blue its turn (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2` (PR #63).
Own server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #63 unmerged** — the suite is 16/17.

## What I established

The flow is: block 1 does `await ownTurn(a)` (red's turn), fires S1, reads the
post-action state; block 2 does `await ownTurn(b)` — which waits for
`b.turnN > 0`, i.e. blue's first `yourTurn`. Blue's turn follows red's action
(`finishAction()` → `beginTurn()` re-sorts by `due` and notifies the actor), so it
should arrive immediately.

`ownTurn(c)` is now armed off the `turnN` **counter** incremented by the
`yourTurn` handler registered at connect, before `startMatch` — so a turn is never
missed by a late handler. The read that follows is the post-action state
broadcast (`beginTurn()` re-broadcasts it 250 ms after the action), which carries
the updated `due`/`ssLock`.

That is why the cost checks now pass (16/17). The one residual red is:

```
✗ blue never got its own turn
```

Blue's `turnN` never increments inside its 10 s window. The likely cause is that
blue is not `alive` when its turn would come — `finishAction()` sets
`respawnIn = 4` in score mode, so a KO'd player is skipped by `beginTurn()`'s
alive filter until it respawns — or red's shot ends the match. **Not confirmed
here; recorded, not hidden.** PR #63 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The reads are correct now** (the post-action broadcast, armed off
   `yourTurn`); what remains is blue's hand-off, which is a turn-cycle question.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/63 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 16/17. Bead 42 is written as the continuation: confirm
  whether blue is `alive`/respawning or the match ended, and fix the hand-off.
