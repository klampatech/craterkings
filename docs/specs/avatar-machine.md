# Spec — Decoupling the avatar from the machine

Covers **CK-010**, **CK-011** and the cosmetic half of **CK-013** from
[`../BACKLOG.md`](../BACKLOG.md).

Kyle's words:

> 5. (Scope change) Decouple player avatar from the machine
>    1. Avatar can then have cosmetics, while the machines always stay the same.
>    2. This lets the avatars be dynamic and makes creating cosmetics for them easier
>    3. Add play avatar section
>    4. Build a way to place avatars onto the machines visually dynamically.
>    5. Regenerate all the machine assets to accommodate an avatar rider.
>
> 8. Add the gold and cosmetic shop
>    1. Design your own cosmetic shop since the avatars will be dynamically generated some how?

This is the largest item in the backlog. It touches the data model, the art pipeline, the
lobby, the renderer and the meta layer. Read this before touching `shared/data.js`.

---

## 1. The idea

Today a `CHARACTERS` entry is **both** the person and the vehicle:

```js
colonel: {
  name: 'Colonel Brickhaus',
  shape: 'walker',                                    // the vehicle's silhouette
  palette: { a: '#8A5A2B', b: '#3B3F45', … },          // the vehicle's colours
  hp: 1150, baseDelay: 720, stamina: 4, aimDir: 1,    // the vehicle's stats
  passive: '…', ss: { … },
  pool: [ … ],                                        // the vehicle's armory
}
```

There is no such thing as "the Colonel" without "the steam siege walker", and no such
thing as "the steam siege walker" without "the Colonel". Cosmetics cannot exist on that
model — you cannot put a hat on the *machine* and call it a cosmetic.

**Split it in two:**

| | Machine | Avatar |
|---|---|---|
| What it is | The vehicle you pilot | The character riding it |
| Stats | HP, delay, stamina, aim direction, abilities | **none** |
| Armory | its 10-item pool | n/a |
| Cosmetics | none | hats, palettes, trails, emotes, decals, gravestones |
| Art | one sprite per machine, identical for everyone | drawn per player, composited at runtime |

The game spec already requires this: *"Cosmetics never alter stats"* (game spec §9.3, §10).
Right now that is impossible to enforce, because the cosmetic surface *is* the stat
surface.

---

## 2. Data model

### 2.1 `MACHINES`

```js
// shared/data.js
export const MACHINES = {
  colonel: {
    id: 'colonel',
    name: 'Steam Siege Walker',
    // stats + abilities live here
    hp: 1150, shield: 0, armor: 'Mech', baseDelay: 720, stamina: 4,
    aimDir: 1, abilities: ['ironHide', 'heavyHands', 'anchor'],
    pool: ['siegeRocket', 'lobber', …],
    ss: { id: 'hammerfall', name: 'Hammerfall Salvo', delay: 600, desc: '…' },
    // the art contract
    art: {
      sprite: 'assets/gen/machines/colonel_001.png',
      // anchor in the machine sprite's own pixel space (facing right)
      mount: { x: 96, y: 150, scale: 0.55, flipX: false },
      // the point the weapon fires from
      muzzle: { x: 152, y: 126 },
      height: 92,                       // rendered height in px at zoom 1
    },
  },
  // …
};
```

### 2.2 `AVATARS`

```js
export const AVATARS = {
  mirelle: {
    id: 'mirelle',
    name: 'Mirelle Vance',
    shape: 'witch',                                 // procedural body shape
    palette: { a: '#6B3FA0', b: '#2EC4B6', c: '#F4C95D', d: '#F7F3FF', o: '#221A33' },
    // which cosmetics can be worn, and what they override
    slots: ['hat', 'palette', 'trail', 'emote', 'decal', 'gravestone'],
    defaultCosmetics: { hat: null, palette: null },
  },
  // …
};
```

### 2.3 Keeping the sim working

`CHARACTERS` is used by `shared/sim.js` (in ~30 places), `server/server.js`,
`client/js/game.js` and every test. **Do not rewrite all of it at once.** Instead:

1. Keep `CHARACTERS` as the *derived* view of a machine, for one release:

```js
// shared/data.js — compatibility shim
export const CHARACTERS = Object.fromEntries(
  Object.entries(MACHINES).map(([id, m]) => [id, { ...m, id }])
);
```

2. The player's **avatar** becomes a separate field on the match player:
   `slot.avatar`, `slot.machine`.
