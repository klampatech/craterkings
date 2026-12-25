# Scorecard — Bead 49 — get blue its matchStart (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2` (PR #63).
Own server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #63 unmerged** — the suite still fails.

## What I established

With `TE_VERBOSE=1` the trace shows `welcome`, `rooms`, `room` (with players) —
and then **nothing**: no `error`, no `matchStart`. So the match is never started;
`a.send({t:'startMatch'})` is not producing a match for either client. The suite
awaits `startA = a.waitFor('matchStart')` *before* the two `select`s, which is
correct ordering, so the failure is that `startMatch` does not start — most likely
because `select` is refused (the loadout filter / duplicate-character rule) and
the host's slot never gets a character, so `startFromRoom` has nothing to start
with.

**Not confirmed here** (the verbose log slices each message to 160 chars, so the
players array could not be read), **not fixed, recorded, not hidden.** PR #63
stays open.

## Decisions taken

1. **Do not merge a suite that does not run green**, and do not force anything.
2. **The rebase is resolved correctly** (bead 48); what remains is that the match
   never starts.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/63 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT. Bead 50 is written as the continuation: confirm whether
  `select` is refused (print the `error` and the players array in full), fix it,
  reach 16/16 on 3/3 runs, then merge PR #63.
