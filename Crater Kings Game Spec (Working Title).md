# Crater Kings: Game Design Spec (Working Title)

*Version 0.1. A browser artillery game that fuses Worms: Reloaded’s armory and worlds with GunBound’s character archetypes, turn-delay combat, and lobby matchmaking.*

## 1. Vision and Pillars

**One-liner:** Pick a character with a distinct personality, build a six-item loadout from *their* private armory, then outwit opponents on destructible, hazard-filled worlds. Angle, power, wind, and a turn-delay economy decide who gets the last shot.

**Pillars**

1. **One character, one identity.** Each character has its own stats, super shot, and a 10-item armory pool that leans into its archetype.
2. **Loadout is the first move.** Choosing six items (before seeing the world) is half the strategy; choosing the right ones after seeing the world and opponents is the other half.
3. **Terrain is a weapon and a victim.** Craters, tunnels, and falling off the map decide matches as much as raw damage.
4. **Fast to join, deep to master.** Room browser plus quick-match, 1v1 up to 4v4, a 10-minute match target.
5. **Fair first, fancy later.** Cosmetics never change stats. The store ships after the core loop is proven.

**Platform:** Desktop browser first (mouse and keyboard), tablet and mobile browser as a stretch goal. No install.

## 2. Research Summary: What We Borrow

### 2.1 GunBound (Softnyx, 2002 Korea / 2003 worldwide)

- **One vehicle per player.** Players pick a “Mobile” (a character/vehicle) and fight in teams of up to 4v4. Each Mobile has its own HP, defense, delay, angle range, ground-damage (“bunge”) ability, and movement.
- **Aim = angle + power + wind.** Wind and terrain must be read before every shot.
- **Delay turn system.** Turn order is driven by a delay number built from the Mobile’s base delay plus the shot and items used. In the classic stat tables, Armor sits at base 720, Shot 1 at 770, Shot 2 at 960, and its Super Shot at 1320. Items add delay directly (Dual +600, Teleport +150). Lower total acts first.
- **Shots per Mobile:** Shot 1, Shot 2, and a charged **Super Shot (SS)** with a big radial effect.
- **Mobile types matter.** Mechanical, Bionic, Electrical, and Shield mobiles interact: electrical beats mechanical; Mage’s SS does 2x to 3x against shields; Mage has a shield layer that regenerates (about 20 HP per round).
- **Archetype texture:** Armor (heavy explosions), Mage (balanced shield/laser beginner pick), Nak and Aduka (fire *backwards*; Nak’s shot burrows underground), Trico (highest HP, hard to land), Boomer (boomerang, very high attack, low defense, hard to master), Bigfoot (missile spreads, nine-missile SS), Raon Launcher (homing mines that seek enemies), Lightning (strongest shield, lower damage), JD (gravity/magnet shots that push enemies off ledges), A.Sate (satellite lasers), Ice (stacking defense-debuff), Aduka (Thor beam that levels up).
- **Modes:** Solo (one life each), Score (team lives, respawn after about 4 turns), Jewel (shoot neutral drones for points, first to 100), Powerball (items drop from the sky), and Tag (two mobiles, switch between them). Team sizes 1v1 to 4v4.
- **Lobby and meta:** room browser, host-controlled room rules (the host can disable items), team slots (red/blue), Gold earned per match, avatar shop (stat-boosting in the original, with “avatar off” channels as a fairness valve), guilds, and ranks. A recurring player complaint was ballistic **aim bots**.
- **Items before the match:** players choose a few item slots before play (Dual, Teleport, Heal, wind changes, etc.).

### 2.2 Worms: Reloaded (Team17, 2010)

- **Large armory:** 47 weapons and utilities, including 14 new ones (Super Bunker Buster, Ferrets, Poison Strike, Worship, Sentry Gun, Electromagnet, Buffalo of Lies) plus classics (Holy Hand Grenade, Concrete Donkey, Armageddon, Napalm Strike).
- **Weapon families:** thrown/bounced (Grenade, Cluster, Banana), rockets (Bazooka, Homing), walkers (Sheep, Super Sheep, Ferrets, Buffalo), air strikes, placed objects (Mine, Sentry Gun, Idol), and movement tools (Ninja Rope, Jetpack).
- **Worlds:** 13 HD themes generating random destructible levels; also a landscape editor and importable custom levels. (Community-documented theme names include Jungle, London/Britannia, Manhattan, Cheese, Medieval, Sports, Construction, Space, WarZone, WildWest, Jurassic, Puzzle, and Retro Hell.)
- **Rules:** weapon crate drops, configurable schemes (scheme editor), Forts, Rope Racing, and “Bazooka and Grenade” modes.
- *Research caveat:* sources found were partial lists. Before locking the item catalog, a designer should verify analogues against the complete in-game armory.