3. `p.char` in the match player becomes `p.machine` — but keep sending `char` as an alias
   for one release so the client and the tests do not all break in the same commit.

### 2.4 Choosing

The player picks **both**, and the order matters:

- **Machine first**, then **avatar** — the machine drives the stats and the pool, so it
  determines what the avatar is doing in the match. This is also what the lobby shows
  first.
- Alternatively **avatar first** (identity), then machine (loadout). Which order is
  better is a feel question; the recommendation is **machine first**, because the machine
  is the thing the loadout screen is about.

---

## 3. The "Play avatar" section

Kyle's item 5.3. A new screen, reachable in one click from the main menu.

```
Main menu
  ├── Quick match            (CK-012)
  ├── Practice vs bots
  ├── Play avatar      ← NEW
  ├── Room browser
  ├── Create room
  └── Shop             ← NEW (CK-013)
```

**Screen contents:**

- A grid of avatars (12 to start), each drawn **procedurally at the real in-game size**
  (see §5) so the grid is a truthful preview.
- A detail panel: name, a short line of flavour, the cosmetic slots with what is
  currently equipped, and an **Equip** button per slot.
- The equipped cosmetics are saved immediately (server-side profile, CK-013) and previewed
  live in the grid.
- A **Cosmetics** button that opens the shop (CK-013) filtered to the selected avatar.

**Where it sits in the flow:** before the machine picker. The player arrives at
fighter select already knowing who they are and what they are wearing; the machine
picker then asks "which vehicle?".

---

## 4. Placing the avatar on the machine

### 4.1 The mount contract

Each machine declares an **anchor** in its own sprite space:

```
mount: { x, y, scale, flipX }
```

