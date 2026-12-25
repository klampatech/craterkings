# Scorecard — Bead 46 — wait for the current turn before the first send (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2` (PR #63).
Own server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #63 unmerged** — the suite is 14/16.

## What I changed

`ownTurn(c)` now requires **both** a queued turn **and** `c.st.currentPid ===
c.id` before it consumes — the probe's sequence (bead 45's trace shows the queue
head *is* the server's current turn and that one state after the send carries
`due 1032` / `ssReady true`).

## What is not green

`node test/turn-economy.mjs` over 4 runs: `14/16`, **`16/16`**, **`16/16`**,
`14/16`, `14/16`, `14/16` — the same two reds every time:

```
✗ S1 turn cost 0 is not base 520 + shot 250 + carry 259
✗ Super Shot was not ready on the first own turn
```

Both are on the **first** block. `ownTurn(a)` returns `false` there (its 10 s
window expires) and the block sends anyway — the return value is not checked — so
the action is refused and `delta` is 0. The probe drives the same room and gets
`due 1032`/`ssReady true` in ~1 s, so the turn *does* arrive; the suite's first
block is racing the match start.

**Not fixed here, recorded, not hidden.** PR #63 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The sequence is right** (bead 45's trace proves it); the residual is that the
   suite's first block does not await the turn successfully before sending.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/63 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 14/16. Bead 47 is written as the continuation: make the
  first block **fail loudly** if `ownTurn` returns false (and wait for the match
  to actually start before consuming a turn), then green and merge.
