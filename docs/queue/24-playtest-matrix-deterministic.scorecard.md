# Scorecard — Bead 24 — deterministic matrix + the report (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-22-playtest-matrix`
(PR #68). Own servers `:3801`/`:3811`; the live `:3702` and preview `:3703` were
never touched. **PR unmerged** — the matrix is not reliably green.

## What landed

1. **The room is deterministic and the match cannot end mid-hand.**
   `createRoom {size:1, lives:99, botLevel:'veteran', world:'cinder'}` + one
   pinned `addBot {char:'marlo'}` + `select` with **exactly six valid,
   non-ultimate** items (`select` refuses anything else: "Pick exactly 6 loadout
   items" / "Max 1 Ultimate"). 99 lives means a KO only respawns, so the nine
   actions per character all get their turn.
2. **Two turn races fixed:** `yourTurn` can arrive before `nextTurn()` is armed
   (buffered via `pendingTurn`), and a `yourTurn` buffered for the *previous*
   character's match must not be consumed by the next character's first action
   (`pendingTurn = false; turnRes = null` on room reset).
3. **`docs/playtest-report.md` written** — twelve sections, one per character,
   each with a verdict ("defines it" / "partially defines it"), and the findings
   table. One ticket filed (**CK-035**, Ori's Uplink has no one to mark in a
   1v1) — deliberately *not* fixed, because giving Ori a solo-relevant identity
   is a design decision the lane should make.
4. **The matrix prints one line per combination** (12 `·` lines, 9 actions each).

## What is not green

`node test/playtest-matrix.mjs` → **120/120 in 2 of 3 runs, 119/120 in 1 of 3**.
The single flake is an item whose ammo read never decrements within the bounded
retry (`✗ arachne/buckshot: [] ammo 6->6`, and earlier
`kestrel/seekerRocket`, `juno/shockProd`, `ori/blink` — all with **no** `error`
and a resolved event stream, i.e. the action ran). A bounded poll was added and
did not remove it, so this is not a plain stale read: it is a race in *which*
broadcast the loadout comes from that I could not eliminate in this window.

**Not merged:** the merge guard requires every suite to have actually passed, and
a suite that fails 1 run in 3 has not passed.

## Decisions taken

1. **Do not weaken the ammo assertion** to make the run green — it requires the
   decrement, and the retry is bounded, not removed.
2. **Do not merge a 1-in-3 flaky suite.** Recorded, PR left open.
3. **The report is written** even though the matrix is not — the report is a
   deliverable about the characters, and it is honest about the one ticket.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/68 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT. Bead 25 is written as the continuation: make the ammo read
  deterministic (drive it off the `state` the server sends *after* the action,
  not off a poll), reach 120/120 on 3/3 runs, then merge.