- `x`, `y` — the pixel in the machine sprite where the avatar's **feet** go.
- `scale` — how much to scale the avatar relative to its native size.
- `flipX` — whether the avatar sprite is drawn mirrored even when the machine is not
  (machines whose cockpit is on the back, e.g. Skitter's rear cannon).

The machine sprite is authored **facing right**, feet on a known baseline. The client
mirrors the whole composite when the player faces left.

### 4.2 The renderer

```js
// client/js/game.js
drawRider(c, machine, avatar, z, face, time) {
  const m = machine.art.mount;
  c.save();
  c.translate(this.sx(p.x), this.sy(p.y));
  if (face < 0) c.scale(-1, 1);

  // 1. the machine
  const sprite = loadedImage(ASSET.machine(machine.id));
  if (sprite) {
    const h = machine.art.height * z;
    const w = h * (sprite.width / sprite.height);
    c.drawImage(sprite, -w / 2, -h, w, h);
  } else {
    drawMachineBody(c, machine, z, face, time);   // procedural fallback
  }

  // 2. the avatar, standing in the mount
  c.save();
  c.translate((m.x - machine.art.height * 0.5) * z, (m.y - machine.art.height) * z);
  c.scale(m.scale * z, m.scale * z);
  if (m.flipX) c.scale(-1, 1);
  drawAvatar(c, avatar, avatarCosmetics, time);   // procedural (§5)
  c.restore();

  c.restore();
}
```

Order matters: **machine first, avatar on top**. For a rider *inside* a cockpit, the
avatar must be drawn *between* the machine's back layer and its front layer. That means
the machine sprite needs **two layers**:

```
machines/<id>_back.png    (the hull behind the rider)
machines/<id>_front.png   (the cockpit / canopy in front of the rider)
```

That is the cost of item 5.5, *"Regenerate all the machine assets to accommodate an
avatar rider"*. Machines that do not need a rider in front (a flatbed, a sled) can ship
a single layer with `front: null`.

### 4.3 The mount table (first pass)

| Machine | Mount | Notes |
|---|---|---|
| Colonel — Steam Siege Walker | inside the dome | back layer = hull, front layer = dome glass |
| Mirelle — Prism Witch | hovering above the broom | single layer, avatar floats at the top |
| Skitter — Armoured Miner | on the back, behind the cannon | rear mount; `flipX` true |
| Trix — Armoured Trike | in the saddle between the horns | front layer = neck frill |
| Timber — Missile Sled | standing on the sled deck | single layer |
| Kestrel — Glider Rig | hanging under the wing | single layer, avatar hangs |
| Marlo — Mine Dispatcher | standing on the deck | single layer |
| Voltaire — Coil Tower | the head unit *is* the character | **no rider** — Voltaire's coil head replaces the avatar |
| Juno — Scrapyard Rig | standing on the platform | single layer |
| Ori — Salvage Gunship | in the cockpit | back + front layers |
| Mo — Frost Harness | in the harness | back + front layers |
| Arachne — Spider Mech | in the throne | back + front layers |

> **Voltaire is the interesting one.** His "head" is the character. The cleanest answer is
> that Voltaire's machine has `mount: null` and the avatar rides *as* the machine — i.e.
> Voltaire is a machine with a person built in. If that is too fiddly, give Voltaire a
> small floating avatar (an orb, a drone companion) instead of a rider. **Decision
> needed.**

### 4.4 Where the avatar is used

| Screen | What it shows |
|---|---|
| Play avatar | the avatar alone, at the true in-game scale |
| Machine select | the machine with a default avatar in the mount, so the player sees the pairing |
| Lobby | both the player's avatar (with cosmetics) and their machine |
| In match | the composite |
| Results | the avatar portrait + the machine card |

---

## 5. How avatars are drawn — the key decision

Two options. **The recommendation is procedural (Option A).**

### Option A — procedural avatars ✅ recommended

The game already draws its characters procedurally: `drawCharacterBody()` in
`client/js/game.js:1186-1475` is the twelve shapes (`walker`, `witch`, `arachnid`,
`dino`, `sasquatch`, `aviator`, `tinbot`, `coil`, `junkyard`, `gunship`, `mammoth`,
`duchess`), each a flat polygon body with one dark outline and one darker shade tone.

Under this option:

- An avatar is **data**: a shape, a palette, and a set of cosmetics.
- A **palette swap** cosmetic is a change of five hex values — no art at all.
- A **hat** cosmetic is an extra polygon layer drawn on top.
- Avatars are **dynamic by construction** — Kyle's item 5.2 ("this lets the avatars be
  dynamic").
- Cosmetics are cheap to author — a hat is twenty lines of canvas code, not a
  generation run.

The cost: the avatars look like the current procedural art, not like the generated
concept art in `art/concepts/`.

### Option B — generated avatar sprites

Generate a rider sprite per avatar with the `mmx` pipeline, key it to alpha, and compose
it onto the machine.

The cost is the one the character-art work already paid for: the chroma keyer is exactly
where the sprite artifacts come from — *"holes through hats, chewed legs, coloured patches
between the legs, background bleeding — was made by the post-processing, not by the
model"*. Every generated avatar is another keyed asset that can break. And a **palette
swap** cosmetic on a keyed sprite is impossible without re-keying.

**Recommendation:** Option A for the avatars, Option B only for the machines (which are
fixed, so a one-off keying cost per machine is acceptable).

### 5.1 A hybrid worth considering

Draw the avatar procedurally **and** ship one generated portrait per avatar for the
lobby and the results screen. The in-match rider is procedural (crisp at any zoom, zero
art pipeline risk); the portrait is the concept art that already exists in
`art/concepts/` and `client/assets/gen/portraits/`.

This gets Kyle's "avatars will be dynamically generated some how?" — the avatar **is**
generated, at runtime, from data.

---

## 6. Cosmetics

Cosmetics belong to the avatar. The slots:

| Slot | What it changes | How it is applied |
|---|---|---|
| `hat` | headwear | an extra draw layer in `drawAvatar()` |
| `palette` | colours | overrides `AVATARS[id].palette` |
| `trail` | the projectile trail | `drawLiveFx()` picks the trail style from the shooter's equipped cosmetics |
| `emote` | a taunt / victory animation | `QUICK_CHAT` / the results screen |
| `decal` | the explosion decal | `drawFlash()` |
| `gravestone` | the marker left by a dead player | `drawPlayer()`'s gravestone branch |

```js
// shared/cosmetics.js
export const COSMETICS = {
  brassTopper: {
    id: 'brassTopper', name: 'Brass Topper', slot: 'hat', price: 400, rarity: 'common',
    draw: (c, pal, z) => { /* … a little polygon on the head … */ },
  },
  tidePalette: {
    id: 'tidePalette', name: 'Tide Palette', slot: 'palette', price: 250, rarity: 'common',
    palette: { a: '#2EC4B6', b: '#0B6E78', c: '#FFD166', d: '#EAFBF7', o: '#0B3A3A' },
  },
  // …
};
```

Rules:

- **Cosmetics never alter stats.** Enforced by the loader: only `palette` and draw layers
  are applied — there is no code path from a cosmetic to a stat.
- A cosmetic that a given avatar cannot wear (a hat shaped for a witch on a mammoth) is
  either hidden or drawn generically. Keep the rule simple: hats draw at a fixed head
  anchor, so any hat works on any avatar.
- Cosmetics are owned by the **profile**, not by the avatar — you own the hat, you wear it
  on whichever avatar you like.

---

## 7. Asset regeneration plan (CK-011)

### 7.1 The machine pass

Add a `machines` pass to `client/assets/gen/batch.mjs`:

```
client/assets/gen/machines/<id>_back.png     256 × 256, transparent, faces right
client/assets/gen/machines/<id>_front.png    256 × 256, transparent, the cockpit layer
```

Rules for the machine prompts:

- Same style block as the character concepts (see the `craterkings-character-art` skill —
  it holds the exact style block and the prompt-length cap).
- **Facing right**, **feet on the baseline**, **a visible empty seat or cockpit**, and
  **no rider** — the avatar is added in-game.
- The machine keeps its identity from the current art: the Colonel is still a brass-and-
  iron steam walker, Mirelle is still a crystal-studded broom rig.
- Two layers means two prompts per machine (back, front) plus a registration check that
  the two layers align.

### 7.2 The keyer

`client/assets/gen/keyit.py` is the existing flood-fill keyer and the source of the
artifacts. For the machine layers:

- Key against a **flat, single, saturated background** that does not appear in the
  machine's palette (the skill's advice: the background must not be a colour the subject
  uses).
