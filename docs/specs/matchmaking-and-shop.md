# Spec — Matchmaking and the Shop

Covers **CK-012** and **CK-013** from [`../BACKLOG.md`](../BACKLOG.md).

Kyle's words:

> 7. Make ranked and quickplay matchmaking automatic with a set of defaults (so you don't
>    have to make a room for it)
>
> 8. Add the gold and cosmetic shop
>    1. Design your own cosmetic shop since the avatars will be dynamically generated some
>       how?

---

# Part 1 — Matchmaking (CK-012)

## 1. The problem

Three separate things are tangled together, and the naming hides it.

### 1.1 "quick" means two different things

`client/js/main.js:202`:

```js
function modeName(m) { return { score: 'Score', solo: 'Solo', beacon: 'Beacon', quick: 'Crate Rush', practice: 'Practice' }[m] || m; }
```

The **channel** is called "quick match" (the button at `client/index.html:25`) and the
**Crate Rush / Powerball mode** has the id `quick`. So "Quick match" is both a generic
instant-match button and a specific game mode. The dropdown at `client/index.html:32`
lists it as *"Crate Rush (casual)"*, which is at least honest — but the id collides.

### 1.2 The queue waits 15 seconds

`server/server.js:697-721`. The bot backfill is a flat `setTimeout(…, 15000)` with no
search window, no widening, and no way to cancel.

### 1.3 The queue cannot be cancelled

The server handles `quickLeave` (`server/server.js:722-728`) and **no client ever sends
it** — `grep -rn "quickLeave" client/` returns nothing. There is no cancel button.

### 1.4 Ranked is a decoration

The browser's Ranked / Casual / Custom / Practice tabs (`client/index.html:99-102`) are
handled by `client/js/main.js:223-230`:

```js
$('channelRow').addEventListener('click', (e) => {
  const btn = e.target.closest('.channel-btn'); if (!btn) return;
  // …toggles the CSS classes…
  send({ t: 'listRooms' });     // ← the same list, every time
});
```

The server *has* a channel field (`server/server.js:49-55`, `server/server.js:75`) but
nothing filters by it, and the create-room form has no channel control, so you cannot
even create a ranked room. There is no rating anywhere in the codebase.

### 1.5 "With a set of defaults" does not exist

Quick Play currently needs the player to pick a mode **and** a team size from two
dropdowns before it does anything. Kyle wants the opposite: press the button, get a game.

---

## 2. The model

### 2.1 Vocabulary

| Term | Id | What it is |
|---|---|---|
| **Quick Play** | `quickplay` | Generic instant match. Score mode, the defaults below. |
| **Crate Rush** | `crateRush` | Powerball. No loadout, crates from the sky. **Renamed from `quick`.** |
| **Ranked** | `ranked` | Competitive, rated, fixed rules. |
| **Casual** | `casual` | Unranked custom rooms. |
| **Custom** | `custom` | Host-configured rooms. |
| **Practice** | `practice` | Solo vs bots. |

Renaming `quick` → `crateRush` touches: `shared/data.js` (mode ids), `server/server.js`
(`room.mode === 'quick'` at lines 150, 263, 663, 712, 784, 797), `client/js/main.js`
(`modeName`, `openLoadout`, `updateSubmitBtn`), and the mode dropdown.

### 2.2 The defaults

One block, in `shared/data.js`, used by every automatic entry point:

```js
export const MATCH_DEFAULTS = {
  mode: 'score',
  size: 1,                 // 1v1
  world: 'random',
  windOn: true,
  lives: 3,
  turnTime: 30,
  loadoutSlots: 6,
  backfillMs: 8000,        // bot backfill delay
  maxWaitMs: 60000,
};
```

The Quick Play button uses **exactly these**, with nothing to configure. An "Advanced"
disclosure next to it can override mode, size and world before queuing.

### 2.3 The queue

