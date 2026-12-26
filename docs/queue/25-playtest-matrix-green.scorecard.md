# Scorecard — Bead 25 — make the matrix reliably green (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-22-playtest-matrix`
(PR #68). Own server `:3811`; the live `:3702` and preview `:3703` were never
touched. **PR unmerged** — the matrix is still not reliably green.

## What was tried

Read the ammo off the `state` the server broadcasts **after** the action,
event-driven (`await wait('state')`) instead of a timed poll — the bead's own
recommendation, on the theory that the bot's turn can take longer than any
window we would dare hardcode.

**It did not remove the flake.** `node test/playtest-matrix.mjs` over 4 runs:
`119/120`, `118/120`, `120/120`, `119/120` — the failure is always a single
item (`✗ trix/siegeRocket: [] ammo 4->4`, earlier `arachne/buckshot`,
`kestrel/seekerRocket`, `juno/shockProd`, `ori/blink`), always with **no**
`error` and a resolved `shot` event stream. So the action ran; the ammo counter
did not move in the state the harness read.

That means the diagnosis in bead 24's scorecard was wrong: it is **not** a
broadcast-ordering race. It is that some item actions do not decrement their
counter — i.e. a **game-side** property (an item whose `ammo` is unlimited, or
whose use path does not consume it), not a harness race. That is a finding about
the game, and it is what bead 26 must resolve: either the item is meant to be
unlimited (assert that instead) or it is a bug (fix it). **Do not paper over it
by weakening the assertion.**

## Decisions taken

1. **Do not merge a suite that fails 3 runs in 4.** The merge guard requires
   every suite to have actually passed.
2. **Do not weaken the ammo assertion.** The fix is to find out what the item is
   supposed to do, then assert that.
3. **The diagnosis changed** — bead 24 called it a harness race; the evidence
   now says it is game-side. Recorded, not hidden.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/68 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT. Bead 26 is written as the continuation.
- Next: identify which items do not decrement and why (unlimited by design, or a
  bug), assert the truth, reach 120/120 on 3/3 runs, then merge PR #68.
