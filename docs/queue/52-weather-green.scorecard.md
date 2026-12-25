# Scorecard — Bead 52 — green the weather suite (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 12/18.

## The reds, and why each is a harness defect

```
✗ the Force beam did not amplify: 0 vs 0
✗ the electric multiplier did not apply: 0 vs 0
✗ the Moon healed -52, expected 80 of 1000
✗ the item action was not refused: ["Not your turn"]
✗ the wind angle went 0° → 0°, expected +45°
✗ Hurricane set the force to 4
```

All six are the same class bead 14 hit: the effect is not observed because the
**dummy is not where the blast lands**, the action is fired **off the actor's own
turn** (`"Not your turn"`), or the read is a **stale/empty state** — `0 vs 0`,
`-52`, `0° → 0°` and `force 4` are all "the effect never applied to what was
measured", not "the weather rule is wrong".

Bead 16 landed the data-driven `WEATHER` table (`moon` 8 % max-HP heal, `force`
×1.5 beam column, `thunder` → `electric`, `itemLock`, `windChange` +45°,
`hurricane` force 25; weights 3/2/2/2/2/1, `WEATHER_CHANCE = 8`), rolled per
turn in `beginTurn()` via `rollWeather()`/`applyWeather()`, with `explode()`
computing `type`/`beam` on top of `armorMult()` and an `#weatherLabel` HUD. The
rules are in the data; the **harness** is what fails to observe them.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **Drive off `yourTurn` and place the dummy at the boom** — the discipline that
   greened bead 14 (`test/turn-economy.mjs`, 16/16) — rather than relaxing the
   expectation.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 12/18. Bead 53 is written as the continuation: drive each
  weather effect off the server's own notification with the dummy at the impact
  point, reach 18/18 on 3/3 runs, then merge PR #65.
