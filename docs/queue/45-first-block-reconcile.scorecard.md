# Scorecard — Bead 45 — reconcile the queue with the server's turn (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2` (PR #63).
Own server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #63 unmerged** — the suite is 14/16.

## The trace — the queue and the server agree, and the action applies

Two clients, `createRoom {mode:'score', size:1, world:'verdant', lives:5}`, two
`select`s, `startMatch`; wait until red has a turn queued **and** `st.currentPid`
is red, then send S1 and read one state after:

```
queued yourTurn pid: p183 | st.currentPid: p183 | my id: p183
after: n 3 > n0 2 | due 1032 | ssReady true
```

**The queue and the server agree** (`p183` on both), the action applies, and the
post-action state carries `due 1032` (= base 520 + shot 250 + carry 259 + ~3 time)
and `ssReady true`. So the mechanism the suite relies on is correct — the
queue head *is* the server's current turn, and one state after the send is the
post-action one.

## What is therefore wrong

The **suite's own sequencing**, not the game and not the queue: `test/turn-economy.mjs`
still gives 14/16 with `✗ S1 turn cost 0` and `✗ Super Shot was not ready`. The
probe drives the same room and gets `due 1032`/`ssReady true`, so the suite's
first block is reading a state that is not the post-action one — its `n0` is
captured at a point where the turn has already been consumed, or its send lands
before the turn is current.

**Not fixed here, recorded, not hidden.** PR #63 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The trace settles the question** — the queue agrees with the server and the
   action applies; the residual is the suite's block sequencing.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/63 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 14/16. Bead 46 is written as the continuation: make the
  first block wait for `st.currentPid === c.id` **and** a queued turn before
  sending (exactly what the probe does), then green and merge.