### 2.3 The Fusion

GunBound’s *who you are* (character, stats, super shot, delay) + Worms’ *what you bring and where you fight* (armory, destructible themed worlds, crates, hazards). All names, art, and sounds are **original**; the “analogue” columns exist only as design references.

## 3. Core Gameplay

### 3.1 Match Flow

1. **Lobby / Queue** (section 9).
2. **Prep phase (45 s):** pick character and six-slot loadout. Team picks are visible to teammates; enemy picks are hidden until start in Ranked, visible in Casual.
3. **World reveal:** the seed generates terrain; players spawn on opposite sides.
4. **Turns** by delay order until a win condition is met.

### 3.2 A Turn (30 s timer)

1. **Move** (spend Stamina; some characters are better at it). Moving also adds a little delay.
2. **Choose action:** Standard Shot 1 / Shot 2, SS (if charged), or an armory item.
3. **Aim:** angle (character-specific range, e.g. Nak/Aduka fire backwards), then **hold to charge power**; wind arrow and strength are shown.
4. **Fire.** The server simulates; everyone watches the replay (about 3 to 8 s).
5. **Delay is applied**; the next actor is whoever has the lowest accumulated delay.

### 3.3 Delay Formula

`next_delay += character.base + action.delay + 10 * seconds_spent_in_turn + move_delay`

Starting reference values from GunBound’s tables: character base 680 to 720; Shot 1 +50; Shot 2 +240; SS +600. Armory items add +100 to +500 (see catalog). A low-delay character can chain turns by using cheap shots; a heavy hitter burns turns. **Item use adds delay, and Armor adds +40 more** (a GunBound detail we keep).

### 3.4 Damage Model

HP-based. Characters have an **armor class** and attacks have a **damage type**:

| Armor class | Modifier |
| --- | --- |
| **Mech** | takes x1.25 from Electric, x0.9 from Explosive |
| **Bio** | no weaknesses; healing effects x1.5 |
| **Shield** | a regenerating shield layer absorbs damage first; Arcane does x1.5 to the shield layer (x2 for Arcane SS) |

Damage types: **Explosive, Electric, Arcane, Impact.** Splash falls off with distance. Ring-outs (falling off the map or into water/lava) are instant kills (“bunge” kills: dig the ground out from under someone).

### 3.5 Super Shot (SS)

Available from your 3rd turn, then recharges after 4 of your own turns. Each character has a unique SS (section 6). Using the SS does not consume a loadout slot.

### 3.6 Wind and Gravity

Wind is a vector (direction + strength 0 to 10) re-rolled every round, with per-world profiles (steady, gusty, none). Gravity is a per-world constant.

## 4. The Armory

### 4.1 Loadout Rules

- Each character has a **pool of 10 items**: 1 **Signature** (★, unique to that character), the rest shared with at most 2 other characters.
- Before the match the player picks **6 items** from their pool. **Max 1 Ultimate (U)** per loadout.
- Items have **limited ammo** (1 to 4 per match) and the Standard Shots (S1, S2) are unlimited.
- **Crates** (Worms-style) drop periodically and refill 1 ammo of a random loadout item (not Ultimates).
- Hosts of custom rooms may toggle individual items on/off (GunBound-style).

### 4.2 Delivery Types

**Projectile** (angle/power, wind-affected) · **Placed** (dropped at your feet or short toss) · **Walker** (crawls/leaps after landing) · **Strike** (click a target point; payload falls from the sky) · **Utility** (movement/terrain, no damage).

### 4.3 Item Catalog (34 items, original names)

Damage numbers are first-pass tuning values against \~1000 HP. *Analogue* is the Worms: Reloaded-era reference.

