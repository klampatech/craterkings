# Spec — Per-machine abilities

Covers **CK-009** from [`../BACKLOG.md`](../BACKLOG.md).

Kyle's words:

> 6. Need to ensure the 1-3 abilities for each machine are unique and interesting (just
>    like gunbounds were, we can even VERY liberally borrow their ideas for that part).
>    This way the machine choice is impactful, and the weapons are just extra strategy.

---

## 1. The problem with "one passive string"

Each character has exactly one passive today, and it is a **human-readable string** in
`shared/data.js`:

```js
passive: 'Heavy Hands: items add +40 delay; explosions x0.9 (Mech).',
```

Five of the twelve have no implementation behind them at all:

| Character | Passive | Status | Evidence |
|---|---|---|---|
| Colonel Brickhaus | Heavy Hands (+40 item delay, explosive ×0.9) | ✅ | `shared/sim.js:488` |
| Mirelle Vance | Prism Ward (220 shield, +20/round) | ✅ | `shared/sim.js:185-199`, `roundTick` |
| Skitter Vex | Tunnel Sense | ❌ | no implementation |
| Trixabelle Hornsby | Thick Hide (knockback < 50) | ✅ | `shared/sim.js:237-243` |
| Timber Tallulah | Wide Spread | ❌ | no implementation |
| Kestrel Dune | Light Frame (+2 stamina, −10% HP) | ~ | baked into the stat line, no hook |
| Marlo Tick | Tinker's Magnet | ❌ | no implementation |
| Voltaire Okoro | Capacitor (Electric restores shield) | ✅ | `shared/sim.js:193-199` |
| Magna Juno | Polarity (+20% knockback near ledges) | ❌ | no implementation |
| Orbit-7 "Ori" | Uplink (satellite ping) | ~ | `server/server.js:451-461` — fires on any enemy damage, not "after your turn" |
| Mammoth Mo | Frostbite (stacks, max 5) | ✅ | `shared/sim.js:179` |
| Dame Arachne | Thor Charge (+10% beam per hit) | ❌ | `server/server.js:448` adds `+ 0` — inert (CK-005) |

The 12 Super Shots *are* all implemented and all distinct (`shared/sim.js:527-601`). The
Super Shots are the part of the design that already works.

---

## 2. What "1–3 abilities" means here

**Definition:** an *ability* is a named, machine-bound rule with exactly one
implementation site. It is **not** the same thing as a loadout item and **not** the same
thing as the Super Shot.

Three slots per machine:

| Slot | Meaning | Cost |
|---|---|---|
| **Passive** | Always on, no input. A rule about how the machine fights. | none |
| **Trait** | Always on, but situational — it triggers on a condition (near an edge, on a hit, after your turn). | none |
| **Signature** | The machine's headline rule. Usually the Super Shot, but sometimes a passive with teeth. | none |

Abilities never cost stamina and never cost delay. **The delay economy is the currency**
(`shared/sim.js:440`, `server/server.js:476`) — a strong ability earns its keep by making
the machine's shots land more often, not by adding delay.

**Rule:** no two machines share an ability. The machine choice must be *readable* in the
fighter-select screen.

---

## 3. The ability table

GunBound borrowings are marked **[GB]**. Every ability names the hook it needs — a
function or a check in `shared/sim.js` — so nothing is hand-waved.

### Colonel Brickhaus — Armor *(Steam Siege Walker)*

| Ability | Effect | Hook |
|---|---|---|
| **Iron Hide** **[GB]** | Explosive damage ×0.9. | `armorMult()` — already the generic Mech rule (`shared/sim.js:174-181`) |
| **Heavy Hands** | Items cost +40 delay. | already `shared/sim.js:488` |
| **Anchor** | Ignores knockback below 120 force (Trix has 50; the Colonel is heavier). | `knockbackResist` — already exists (`shared/sim.js:237-241`) |

*Reads as:* the slow, heavy bruiser that shrugs off small hits and pays for its gadgets.

### Mirelle Vance — Mage *(Prism Witch)*

| Ability | Effect | Hook |
|---|---|---|
| **Prism Ward** | 220 shield, regenerates 20 per round. | already `regenShield` + `roundTick` |
| **Arcane Edge** | Arcane damage ×1.5 against Shield-class targets. | `armorMult()` — extend with a target-class term |
| **Hex Recall** | Blink refunds 25 delay instead of costing it. | `runItem()` `util === 'blink'` — `shared/sim.js:769-779` |

