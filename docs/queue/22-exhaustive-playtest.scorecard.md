# Scorecard — Bead 22 — the exhaustive play test (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-22-playtest-matrix` off
`origin/main` @ `1b25d2e`. Own server `:3811`; the live `:3702` and preview
`:3703` were never touched.

## Status: MID-FLIGHT — the harness runs, the matrix does not complete. **PR unmerged.**

`test/playtest-matrix.mjs` exists and drives 12 characters × 9 actions
(`s1`, `s2`, super shot, 6 loadout items) off the server's own `yourTurn`
notification. It resolves each action correctly — one line per character per
item, with the event signature and the ammo delta — but the run **stalls after
the 6th action of the first character** (`no yourTurn within 30 s`), so the
matrix never reaches character 2. `docs/playtest-report.md` is **not written**;
a report covering 6 of 12 characters is not a report.

## What works (evidence)

Every action that ran resolved cleanly, with a distinct signature and a
decrementing ammo counter:

```
✓ colonel/s1  resolved — fire+trail+impact+terr+boom
✓ colonel/s2  resolved — fire+trail+impact+terr+boom
✓ colonel/ss  resolved — trail+impact+terr+boom+dmg+kb
✓ colonel/siegeRocket  ammo 4->3, trail+impact+terr+boom
✓ colonel/lobber       ammo 4->3, trail
✓ colonel/hailburst    ammo 3->2, trail+impact+terr+boom
```

and for `voltaire` (an earlier run got to character 7): 8 distinct event
signatures across its 9 actions — `pulseMagnet` ammo 2→1 `magnet`,
`shockProd` 3→2 `melee`, `blink` 2→1 `blink+land`, `bridgePlank` 4→3 `place`,
`seekerRocket` 3→2 `impact+terr+boom`, `glideCloth` 4→3 `glide`,
`ss` `terr+boom+stormcall`. So the per-action assertions are correct and the
hand reads as nine different actions.

## What is stuck

The run stops at colonel's 7th action with `no yourTurn within 30 s`. The
match ends (or stops notifying) part-way through a character's hand — the same
turn-discipline problem beads 14 and 16 hit: the driver must survive the match
ending between actions. **Not fixed here, recorded, not hidden.**

## Decisions taken

1. **Scope: the played hand** (three shots + six slots), not all ten pool items
   — full-pool coverage already lives in `weapon-contract.mjs` (251 checks) and
   `playthrough-ws.js` (every character × every item). Duplicating it would be a
   second copy of an existing test, the failure mode bead 21 closed.
2. **Drive off `yourTurn`**, not a poll of `st.currentPid` — that poll races the
   250 ms re-broadcast after every action and produced `Not your turn` refusals.
3. **The report is a deliverable**, so it is not written until all twelve
   characters have actually been played.

## Merge

- PR: open, **unmerged** — the matrix does not complete.
- Merge sha: —

## Result

- Status: MID-FLIGHT, unmerged.
- Next: make the driver survive the match ending between actions (and handle a
  character whose match ends early), complete all 108 combinations, write
  `docs/playtest-report.md` for all twelve, then merge.