```js
// server/server.js
const queues = new Map();   // key: `${channel}-${size}` -> { members: [], since: 0 }
```

Queue rules:

1. **Join.** Push the socket onto the queue, record the join time, tell the client.
2. **Match.** When the queue has `size * 2` members, pull them into a room and start.
3. **Widen.** Every 10 s, try to match with the current size. After 20 s, try one size
   up or down (never mixing sizes in one match — a 1v1 must not become a 2v2).
4. **Backfill.** After `backfillMs` (8 s), fill the remaining seats with bots and start.
   Bots use `addBotToRoom()` (`server/server.js:767-779`) exactly as the current code
   does.
5. **Cancel.** `quickLeave` removes the socket and posts "left the queue". The client
   gets a **Cancel** button.
6. **Disconnect.** A socket that drops is removed from the queue; its seat is
   backfilled with a bot after the normal delay.

### 2.4 Ranked

- Each profile has a `rating` (default **1000**).
- The queue key includes a rating band: `ranked-1-1000` — match within ±100 rating.
  Widen the band by 100 every 15 s up to ±300.
- Ranked rules, enforced server-side:
  - fixed world pool (no `random` — pick from a rotation so the same seed is not
    replayed constantly);
  - no item toggles — every item is allowed;
  - no crates;
  - no duplicate characters on a team (already enforced at `server/server.js:657`);
  - 30 s turns, 3 lives, wind on.
- The lobby shows the rating next to each player's name.
- The results screen shows the rating delta.

**Recommendation:** ship the queue and the rating now, but label the channel **"Ranked
(unrated for now)"** until the profile store (Part 2) exists — a rating that resets on
every reconnect is worse than no rating.

### 2.5 The UI

```
Main menu
  ┌──────────────────────────────────────────┐
  │  [ Quick match ]        ← one click      │
  │  mode: Score · 1v1 · random world ·      │
  │  wind on · 3 lives · 30 s turns   [▾]    │
  │                                          │
  │  [ Practice vs bots ]                    │
  │  [ Ranked ]                              │
  │  [ Room browser ]  [ Create room ]       │
  └──────────────────────────────────────────┘
```

While queued, the button becomes **"Cancel"** and shows the elapsed time and the search
state ("searching…" → "filling with bots in 3 s…").

The browser's channel tabs become **real filters**: the client sends `listRooms` with the
channel, the server filters, and the "Ranked" tab shows only ranked rooms (which, in the
absence of a room type, is currently only rooms created with the ranked ruleset).

---

# Part 2 — Gold, cosmetics and the shop (CK-013)

## 3. The problem

### 3.1 Gold is displayed and thrown away

`client/js/game.js:142`:

```js
const gold = 50 + s.kills * 50 + (s.ringouts || 0) * 30 + Math.round(s.dealt / 20);
```

The number is rendered in the results screen and never goes anywhere. The server has no
concept of gold.

### 3.2 There is no identity

The README says the server is *"fully self-contained (no database)"*. The player's name
lives in the client's `localStorage` (`client/js/main.js:117-118`) and is re-sent on every
`setName`, but the **server** re-randomises it on every connection:

```js
// server/server.js:560
ws.ck = { id: uid(), name: 'Guest' + Math.floor(rnd() * 999), room: null, slot: null };
```

So the server never knows who you are. There is nothing to attach gold, a rating or a
cosmetic inventory to.

### 3.3 The unlock rules exist and are unused

`shared/data.js:125`:

```js
export const STARTERS = ['mirelle', 'colonel', 'timber', 'marlo']; // free picks
```

`client/js/main.js:2` imports `STARTERS` — and then never uses it. The game spec §9.3
describes the unlock economy in detail. None of it is built.

### 3.4 There is no shop

No shop screen, no inventory, no cosmetic catalog, no currency ledger, and no place for a
cosmetic to be applied.

---

## 4. The profile layer

