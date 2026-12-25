# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---


## Work done — bead 16 (MID-FLIGHT): GunBound weather — **PR #65 open, UNMERGED**

Bead 15 is merged (`cbec0fa`). Bead 16 is on its own branch off `origin/main`
(`feat/ck-16-weather`). **Not merged**: `test/weather.mjs` is 14/18 — four reds
are harness defects in the new suite, not game defects.

- **`shared/data.js`**: data-driven `WEATHER` table — `moon` (heal 8 % of max HP,
  `[BINARY]`), `force` (beam column, ×1.5), `thunder` (electric), `itemLock`,
  `windChange` (angle +45°), `hurricane` (force 25) — with weights
  (3/2/2/2/2/1) and `WEATHER_CHANCE = 8` (roll on ~1 turn in 8).
- **`shared/sim.js`**: `explode()` computes `type` (Thunder → `electric`) and
  `beam` (Force → ×1.5) once, **on top of** `armorMult()` — never replacing it.
  Applied at the explosion so the shot, the Super Shot *and* items all count.
- **`server/server.js`**: `rollWeather()` / `applyWeather()` in `beginTurn()` —
  **once per turn**. Moon heals every player 8 % of max HP and emits a `heal`
  event; Force rolls a beam column (`x`, `w`); Item Lock greys the bar **and**
  the server refuses the `item` action; Wind Change shifts the angle; Hurricane
  sets force 25. `{t:'weather'}` is broadcast per turn and `weather` rides on
  the `state` message. `forceWeather` is a test-only hook
  (`CK_WEATHER_TEST=1`).
- **`client`**: `#weatherLabel` beside the wind gauge (`<icon> <name>`); the
  item bar greys on a locked turn.
- **Sudden Death / gold deliberately NOT implemented** (§9.5 — never traced).

### `test/weather.mjs` — 14/18

Green: table complete · Moon 8 % · Force ×1.5 with a region · Thunder
`electric` · Item Lock locked · Wind Change 45° · Hurricane force 25 · 1-in-8 ·
Sudden Death absent · live: angle 0°→45°, force 25, beam region x=1139 w=240,
Thunder shot `type=electric`.

Red (harness): Force/thunder damage read 0 vs 0 (the dummy is not at the boom);
Moon reads HP across a bot turn (should read the `heal` event); Item Lock sends
on a non-actor turn (refused for "Not your turn").

## Next task

- **Finish bead 16** (`~/.hermes/state/craterkings/queue/16-gunbound-weather.md`,
  PR #65): fix the four harness checks, then re-run the full gate (fuzz,
  gameplay, interactions, razor, tells-dedupe, weapon-contract, perfect-shot,
  smoke, playtest, playthrough-ws, e2e ×3) and merge. Do not weaken the checks.
- **Bead 14 is still open** (PR #63): the turn economy landed but
  `test/turn-economy.mjs` is 9/17 — five reds are harness races.
- **CK-033 open**: `facing.mjs` and `e2e.js` TEST 2 are random-terrain coin
  flips that reproduce on `main`.
- **CK-034 resolved** in bead 15: the bot TDZ bug (every bot shot threw).