| Item | Analogue | Type | Dmg | Delay | Ammo |
| --- | --- | --- | --- | --- | --- |
| Siege Rocket | Bazooka | Projectile | 140 | +150 | 4 |
| Lobber | Grenade (timed bounce) | Projectile | 130 | +150 | 4 |
| Hailburst | Cluster Bomb | Projectile (splits) | 5x50 | +250 | 3 |
| Peel-Out Bomb ★ | Banana Bomb | Projectile (splits, big) | 5x90 | +350 | 2 |
| Blaze Flask | Petrol Bomb | Projectile (fire patch) | 60 + burn | +200 | 3 |
| Seeker Rocket | Homing Missile | Projectile (steers to marked point) | 120 | +250 | 3 |
| Hallowed Charge ★ U | Holy Hand Grenade | Projectile (huge blast) | 260 | +450 | 1 |
| Buckshot Pair | Shotgun | Hitscan x2 | 2x60 | +120 | 4 |
| Fuse Stick | Dynamite | Placed (timer) | 220 | +250 | 2 |
| Proximity Mine | Mine | Placed | 150 | +200 | 3 |
| Sentry Turret ★ U | Sentry Gun | Placed (auto-fires) | 30/shot | +300 | 1 |
| Idol of Favor ★ | Worship | Placed (aura) | -2 foes / +2 allies per round | +250 | 1 |
| Pulse Magnet ★ | Electromagnet | Placed (pulls enemies/items) | 0 | +250 | 2 |
| Wool Walker | Sheep | Walker | 150 | +300 | 2 |
| Sky Wool | Super Sheep | Walker (steerable flight) | 140 | +350 | 2 |
| Burrow Ferrets | Ferrets | Walker x3 (hug surface) | 3x60 | +300 | 2 |
| Spiderlings ★ | Ferrets (variant) | Walker x3 (climb ceilings too) | 3x50 + poison | +300 | 2 |
| Stampede Beast ★ U | Buffalo of Lies | Walker (chain-explodes) | 100, then 70, 50 | +400 | 1 |
| Barrage Run ★ U | Air Strike | Strike (5 missiles) | 5x60 | +400 | 1 |
| Ember Run (U) | Napalm Strike | Strike (fire) | 40 + burn | +400 | 1 |
| Toxin Run (U) | Poison Strike | Strike (poison cloud) | 20/round x4 | +400 | 1 |
| Bunker Cracker (U) | Super Bunker Buster | Strike (deep penetration) | 180 | +450 | 1 |
| Monolith Drop (U) | Concrete Donkey | Strike (bouncing, column-destroying) | 200 | +500 | 1 |
| Cataclysm ★ U | Armageddon | Strike (map-wide meteors) | 8x70 random | +500 | 1 |
| Grapple Line | Ninja Rope | Utility (swing) | 0 | +50 | 3 |
| Boost Pack | Jetpack | Utility (fuel) | 0 | +150 | 2 |
| Blink | Teleport | Utility (ends turn) | 0 | +150 | 2 |
| Bridge Plank | Girder | Utility (place platform/wall) | 0 | +100 | 3 |
| Tunnel Drill ★ | Pneumatic Drill | Utility (dig vertically) | 30 | +150 | 3 |
| Torch | Blowtorch | Utility (dig horizontally) | 20 | +150 | 3 |
| Glide Cloth | Parachute | Utility (cancel fall damage) | 0 | +50 | 3 |
| Swat Bat ★ | Baseball Bat | Melee (huge knockback) | 20 | +200 | 2 |
| Shock Prod | Prod | Melee (Electric) | 25 | +100 | 3 |
| Chill Cloud ★ | Skunk | Projectile (gas, applies Frost) | 20/round | +250 | 2 |

**Verification note:** Dynamite, Air Strike, Teleport, Girder, Drill, Blowtorch, Parachute, Bat, Prod, Skunk, and Shotgun are classic Worms staples; confirm each exists in the Reloaded armory before using it as an official “analogue” in marketing or docs.

## 5. Archetype Stat Summary