*Reads as:* the safe pick who outlasts and out-manoeuvres, not a pure damage dealer.

### Skitter Vex — Nak *(Armoured Miner)*

| Ability | Effect | Hook |
|---|---|---|
| **Tunnel Sense** | Buried mines, walkers and tunnels within 220 px are drawn as outlines through the terrain. | new: `vision` flag on the player; the client filters `ctx.objects` by distance in `drawObjects()` |
| **Rear Mount** | Fires backward by default (`aimDir: -1`). | already `shared/data.js:36` |
| **Undermine** | The Super Shot burrows along the surface and erupts at the power point. | already `shared/sim.js:539-556` |

*Reads as:* the ambusher. Sees what is buried and hits it from behind.

### Trixabelle Hornsby — Trico *(Armoured Trike)*

| Ability | Effect | Hook |
|---|---|---|
| **Thick Hide** **[GB]** | Ignores knockback below 50 force. | already `knockbackResist: 50` |
| **Iron Carapace** | Takes ×0.75 impact damage. | `armorMult()` — extend with an `impact` term |
| **Rampart** | +1 stamina while standing on a ledge at least 2 cells above the terrain to the left or right. | new: terrain check at turn start |

*Reads as:* the immovable objective. Hard to shift, hard to kill, but slow.

### Timber Tallulah — Bigfoot *(Missile Sled)*

| Ability | Effect | Hook |
|---|---|---|
| **Wide Spread** | Shots fired at a range over 600 px split into 2 extra fragments on impact. | new: `spread` flag on the launch options, checked in `flyProjectiles()` |
| **Steady Stance** | Takes ×0.9 knockback. | `knockbackResist` — a *multiplier* rather than a threshold; needs a second field |
| **Pod Salvo** | The Super Shot is nine missiles in a fan. | already `shared/sim.js:557-560` |

*Reads as:* the artillery piece. Long range is her best friend and she knows it.

### Kestrel Dune — Boomer *(Glider Rig)*

| Ability | Effect | Hook |
|---|---|---|
| **Light Frame** | +2 stamina, −10% max HP. | baked into the stats today; make it a named ability so the UI can say so |
| **Slipstream** | Movement steps travel 1.5× further. | `runAction()` move — `dist = 16` at `shared/sim.js:425` becomes a per-player multiplier |
| **Razor Return** | The Super Shot boomerang grows blades after 4 s. | already `shared/sim.js:565-568` |

*Reads as:* the glass cannon that never stops moving.

### Marlo Tick — Raon Launcher *(Mine Dispatcher)*

| Ability | Effect | Hook |
|---|---|---|
| **Tinker's Magnet** **[GB]** | Mines and walkers prefer Mech-class targets. | new: target selection in `roundTick()` mine check (`shared/sim.js:977-988`) and `walkEntities()` |
| **Clockwork** | Every crate grants +1 ammo to a random non-ultimate loadout item. | `dropCrate()` — `server/server.js:268-280` |
| **Swarm Pop** | The Super Shot bursts into three homing mine-bots. | already `shared/sim.js:569-573` + `shared/sim.js:602-609` |

*Reads as:* the area-denial specialist. Where she stands, nobody else wants to stand.

### Voltaire Okoro — Lightning *(Coil Tower)*

| Ability | Effect | Hook |
|---|---|---|
| **Capacitor** **[GB]** | 300 shield, no regeneration, but Electric hits restore it. | already `shared/sim.js:193-199` |
| **Arc Conduit** | Electric damage ×1.5 against Mech-class targets. | `armorMult()` — the generic Mech rule gives ×1.25; this raises it |
| **Stormcall** | The Super Shot is a radial electric burst, heavier at the rim. | already `shared/sim.js:574-577` |

*Reads as:* the anti-Mech answer to the Colonel. Weak punch, iron wall.

### Magna Juno — JD *(Scrapyard Magnet Rig)*

| Ability | Effect | Hook |
|---|---|---|
| **Polarity** | Shots that land within 120 px of a ledge edge deal +20% knockback. | new: edge detection from `surfaceY()` at the impact point |
| **Magnet Arms** | Placed items (planks, mines, turrets) are pulled 40 px toward the player when deployed. | `runItem()` placed branch — `shared/sim.js:695-725` |
| **Repulsor** | The Super Shot shoves everything away from the centre. | already `shared/sim.js:578-581` |