- Use the two-tier field mask described in the skill's `references/chroma-keying.md`.
- **Check every layer against a known palette** after keying: no pixel may be within
  tolerance of the key colour, and no hole may open in the silhouette.

### 7.3 The manifest

`client/assets/gen/manifest.json` gains:

```json
{
  "machines": { "colonel": { "back": "machines/colonel_back_001.png", "front": "machines/colonel_front_001.png" } },
  "avatars":  { "mirelle": "portraits/mirelle_ref_001.jpg" }
}
```

`client/js/assets.js` gains `ASSET.machine(id, layer)` and `ASSET.avatarPortrait(id)`.
The client already falls back to procedural art when an asset is missing
(`client/js/game.js:1046-1057`), so a missing machine layer degrades gracefully.

### 7.4 The in-game review

The skill's rule: **review in the game, not in the diff.** Render the machine + avatar
composite at the real in-game sizes (lobby 48×48, grid 160×108, in-match 92 px) and
screenshot it. `review/mock.html` + `review/shot.js` already exist for exactly this.

---

## 8. Migration order

The order matters — this is a lot of moving parts.

1. **Freeze the data.** Add `MACHINES` and `AVATARS`; make `CHARACTERS` a derived view.
   No behaviour change. Tests must still pass.
2. **The mount contract.** Add `art.mount` / `art.muzzle` to every machine, with values
   that are correct for the **existing** single sprites (so the composite looks the same
   as today even before the art is regenerated). Add `ASSET.machine()`.
3. **The renderer.** `drawRider()` draws the machine plus a placeholder avatar (a simple
   capsule). Verify it looks right in game.
4. **The avatar.** `drawAvatar()` — procedural, shape + palette, with a hat layer hook.
   Wire the Play avatar screen.
5. **The player model.** `slot.avatar` / `slot.machine`; the server carries both; the
   lobby shows both.
6. **The art.** The machine regeneration pass, one machine at a time, with an in-game
   screenshot review each time.
7. **Cosmetics.** The catalog, the shop, the profile (CK-013).

---

## 9. Acceptance

- [ ] A player picks an avatar and a machine; the match renders the avatar riding that
      machine, facing the chosen direction.
- [ ] The machine's stats, abilities and armory come from the machine.
- [ ] The avatar carries cosmetics only and **cannot** alter a stat — asserted by a test.
- [ ] A "Play avatar" section exists in the menu, one click away, and previews cosmetics
      live.
- [ ] Avatars are placed on machines using the declared mount anchor.
- [ ] Every machine has a documented mount anchor; a machine with no rider still renders.
- [ ] The machine art is regenerated with a visible seat and a rider layer.
- [ ] `manifest.json` carries `machines` and `avatars`; a missing asset degrades to the
      procedural fallback instead of a 404.
- [ ] The cosmetic catalog is data-only, and every cosmetic has an owner-facing preview.