| Character | Archetype | HP (+shield) | Class | Base Delay | Stamina | Aim Dir |
| --- | --- | --- | --- | --- | --- | --- |
| Colonel Brickhaus | Armor | 1150 | Mech | 720 | 4 | Forward |
| Mirelle Vance | Mage | 760 (+220) | Shield | 700 | 5 | Forward |
| Skitter Vex | Nak | 900 | Bio | 710 | 5 | **Backward** |
| Trixabelle Hornsby | Trico | 1300 | Bio | 690 | 3 | Forward |
| Timber Tallulah | Bigfoot | 1100 | Mech | 720 | 4 | Forward |
| Kestrel Dune | Boomer | 900 | Bio | 680 | 6 | Forward |
| Marlo Tick | Raon Launcher | 1000 | Mech | 700 | 4 | Forward |
| Voltaire Okoro | Lightning | 800 (+300) | Shield | 700 | 4 | Forward |
| Magna Juno | JD | 1000 | Mech | 690 | 5 | Forward |
| Orbit-7 “Ori” | A.Sate | 900 | Mech | 680 | 5 | Forward |
| Mammoth Mo Rumbleton | Ice | 1250 | Bio | 690 | 3 | Forward |
| Dame Arachne Thorne | Aduka | 950 | Mech | 710 | 5 | **Backward** |

All values are starting points for tuning.

## 6. Character Roster

Each entry lists: concept, role, passive, Super Shot, the 10-item pool (★ signature, U ultimate), and **asset notes** for the image-generation session. Global art rules are in section 12.

### 6.1 Colonel Brickhaus (Armor archetype)

**Concept:** A mustachioed retired general piloting a brass-and-iron steam siege walker on four stubby legs. Loud, proud, always puffing steam.\
**Role:** Frontline bruiser with the biggest explosions. **Passive: Iron Hide** (Explosive damage x0.9, already part of Mech) and **Heavy Hands** (+40 delay when using an item).\
**SS: Hammerfall Salvo:** three giant shells in a spread, wide radial craters.\
**Pool:** Siege Rocket, Lobber, Hailburst, Fuse Stick, Proximity Mine, Ember Run, Bunker Cracker, Glide Cloth, Hallowed Charge ★U, Monolith Drop U.\
**Art notes:** Boxy silhouette, wide stance. Palette `#8A5A2B` brass, `#3B3F45` iron, `#C8372D` red trim, `#F2E2B3` cream, `#1E1E24` outline. Cockpit dome with the colonel visible; mortar barrel on the back as a **separate rotating layer** (pivot at the barrel base). Steam puffs from a smokestack in idle.

### 6.2 Mirelle Vance (Mage archetype)

**Concept:** A cheerful prism witch hovering on a crystal-studded staff-broom. The “safe starter” character.\
**Role:** Balanced shield tank and shield-breaker. **Passive: Prism Ward:** 220 shield, regenerates 20 per round.\
**SS: Prism Beam:** a single precise laser; x2 vs Shield class.\
**Pool:** Siege Rocket, Seeker Rocket, Lobber, Buckshot Pair (as Prism Scatter), Proximity Mine (as Rune Trap), Bridge Plank (as Ward Wall), Glide Cloth (as Featherfall), Blink, Idol of Favor ★, Toxin Run U (as Hex Rain).\
**Art notes:** Slim, floating; violet `#6B3FA0`, teal `#2EC4B6`, gold `#F4C95D`, white `#F7F3FF`, outline `#221A33`. Staff tip is a faceted crystal: the aim pivot. Shield bubble overlay (translucent, 3 damage states).

### 6.3 Skitter Vex (Nak archetype)

**Concept:** A sly, armored arachnid-miner with a drill-bit tail and a cannon on its back. Fires **backwards**.\
**Role:** Terrain manipulator and ambusher. **Passive: Tunnel Sense:** can see mines and walkers underground within 200 px.\
**SS: Undermine:** the shell burrows along the surface, then erupts in a large blast at the point of power.\
**Pool:** Tunnel Drill ★, Torch, Burrow Ferrets, Fuse Stick, Proximity Mine, Wool Walker, Siege Rocket, Grapple Line, Glide Cloth, Bunker Cracker U.\
**Art notes:** Low, long body, six legs; palette `#5A3E2B` dirt brown, `#D98E04` amber, `#B8B8B8` steel, `#2C2C2C`. Drill tail faces **right** while cannon faces **left**, so the aim arc is mirrored. Dust particles on every move.

### 6.4 Trixabelle “Trix” Hornsby (Trico archetype)