*Reads as:* the ring-out specialist. On a ledge-heavy map she is the best pick on the roster.

### Orbit-7 "Ori" — A.Sate *(Salvage Gunship)*

| Ability | Effect | Hook |
|---|---|---|
| **Uplink** | After your turn, the satellite pings the last enemy you hit for 25. | `server/server.js:451-461` — fix so it fires **after** the turn, not on any damage event |
| **Orbital Spotter** | Enemies are drawn as outlines through terrain. | new: `vision` flag; the client draws a silhouette when the player is behind terrain |
| **Kill-Sat Beam** | The Super Shot is a sustained beam from orbit. | already `shared/sim.js:582-587` |

*Reads as:* the long-range harasser who never lets a target go.

### Mammoth Mo Rumbleton — Ice *(Frost Harness)*

| Ability | Effect | Hook |
|---|---|---|
| **Frostbite** | Each Ice hit adds a Frost stack; each stack is +5% damage taken, max 5. | already `shared/sim.js:179` |
| **Deep Freeze** | Chilled targets move 1 step less per turn. | new: `moveMod` on the player, checked in the move handler (`server/server.js:378-391`) |
| **Glacier Burst** | The Super Shot is a radial frost blast, +2 stacks to everything in range. | already `shared/sim.js:588-591` |

*Reads as:* the debuffer. She does not need to win the damage race — she wins the race to
five stacks.

### Dame Arachne Thorne — Aduka *(Spider Mech)*

| Ability | Effect | Hook |
|---|---|---|
| **Thor Charge** | Each Thor Lance hit permanently adds +10% beam power, to a maximum of 5 stacks. | `server/server.js:446-449` — fix the `+ 0` and move the state onto the player (CK-005) |
| **Rear Mount** | Fires backward by default (`aimDir: -1`). | already `shared/data.js:116` |
| **Thor's Reckoning** | The Super Shot is a sky beam on the marked point, scaled by Thor Charge. | already `shared/sim.js:592-599` |

*Reads as:* the long-game scaler. She gets stronger the whole match.

---

## 4. Data model

Replace the `passive` string with a list of ability ids, and keep the human-readable text
where the UI needs it:

```js
// shared/data.js
export const ABILITIES = {
  ironHide: {
    id: 'ironHide', name: 'Iron Hide', slot: 'passive',
    desc: 'Explosive damage ×0.9.',
    icon: '🛡️',
  },
  anchor: {
    id: 'anchor', name: 'Anchor', slot: 'signature',
    desc: 'Ignores knockback below 120 force.',
    icon: '⚓',
  },
  // … one entry per ability in the table above
};

export const CHARACTERS = {
  colonel: {
    // …
    abilities: ['ironHide', 'heavyHands', 'anchor'],
    // `passive` string is removed; the UI builds the blurb from ABILITIES.
  },
};
```

`passive` is replaced, not duplicated — a second source of truth is how the "implemented
or not" drift started. `ss` stays where it is (it already works and is already a distinct
kind of thing).

### Hook contract

Each ability maps to exactly one check site in `shared/sim.js`. A registry keeps them
honest:

```js
// shared/sim.js
export const ABILITY_HOOKS = {
  ironHide:   { kind: 'armorMult',   param: { explosive: 0.9 } },
  heavyHands: { kind: 'itemDelay',   param: { flat: 40 } },
  anchor:     { kind: 'knockbackResist', param: { min: 120 } },
  // …
};
```

`runAction()` and `roundTick()` consult the player's ability set through this registry,
so adding an ability is one table entry plus one hook site — and a test can assert that
**every** ability id in `ABILITIES` appears in `ABILITY_HOOKS` and is reachable from some
player.

### Per-player state

Abilities that accumulate (Frostbite, Thor Charge) keep their state **on the player**, not
on `CHARACTERS` — see CK-005. `makePlayerState(charId)` in `shared/sim.js` seeds it.

---

## 5. UI

**Fighter select** (`client/js/main.js` `showCharDetail()`) currently prints one passive
line. It should print the ability list with icons, the stat bars that already exist
(`.det-bar`, `.det-box` in `client/style.css`), and the Super Shot as a distinct block.

