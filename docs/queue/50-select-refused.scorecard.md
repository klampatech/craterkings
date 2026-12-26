# Scorecard — Bead 50 — confirm why the match never starts (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2` (PR #63).
Own server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #63 unmerged** — the suite is intermittent.

## What I established

With the verbose trace printing **full** messages, the match **does** start:

```
<< matchStart {"t":"matchStart","match":{"worldId":"verdant","seed":704363296,
   "size":1,"mode":"score","W":1920,"H":960,"spawns":[…],
   "wind":{"force":15,"angle":180},"windOn":true,
   "players":[{"pid":"p39","name":"red","char":"colonel","team":"red","bot":false},
               {"pid":"p40","name":"blue","name":"marlo","team":"blue","bot":false}], …}}
```

Both clients see `matchStart` with both players and their characters — so `select`
is **not** refused and `startMatch` works. The bead's hypothesis (a refused
`select`) is **ruled out**.

## What is not green

`node test/turn-economy.mjs` over 3 runs: **`16/16`**, `Error: blue: timeout
waiting for matchStart`, `Error: blue: timeout waiting for matchStart`. So the
match starts *sometimes* and blue's `waitFor('matchStart')` misses it the other
times — a race in the harness's own wait (the handler is registered by `waitFor`
when it is called, and `startA` is created before the selects, so a matchStart
that arrives while `b.waitFor` is not yet armed is missed).

**Not fixed here, recorded, not hidden.** PR #63 stays open.

## Decisions taken

1. **Do not merge an intermittent suite**, and do not weaken an assertion.
2. **The hypothesis is ruled out** — `select` is fine; the wait is the problem.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/63 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 16/16 in 1 of 3 runs. Bead 51 is written as the
  continuation: arm both `matchStart` waits **before** `startMatch` (and keep the
  handler armed for the whole run), then green and merge.