**Concept:** A cheerful armored triceratops with three cannons nestled between her horns. Slow, huge, hard to ring-out.\
**Role:** Highest HP; hard to land perfect shots with but devastating on a clean hit. **Passive: Thick Hide:** immune to knockback below 50 force.\
**SS: Triple Horn Volley:** three shells; a perfect triple hit removes about half a health bar.\
**Pool:** Hailburst, Lobber, Siege Rocket, Buckshot Pair, Swat Bat (as Horn Toss), Fuse Stick, Wool Walker, Blaze Flask, Glide Cloth, Stampede Beast ★U.\
**Art notes:** Teal-green hide `#2F8F83`, orange frill `#F28C28`, cream horns `#F4EBD0`, rivets in steel `#9AA5AE`, outline `#14302C`. Cannon cluster is the aim layer. Cries comic tears on defeat.

### 6.5 Timber Tallulah (Bigfoot archetype)

**Concept:** A lumberjack-built sasquatch mech with a missile-pod backpack.\
**Role:** Beginner-friendly missile spreader. **Passive: Wide Spread:** shots from Seeker/Siege split into small bonus bursts at long range.\
**SS: Pod Salvo:** nine missiles in a fan.\
**Pool:** Siege Rocket, Seeker Rocket, Hailburst, Lobber, Ember Run, Grapple Line, Boost Pack, Sky Wool, Fuse Stick, Barrage Run ★U.\
**Art notes:** Furry silhouette with flannel-red plating, `#B5442C` flannel, `#6D4C3D` fur, `#3E7C59` pine green, `#EBD9A7`, outline `#2A1810`. Missile pod is the aim layer, pivots at the shoulder.

### 6.6 Kestrel Dune (Boomer archetype)

**Concept:** A swaggering desert aviator on a glider-hover rig that throws a giant golden boomerang.\
**Role:** Glass cannon with great mobility. **Passive: Light Frame:** +2 Stamina, -10% max HP baked in.\
**SS: Razor Return:** the boomerang extends blades after 4 s of flight for a far bigger hit.\
**Pool:** Hailburst, Blaze Flask, Seeker Rocket, Grapple Line, Boost Pack, Glide Cloth, Buckshot Pair, Sky Wool, Peel-Out Bomb ★, Ember Run U.\
**Art notes:** Sleek angular body, gold `#E3A82B`, sand `#E8D3A0`, sky blue `#4CA3DD`, red scarf `#C0392B`, outline `#2B2113`. Boomerang as a projectile sprite with two states (closed / blades out).

### 6.7 Marlo Tick (Raon Launcher archetype)

**Concept:** A clockwork toymaker robot who launches wind-up mine-bots that crawl toward enemies.\
**Role:** Area denial and pressure. **Passive: Tinker’s Magnet:** placed mines/walkers prefer Mech targets.\
**SS: Swarm Pop:** a shell that bursts into three homing mine-bots.\
**Pool:** Proximity Mine, Burrow Ferrets, Seeker Rocket, Wool Walker, Sky Wool, Fuse Stick, Bridge Plank, Lobber, Toxin Run, Sentry Turret ★U.\
**Art notes:** Rounded, toy-like, painted tin `#E85D75`, `#F6C945`, `#3DA5D9`, off-white `#F5F0E1`, outline `#2B2233`. Visible winding key on the back. Mine-bots: 48 px, googly eyes.

### 6.8 Voltaire Okoro (Lightning archetype)

**Concept:** A coil-tower caster on spindly legs, crackling with static. Strongest shield, weakest punch.\
**Role:** Anti-Mech support. **Passive: Capacitor:** 300 shield; shield does not regenerate but Electric hits restore it.\
**SS: Stormcall:** radial lightning; more damage at the outer edge of its radius.\
**Pool:** Pulse Magnet ★, Shock Prod, Blink, Bridge Plank, Seeker Rocket, Glide Cloth, Buckshot Pair, Proximity Mine, Boost Pack, Siege Rocket.\
**Art notes:** Tall, thin silhouette; electric yellow `#FFD93D`, indigo `#2D3A8C`, copper `#C77B30`, white `#FFFFFF`, outline `#10133A`. Coil top is the aim layer. Arcs of light between prongs in idle.

### 6.9 Magna Juno (JD archetype)