**In match**, the HUD shows the active abilities of the current actor and any active
stacks (Frost ×3, Thor Charge ×2). There is already a status-icon block in `drawPlayer`
(`client/js/game.js:1104-1109`) that draws ❄, 🔥 and ☠ — extend it.

**Match end** — the results screen shows the characters; leave it.

---

## 6. Tests

For every ability in the table:

- **Unit** — a direct assertion that the hook changes the expected number
  (e.g. an Arcane hit on a Shield-class target with Arcane Edge deals ×1.5 × 1.5).
- **Integration** — one `test/playthrough-ws.js`-style run per machine that fires the
  Super Shot and asserts the effect appears in the event log.
- **Uniqueness** — a test that asserts no ability id is shared by two machines, and that
  every id in `ABILITIES` is implemented in `ABILITY_HOOKS`.

---

## 7. Change list

| File | Change |
|---|---|
| `shared/data.js` | new `ABILITIES` table; `CHARACTERS[].abilities` replaces `CHARACTERS[].passive` |
| `shared/sim.js` | `ABILITY_HOOKS`; `makePlayerState()`; the hook sites in `runAction()`, `explode()`, `roundTick()`, `walkEntities()`, `flyProjectiles()` |
| `server/server.js` | seed the player's ability state; fix Uplink to fire after the turn; fix Thor Charge (CK-005) |
| `client/js/main.js` | fighter-select ability list |
| `client/js/game.js` | ability icons and active stacks in the HUD |
| `client/style.css` | ability list styles |
| `test/abilities.test.mjs` (new) | per-ability unit assertions + the uniqueness check |

---

## Matchup dossier (fighter-select, bead 01b)

The select detail panel renders a per-character dossier. The matchup lines live in
`shared/data.js` as `MATCHUPS` (data, not UI strings), so all twelve render complete
dossiers and a new character gets them for free. `strong` = what the fighter beats;
`watch` = what beats them. Stat rating words and bar fills are **derived** from the
roster (`statWord` terciles / normalized fractions), never hardcoded in the client.

| Fighter | Strong against | Watch out for |
|---|---|---|
| Colonel Brickhaus | Slow starters: Hammerfall punishes them | Fast frames: they out-delay the salvo |
| Mirelle Vance | Shield fighters: x2 super shot | Arcane hits: x1.5 to your shield |
| Skitter Vex | Buried targets: Undermine erupts beneath | Flyers: nothing stays buried for them |
| Trixabelle Hornsby | Knockback-light foes: Thick Hide holds | Brute force: heavy hits ignore the hide |
| Timber Tallulah | Long-range duels: the wide fan lands | Point-blank brawlers: the fan misses |
| Kestrel Dune | Slow bruisers: fast frames kite them | Area weapons: light frame dies to splash |
| Marlo Tick | Mech targets: mine-bots hunt them | Shield targets: magnets miss armoured plate |
| Voltaire Okoro | Shield fighters: capacitor feeds on hits | Burst damage: no regen means a finite shield |
| Magna Juno | Edge targets: polarity shoves them off | Mid-field brawls: no edge to shove toward |
| Orbit-7 "Ori" | Marked targets: uplink pings them for 25 | Fast retakers: the ping needs a clean hit |
| Mammoth Mo Rumbleton | Single-target trades: frost stacks pile on | Swarm weapons: frost does not slow fans |
| Dame Arachne Thorne | Repeated hits: Thor Charge scales the beam | One-shot kills: charge needs sustained hits |

---

## Loadout item descriptions (bead 01c)

Every item carries a one-line `desc` in `shared/data.js` (merged from `ITEM_BLURBS`),
rendered on the loadout cards. The cards show a **red damage bar**, a **blue delay bar**
and **yellow ammo squares**, all driven by the item's `dmg` / `delay` / `ammo` numbers —
not hardcoded markup. Utility items (no damage) show `UTILITY, NO DAMAGE` and no damage
bar. The bar legend (`Bars: damage / delay / ammo`) sits above the pool. Slot rows show
icon + name + `×N` ammo and a working `×` remove; the lock button reads
`Pick N more to lock in` and is disabled until the loadout is full.

| Item | desc |
|---|---|
| Siege Rocket | Files with the wind |
| Lobber | Timed bounce |
| Hailburst | Splits into five |
| Proximity Mine | Waits for a victim |
| Glide Cloth | Cancels fall damage |
| Hollowed Charge | Huge blast |
| Ember Run | Fire from the sky |
| Bunker Cracker | Digs deep |
| Monolith Drop | Smashes columns |

