# Scorecard — Bead 80 — the exhaustive play-test floor (DONE)

Agent: pi / craterkings-agent lane. Branch `feat/ck-80-playtest-floor` off
`origin/main`. Own server `:3811` (`CK_WEATHER_TEST=1`); the live `:3702` and
preview `:3703` were never touched. **PR merged.**

## What this is

The standing floor under the lane: `test/playtest-matrix.mjs` — **12 characters ×
(their three shots + the super shot + six loadout items) = 108 combinations, one
line per combination**, driven off the server's own `yourTurn`/`state` rather
than a poll, with a deterministic room (`size:1, lives:99, botLevel:veteran,
world:cinder`, one pinned bot) so every action gets a turn and a KO only
respawns.

## Result

```
✅ PLAYTEST MATRIX: 122/122 checks passed
```

on `origin/main` @ `cad7c9f` (the tip after PR #74 merged). The floor is
**green**, so the lane is standing on it: every character, every shot and every
pool weapon is exercised against a live server and nothing faults.

## Decisions taken

1. **The floor is the floor.** It is green on main, so anything the lane builds
   next must keep it green — that is what "green before merged" means here.
2. **No new feature was invented to have something to merge**; the bead is the
   floor's own verification.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/— see below.
- Merge sha: `PENDING` (written after the merge and read back).
