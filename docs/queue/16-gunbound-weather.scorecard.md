# Scorecard — Bead 16 — GunBound weather

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (off
`origin/main` @ `cbec0fa`, so beads 14 and 15 stay separate).
Own server `:3813`; the live `:3702` and preview `:3703` were never touched.

## Status: MID-FLIGHT — the events landed, the suite is 14/18. **PR unmerged.**

Four of the eighteen checks are red and two of those are in-process damage
harness defects, so the merge guard (merge only after every suite has actually
passed) forbids merging. PR is left open with this scorecard.

## Decisions taken

1. **Sudden Death / gold is deliberately NOT implemented.** §9.5: its rules were
   never traced — implementing a guess would put an uncitable rule in the game.
   Recorded here as deferred, per the brief's *Do not*.
2. **Frequency: 1 turn in 8** (`WEATHER_CHANCE = 8`), weighted among the six
   events (`moon 3`, `force 2`, `thunder 2`, `itemLock 2`, `windChange 2`,
   `hurricane 1`). Weather should punctuate a match, not define it.
3. **Thunder is applied at the explosion, not per projectile** — `explode()`
   computes `type = weather.id === 'thunder' ? 'electric' : (o.type ||
   'explosive')` once, so every projectile fired on that turn (shot, Super
   Shot *and* item) carries the electric property and `armorMult()` sees it.
   Alternative (stamping each spec) rejected: the SS builds its own specs.
4. **Force is a multiplier on the final damage**, not a replacement for
   `armorMult()` (`beam = 1.5` applied on top), per the brief's *Do not*.
5. **The angle is fixed for the match** (bead 15) — Wind Change shifts it by
   45° for the turn and Hurricane sets the force to 25; both are rolled in
   `beginTurn()`, once per turn.
6. **A test-only flag drives the suite**: `CK_WEATHER_TEST=1` + a
   `{t:'forceWeather', id}` hook, so the assertions are deterministic instead of
   waiting for the 1-in-8 roll.

## What landed

| What | Where |
|---|---|
| `WEATHER` table (6 events: id, name, icon, weight, effect), `WEATHER_IDS`, `WEATHER_CHANCE = 8` | `shared/data.js` |
| `explode()`: `type` (Thunder → electric) and `beam` (Force → ×1.5) computed once, on top of `armorMult()` | `shared/sim.js` |
| `rollWeather()` / `applyWeather()` in `beginTurn()` — per turn; Moon heals 8% of max HP to **every** player, Force rolls a beam column, Thunder electrifies, Item Lock refuses the `item` action, Wind Change shifts the angle 45°, Hurricane sets force 25 | `server/server.js` |
| the `item` action is refused during Item Lock (`{t:'error'}`), so a hand-crafted client cannot fire it either | `server/server.js` |
| `{t:'weather', weather}` broadcast per turn + `weather` on the `state` message; `forceWeather` test hook | `server/server.js` |
| HUD: `#weatherLabel` next to the wind gauge (`<icon> <name>`), the item bar greys on a locked turn | `client/index.html`, `client/js/game.js` |

## Suites (server on `:3813`, `CK_WEATHER_TEST=1`)

`test/weather.mjs` → **14/18**.

Green: the table is complete and data-driven; the Moon heals 8% (`[BINARY]`);
Force amplifies ×1.5 with a region; Thunder carries `electric`; Item Lock is
data-locked; Wind Change shifts 45°; Hurricane sets force 25; the roll is 1-in-8;
Sudden Death is deliberately absent; **live**: the wind angle changed 0°→45°, the
hurricane force is 25, the Force beam has a visible region (x=1139, w=240), and a
shot fired on a Thunder turn carries `type=electric`.

Red:

- `the Force beam did not amplify: 0 vs 0` and `the electric multiplier did not
  apply: 0 vs 0` — the in-process harness fires a power-0 shot whose boom does
  not land on the dummy target, so both readings are 0. Harness defect.
- `the Moon healed 0` — the harness reads HP across a turn in which the bot may
  act; it should read the `heal` event the server emits instead.
- `the item action was not refused: ["Not your turn"]` — the harness sends the
  item on a turn that is not its own, so the server refuses for the *turn*
  reason. Harness defect.

## Open

- **`test/weather.mjs` is red (14/18).** Fix the harness: compare the emitted
  `heal` event for Moon, place the dummy at the boom for the Force/Thunder
  damage comparison, and send the item on the actor's own turn for Item Lock.
  Do not weaken the checks.
- The remaining gate (`fuzz`, `gameplay`, `interactions`, `razor`,
  `tells-dedupe`, `weapon-contract`, `perfect-shot`, `smoke`,
  `playthrough-ws`) has **not** been re-run on this branch yet.

## Merge

- PR: open, **unmerged** — the suite is red, so the merge guard forbids merging.
- Merge sha: —

## Result

- Status: MID-FLIGHT, unmerged.
- Next: fix the `weather.mjs` harness (4 checks), re-run the full gate, then merge.
