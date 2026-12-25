# Scorecard — Bead 54 — place the dummy at the boom (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 10/18.

## What I fixed

The Item Lock check sent `{ t: 'item', id: 'lobber' }` — the server reads
`m.item`, so the action was malformed. It now sends `{ t: 'item', item:
'lobber' }`. That is a real correction, but it did not change the outcome.

## What is not green

`node test/weather.mjs` still gives **10/18** with the same four reds:

```
✗ the Force beam did not amplify: 0 vs 0
✗ the electric multiplier did not apply: 0 vs 0
✗ the Moon healed 0, expected 80 of 1000
✗ the item action was not refused: ["Not your turn"]
```

- **Force/Thunder** are in-process (`fire()` runs `runAction` directly with a
  dummy at a spawn); `0 vs 0` means the boom never lands on the dummy — the
  `angle 0 / power 0` shot does not reach it on this terrain.
- **Moon** compares `cur()` before/after `force('moon')`; `0` means the heal is
  not in the state read (the `weather` broadcast is awaited, but the `state`
  that follows is not).
- **Item Lock** is refused with `"Not your turn"` — the item is fired off the
  actor's own turn, so the refusal is for the wrong reason.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The field-name fix is real** and kept; the residual is that the effect is
   not measured where it lands and the Item Lock action is off-turn.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 10/18. Bead 55 is written as the continuation: land the
  boom on the dummy, await the post-weather `state`, and fire the Item Lock
  action on the actor's own turn.