**Concept:** A magnet-powered scrapyard mechanic in a hovering junk-built rig.\
**Role:** Ring-out specialist; ideal on ledge-heavy maps. **Passive: Polarity:** shots near platform edges add +20% knockback.\
**SS: Repulsor Blast:** large radial that pushes everything away from the center.\
**Pool:** Swat Bat ★, Pulse Magnet, Shock Prod, Grapple Line, Boost Pack, Bridge Plank, Sky Wool, Lobber, Siege Rocket, Blink.\
**Art notes:** Junkyard palette: rust `#A44A1F`, horseshoe-magnet red `#D62828`, steel `#8D99AE`, hazard yellow `#FFC300`, outline `#1B1B1B`. Magnet arms as the aim layer.

### 6.10 Orbit-7 “Ori” (A.Sate archetype)

**Concept:** A small salvage-gunship accompanied by a companion satellite that fires its own beams.\
**Role:** Long-range harasser with precise beams and a map-wide ultimate. **Passive: Uplink:** after your turn, the satellite fires a 25-damage ping at the last enemy hit.\
**SS: Kill-Sat Beam:** a sustained beam from orbit.\
**Pool:** Siege Rocket, Seeker Rocket, Ember Run, Toxin Run, Blink, Glide Cloth, Buckshot Pair, Boost Pack, Bridge Plank, Cataclysm ★U.\
**Art notes:** Space-clean white `#F5F7FA`, navy `#1D2B53`, neon cyan `#00E5FF`, magenta `#FF2E93`, outline `#0B1020`. Satellite is a separate 96 px sprite orbiting in idle.

### 6.11 Mammoth Mo Rumbleton (Ice archetype)

**Concept:** A gentle, woolly mammoth in a frost-tech harness that lobs frozen ordnance.\
**Role:** Tank/debuffer. **Passive: Frostbite:** each Ice hit adds a Frost stack; each stack makes the target take +5% damage (max +50%).\
**SS: Glacier Burst:** radial blast; everything in range gains 2 Frost stacks.\
**Pool:** Chill Cloud ★, Hailburst, Lobber, Bridge Plank (as Ice Wall), Proximity Mine, Siege Rocket, Fuse Stick, Glide Cloth, Wool Walker, Toxin Run U (as Cold Snap).\
**Art notes:** Pale blue `#BEE3F8`, deep blue `#2B6CB0`, white fur `#F7FAFC`, tusk ivory `#F0E6D2`, outline `#16324F`. Trunk cannon is the aim layer. Breath fog in idle.

### 6.12 Dame Arachne Thorne (Aduka archetype)

**Concept:** A stately spider-mech duchess who fires backwards and summons a lightning hammer from above.\
**Role:** Long-game scaler. **Passive: Thor Charge:** each Thor Lance hit permanently adds +10% beam power for the match.\
**SS: Thor’s Reckoning:** a sky beam on the impact point; stronger at higher Thor Charge.\
**Pool:** Spiderlings ★, Proximity Mine, Seeker Rocket (as Thor Lance mark), Grapple Line, Bridge Plank, Buckshot Pair, Toxin Run, Glide Cloth, Fuse Stick, Ember Run U.\
**Art notes:** Victorian-gothic: plum `#4A1942`, black lace `#1A1A1D`, silver `#C9CED6`, electric blue `#5CE1FF`, outline `#0D0710`. Eight legs; the rear-facing cannon is a separate aim layer. Cannon faces left when the body faces right.

## 7. Worlds

Worlds are **procedurally generated** per match from a seed and a theme (Worms: Reloaded uses 13 themes for random levels). Each theme has a ground tileset, three parallax backgrounds, a hazard, and modifiers. All themes are original takes on common Worms-style settings.

| World | Gravity | Wind | Hazard / Modifier |
| --- | --- | --- | --- |
| Verdant Ruins | 1.0 | Steady | Vines (rope anchors); crumbling ruins (extra-soft terrain) |
| Brass Foundry | 1.0 | None | Indestructible girder bands; conveyor ledges |
| Frostbite Reach | 1.0 | Gusty | Slippery ground; thin ice breaks into pits |
| Dust Gulch | 1.0 | Strong gusts | Tumbleweeds (push projectiles slightly) |
| Orbit Yard | 0.5 | None | Low gravity; floating debris platforms; void below |
| Cinder Pit | 1.0 | Updraft | Rising lava; fire patches last 2 turns longer |
| Bone Basin | 1.0 | Steady | Tar pits; geysers every 5 rounds |
| Midnight Metropolis | 1.1 | Gusty | Destructible skyscrapers, hard bedrock floor, no water |

