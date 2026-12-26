# Scorecard — Bead 44 — read the post-action state (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2` (PR #63).
Own server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #63 unmerged** — the suite is 14/16.

## What I established

`waitOwnTurn(c)` is `waitState(c)`, which waits for **one** new state after the
send (`n0 = c.n`, wait for `c.n > n0`) — that is the post-action broadcast, which
carries the new `due`/`ssLock`. So the read is structurally right.

Yet `node test/turn-economy.mjs` gives **14/16** consistently, with the same two
reds:

```
✗ S1 turn cost 0 is not base 520 + shot 250 + carry 259
✗ Super Shot was not ready on the first own turn
```

`delta = 0` and `ssReady` unset both mean the state read is the **pre-action**
one — i.e. no new state arrived within the 8 s window, because the action was
**not applied**. The first block consumes the first queued `yourTurn`, so the
action should land; the fact that it does not means the turn it consumed was not
the turn the server is on — the queue and the server disagree about which turn is
current at the first block.

**Not fixed here, recorded, not hidden.** PR #63 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The read is structurally correct**; the disagreement is between the queue and
   the server's current turn at the first block, which needs a trace to settle.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/63 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 14/16. Bead 45 is written as the continuation: trace the
  first block (the queued `yourTurn` pid vs `st.currentPid`) and reconcile.