(the remaining items' `desc` live in `ITEM_BLURBS` and are attached to `ITEMS[*].desc` at load.)

---

## Model forms (bead 08) — every character is a unique animated mount

Every character's 2D model is derived **from its own description** (tagline,
passive, super-shot text in `shared/data.js`) — not from previous art. The
renderer is `client/js/models.js` `drawCharacterModel(c, ch, o)`; `shared/data.js`
carries the mount point per character:

```js
mount: { x, y, face, front: [part, ...] }
//  x, y  seat anchor offset (model units, y negative = up)
//  face  direction the rider faces relative to the machine's facing
//  front parts drawn IN FRONT of the rider — the layer order is data
```

Animation is driven by game state, not a loop: `gait` eases toward 1 while the
player's x changes and settles to 0 when it stops (locomotion animates while
moving, settles idle); the model's weapon rotates with the aim angle
(`o.aim`) and pulls back along its axis with a muzzle flash on fire
(`o.recoil`). A grey rider placeholder sits on the mount point to prove it;
real avatars ride this anchor in a later bead.

| Character | Description lines that drove the form | Locomotion | Weapon |
|---|---|---|---|
| Colonel Brickhaus | "Heavy hands, heavy hitters. Slow and steady wins."; Hammerfall "three giant shells in a spread" | tracked pods: link chains crawl + drive wheels spin while moving | triple wide-mouthed mortar, elevates + recoils |
| Mirelle Vance | "Safe starter… cracks other shields"; Prism Beam "precise laser" | hover bob (harder while moving) + spark trail | single focused emitter lens |
| Skitter Vex | "Strikes from below. Nothing stays buried."; Undermine burrows | hexapod stride, feet lift | spinning drill bit, tracks aim |
| Trix Hornsby | "Thick hide… hard to put down"; Triple Horn Volley "three shells" | four stubby legs stride | triple horn-cannon fan |
| Timber Tallulah | "Wide spread. Long-range firepower."; Pod Salvo "nine missiles in a fan" | two legs stride | nine-tube pod rack |
| Kestrel Dune | "Light frame. Fast, elusive."; Razor Return boomerang | hover skirt bob + wheel rolls | boomerang arm |
| Marlo Tick | "Tinker's magnet"; Swarm Pop "shell bursts into three mine-bots" | little legs stride + wind-up key spins | wide launcher mouth |
| Voltaire Okoro | "Capacitor. Electric hits fuel his shield."; Stormcall radial lightning | spindly legs stride | emitter fork + crackling arcs |
| Magna Juno | "Polarity… shoves everything away"; Repulsor Blast | hover base + thruster pods flicker | horseshoe magnet arm |
| Orbit-7 "Ori" | "Uplink. The satellite marks your targets."; Kill-Sat Beam | hull stabiliser glow while moving | cannon + orbiting companion sat |
| Mammoth Mo | "Frostbite. Every hit makes them colder."; Glacier Burst | four thick legs stride + frost pulse | trunk cannon |
| Dame Arachne | "Thor Charge… beam"; sky beam on impact point | eight-leg gait | crystal beam emitter, charges on recoil |

Portraits and cards (`client/assets/gen/{portraits,cards}/*_ref_001.jpg`) are
regenerated **from these models** (`test/model-sheet.mjs`) at the 420×250
detail size; the contact sheet of all twelve (idle / aim / mid-recoil / rider
proof) is `test/screenshots/v3/14-character-models.png`.

## Cycle 2 — utility tells (bead 11)

Every utility and knockback moment gets a visible tell, drawn in
`client/js/game.js drawTells` / event bursts:

- **grapple** — ink rope from the player to the anchor plus a swing arc;
- **boost** — three fading jet dots behind the player along -aim;
- **blink** — an expanding ring at the teleport origin;
- **knockback** (`kb` event) — spark streak at the struck player;
- **crater dust** (`terr` ops) — dust burst at the crater lip.

The three utility tiles are proven by `test/tells.mjs` (stub-drawn through
`Game.prototype.drawTells`) + contact sheet `test/screenshots/v3/17-tells.png`;
`kb`/`terr` are proven live (WS event halves).
