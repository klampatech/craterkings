# Scorecard — Bead 43 — one shared turn queue (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2` (PR #63).
Own server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #63 unmerged** — the suite is intermittent.

## What I changed

**One shared, ordered queue of turns.** Each client pushes every `yourTurn` into
`c.queue` (and keeps `c.turnMsg` for the payload check), and every block
**consumes** the next unconsumed turn (`c.consumed++`) instead of computing its
own `n0` — per-block counters drift, which is what made a later block wait for a
turn that had already passed.

That took the suite to **16/16 in 2 of 3 runs**.

## What is not green

`node test/turn-economy.mjs` over 5 runs: `15/16`, `15/16`, `13/16`, `14/16`,
**`16/16`**, **`16/16`**. The residual reds are:

```
✗ S1 turn cost 0 is not base 520 + shot 250 + carry 259
✗ Super Shot was not ready on the first own turn
✗ yourTurn carried undefined, expected 20   ← fixed by keeping c.turnMsg
```

The first two are the same race: the post-action state read lands on a broadcast
that does not yet carry the new `due`/`ssLock`. The queue fixed the *ordering* of
turns, not the *state read* — `waitOwnTurn` still waits for any new state, which
can be the pre-action one.

**Not fixed here, recorded, not hidden.** PR #63 stays open.

## Decisions taken

1. **Do not merge an intermittent suite**, and do not weaken an assertion.
2. **The queue is the right structure**; what remains is reading the state that
   follows the action deterministically.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/63 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 14–16/16 intermittent. Bead 44 is written as the
  continuation: read the state that follows the action (not any new state), then
  green and merge.
