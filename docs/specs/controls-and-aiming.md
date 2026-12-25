# Spec — Controls, Facing and the Aiming Indicator

Covers **CK-006** (free facing), **CK-007** (full keyboard control) and **CK-008**
(aiming indicator) from [`../BACKLOG.md`](../BACKLOG.md).

Kyle's words:

> 2. Needs full keyboard (arrow keys and space bar) and mouse (aiming, clicking) support
>    so people can play with either.
> 3. In match need to be able to face both directions if you end up on the other side of
>    the opponent. Facing direction doesn't cost stamina, only moving forward or backward
>    does. (So you'd face, then move with a second button push of the facing direction).
> 4. In game aiming makes little sense with the power meter. Very hard to gauge as it fills
>    very fast. Aiming indicator also changes as the power meter fills. This makes it very
>    difficult to gauge where you're going to shoot. We should have the aiming indicator
>    show where the shot will land if you stop the power meter on the IDEAL power spot.
>    The shot indicator also needs to be visible with all backgrounds and maybe animated?
>    (Like marching ants line and blinking circle where it lands?)

---

## 1. Direction model

Today there are **two** independent notions of direction, and they disagree:

| Concept | Where | Value |
|---|---|---|
| `ch.aimDir` | `shared/data.js` — per **character** | `+1` forward, `−1` backward (Skitter, Arachne) |
| `p.facing` | `server/server.js:144` — per **player** | `+1` for red, `−1` for blue |

`p.facing` only ever changes as a side effect of moving (`server/server.js:385`), and
nothing in the aim path reads it: the launch direction comes from `ch.aimDir`
(`shared/sim.js:447,453`), the aim solve from `ch.aimDir` (`client/js/game.js:561`), the
preview from `ch.aimDir` (`client/js/game.js:1127`) and the drawn barrel from `ch.aimDir`
(`client/js/game.js:1062`).

### 1.1 The model we want

Two player-owned fields:

- **`facing`** — which way the machine's body points. Cosmetic plus a few ability checks.
- **`aimDir`** — which way the weapon fires. `+1` fires to the right of the body, `−1` to
  the left.

`aimDir` defaults to the character's `aimDir` so Skitter Vex and Dame Arachne keep their
"fires backward" identity from the moment they spawn. After that the **player** owns it:
turning flips `facing`, and — per Kyle's requirement — the player must be able to shoot
back the way they came.

**Simplification for v1:** `aimDir` is always equal to `facing`. The separation exists in
the data model so that "fires backward" characters can have a `facing` that differs from
their `aimDir` later (a character whose gun is mounted on their back), but v1 keeps them
locked together. If `aimDir === facing` always, then turning flips both.

### 1.2 The turn action

New client → server message:

```jsonc
{ "t": "face", "dir": -1 }   // dir: -1 = face left, +1 = face right
```

Server handling (`server/server.js`, next to the `move` handler at line 378):

```js
if (action.kind === 'face') {
  me.facing = action.dir >= 0 ? 1 : -1;
  me.aimDir  = me.facing;
  // turning costs NO stamina; it costs a little delay so it is not free in the
  // delay economy (see Open decision 1 in the BACKLOG)
  me.turnDelay = (me.turnDelay || 0) + 15;
  this.broadcast({ t: 'events', events: [{ k: 'face', pid: me.pid, dir: me.facing }], replayOnly: true });
  this.broadcastState();
  return;
}
```

Note the shape of the existing `move` handler — it already does exactly this dance
(`server/server.js:378-391`), so `face` slots in beside it.

### 1.3 What changes in the sim

`shared/sim.js`, `runAction()`:

```js
// before
const originX = pl.x + ch.aimDir * 26, originY = pl.y - 34;
const facing = ch.aimDir;

// after
const originX = pl.x + pl.aimDir * 26, originY = pl.y - 34;
const facing  = pl.aimDir;
```

That is the whole change. Every downstream consumer (`launch()`, `hitscan()`,
`runSS()`) reads `facing` from the local, so they all follow. `runSS()` has its own
`const facing = ch.aimDir;` at `shared/sim.js:515` — that one needs the same treatment.

The `Match` constructor (`server/server.js:137-152`) seeds `aimDir: CHARACTERS[p.char].aimDir`
alongside the existing `facing`.

### 1.4 What changes in the client

| Place | Change |
|---|---|
| `client/js/game.js:556-566` `updateAim()` | solve the angle relative to `me.aimDir`, not `ch.aimDir` |
| `client/js/game.js:1121-1127` `drawAim()` | preview origin and world angle follow `me.aimDir` |
| `client/js/game.js:1060-1072` | the drawn barrel follows `me.aimDir` and `me.facing` |
| `client/js/game.js:1026` | `const face = p.facing >= 0 ? 1 : -1;` — keep, but the barrel and the sprite must agree |
| `broadcastState` (`server/server.js:350-358`) | add `aimDir` to the player snapshot |
| the `shot` message's player list (`server/server.js:487`) | add `facing` and `aimDir` so the replay agrees |

### 1.5 The facing indicator

The player must always be able to tell which way the machine points. Options:

- **Recommended:** a small arrow under the HP bar (`client/js/game.js` `drawPlayer`), plus
  the barrel itself visibly rotating to the facing direction.
- The **Turn** control: a HUD button next to the existing move buttons
  (`client/index.html`, `.hud-move-btns`) labelled `↺ Turn`, bound to `Q` / `↑` / `↓`
  (see the keymap).

---

## 2. Keyboard control

### 2.1 Current state

`client/js/game.js:519-535` is the whole handler:

```js
window.addEventListener('keydown', (e) => {
  if (document.activeElement?.tagName === 'INPUT') return;
  if (e.code === 'Space' || e.key === ' ') { … charge … return; }
  if (!this.myTurn || this.playing || this.over) return;
  const k = e.key.toLowerCase();
  if (k === 'a' || k === 'arrowleft') this.move(-1);
  else if (k === 'd' || k === 'arrowright') this.move(1);
  else if (k === '1') this.setWeapon('s1');
  else if (k === '2') this.setWeapon('s2');
  else if (k === '3') this.setWeapon(this.ssAvailable() ? 'ss' : 's1');
});
```

Everything below is missing:

- aiming by keyboard,
- items (`4`–`9`, advertised in the README and printed on the loadout slots),
- the **USE** button (deploy a mine, turret, idol, plank, boost, drill),
- cycling, back, and confirm.

### 2.2 Proposed keymap

| Key | Action | Notes |
|---|---|---|
| `←` `→` | Aim angle down / up | fine = 0.5°, `Shift` = 2°; also updates the angle dial |
| `↑` `↓` | Turn to face | free in stamina; `↑` = face right, `↓` = face left (see below) |
| `A` `D` | Move left / right | costs 1 stamina each |
| `Space` | Hold to charge, release to fire | already implemented |
| `1` `2` `3` | Shot 1 / Shot 2 / Super Shot | already implemented; `3` is disabled until the SS is charged |
| `4` `5` `6` `7` `8` `9` | Loadout slots 1–6 | the loadout screen already prints these badges |
| `0` or `U` | USE — deploy the selected self/utility item | mirrors the on-screen USE button |
| `Tab` | Cycle weapons and items | wraps; skips items with no ammo and the locked SS |
| `Enter` | Confirm on menus | start a match, pick a fighter, lock a loadout |
| `Esc` | Back / leave match | lobby → menu, match → results overlay |
| `?` | Controls overlay | in-match cheat sheet |

**The `↑`/`↓` question.** Turning to face left/right is a *horizontal* concept, so `←/→`
would be the natural keys — but those are wanted for aiming. The recommendation is:

- `←` `→` → **aim angle**
- `↑` `↓` → **turn** (up = face right, down = face left — the "up" key means "point up
  the slope", which is also the most common turn in a side-on artillery game)
- `Q` / `E` → **turn** as an alternative, if `↑`/`↓` reads badly in playtesting

Both `↑/↓` and `Q/E` can be bound simultaneously; the HUD shows the primary pair.

### 2.3 Mouse control (unchanged, but made explicit)

| Input | Action |
|---|---|
| Move the mouse | Aim (angle + preview) |
| Hold left mouse | Charge the power meter |
| Release | Fire |
| Click (point-targeted item selected) | Place the target |
| Click (during a replay) | Skip the replay |
| Mouse wheel | Zoom |

### 2.4 Keyboard aiming

The aim angle needs to be a first-class value the keyboard can move, not a value derived
from the mouse. Change `client/js/game.js`:

```js
this.aimAngle = 0.7;      // now the source of truth
this.aimSource = 'mouse'; // 'mouse' | 'key'
```

- `mousemove` sets `this.aimAngle` and `this.aimSource = 'mouse'`.
- `←`/`→` add to `this.aimAngle` (clamped to the same range `updateAim` uses,
  `-0.25 … 1.55`) and set `this.aimSource = 'key'`.
- After a keyboard aim, the mouse must **not** silently take the angle back on the next
  mousemove — so a mouse move only re-aims when the mouse actually moves, and the HUD
  shows which input is driving the aim (a small "⌨ / 🖱" chip next to the angle dial).

That last point matters: without it, a player who nudges the angle with the arrow keys and
then moves the mouse to click "Fire" loses their aim.

### 2.5 The `4`–`9` and USE bindings

`updateWeaponBar()` (`client/js/game.js:624-665`) builds the weapon bar. It already
computes the key index for each button (`let key = 1; … <b>${key++}</b>`). That index is
the hotkey. So:

- Keep a map from key → weapon id built in `updateWeaponBar()`:
  `this.weaponKeys = { '1': 's1', '2': 's2', '3': 'ss', '4': 'i:lobber', … }`.
- The loadout screen's badge (`client/js/main.js:521`) must use the **same** mapping, so
  slot 4 in the lobby is slot 4 in the match. Today the loadout screen numbers slots
  `i + 4` in selection order, and the match bar numbers them in `Object.entries(loadout)`
  order — these can disagree. **One shared helper** produces both.

### 2.6 Test

`test/keyboard-play.mjs` — a Puppeteer script that plays a practice match using **only**
`page.keyboard` (no mouse events at all): aim, turn, move, select a weapon, select an
item, USE it, charge with Space, fire. Asserts the shot was accepted by the server.

---

## 3. The aiming indicator

### 3.1 What is wrong today

`client/js/game.js:1121-1155`, `drawAim()`:

```js
const pow = this.charging ? this.power : 60;                      // ← moves while charging
const pts = previewTrajectory(this.terrain, this.wind, this.terrain.world, ox, oy, wa, pow);
c.strokeStyle = 'rgba(255,255,255,.5)';                            // ← invisible on pale skies
c.setLineDash([4, 8]);
c.lineWidth = 1.5 * this.dpr;
```

And the meter (`client/js/game.js:759-766`):

```js
this.power += this.chargeDir * 95 * dt;   // 0 → 100 in ~1.05 s
```

A 1.05-second sweep, redrawn live, in 50 % white, with no target — that is the whole of
the current aiming experience.

### 3.2a Bead 17 — the meter RAMP AND HOLDS (CK-008 superseded on the meter)

**Decision.** The power meter no longer oscillates. It ramps from 0 to **100 in
`CHARGE_SECONDS = 3`** and **stays at 100** until you release. Hold to charge,
release to fire — the original's mode (sections 3.1/3.3).

Why, against the accepted spec: CK-008 §3.2 kept the moving meter at 62 units/s.
Kyle's own words in this spec are that *"in match aiming makes little sense with
the power meter. Very hard to gauge as it fills very fast."* An oscillating bar
cannot be held at a value, which also makes the **previous-power slit**
(`#powerLast`) meaningless — you cannot repeat a power you cannot hold. A 3 s
ramp-and-hold is slower to read (Kyle's complaint), makes "hold to full" a real
strategy, and keeps the notch and slit affordances functional. The notches at
25/50/75 and the zero-power floor (`POWER_MIN`, never 0) are unchanged.

**Conflict recorded:** this supersedes the meter behaviour in §3.2 for the meter
only; the ideal-trajectory band and the live trajectory are unchanged.

### 3.2 The design

**Two indicators, always on screen while it is your turn:**

1. **The ideal trajectory** — the preview at the *ideal power*. It **does not change**
   while you charge. This is the "if you stop the meter in the sweet spot, it lands
   here" line. It is the primary aiming aid.
2. **The live trajectory** — the preview at the current power, drawn thinner and dimmer,
   visible only while the meter is running. It tells you where *this* power would land.

**The ideal power band.** A fixed band per weapon, in `shared/data.js`:

```js
export const SHOTS = {
  s1: { …, ideal: { lo: 45, hi: 70 } },
  s2: { …, ideal: { lo: 55, hi: 85 } },
};
```

and the same `ideal` field on the items that have one (a strike item does not need one —
its power is not used).

The band is the power range at which the shot lands with full damage at typical
engagement ranges. `explode()` in `shared/sim.js:209-249` falls off linearly with
distance (`falloff = 1 - 0.7 * (d / r)`), so the band is really about *where the shell
stops*, and it should be tuned per weapon from the world geometry. Keep it **fixed and
published** — a learnable band is a skill; a situational one is a guess.

**Drawing the band on the meter.** `#powerWrap` in `client/index.html` already has tick
spans at 0/25/50/75/100. Add a brass "sweet spot" region between the `lo` and `hi` ticks,
plus a label. The player learns the band by watching the needle cross it.

**Rendering the ideal trajectory so it reads on every background.** The design system
(`client/style.css`, header comment) says *"3 px ink outline, 5 px hard drop, no soft
shadows"*. Apply that to the canvas:

```js
// ink underlay, then the light line on top
c.lineWidth = 5 * this.dpr;
c.strokeStyle = 'rgba(20, 24, 43, 0.85)';   // --ink
c.setLineDash([10, 8]);
c.lineDashOffset = -((time * 30) % 18);     // marching ants
c.stroke();

c.lineWidth = 2 * this.dpr;
c.strokeStyle = '#FFF3D6';                 // --parchment, reads on dark and light
c.stroke();
```

The marching ants animate by advancing `lineDashOffset` with the render clock. The `.march`
CSS keyframes (`client/style.css:51,61`) already define the look for the DOM; the canvas
version matches it.

**The landing marker.** At the end of the ideal trajectory:

- a **blinking ring**, radius pulsing at ~2 Hz, sized to the shot's blast radius
  (`ITEMS[id].radius` / `SHOTS[id].radius`) so you can see the footprint, not just a point;
- a small filled disc at the centre;
- an ink outline so it reads on any background.

**The meter speed.** 95 units/s → **62 units/s** (0 → 100 in ~1.6 s). The needle crossing
the brass band should feel like hitting a target, not like threading a needle. Add a
short "sweet spot" tick sound if audio is ever enabled.

### 3.3 Accuracy

The preview must use the **same** function as the server:

- `previewTrajectory()` in `shared/sim.js:396-410` is shared by the client and the server.
  Keep using it — do not reimplement the ballistics in the client.
- The one gap: the preview does not model projectile-vs-player collision or bounces
  exactly the way `flyProjectiles()` does. For the *ideal* marker, use the ideal power so
  the shell lands where the terrain says it will. The marker is a prediction of the
  *terrain* impact, which is what the player wants.
- `previewTrajectory` steps at `dt = 1/30` while the server steps at `DT = 1/60`, so the
  two diverge slightly over long flights. Consider stepping the preview at `DT` too, so
  the predicted landing matches the real one within a pixel or two.

**Test:** fire at the ideal power in a headless match, capture the `boom` event position
from the server, and assert it is within a small tolerance of the predicted landing point.

### 3.4 Point-targeted items

For `aim: 'point'` items (`seekerRocket`, `woolWalker`, `blink`, `grapple`, …) the
indicator is already a dashed line to the cursor (`client/js/game.js:1148-1153`). Give it
the same ink-underlay treatment and a landing ring, so it reads on pale skies too.

---

## 4. Change list

| File | Change |
|---|---|
| `shared/data.js` | add `ideal` bands to `SHOTS` and the angle-power items |
| `shared/sim.js` | `runAction` uses `pl.aimDir`; `runSS` too; `previewTrajectory` steps at `DT` |
| `server/server.js` | new `face` action; seed `aimDir`; send `facing` + `aimDir` in both player snapshots |
| `client/js/game.js` | `aimAngle` becomes the source of truth; `updateAim` and `drawAim` use `me.aimDir`; new `drawIdealAim`; power meter band; `face()` method; keymap; weapon hotkey map |
| `client/index.html` | Turn button; power-meter sweet-spot region; controls list |
| `client/style.css` | marching-ants / band styles; controls panel |
| `shared/controls.js` (new) | the single `CONTROLS` table consumed by the README, the Settings panel and the in-game overlay |
| `test/keyboard-play.mjs` (new) | keyboard-only match |
| `test/aiming.test.mjs` (new) | ideal-power accuracy assertion |