**Terrain tech:** 1-bit destructible bitmask with a visual tile layer; map sizes 1920x960 (1v1), 2560x1080 (2v2), 3200x1200 (3v3/4v4). Generation: seeded noise + hand-authored “prefab” cliffs and bridges to ensure early firing lanes. Spawns are validated reachable and not under direct line-of-fire in round 1.

## 8. Game Modes (Launch)

| Mode | Rule | Notes |
| --- | --- | --- |
| **Solo** | One life each; last team standing wins | Eliminated players can pull a “slot machine” lever that drops a crate for allies (Solo’s spectator system) |
| **Score** | Team shares a lives pool; killed players respawn after 4 turns at a chosen spot | The most competitive default (the original’s most common mode) |
| **Beacon** (Jewel-style) | Shoot neutral drones worth +/- points; first team to 100 wins | Items limited to 3 slots |
| **Crate Rush** (Powerball-style) | No loadouts; 5 power crates fall from the sky (e.g., Dual, Force, Gold) | Casual only |

**Later:** Tag (two characters), Forts, Rope Race, custom schemes.

## 9. Lobby and Matchmaking

### 9.1 Lobby (GunBound-style)

- **Channels:** Ranked, Casual, Custom, Practice (vs bots).
- **Room browser:** name, mode, world (or Random), team size, players, ping, locked icon, items-enabled flag.
- **Room settings (host):** mode, team size (1v1 to 4v4), world/seed, wind on/off, per-item toggles, lives count, turn timer, password.
- **Team slots:** Red vs Blue; swap, kick, ready; host starts.
- **Chat:** room chat, team chat, quick-chat taunts.

### 9.2 Quick Match

- Queue by **mode and team size**; party of 1 to 4.
- **Rating:** Glicko-2 per queue (1v1, 2v2, 3v3, 4v4). 5 placement matches; party rating = average, with a cap on spread.
- **Search window** widens over time; max wait goal 60 s, with bot backfill after 90 s (Casual only).
- **Tiers:** Recruit, Gunner, Sergeant, Captain, Major, Colonel, Marshal, Legend (8 tiers x 3 divisions; Legend is a leaderboard).
- **Character rules in Ranked:** pick order alternates; **no duplicate characters on the same team** (mirror matches allowed across teams).
- **Fairness:** cosmetics are non-statistical, so there is no separate “avatar off” channel.
- **Region servers:** NA, EU, Asia first; ping-aware matching.
- **Disconnects:** 90 s reconnect window; AI takes the turn if not back; early leavers take a rating penalty.
- **Anti-cheat:** server-authoritative simulation. Aim bots were a known complaint of the original, so ship with input-timing/precision telemetry, perfect-shot statistical flagging, and a small seeded dispersion on very high-power shots.

### 9.3 Progression (Pre-Store)

- Account level and **Gold** earned per match (win/loss/damage/ring-outs, bonus for Random-character pick).
- Characters unlock by **level and Gold**: 4 free starters (Mage, Armor, Bigfoot, Raon) and the rest unlocked with Gold. Armory items are *not* locked beyond the character.
- Daily missions and match history. Guilds are post-launch.

## 10. Cosmetics and Store (Phase 2, After Core Loop)

Out of scope until the core loop is playable and balanced. Planned categories:

- Character skins and palette swaps, hats/props (Worms-style), victory dances, gravestones, projectile trails, explosion decals, emotes, voice lines.
- Currencies: Gold (earned) and Gems (premium). **Cosmetics never alter stats.**
- Rotating shop, battle pass, guild banners, and a user-made-map workshop (landscape editor, shareable seeds).

## 11. Technical Architecture