This is the foundation for Part 2 and for ranked ratings (Part 1). Build it first.

### 4.1 Identity

- On first load, the client generates a `profileId` (a UUID) and keeps it in
  `localStorage` under `ck_profile`.
- The client sends it on connect: `{ t: 'hello', profileId, name }`.
- The server loads (or creates) the profile from disk.

### 4.2 Storage

The server has no database, so: a JSON file per profile.

```
server/data/profiles/<profileId>.json
```

```jsonc
{
  "profileId": "…",
  "name": "Kyle",
  "createdAt": 1766400000000,
  "gold": 1250,
  "level": 4,
  "xp": 320,
  "rating": 1042,
  "matches": { "played": 38, "won": 19 },
  "unlocked": ["mirelle", "colonel", "timber", "marlo", "kestrel"],
  "inventory": { "brassTopper": 2, "tidePalette": 1 },
  "equipped": { "mirelle": { "hat": "brassTopper", "palette": null } },
  "history": [ { "at": 1766400000000, "mode": "score", "won": true, "gold": 180 } ]
}
```

Rules:

- **Atomic writes.** Write to a `.tmp` file and `rename()` it into place, so a crash
  mid-write cannot corrupt a profile.
- **Never trust the client.** The client may send *requests* ("I want to buy this"), never
  *facts* ("I have 5000 gold").
- **A small lock** around read-modify-write, so two purchases in the same tick cannot
  race.
- The directory is gitignored and created on first use.

### 4.3 The gold ledger

Gold is a balance, and a balance without a ledger is a bug waiting to happen. Keep both:

```
server/data/ledger/<profileId>.jsonl
```

```
{"at":1766400000000,"kind":"match","delta":180,"balance":1430,"ref":"match:p7:2026-12-21"}
{"at":1766400000000,"kind":"purchase","delta":-400,"balance":1030,"ref":"buy:brassTopper"}
```

The balance in the profile is a cached sum; the ledger is the truth. A test can replay the
ledger and assert it matches the balance.

### 4.4 Earning gold

Credited **server-side** at match end, from the same formula the results screen shows
(`client/js/game.js:142`), plus:

- a **completion bonus** of 25 gold for finishing a match (so a loss still pays a little);
- a **streak bonus** of 10 gold per consecutive win, capped at 50;
- a **random-character bonus** of 15 gold, per the game spec §9.3.

The client is told the total so it can render it; it is never the source of it.

---

## 5. The cosmetic shop

### 5.1 The catalog

`shared/cosmetics.js` — data only. See
[`avatar-machine.md` §6](./avatar-machine.md) for the slot list and the draw hooks.

```js
export const COSMETICS = {
  brassTopper: {
    id: 'brassTopper', name: 'Brass Topper', slot: 'hat',
    price: 400, rarity: 'common',
    desc: 'A polished brass cap. Slightly too formal.',
    draw: (c, pal, z) => { /* … */ },
  },
  tidePalette: {
    id: 'tidePalette', name: 'Tide Palette', slot: 'palette',
    price: 250, rarity: 'common',
    palette: { a: '#2EC4B6', b: '#0B6E78', c: '#FFD166', d: '#EAFBF7', o: '#0B3A3A' },
  },
  // …
};
```

Rules:

- **Cosmetics never alter stats.** There is no code path from a cosmetic to a stat. The
  loader applies palettes and draw layers, nothing else. Assert it in a test.
- Cosmetics are **owned by the profile**, not by the avatar — you own the hat and wear it
  on whichever avatar you like.
- Prices are in **gold** only for now. Gems (premium) are out of scope until there is a
  payment path.

### 5.2 The shop screen

A new `shop` screen, reachable from the main menu and from the Play avatar screen.

