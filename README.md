# Crater Kings

A browser-based multiplayer artillery game (GunBound × Worms fusion) built from the
design spec in [`Crater Kings Game Spec (Working Title).md`](./Crater%20Kings%20Game%20Spec%20(Working%20Title).md).

## Run it

```bash
npm install
npm start          # serves client/ + WebSocket server on :3702
```

Open `http://localhost:3702` (or the tailscale URL of the host).

- `PORT=8080 npm start` to change the port.
- The server is fully self-contained (no database): static file host + `ws` rooms.

## What's in the box

- **12 characters** with unique passives, Super Shots, stat lines, and 10-item private pools (starters: Mirelle, Colonel, Timber, Marlo).
- **34-item armory** across projectile / placed / walker / strike / utility families, limited ammo, crate resupplies.
- **8 destructible worlds** (seed-based terrain generation, craters persist via event logs).
- **Launch modes**: Solo, Score (team lives + respawns), Beacon (drone race to 100, max 3 loadout items), Crate Rush (no loadout, 5 sky crates per match).
- **GunBound-style delay economy**: turn order from base delay + action delay + time spent + move delay; wind rerolled each round; Super Shot charges after 3 turns.
- **Lobby**: room browser, create room (mode/size/world/lives/wind/password), quick match queue with bot backfill, practice vs bots, ready/kick, room + in-match chat, taunts.
- **Server-authoritative simulation** — the client renders deterministic replays of each action from a compact event log.

## Architecture

```
shared/data.js   static game data (characters, items, worlds, wind profiles)
shared/sim.js    deterministic sim: terrain gen, ballistics, damage, item behaviors
server/server.js HTTP static host + WebSocket rooms/match engine (authoritative)
server/ai.js     practice/quick-match bot (ballistic aim via trajectory preview)
client/          canvas renderer, HUD, screens, replay engine (no build step)
test/            e2e (ws), smoke (puppeteer), unit probes
```

## Tests

```bash
node test/e2e.js        # protocol: practice-vs-bots, two-player match, movement+items
node test/playtest.js   # REAL browser match: projectile visuals, movement, replay flow,
                        #   damage, items (rocket/mine), skip-replay, soak turns
node test/smoke.js      # real Chromium loads the game and plays a practice match via the UI
node test/tmp/*.mjs     # focused probes (crate rush, beacon rule, quick match, unit sims)
```

The playtest/smoke tests write screenshots to `/tmp/pt-*.png`, `/tmp/ck-*.png`.