- **Client:** TypeScript, PixiJS (WebGL) renderer, Canvas 2D fallback; HUD in HTML/CSS. Target 60 fps on mid laptops; Chrome, Firefox, Safari, Edge.
- **Server:** Node.js + TypeScript, authoritative game rooms (e.g., Colyseus or a custom WebSocket layer), Redis for matchmaking queues, Postgres for accounts, ratings, and match history.
- **Shared sim package:** deterministic fixed-step physics (60 Hz, fixed-point or carefully controlled floats) used by server and client. Because the game is turn-based, the **server simulates each shot once** and streams a compact event log (spawns, bounces, explosions, terrain edits) for clients to replay locally.
- **Terrain:** seed + ordered list of crater/edit ops, so late joiners and reconnectors rebuild the exact state.
- **Assets:** sprite atlases (TexturePacker or equivalent), Howler.js audio, JSON data files for characters, items, worlds (balancing without code changes).
- **Telemetry:** per-shot logs for balance (win rate by character, item pick/win rate, average turns per match).

## 12. Art and Asset Specification (for the Image-Generation Session)

### 12.1 Global Style

Chunky, readable 2D cartoon style: thick dark outlines (3 to 4 px at 256 px height), flat color with one soft shading step and one highlight, slightly exaggerated proportions, **comic-tone, never gory**. Side view, facing **right** by default (mirrored in-engine). Transparent PNG backgrounds. Clear silhouettes: a player should recognize the character from a 64 px silhouette.

### 12.2 Per-Character Deliverables

| Asset | Size | Notes |
| --- | --- | --- |
| Battle sprite sheet | 256x256 per frame | **Body layer** and **aim layer** (barrel/staff/pod) exported separately, with the pivot point marked |
| Idle | 6 frames, loop |  |
| Move | 8 frames, loop |  |
| Fire | 6 frames |  |
| SS charge | 6 frames |  |
| Item use | 6 frames |  |
| Hurt | 3 frames |  |
| Defeat | 10 frames | Character-specific comic death |
| Victory | 8 frames |  |
| Portrait | 512x512 | 3 expressions: neutral, triumphant, hurt |
| Lobby card | 600x800 | Hero pose with a clean backdrop |
| Icon | 128x128 | Circular crop safe |
| Team tint | mask | Marked region recolored red/blue for team identification |

### 12.3 Item and Projectile Assets

- 64x64 icon per catalog item (34 total), plus in-world sprite (48 to 96 px) and an explosion/impact VFX sheet per damage type (Explosive, Electric, Arcane, Impact, Fire, Poison, Frost).
- Strike items need a call-in marker and a payload sprite.

### 12.4 World Assets (per world)

- Seamless ground texture 512x512 (plus edge tile for cliff sides); 3 parallax backgrounds 1920x1080; hazard sprite set; 6 to 8 decorative props; theme palette (5 colors).

### 12.5 UI Assets

- Wind arrow, power meter, angle dial, delay timeline (portraits of upcoming turn order), loadout slot frames, rank emblems for the 8 tiers, HUD icons.

### 12.6 Prompt Template (copy per asset)

> *“\[Character name\], \[archetype concept\], 2D side view facing right, chunky cartoon style with thick dark outline, flat colors with one shading step, palette: \[hex list\], \[specific props\], transparent background, game-ready sprite, consistent proportions, no text, no weapons other than described.”*

Use the character’s “Art notes” in section 6 as the bracketed content. Generate one **character reference sheet** first (front/side/3-quarter), then derive animation frames from it to keep the design consistent.

## 13. Roadmap

| Milestone | Scope |
| --- | --- |
| **M0: Prototype** | Destructible terrain, ballistic shot with wind, one character, local play |
| **M1: Vertical slice** | 2 characters (Armor, Mage), 3 items each, 1 world, delay turns, hot-seat |
| **M2: Online alpha** | Server-authoritative 1v1, rooms/lobby, Solo + Score modes |
| **M3: Content beta** | All 12 characters, 34 items, 8 worlds, crates, Quick Match + ranking, bots |
| **M4: Launch** | Balance pass, anti-cheat telemetry, tutorials, accessibility |
| **Post-launch** | Cosmetics store, guilds, Tag mode, map editor, mobile controls |

## 14. Open Questions

1. Should Ranked hide enemy loadouts, or reveal characters (not items) at the start?
2. Do crates refill loadout ammo or drop *off-loadout* items from the character’s pool?
3. Is Score or Solo the default Ranked mode?
4. Tag mode at launch or later?
5. Mobile controls: drag-to-aim or on-screen dial?
6. Should the 4 free starters rotate weekly?
