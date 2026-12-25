# Scorecard — Bead 35 — green the turn-economy suite (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2` (PR #63).
Own server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #63 unmerged** — the suite is 9/16.

## The five reds, and why each is a harness expectation defect

```
✗ marlo S1 cost 1078 != base 500 + shot 250 + carry 259
✗ readiness/lock disagree: []
✗ the SS lock did not hold: []
✗ a timeout pass set due to 3187.1, expected 4176.3
✗ a deliberate pass time term is 30.42 (carry 259) — not a positive multiple of 10 under 200
```

1. **`1078 != 500+250+259`** — `finishAction()` computes
   `delayTotal = (res.delay||0) + (me.turnDelay||0) + Math.round(10 * timeSpent)`.
   The expectation omits the **time term**, so 1078 is correct and the formula is
   incomplete.
2. **`readiness/lock disagree: []`** and **`the SS lock did not hold: []`** —
   the SS-lock sequence collects **zero** own-turn records (a race: it reads off
   the last `state` broadcast while `beginTurn()` re-broadcasts 250 ms after each
   action).
3. **`due 3187.1 vs 4176.3`** — the expectation uses a **later** snapshot than
   the assertion.
4. **`time term 30.42 … not a multiple of 10`** — `Math.round(10 * timeSpent)`
   with a fractional `timeSpent` is not a multiple of 10, so that expectation is
   wrong by construction.

So all five are **expectation defects**, not game bugs: the suite does not model
the time term and does not collect its SS-lock records deterministically. The
game-side economy (20 s `TURN_TIME`, base-delay + shot-cost tables, the carry
tax, the 5-step SS lock, PASS-on-timeout) is what bead 14 landed, and it fixed a
real bug — the SS-ready gate was dead on the wire (`{t:'ss'}` maps to
`kind:'ss'`), so every Super Shot was accepted ready or not.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an expectation to make it
   pass. The five are recorded with their causes.
2. **PR #63 stays open** as MID-FLIGHT.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/63 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 9/16. Bead 36 is written as the continuation.
- Next: model the time term (`Math.round(10 * timeSpent)`) in the expectations,
  collect the SS-lock records off `yourTurn`, take the `due` snapshots at the
  same point in the cycle → 16/16 on 3/3 runs, then merge PR #63.