```
┌─ SHOP ──────────────────────────────────────── 🪙 1,250 ─┐
│  [Today] [Rotation] [All]        filter: hat/palette/…  │
│                                                        │
│  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐            │
│  │  hat   │ │  hat   │ │ trail  │ │ decal  │            │
│  │  🪖    │ │  👒    │ │  〰    │ │  💥    │            │
│  │ 400 🪙 │ │ 900 🪙 │ │ 650 🪙 │ │ 1200🪙│            │
│  │ [Buy]  │ │ [Owned]│ │ [Buy]  │ │ [Buy]  │            │
│  └────────┘ └────────┘ └────────┘ └────────┘            │
└────────────────────────────────────────────────────────┘
```

- **Rotation** — a seeded daily selection. Seed from the UTC date so every client sees
  the same stock without a server round trip: `seed = hash(dateString)`.
- **Buying** — `{ t: 'shop', op: 'buy', id, requestId }`. The server checks the balance,
  debits, adds to the inventory, and writes the ledger. **Idempotent on `requestId`** so a
  double-clicked or retried request cannot charge twice.
- **Equipping** — `{ t: 'shop', op: 'equip', id, slot }`. Free, and only for cosmetics the
  profile owns.
- **Previews** — every cosmetic renders live in the card, using the same draw function
  the game uses.

### 5.3 Gold in the HUD

A small gold chip in the top-right of every screen, next to the settings button. Clicking
it opens the shop.

### 5.4 Character unlocks

The game spec §9.3 says four characters are free and the rest unlock with level and
gold. With the profile in place this is cheap:

- `STARTERS` becomes the free list — `unlocked` is seeded with it.
- The other eight unlock at set levels (say 3, 5, 8, 12, 16, 20, 25, 30) and a gold
  price.
- The fighter-select screen shows a lock badge and the unlock cost on the locked cards.

---

## 6. Acceptance

### Matchmaking

- [ ] Pressing Quick Play with no configuration enters a match within 10 s.
- [ ] The defaults used are visible on the menu before queuing and in the lobby before
      the match starts.
- [ ] The queue can be cancelled, and cancelling actually removes the player from the
      queue.
- [ ] A disconnect mid-queue removes the player and backfills after the normal delay.
- [ ] The browser's channel tabs filter the room list.
- [ ] Ranked queues only match within the rating band, and the band widens over time.
- [ ] The "quick" mode id is renamed to `crateRush` everywhere; "quick" means one thing.

### Shop

- [ ] Gold persists across a server restart.
- [ ] Gold is credited server-side at match end; a client that lies about its damage gets
      nothing extra.
- [ ] Buying deducts exactly once, even if the request is repeated (idempotent on
      `requestId`).
- [ ] The balance never goes negative.
- [ ] The ledger replays to the balance.
- [ ] An equipped cosmetic appears on the lobby card and on the avatar in-match.
- [ ] The daily rotation is the same for every client on the same day.
- [ ] `STARTERS` is implemented: four characters are free and the rest are unlockable.
- [ ] Cosmetics cannot change a stat — asserted by a test.

---

## 7. Change list

| File | Change |
|---|---|
| `shared/data.js` | `MATCH_DEFAULTS`; rename the `quick` mode to `crateRush`; use `STARTERS` |
| `shared/cosmetics.js` (new) | the cosmetic catalog |
| `server/server.js` | the profile store, the ledger, the queue rewrite, the ranked queue, the shop handlers, the gold crediting at match end |
| `server/data/` (new, gitignored) | profiles and ledgers |
| `client/js/main.js` | Quick Play with defaults, the Cancel button, the shop screen, the gold chip, the avatar/machine pickers (CK-010) |
| `client/js/game.js` | equipped cosmetics applied to the renderer; gold in the results screen |
| `client/index.html` | the shop screen, the avatar screen, the gold chip |
| `client/style.css` | the shop styles |
| `test/shop.test.mjs` (new) | purchase idempotency, the ledger, the balance |
| `test/matchmaking.test.mjs` (new) | queue, cancel, backfill timing |
