# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---


## Work done — beads 21 and 22

### Bead 21 — the improvement-cycle chain is CLOSED (merged)

Cycles 6–11 each appended a byte-identical copy of the same five HUD tells
instead of a new one (six copies of the ssburst assignment, of the yourturn /
ssburst / chargeflash / shield-shimmer draw blocks, and of `.low` +
`@keyframes ckLow`); every suite stayed green, so it shipped, and the game drew
each tell six times per frame. **PR #57** (sha `321d054b2c7b7cc8d2fe41d26a5ef122f9a26166`)
removed the duplicates and added `test/tells-dedupe.mjs` — 34 checks, every tell
exactly once. Bead 21 added **no code**: PR #67, merged `1b25d2ee17ec2b6fa8f955ca957c2c182dc0d89b`.
The chain restarts only when the queue is empty.

### Bead 22 — the exhaustive play test (MID-FLIGHT): PR #68 open, UNMERGED

`test/playtest-matrix.mjs` drives 12 characters × 9 actions (`s1`, `s2`, super
shot, 6 loadout items) off the server's own `yourTurn` notification. The
per-action assertions are correct — one line per combination with its event
signature and ammo delta (`✓ colonel/siegeRocket ammo 4->3, trail+impact+terr+boom`,
`✓ voltaire/glideCloth ammo 4->3, glide`) — but the run **stalls after the 6th
action of the first character** (`no yourTurn within 30 s`): the match ends or
stops notifying part-way through a hand. `docs/playtest-report.md` is **not
written**; a report covering 6 of 12 characters is not a report.

Beads 14 (PR #63) and 16 (PR #65) are also still open and unmerged, recorded as
mid-flight. **Do not describe any of them as done.**

## Next task

- **Bead 23** (`~/.hermes/state/craterkings/queue/23-playtest-matrix-report.md`)
  — finish bead 22: make the driver survive the match ending between actions
  (or file a stall as a finding), complete all 108 combinations, write the
  twelve-section report, then merge.
- **Open and unmerged**: bead 14 (PR #63, turn economy, suite 9/17), bead 16
  (PR #65, weather, suite 14/18), bead 22 (PR #68, matrix 6/108 then stall).
- **CK-033 open**: `facing.mjs` and `e2e.js` TEST 2 are random-terrain coin flips.
