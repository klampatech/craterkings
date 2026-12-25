# Scorecard — Bead 37 — drive the reads off `yourTurn` (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2` (PR #63).
Own server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #63 unmerged** — the suite is intermittent.

## What I changed

1. **`waitOwnTurn(c)`** — wait for the next state that opens **my** turn
   (`c.n > n0 && c.st.currentPid === c.id`). Reading two arbitrary broadcasts is
   what made `delta` come out 0; two turn-opening states are distinct and both
   post-action, so the delta is the cost.
2. **`await ownTurn(a)` before the first `send`** — it must be our turn before we
   act; otherwise the action is refused (`Not your turn`) and `delta` is 0.
3. (bead 36) the time term is unbounded, the pass term is not a multiple of 10,
   and the SS lock is 5 steps (ready on the fifth).

That took the suite from 9/16 to **16/16 in 2 of 3 runs**.

## What is not green

`node test/turn-economy.mjs` over 3 runs: **16/16**, **16/16**, `14/17`. The
residual reds are the same two checks:

```
✗ S1 turn cost 0 is not base 520 + shot 250 + carry 259
✗ Super Shot was not ready on the first own turn
```

Both are on the **first** client's first turn, i.e. the read still races the
turn hand-off in that one spot. **Not fixed here, recorded, not hidden.** PR #63
stays open.

## Decisions taken

1. **Do not merge an intermittent suite**, and do not weaken an assertion.
2. **The corrections are real** — three expectations were wrong by construction
   and are now right; the residual race is the harness's own timing on the first
   turn.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/63 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 14–16/17 intermittent. Bead 38 is written as the
  continuation: make the first-turn read deterministic (arm the `yourTurn`
  handler before the match starts, so the first own turn is never missed).
