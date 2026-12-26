# Scorecard — Bead 38 — make the first-turn read deterministic (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2` (PR #63).
Own server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #63 unmerged** — the suite is not green.

## What I changed

Armed the `yourTurn` handler **before** the match starts and made both
`ownTurn(c)` and `waitOwnTurn(c)` wait for the `turnN` **counter to increment**
instead of polling `currentPid` — the poll is what raced the 250 ms re-broadcast
and produced `delta = 0`.

## What is not green

`node test/turn-economy.mjs` over 4 runs: `14/17`, `16/17`, `14/17`, and the
reds are:

```
✗ S1 turn cost 0 is not base 520 + shot 250 + carry 259
✗ blue never got its own turn
✗ marlo S1 cost 0 is below base 500 + shot 250 + carry 259
```

`blue never got its own turn` is the root: the **blue** client's `turnN` never
increments inside the 10 s window, so every read after it is a stale/empty state
and the cost deltas come out 0. The turn cycle is not reaching blue in this
room configuration — the same hand-off race, now visible as "blue never got its
turn" rather than as a zero delta.

**Not fixed here, recorded, not hidden.** PR #63 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The counter-armed reads are correct**; what remains is that blue's turn never
   arrives, which is a turn-cycle/room issue, not an expectation issue.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/63 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 14–16/17. Bead 39 is written as the continuation: make the
  two-client room actually cycle turns (blue must get its turn), then green.
