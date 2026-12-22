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

## Documentation

| Document | What it is |
|---|---|
| [`docs/BACKLOG.md`](docs/BACKLOG.md) | The playable backlog — every open bug and feature, triaged, with acceptance criteria and file pointers. Start here. |
| [`docs/specs/controls-and-aiming.md`](docs/specs/controls-and-aiming.md) | Facing, keyboard control and the aiming indicator. |
| [`docs/specs/abilities.md`](docs/specs/abilities.md) | The per-machine ability set (GunBound borrowings). |
| [`docs/specs/avatar-machine.md`](docs/specs/avatar-machine.md) | Decoupling the avatar from the machine; cosmetics; the art regeneration plan. |
| [`docs/specs/matchmaking-and-shop.md`](docs/specs/matchmaking-and-shop.md) | Automatic matchmaking, profiles, gold and the shop. |
| [`Crater Kings Game Spec (Working Title).md`](./Crater%20Kings%20Game%20Spec%20(Working%20Title).md) | The original design spec. |

## Screenshots

| | | | |
|---|---|---|---|
| ![Title](test/screenshots/00-title.png) | ![Main menu](test/screenshots/01-menu.png) | ![Room browser](test/screenshots/02-browser.png) | ![Create room](test/screenshots/03-create-room.png) |
| ![Lobby](test/screenshots/04-lobby.png) | ![Fighter select](test/screenshots/05-character-select.png) | ![Loadout](test/screenshots/06-loadout.png) | ![Match start](test/screenshots/07-game-start.png) |
| ![Charging](test/screenshots/08-charging.png) | ![Shot in flight](test/screenshots/09-projectile-in-flight.png) | ![Explosion](test/screenshots/10-explosion.png) | ![Results](test/screenshots/11-game-over.png) |

## UI design system

The whole client is styled after the **“Crater Kings: UI theme, design system and HUD”**
bundle (chunky arcade-board look):

- **Palette:** Ink `#14182B` · Console `#2F4C7C` · Sky `#8AD4F4` · Brass `#FFC53D` ·
  Blast `#C9371A` · Turf `#6DBB3C` · Parchment `#FFF3D6` · Red team `#C62F35` ·
  Blue team `#1F66C9` · Ultimate `#6A2E6E`.
- **Type:** Lilita One (display) + Barlow Semi Condensed (body), bundled in `client/assets/fonts/`.
- **Components:** 3 px ink outlines, 5 px hard drop shadows (no soft shadows), radius 8/12/14,
  spacing 4/8/12/16/24/40. Console blue holds controls, parchment holds reading.
  Brass = selected, Blast = firing/damage. Press drops 3 px; animations respect
  `prefers-reduced-motion` and the in-game Settings → Reduce motion toggle.

## Generated art pipeline (mmx CLI)

All game art in `client/assets/gen/` was generated with the MiniMax CLI
(`mmx image generate`, model `image-01`). The first character (Colonel Brickhaus)
was generated as a style template; every other character was generated with
`--subject-ref` against it so the roster stays on-theme.

```
client/assets/gen/
  batch.mjs     # regenerate/complete the batch (skips existing files)
  keyit.py      # flood-fill chroma keyer (JPG -> transparent PNG)
  finalize.py   # re-key + rewrite manifest.json (run after any batch)
  portraits/    # 12× 512px fighter-select portraits
  cards/        # 12× lobby-card hero art
  sprites/      # in-game battle sprites (chroma-keyed PNG) — DISABLED, see above
  items/        # 34× armory icons (chroma-keyed PNG)
  worlds/       # 8×  1920×1080 parallax backgrounds
  terrain/      # 8×  ground textures overlaid on destructible terrain
  logo/keyart/mascot/vfx/emblem
```

`manifest.json` lists what exists; the client skips (and falls back to procedural
canvas art for) anything missing, so a pending generation never breaks a screen.

> **Placeholder mode is on.** The generated battle sprites are currently **disabled**
> (`USE_GENERATED_SPRITES = false` in `client/js/game.js`): the batch came back with
> inconsistent facing — several sprites face left while the renderer assumes all of
> them face right, so the art and the facing arrow disagreed on screen. Until the art
> is replaced, every character is drawn by the procedural renderer (`drawCharacterBody`),
> which honours facing. The sprite files are untouched; flipping the flag back to
> `true` restores them.

> Note: Mirelle's battle sprite was never generated (quota); she has always rendered
> with the procedural fallback.

## Controls

| Input | Action |
|---|---|
| Move mouse | Aim (angle + a short aim stub — the landing point is never shown; angle dial in the HUD) |
| **Left mouse**, **spacebar**, or the fire button | Charge the power bar (slow oscillating sweep; your last shot's power is marked on the gauge) |
| Release (**hold** mode) or press again (**tap** mode — Settings → Controls) | Fire |
| **A** / **D** (or ←/→) | Move **and face that direction** (costs stamina per turn) |
| **↑** / **↓** | Aim angle (hold **Shift** for coarse 2° steps) |
| **1** / **2** / **3** | Standard shot 1 / shot 2 / Super Shot |
| **4–9** | Armory items 1–6 (plus a USE button for placed items) |
| **U** / **0** | USE the selected item |
| **Tab** | Cycle weapons & items |
| **Skip turn** button | Pass the turn (small delay penalty) |
| **Mouse wheel** | Zoom in / out |
| **?** | Toggle the controls cheat sheet |
| **Esc** | Leave match |
| **Click** during a replay | Skip to the end of the replay |
| **GG / Nice / Oops** | Quick chat; **Chat** opens the match chat box |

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
node test/e2e.js          # protocol: practice-vs-bots, two-player match, movement+items
node test/playtest.js     # REAL browser match: projectile visuals, movement, replay flow,
                          #   damage, items (rocket/mine), skip-replay, soak turns
node test/smoke.js        # real Chromium loads the game and plays a practice match via the UI
node test/screenshots.mjs # capture the screenshot gallery above into test/screenshots/
node test/tmp/*.mjs       # focused probes (crate rush, beacon rule, quick match, unit sims)
```

The playtest/smoke tests write screenshots to `/tmp/pt-*.png`, `/tmp/ck-*.png`.
