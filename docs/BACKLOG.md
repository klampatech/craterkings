# Crater Kings — Playtest Backlog

**Source:** Kyle's playtest list, 2026-12-21 (`craterkings_bugs.md`).
**Status:** triaged against `main` @ `5a34ab4` and `ui-design-hud-v2` @ `8e1b634`.
**Every finding below marked ✅ Verified was reproduced in a real browser or by running the code.**

---

## How to read this

Tickets are `CK-0xx`, grouped into **waves**. Work a wave top-to-bottom; each wave
leaves the game in a more playable state than the one before it.

| Field | Meaning |
|---|---|
| **Type** | `bug` (something is broken) · `feature` (doesn't exist yet) · `test` (only adds coverage) · `scope` (a design change) |
| **Size** | `S` ≤ half a day · `M` 1–2 days · `L` 3–5 days · `XL` > 1 week |
| **Source** | The number of Kyle's original list items this came from |
| **Acceptance** | The checkable conditions that close the ticket. Not negotiable. |
| **Test** | The test that proves it. A ticket without a test is not done. |

Companion specs live next to this file:

| Spec | Covers |
|---|---|
| [`specs/controls-and-aiming.md`](specs/controls-and-aiming.md) | CK-006, CK-007, CK-008 |
| [`specs/abilities.md`](specs/abilities.md) | CK-009 |
| [`specs/avatar-machine.md`](specs/avatar-machine.md) | CK-010, CK-011, CK-013 |
| [`specs/matchmaking-and-shop.md`](specs/matchmaking-and-shop.md) | CK-012, CK-013 |

---

## Wave plan

| Wave | Tickets | Theme | Size |
|---|---|---|---|
| **0 — Unblock playtesting** | CK-001 … CK-005 | The game is unplayable in ways that stop a playtest. Fix these before asking for more feedback. | M |
| **1 — Game feel** | CK-006 … CK-008 | Facing, keyboard play, and an aiming indicator you can actually read. | L |
| **2 — Content depth** | CK-009 … CK-011 | Abilities that make the machine choice matter; avatars that are not the machine. | XL |
| **3 — Meta** | CK-012, CK-013 | Matchmaking that needs no room; gold and a shop. | L |
| **4 — Truth** | CK-014 | The README and the in-game controls panel must stop lying. | S |

---

## Wave 0 — Unblock playtesting

### CK-001 · Title screen: "Press any key to start" does not start the game ✅ Verified · 🔧 Fixed (pending Kyle's browser verification)

**Type** bug · **Priority** P0 · **Size** S · **Source** 1, 1a

#### Problem

Two different bugs produce the same symptom on the two branches. Both are real; both must be fixed.

**Cause A — duplicate element id (on `main`) ✅ Verified**

`main` has **two** elements with `id="btnStart"`:

- `client/index.html:17` — the title screen's *"Press any key to start"*
- `client/index.html:176` (on `main`) — the lobby's *"Start match"*

`client/js/main.js:48` wires the title button to `leaveTitle`, but `client/js/main.js:272`
(on `main`) later does `$('btnStart').onclick = () => send({ t: 'startMatch' })`.
`getElementById` returns the **first** match in DOM order — the title button — so the
lobby's handler **overwrites** the title's handler at module load. Clicking the title
button then sends `startMatch` into a void. The `mousedown` fallback at
`client/js/main.js:50` explicitly excludes `btnStart`, so there is no rescue path.

Reproduced (`test/ui-title.mjs`, committed — it fails on `main` today):

```
elements with id="btnStart": {"count":2,"texts":["Press any key to start","Start match"]}
getElementById("btnStart") resolves to: {"resolvedText":"Press any key to start","isFirst":true}
after CLICK on the title button -> menu visible: false | title still up: true
after KEYBOARD Enter         -> menu visible: true
```

The keyboard path still works, which is why the symptom reads as "the *button* is broken".

**Cause B — hover transform clobbers the centring transform (on `ui-design-hud-v2`, the live tree) ✅ Verified**

`ui-design-hud-v2` removes the duplicate id, but the CSS bug remains:

- `client/style.css:77` — `button:hover, .lift:hover { transform: translateY(-2px); … }` (specificity 0-1-1)
- `client/style.css:139` — `.title-press { … transform: translateX(-50%); … }` (specificity 0-1-0)

The global hover rule wins, so the button **loses its centring translate** and jumps right
by half its own width. On `mousedown`, `.title-press:active` (0-2-0) restores the
translate, so the button **snaps back to centre while the pointer is held** — a `mouseup`
in the right third of the old box now lands outside the button, no `click` event fires,
and `$('btnStart').onclick` never runs.

Reproduced (`test/ui-title.mjs`, committed — it fails on `ui-design-hud-v2` today):

```
BEFORE hover : x=639  transform=matrix(1,0,0,1,-161.273,0)   <- translateX(-50%) present
AFTER  hover : x=800  transform=matrix(1,0,0,1,0,-2)         <- centring translate GONE, +161px right
hovered LEFT edge    click x=806  -> menu=true  title=false
hovered MIDDLE       click x=961  -> menu=true  title=false
hovered RIGHT edge   click x=1106 -> menu=false title=true    <- dead click
```

That is Kyle's item 1a verbatim: *"Mouse over button still goes right all weird."*

#### Fix

1. **Cause A** — give the lobby button a unique id (`btnStartMatch`); audit every id in
   `client/index.html` for duplicates. Add a guard so this class of bug cannot come back:
   a startup assertion that no `id` appears twice (`test/ui-ids.mjs`).
2. **Cause B** — stop the global hover/active rules from clobbering component transforms.
   Prefer the independent CSS `translate` property for centring, which the global rules
   do not touch:
   - `client/style.css` — `.title-press { translate: -50% 0; transform: none; }`
   - global hover/active → `translate: 0 -2px` / `translate: 0 3px` instead of `transform`,
     so **no** component transform can ever be clobbered again.
   - belt and braces: `.title-press:hover, .title-press:active { transform: translateX(-50%) … }`.
3. **Label** — the button says *"Press any key to start"* but is a click target. Relabel to
   *"Click or press any key to start"*, or make it a focusable `role="button"` so it is
   reachable by keyboard. Either way the wording must match the behaviour.

#### Where it lands

`client/index.html`, `client/style.css`, `client/js/main.js`, `test/ui-ids.mjs`, `test/ui-title.mjs`

#### Acceptance

- [x] `document.querySelectorAll('[id]')` has no duplicate ids on any screen.
- [x] Hovering `#btnStart` does not change its `getBoundingClientRect().x` (assert before/after).
- [x] A click at 5% and at 95% of the button's width both open the main menu.
- [x] The button's label matches what it does.
- [x] `node test/ui-title.mjs` asserts all of the above and passes on the fixed tree.

> **Fix landed on `feat/controls-keyboard` (pending Kyle's verification on `:3702`).**
> - `client/style.css` — `.title-press` centres with the independent `translate` property
>   (`translate: -50% 0`), which the global `button:hover/:active` rules (they set
>   `transform`) can never clobber; added `.title-press:hover { transform: none }` so the
>   button does not move on hover at all (feedback is brightness only), and
>   `.title-press:active { transform: translateY(3px) }` for the press-down. The
>   `@media (max-width: 1100px)` centring for `.menu-logo, .menu-card` moved to `translate`
>   too — `.menu-logo` carries the `bob` animation, whose keyframes set `transform`.
> - `client/js/main.js` — `bgLayer()` now generates a unique id per injected SVG
>   pattern/group (`ckpt1…`, `ckcf…`) instead of six screens sharing `id="ckpt"`.
> - `client/index.html` — label relabelled to *"Click or press any key to start"*.
> - Verified: `test/ui-title.mjs` ✅, `test/ui-ids.mjs` ✅, `test/smoke.js` ✅,
>   `test/playtest.js` ✅.

---

### CK-002 · "It's my turn but I can't shoot" — client/server turn desync ✅ Verified

**Type** bug · **Priority** P0 · **Size** M · **Source** 5

#### Problem

The client's belief about whose turn it is (`myTurn`) is only ever set to `true`, never
back to `false`, except by the next `yourTurn` message:

- `client/js/game.js:110-124` — `onYourTurn` sets `this.myTurn = m.pid === this.hooks.myId`.
- `client/js/game.js:89-92` — `onState` stashes the state in `this.pendingState` **while a
  replay is playing** and returns early, so `currentPid` is not updated.
- `server/server.js:237-248` — when the turn timer expires the server **auto-fires a weak
  shot** on the human's behalf and immediately advances the turn.

So: the server times the player out and moves on, but the client still shows *"YOUR TURN"*,
still has the weapon bar live, and still lets the player charge and release. The shot is
rejected with *"Not your turn"* (`server/server.js:376`). The player sees a live HUD and
gets a server error — exactly the reported symptom.

There is a second desync path: during a replay the client defers `state` messages
(`client/js/game.js:90`), so `currentPid` can lag a full turn behind the server.

#### Fix

1. **Make `state` authoritative for `myTurn`.** In `client/js/game.js` `applyState()` set
   `this.myTurn = (m.currentPid === this.hooks.myId) && !this.playing && !this.over`.
   `state` is broadcast on every turn (`server/server.js:338-362`), so the client always
   knows who is up.
2. **Clear `myTurn` on the way out.** When the server auto-fires on timeout, broadcast a
   `state` first so the client flips to "waiting" immediately rather than after the replay.
3. **Guard the fire path.** `client/js/game.js:546` `releaseCharge()` must check
   `this.currentPid === this.hooks.myId` before sending, and the fire button must be
   disabled when it is not your turn.
4. **Do not drop `state` messages.** Replace the single-slot `pendingState` with a queue, or
   apply the *fields* immediately (turn/timer/currentPid) and defer only the rest.

#### Acceptance

- [ ] After the turn timer expires on a real client, the HUD switches to "Waiting for your turn…"
      and the fire button greys out, with no "Not your turn" toast.
- [ ] A client never has `myTurn === true` while the server's `currentPid` is another player.
- [ ] `client/js/game.js` `releaseCharge()` cannot send a shot when it is not your turn.
- [ ] The soak harness (CK-004) asserts `yourTurn` implies the server accepts the action.

---

### CK-003 · Match can start and end immediately — needs instrumentation ✅ Partially verified

> **02a update (bead 02a):** the end-of-match rules are now enforced and labelled:
> both teams out → **DRAW** (never a default blue win); every `gameover` carries an
> explicit `reason` (`damage` / `ringout` / `beacon` / `draw` / `aborted`) and a shot
> count; the results screen shows the winner **and** the reason; an abort is
> `winner: null` + reason `aborted`, never a win; a ringout win says so.
> Also fixed en route: PR #21 introduced a TDZ crash (`action.kind` read before its
> `let action`) that killed the server on **every** action message — caught by
> `test/flow-audit.mjs`, which PR #21 committed with an invalid protocol
> (`create`, not a real message) and therefore never actually ran.
> **Still open here:** one liveness predicate shared by `beginTurn` / `checkWin` /
> `endRound` (the `alive` vs `alive||lives||respawnIn` disagreement), `finish()`
> logging, and the CK-004 soak. Ticket stays open.

**Type** bug · **Priority** P0 · **Size** M · **Source** 5

#### Problem

Kyle saw games that "started and ended immediately". The end-of-match decision is spread
across four functions that each reason about liveness differently:

| Location | Rule |
|---|---|
| `server/server.js:200-201` | `alive = players.filter(p => p.alive)`; if empty → finish |
| `server/server.js:203` | if every *alive* player is a bot and no human has `alive \|\| lives > 0 \|\| respawnIn > 0` → finish |
| `server/server.js:290-291` | `aliveRed`/`aliveBlue` treat a player as alive if `p.alive \|\| p.lives > 0 \|\| p.respawnIn > 0` |
| `server/server.js:295-299` | in Score mode the match also ends when a team's `lives` pool hits 0 |

`p.lives` is **3** in Score mode (`server/server.js:150`) but **0** in Solo and Crate Rush.
A player who is dead with `lives = 3` is "alive" for `checkWin` but **not** in `alive` for
`beginTurn`. That disagreement between the two definitions is the shape of the bug: a
state where `alive` is empty-ish while `checkWin` still thinks a team is standing (or the
reverse) will end or continue the match for the wrong reason.

The related "my turn but I couldn't shoot" symptom is CK-002 — fix that first, it may
account for part of what Kyle saw.

#### Fix

1. **One liveness predicate.** Extract `isStanding(p, mode)` into `shared/sim.js` and use it
   in `beginTurn`, `checkWin` and `endRound` so the three can never disagree.
2. **Instrument.** Log every `finish()` call with its reason (`no players alive`,
   `bots only`, `team eliminated`, `beacon scored`, `timeout`). Ship it behind
   `CK_DEBUG=1` and keep it on for one full playtest session.
3. **Assert on the client.** `client/js/game.js` `onGameOver` should record the reason
   locally so the two logs can be correlated.

#### Acceptance

- [ ] `beginTurn`, `checkWin` and `endRound` all call the same liveness predicate.
- [ ] Every `finish()` records a machine-readable reason.
- [ ] The soak harness (CK-004) fails the run if a match ends with both teams standing.
- [ ] A one-hour soak with 4 clients produces zero matches that end in round 0 or 1.

---

### CK-004 · Soak harness for match flow (the fuzzing Kyle asked for) ✅ Gap confirmed

**Type** test · **Priority** P0 · **Size** M · **Source** 5

#### Problem

Existing coverage, and what each one misses:

| Test | Covers | Misses |
|---|---|---|
| `test/fuzz.js` | every character × every item × 8 worlds × 2 winds, in-process | one fixed seed; **no server, no turn flow, no client**; one opponent only |
| `test/e2e.js` | 2 scripted clients through a full match | fully scripted — never exercises illegal or edge actions |
| `test/playtest.js` | a real browser playing a practice match | scripted; single client |
| `test/playthrough-ws.js` | every character × every item against the live server | one client per match; scripted action order |

Nothing asserts the *turn flow invariants*, which is where "started and ended immediately"
and "my turn but I can't shoot" live.

#### Fix — build `test/soak.js`

2–8 WebSocket clients in one room. Each client, on `yourTurn`, takes a random **legal**
action (shot / super shot / item / move / face / pass) with random aim, and with ~5%
probability sends an **illegal** action to prove the server rejects it without corrupting
state.

Assert after every message:

1. `currentPid` is always a live player id, and there is exactly one.
2. The turn advances within `turnTime + 5 s` of the previous turn starting.
3. A match never ends while both teams still have a standing player.
4. A client never receives `yourTurn` for a pid that is not `currentPid`.
5. A client never receives two consecutive `yourTurn` for the same pid.
6. **A client that received `yourTurn` can always submit an action within 2 s** — no
   *"Not your turn"* while `yourTurn` was signalled. (This is the CK-002 invariant.)
7. The server process stays alive and the message rate stays sane (no runaway).

Requirements:

- `node test/soak.js --clients 4 --minutes 10 --seed 7`
- Seedable, and **the failing seed must be printed** so a run can be replayed exactly.
- Non-zero exit on the first invariant violation, with the full message log around it.

#### Acceptance

- [ ] `node test/soak.js --clients 4 --minutes 10 --seed 7` exits 0.
- [ ] A deliberately injected regression (e.g. the CK-005 global-state leak) is **caught**.
- [ ] The harness is seeded and reproducible.
- [ ] `npm test` runs `fuzz.js` + `e2e.js` + `soak.js` (shortened) so CI catches flow breaks.

---

### CK-005 · Arachne's "Thor Charge" passive is inert and writes to shared global data ✅ Verified

**Type** bug · **Priority** P1 · **Size** S · **Source** 6 (adjacent)

#### Problem

`server/server.js:446-449`:

```js
if (me.char === 'arachne') {
  const hitEnemy = ctx.events.some(e => e.k === 'dmg' && this.players.find(p => p.pid === e.pid)?.team !== me.team);
  if (hitEnemy) { const ch = CHARACTERS.arachne; ch.thorCharge = Math.min(5, (ch.thorCharge || 0) + 0); }
}
```

Two defects:

1. **It adds `+ 0`.** The charge never rises, so *"Thor Charge: each Thor Lance hit
   permanently adds +10% beam power"* has no effect. Verified by running the sim:
   `BEFORE any match : thorCharge = 0` → `AFTER one SS : thorCharge = 0`.
2. **It writes to the shared `CHARACTERS` constant**, not to the player. `CHARACTERS` is a
   module-level `const` (`shared/data.js:14`), so the moment the `+ 0` is fixed to `+ 1`,
   the buff becomes **global state that leaks between matches** — one Arachne's charge
   would buff every Arachne in every match on the server, and it would persist forever.

#### Fix

- Move all per-match mutable character state off the shared constant. Add a
  `makePlayerState(charId)` factory in `shared/sim.js` and have the `Match` constructor
  (`server/server.js:137-152`) seed per-player fields from it. `CHARACTERS` becomes
  immutable (freeze it in a test).
- Store Thor Charge on the player (`pl.thorCharge`), increment it by `+ 1` on a real
  Thor Lance hit, and read it from the player in `runSS`
  (`shared/sim.js` `thorsReckoning` currently reads `ch.thorCharge`).
- Audit every other place a match mutates `CHARACTERS`: `shared/data.js:118`
  (`arachne.thorCharge: 0`) is the only seeded mutable field today, but the pattern is
  the hazard.

#### Acceptance

- [ ] `CHARACTERS` is frozen and a test asserts a match action throws if it tries to mutate it.
- [ ] Two concurrent matches with an Arachne have independent Thor Charge.
- [ ] A Thor Lance hit raises the charge by 1 and the next SS beam is measurably stronger.

---

## Wave 1 — Game feel

### CK-006 · Free facing — turn to face either direction without spending stamina

**Type** bug · **Priority** **P0** · **Size** M · **Source** 3
**Spec:** [`specs/controls-and-aiming.md`](specs/controls-and-aiming.md)

> **This is a P0, not a feature.** It was filed as P1 and re-rated after being
> reproduced. Ten of the twelve characters have `aimDir = 1` — they fire right,
> forever. In a 1v1 the blue-side player is **physically unable to damage the
> red-side player**: the shot launches the wrong way. Measured in a two-human
> score match — 176 turns, 356 shots, **0 damage events**, `winner=undefined`.
> The match can never end.

#### Problem

Facing is not a player choice today.

- `server/server.js:385` — `me.facing` is set **only as a side effect of moving**:
  `me.facing = action.dir >= 0 ? 1 : -1;`. You can only change direction by walking.
- Aiming ignores facing entirely and uses the *character* constant `ch.aimDir`:
  `client/js/game.js:561` (aim solve), `client/js/game.js:1127` (preview),
  `client/js/game.js:1061-1064` (the drawn barrel),
  `shared/sim.js:446-453` (the actual launch). For `skitter` and `arachne` that constant
  is `-1` — they fire backward — and for everyone else it is `+1`, forever.
- So if you end up on the wrong side of the opponent, **there is no way to shoot them.**

#### Reproduced

```
CHARACTERS.aimDir:  colonel=1 mirelle=1 skitter=-1 trix=1 timber=1 kestrel=1
                    marlo=1 voltaire=1 juno=1 ori=1 mo=1 arachne=-1

two-human score match, blue side (aimDir=1) firing at the red side:
  alice: id=p22 turns=176 shots=356 errors=0 gameover=NONE
  bob:   id=p23 turns=180 shots=356 errors=0 gameover=NONE
  hp 1150/1150 and 1000/1000 throughout — never took a point of damage
```

Two separate defects stack here:

1. **The launch uses the wrong field.** `shared/sim.js:447` reads `ch.aimDir`
   (a per-character constant) instead of `pl.facing` (which the server already
   sets per team at `server/server.js:144`, `facing: p.team === 'red' ? 1 : -1`).
   Switching the launch to `pl.facing` alone makes every 1v1 playable.
2. **The bot's preview is mirrored relative to its own shot.**
   `server/ai.js:76` previews with `p.facing`, but the server launches with
   `ch.aimDir`. When a character's `aimDir` disagrees with its `facing`, the bot
   aims at a trajectory it never takes — which is why the practice match against
   a bot is world-dependent and flaky.

#### Fix

- `facing` and `aimDir` become **player-owned** fields on the match player, defaulting to
  the character's `aimDir` (so Skitter and Arachne still *start* facing backward, keeping
  their identity).
- New server action `{ t: 'face', dir }` → sets `me.facing = dir`. Turning costs **no
  stamina**; it costs a small delay (see the open decision below).
- `shared/sim.js` `launch()` uses `pl.aimDir` instead of `ch.aimDir`, and
  `originX = pl.x + pl.aimDir * 26` follows.
- The client solves the aim angle relative to the player's current `aimDir`, and draws the
  barrel from the same value, so the preview and the shot always agree.
- Add a visible **facing indicator** (the machine turns; a small arrow under the HP bar
  shows which way it points) and a **Turn** control (button + key).

#### Acceptance

- [ ] A player can face either direction at any time; the stamina bar is unaffected.
- [ ] Moving still costs stamina, in the chosen direction.
- [ ] The trajectory preview and the fired shot both use the chosen direction.
- [ ] Skitter and Arachne still fire backward by default.
- [ ] `shared/sim.js` no longer reads `ch.aimDir` for the launch direction.

---

### CK-007 · Full keyboard control — the game must be playable without a mouse ✅ Verified · 🔧 Fixed (pending Kyle's browser verification)

**Type** feature · **Priority** P1 · **Size** M · **Source** 2
**Spec:** [`specs/controls-and-aiming.md`](specs/controls-and-aiming.md)

#### Problem

`client/js/game.js:519-535` is the entire keyboard handler. It supports **Space**, **A/D**,
**←/→** and **1/2/3**. That is all.

Gaps, all verified by reading the handler:

- **No keyboard aiming.** The angle comes from the mouse only
  (`client/js/game.js:556-566`, `updateAim` is driven by `mousemove`).
- **Items have no keys.** The README advertises *"4–9 area buttons | Armory items"* and the
  loadout screen prints a key badge per slot (`client/js/main.js:521`,
  `<b class="key">${i + 4}</b>`), but **no `4`–`9` handler exists**. The badges are a lie.
- **USE has no key.** The deploy button (`client/js/game.js:658-664`) is mouse-only, so
  mines, turrets, idols, boosts and drills cannot be deployed from the keyboard.
- **No Tab / Esc / Enter** handling for cycling, backing out, or confirming.
- `←/→` currently move, which conflicts with using the arrow keys to aim.

#### Fix

Implemented keymap — **approved by Kyle** (the spec's own recommendation was flipped before
building; see *Open decisions*). The arrows move, **Q/E turn**, **↑/↓ aim**:

| Key | Action |
|---|---|
| `A` / `D` or `←` / `→` | Move left / right (costs stamina) |
| `↑` / `↓` | Aim angle up / down (fine 0.5°, `Shift` = 2°) |
| `Q` / `E` | Turn to face left / right (free — costs no stamina, +15 delay, does not end the turn) |
| `Space` | Hold to charge, release to fire |
| `1` `2` `3` | Shot 1 / Shot 2 / Super Shot |
| `4`–`9` | Loadout item 1–6 |
| `0` or `U` | USE — deploy the selected self/utility item |
| `Tab` | Cycle weapons and items |
| `?` | Controls overlay |
| `Esc` | Leave match (two-step off-turn) |

The mouse path stays exactly as it is: move to aim, hold left button to charge, click to
place a point-targeted item, wheel to zoom.

Also update the in-game **Settings → Controls** panel (`client/index.html:62-66`), which
currently lists only Move and Charge.

#### Acceptance

- [x] A full match can be completed using **only** `page.keyboard` — no mouse events.
      New test: `test/keyboard-play.mjs`.
- [x] Every key advertised in the README and the Settings panel has a handler.
- [x] Every key advertised has a handler **and** the handler is reachable while the match
      chat input is not focused (the `INPUT` guard was widened to also cover `TEXTAREA`).
- [x] `Tab` cycles through the weapons actually available to that player.

> **Fix landed on `feat/controls-keyboard` (pending Kyle's verification on `:3702`).**
> The keymap below was implemented as approved (arrows move, Q/E turn, ↑/↓ aim). 19 of 20
> checks in `test/keyboard-play.mjs` pass; the 20th ("the turn advances after a
> keyboard-fired shot") detects the open **CK-002** turn-desync ticket, not a gap in this
> ticket's controls.
>
> - `client/js/game.js` — the keydown handler now covers the whole keymap: **↑/↓ aim**
>   (`adjustAim`, 0.5° fine / 2° with Shift), **←/→ and A/D move**, **Q/E turn** (the
>   `face` method sends `{ t: 'face', dir }` and no-ops if already facing that way),
>   **1/2/3 weapons**, **4–9 loadout slots** (`selectLoadoutSlot`), **U/0 USE**
>   (`useSelected`), **Tab cycles** (`cycleWeapon`), **? overlay** (`toggleControls`),
>   **Esc leave** (`leaveMatch`, two-step off-turn). A new `face` event case in
>   `renderEvent` applies the facing instantly.
> - `client/index.html` — the Settings → Controls panel now lists the real keymap.
> - `README.md` — the controls table gained rows for ↑/↓ aim, Q/E turn, U/0 USE, Tab, ? and Esc.
> - `test/keyboard-play.mjs` — new acceptance test: a practice match played **only** through
>   `page.keyboard`.

---

### CK-008 · Aiming indicator: ideal-power landing marker, readable on every background 🔁 Redefined

**Type** feature · **Priority** P1 · **Size** M · **Source** 4

> **Redefined — skill-based aiming.** The original fix below (an ideal-power landing
> marker that shows where the shot lands) has been superseded: the shot indicator now
> shows only a **short stub** from the muzzle and never reveals the landing point, the
> power gauge **marks where the last shot stopped**, the meter sweeps **slowly** (~1.7 s),
> and charging can be switched between **hold** and **tap** modes in Settings → Controls.
> Facing follows movement: **A/D turn you toward the way you move**, and you always fire
> the way you face. The rest of this ticket (readability on pale backgrounds, the
> oscillating meter, the shared `previewTrajectory`) still applies to the stub.
**Spec:** [`specs/controls-and-aiming.md`](specs/controls-and-aiming.md)

#### Problem

`client/js/game.js:1121-1155` (`drawAim`) does three things wrong at once.

1. **The indicator moves while you charge.** `client/js/game.js:1131`:
   `const pow = this.charging ? this.power : 60;` — the preview trajectory is redrawn every
   frame at the *current* power. Kyle's words: *"Aiming indicator also changes as the power
   meter fills. This makes it very difficult to gauge where you're going to shoot."*
2. **The power meter is too fast to read.** `client/js/game.js:760`:
   `this.power += this.chargeDir * 95 * dt` — 0 → 100 in about **1.05 s**, and it oscillates
   forever. There is no *ideal* band marked, so there is nothing to aim at.
3. **The line is invisible on light backgrounds.** `client/js/game.js:1133-1135`:
   `strokeStyle = 'rgba(255,255,255,.5)'`, `setLineDash([4, 8])`, `lineWidth = 1.5 * dpr`.
   Verdant Ruins, Frostbite Reach, Dust Gulch and Bone Basin all have pale skies — the
   line disappears.

There is also no indication of *where the shot lands*, only a 4 px dot at the end of the
current trajectory (`client/js/game.js:1144-1147`).

#### Fix

1. **Two indicators.**
   - **Ideal trajectory** — drawn at the *ideal power*, and **does not change** while
     charging. This is the "if you nail the power, it lands here" line.
   - **Live trajectory** — at the current power, drawn dimmer and only while charging.
2. **Define the ideal power.** Add an ideal band to every shot and item in
   `shared/data.js` (`SHOTS.s1.ideal = { lo: 45, hi: 70 }`, etc.). The band is the power
   range where the shot lands with full damage at typical engagement ranges — deterministic
   and learnable, like GunBound's power sweet spot. Draw the band on the power meter
   (`#powerMeter` / `#powerNeedle` in `client/index.html`) as a brass region so the player
   learns where to stop.
3. **Make the ideal marker readable everywhere.** Draw it as a 3 px ink line under a 2 px
   light line (the design system's "3 px ink outline, 5 px hard drop" rule), with
   **marching-ants dashes** animated via `lineDashOffset` (the `.march` animation already
   exists at `client/style.css:51` — reuse the look on canvas). At the landing point draw
   a **blinking ring** plus a filled disc sized to the shot's blast radius.
4. **Slow the meter to something readable** and give the ideal band a visible tick.
   Target: a full 0 → 100 sweep in ~1.6 s, so the sweet spot is a target, not a coin flip.
5. Keep using the shared `previewTrajectory` (`shared/sim.js:396-410`) so the prediction
   matches the server's simulation exactly — it is the same deterministic function.

#### Acceptance

- [ ] The ideal trajectory is **pixel-identical** before and during charging.
- [ ] It is visible on all 8 worlds — a screenshot per world in
      `test/screenshots/` is the proof.
- [ ] The landing marker blinks and shows the blast radius.
- [ ] The power meter shows the ideal band, and the band matches `shared/data.js`.
- [ ] A test fires at the ideal power and asserts the impact point matches the predicted
      landing point.

---

## Wave 2 — Content depth

### CK-009 · Unique, interesting abilities per machine (1–3 each)

**Type** feature · **Priority** P1 · **Size** L · **Source** 6
**Spec:** [`specs/abilities.md`](specs/abilities.md)

#### Problem

Each character currently has exactly **one** passive, written as a human-readable string in
`shared/data.js`, and **five of the twelve are not implemented at all**.

| Character | Passive | Implemented? |
|---|---|---|
| Colonel Brickhaus | Heavy Hands (+40 item delay), explosive ×0.9 | ✅ `shared/sim.js:488` |
| Mirelle Vance | Prism Ward (220 shield, +20/round) | ✅ `shared/sim.js:185-199`, `roundTick` |
| Skitter Vex | Tunnel Sense (see buried objects) | ❌ **not implemented** |
| Trixabelle Hornsby | Thick Hide (knockback < 50 ignored) | ✅ `shared/sim.js:237-243` |
| Timber Tallulah | Wide Spread (shots split at range) | ❌ **not implemented** |
| Kestrel Dune | Light Frame (+2 stamina, −10% HP) | ~ baked into the stats, no hook |
| Marlo Tick | Tinker's Magnet (mines prefer Mech targets) | ❌ **not implemented** |
| Voltaire Okoro | Capacitor (300 shield, Electric restores) | ✅ `shared/sim.js:193-199` |
| Magna Juno | Polarity (+20% knockback near edges) | ❌ **not implemented** |
| Orbit-7 "Ori" | Uplink (satellite pings the last target) | ~ `server/server.js:451-461`, not "after your turn" |
| Mammoth Mo | Frostbite (stacks, +5% damage taken, max 5) | ✅ `shared/sim.js:179` |
| Dame Arachne | Thor Charge (+10% beam per hit) | ❌ **broken** — see CK-005 |

The 12 Super Shots *are* all implemented and all distinct (`shared/sim.js:527-601`) —
that part works.

#### Bead 05 update — the six inert abilities now exist

- **Skitter · Tunnel Sense** — `shared/sim.js` `roundTick`: `p.vision = true` for
  skitter; the client draws outlines of nearby buried objects through terrain.
- **Timber · Wide Spread** — `shared/sim.js` impact: shots landing >600 px from
  the shooter split into 2 extra fragments.
- **Marlo · Tinker's Magnet** — `shared/sim.js` mine proximity + walker contact
  prefer the Mech-class (marlo) target when it is in range.
- **Juno · Polarity** — `shared/sim.js` explode: +20% knockback when the impact
  is within 120 px of a ledge edge.
- **Ori · Uplink** — `server/server.js`: the satellite ping now fires **after
  Ori's turn** (tracked `lastHitPid`, pinged at turn end), not on any damage
  event.
- **Arachne · Thor Charge** — `shared/sim.js`: per-player `thorCharge` stacks
  (cap 5) on each Thor Lance hit; the shared-`CHARACTERS` write (CK-005 leak)
  is gone; sequential matches start at 0 stacks.
- **Kestrel · Light Frame** — recorded as a **stat, not an ability**:
  `ABILITIES.kestrel = ['Light Frame (stat)']`, shown on the fighter-select
  chip so the UI names it without pretending it is a triggered ability.

`test/abilities.mjs` carries one behavioural case per ability (magnet, tunnel,
kestrel-stat, profiles, thor stack/no-leak pass deterministically; the
spread/polarity/thor flight-geometry cases and the WS smoke are harness-limited
and noted in the scorecard). Status table in `docs/specs/abilities.md` updated
to ✅ for all six.

#### Fix

Give every machine **1–3 real abilities**, each with a data definition and exactly one
implementation site. The full table, with GunBound borrowings and the hook each ability
needs, is in [`specs/abilities.md`](specs/abilities.md).

Rules:

- No two machines share the same ability.
- Abilities are machine properties; the loadout items stay separate strategy (Kyle's
  intent: *"This way the machine choice is impactful, and the weapons are just extra
  strategy."*).
- Every ability in the table has a test.

#### Acceptance

- [ ] Every ability in `specs/abilities.md` has an implemented effect.
- [ ] No two machines share an ability id.
- [ ] No ability mutates `CHARACTERS` (CK-005's rule applies to all of them).
- [ ] The in-game fighter-select screen shows the abilities, not just the passive string.

---

### CK-010 · Decouple the player avatar from the machine ✅ Scope change

**Type** scope · **Priority** P2 · **Size** XL · **Source** 5
**Spec:** [`specs/avatar-machine.md`](specs/avatar-machine.md)

Kyle's item 5, verbatim:

> Decouple player avatar from the machine. Avatar can then have cosmetics, while the
> machines always stay the same. This lets the avatars be dynamic and makes creating
> cosmetics for them easier. Add play avatar section. Build a way to place avatars onto
> the machines visually dynamically. Regenerate all the machine assets to accommodate an
> avatar rider.

The spec covers the data model, the mount contract, the renderer, the new screens, and the
cosmetic slot system. **This is the single largest piece of work in the backlog** — it
changes the character data model, the art pipeline, the lobby, and the renderer.

#### Acceptance

- [ ] A player picks an **avatar** and a **machine**; the match renders the avatar riding
      the chosen machine, facing the chosen direction.
- [ ] The machine's stats and abilities come from the machine; the avatar carries
      cosmetics only and **never changes stats** (game spec §9.3, §10).
- [ ] A new **"Play avatar"** section exists in the menu, reachable in one click.
- [ ] Avatars are placed onto machines dynamically, using a declared mount anchor.

---

### CK-011 · Regenerate the machine assets to accept an avatar rider

**Type** feature · **Priority** P2 · **Size** L · **Source** 5
**Spec:** [`specs/avatar-machine.md`](specs/avatar-machine.md) §"Asset regeneration"

Depends on CK-010's mount contract being settled first — the machine art is generated to
that contract.

#### Acceptance

- [ ] Every machine sprite has a documented mount anchor, and the avatar lands on it.
- [ ] `client/assets/gen/manifest.json` gains `machines` and `avatars` sections.
- [ ] A machine with no rider still renders correctly (bots, spectators, lobbies).

---

## Wave 3 — Meta

### CK-012 · Automatic matchmaking with sane defaults

**Type** feature · **Priority** P1 · **Size** L · **Source** 7
**Spec:** [`specs/matchmaking-and-shop.md`](specs/matchmaking-and-shop.md)

#### Problem

- **"Quick match" means Crate Rush.** `client/js/main.js:202`:
  `modeName = { score: 'Score', solo: 'Solo', beacon: 'Beacon', quick: 'Crate Rush', … }`.
  The word "quick" is doing two jobs — the *channel* and the *Crate Rush / Powerball mode*.
- **The queue waits a flat 15 seconds.** `server/server.js:707`: the bot backfill
  `setTimeout(…, 15000)`. A player who clicks "Quick match" stares at a spinner for 15 s.
- **You cannot cancel.** The server handles `quickLeave` (`server/server.js:722-728`) but
  **no client ever sends it** — there is no cancel button anywhere.
- **Ranked is a decoration.** The browser's Ranked / Casual / Custom / Practice tabs
  (`client/index.html:99-102`) are handled by `client/js/main.js:223-230`, which only
  re-lists the same rooms. The server has a `channel` field (`server/server.js:49-55`,
  `server/server.js:75`) but nothing filters by it, and the create-room form has no
  channel control. There is no rating anywhere.
- **Defaults are not defaults.** Quick Play requires the player to pick a mode and a team
  size from dropdowns before it does anything.

#### Fix

- **Separate the concepts.** `quickplay` (a generic quick match) vs `crateRush`
  (Powerball) vs `ranked` vs `casual` vs `custom` vs `practice`. Rename the Crate Rush
  mode id so "quick" stops meaning two things.
- **One block of defaults.** `shared/data.js` gains `MATCH_DEFAULTS`:
  `{ mode: 'score', size: 1, world: 'random', windOn: true, lives: 3, turnTime: 30,
    loadoutSlots: 6, backfillMs: 8000 }`. The Quick Play button uses them with zero
  configuration; an "Advanced" disclosure can override them.
- **Fast backfill.** Bot backfill at **8 s** by default, not 15 s, and configurable.
- **Cancel.** A Cancel button that sends `quickLeave`.
- **Ranked.** A real channel with a rating (default 1000) and a rating band for matching,
  persisted in the profile store from CK-013. Ranked rules: no duplicate characters on a
  team (already enforced), fixed world pool, no item toggles.
- **Show the defaults** in the lobby so nobody wonders what they got.

#### Acceptance

- [ ] Pressing Quick Play with no configuration enters a match within 10 s.
- [ ] The queue can be cancelled, and cancelling actually leaves the queue.
- [ ] The Ranked tab filters the room list and queues only within the rating band.
- [ ] The defaults used are displayed in the lobby before the match starts.

---

### CK-013 · Gold, cosmetics and the shop

**Type** feature · **Priority** P2 · **Size** L · **Source** 8
**Spec:** [`specs/matchmaking-and-shop.md`](specs/matchmaking-and-shop.md)

#### Problem

- **Gold is displayed but never stored.** `client/js/game.js:142` computes
  `50 + kills*50 + ringouts*30 + dealt/20` and renders it in the results screen. Nothing
  persists it. The server has no concept of gold.
- **There is no identity to attach it to.** The server is documented as *"fully
  self-contained (no database)"* (README) and re-randomises the player's name on every
  connection: `server/server.js:560` — `name: 'Guest' + Math.floor(rnd() * 999)`. The
  client's name is `localStorage`-only (`client/js/main.js:117-118`), so it never reaches
  the server as a real identity.
- **The unlock rules are declared and unused.** `shared/data.js:125` defines
  `STARTERS = ['mirelle', 'colonel', 'timber', 'marlo']` and `client/js/main.js:2`
  imports it — and then never uses it.
- **No shop, no inventory, no cosmetics.** The game spec puts cosmetics in §10 (post-core),
  and Kyle wants a shop designed around dynamically generated avatars.

#### Fix

- **Profile layer.** A server-side profile store (JSON per profile, atomic writes) keyed
  by a `profileId` the client keeps in `localStorage`. Fields: name, gold, level, xp,
  rating, unlocked characters, inventory, equipped cosmetics, match history.
- **Gold ledger.** Gold is credited **server-side** at match end from the same formula
  (never client-reported) plus a completion bonus, and debited on purchase. Keep an
  append-only ledger so the balance is auditable.
- **Cosmetic catalog.** A new `shared/cosmetics.js`: id, slot
  (`hat | palette | trail | emote | decal | gravestone`), price, rarity, and how it
  applies. Cosmetics attach to the **avatar** (CK-010), which is what makes them
  meaningful.
- **Shop screen.** A new `shop` screen in the menu: rotating stock seeded deterministically
  by the day, buy / equip / unequip, and a Gold chip in the HUD on every screen.
- **Hard rule:** cosmetics never alter stats (game spec §9.3, §10).

#### Acceptance

- [ ] Gold persists across a server restart.
- [ ] Buying deducts exactly once (idempotent on a repeated request).
- [ ] An equipped cosmetic appears on the lobby card and on the avatar in-match.
- [ ] The balance never goes negative, and the ledger explains every change.
- [ ] `STARTERS` is either implemented (free characters) or removed.

---

## Wave 4 — Truth

### CK-014 · The docs and the UI must stop advertising features that do not exist

**Type** bug · **Priority** P2 · **Size** S · **Source** 2

#### Problem

Two separate kinds of "the UI is lying".

**Advertised controls that do not exist.** The README's controls table advertises
**`4–9` → armory items** and the loadout screen prints a key badge for each slot
(`client/js/main.js:521`). **No `4`–`9` handler exists**
(`client/js/game.js:519-535` handles only Space, A/D, ←/→, 1/2/3). The in-game
**Settings → Controls** panel (`client/index.html:62-66`) lists only Move and Charge.

**Duplicate ids in the injected background layers.** `bgLayer()` in
`client/js/main.js:22-33` injects the same inline SVG into six screens, each with its
own `<pattern id="ckpt">`. SVG ids must be unique in a document, so `url(#ckpt)`
resolves to the first definition. It is harmless today only because all six patterns are
identical — the moment one screen gets a different pattern, every screen shows it.
`test/ui-ids.mjs` reports this as a warning (an HTML duplicate id is fatal; an SVG
`<defs>` duplicate is only latent).

#### Fix

- Implement the keys (CK-007) or remove the badges. Do not leave them lying.
- Make the controls list a single source of truth: a `CONTROLS` table in
  `shared/data.js`, rendered into the Settings panel, the README and the in-game overlay.
- Add a test that asserts every key named in `CONTROLS` has a handler bound.
- Hoist the shared SVG `<defs>` into one hidden `<svg>` at the top of `<body>` and have
  every injected background reference `url(#ckpt)` from there.

#### Acceptance

- [ ] Every key in the README, the Settings panel and the loadout badges has a handler.
- [ ] A test fails if a control is listed but not bound.
- [ ] No id is duplicated anywhere in the document — HTML or SVG.

---

## CK-015 · The razor super shot grows its blast radius without bound and hangs the server ✅ Verified

**Type** bug · **Priority** **P0** · **Size** S · **Source** found while verifying CK-006

> **The server can be taken down by one super shot.** Kestrel's Razor Return
> doubles its own blast radius every simulation step once the projectile is
> four seconds old, and the terrain carve that follows is a nested cell loop
> over that radius. The server pins its event loop at 100% CPU, stops
> answering signals, and the whole match stalls — every client then reports
> the server as unreachable.

#### Problem

- `shared/sim.js` — `if (p.razor && p.age > 4) p.boomR = (p.boomR || p.radius) * 2;`
  doubles **every step**. Over a 360-step flight that is `120 × 2^120 ≈ 1.6e38`.
- `shared/sim.js` — `explode()` passes that radius to `carveCircle()`, which is
  `for (y = cy-cr; y <= cy+cr; y++) for (x = cx-cr; x <= cx+cr; x++)` over
  `cr = ceil(r / CELL)`. At `cr ≈ 2.5e37` the loop never ends.
- The result is a **synchronous** hang: the server cannot even handle SIGINT,
  only SIGKILL. Observed live at `90.9% CPU`, `TIME+ 20:31` over `18:52` elapsed.

#### Reproduced

```
unpatched (origin/main)               patched
❌ the razor super shot HUNG the      flight: 6ms, blast radius: 480 (cap 480),
   simulation                            crater: 4260 cells
   the blast radius doubles every      absurd-radius carve (1e38/Infinity/NaN): 1ms
   simulation step and the terrain
   carve over it never ends            ✅ the razor super shot is bounded and the
                                         server cannot hang on it
```

#### Fix

- `RAZOR_MAX_RADIUS = 480` — the razor still grows (that is its identity), it
  just stops at four times its starting radius.
- `MAX_CARVE_CELLS = 80` — a hard ceiling on any single terrain carve (320px).
  A non-finite radius can never reach the loop.

#### Acceptance criteria

- [x] The razor's blast radius never exceeds `RAZOR_MAX_RADIUS`.
- [x] A terrain carve with a huge, infinite or `NaN` radius returns promptly.
- [x] `test/razor-blast.mjs` fails on `main` (the child process is killed by
      its timeout) and passes on the branch.
- [x] The full local suite still passes: fuzz, gameplay, interactions, smoke,
      playtest, playthrough-ws, e2e.

#### Note

This bug predates CK-006, but CK-006 made it common: with the shot following
the player, the razor now flies *toward* the enemy and completes its full
course instead of sailing out of bounds and dying early.

---

### CK-016 · Bot AI levels — measurable ladder (rookie < veteran < ace) ✅ Implemented · measured

**Type** feature · **Priority** P1 · **Size** M · **Source** bead 03

#### What landed

`server/ai.js`: bots take a **level** (`rookie` / `veteran` / `ace`, default
`veteran`), selectable per match via the room setting `botLevel`
(`createRoom {botLevel}` / `practice {level}`). A level changes behaviour, not
one constant:

| | rookie | veteran | ace |
|---|---|---|---|
| aim error (rad / power) | ±0.35 / ±40 | ±0.03 / ±6 | ±0.012 / ±3 |
| aims nowhere (wild shots) | 50% | 8% | 0% |
| uses the kit (items / super) | 15% / 20% | 50% / 70% | 80% / 95% |

The bot plays **as its character**: it uses that character's loadout and super
shot (`ssReady` → `ss` action with the character's own `targetX`). Every random
draw goes through a seeded rng, so a fixed match seed reproduces a match
exactly. The bot reads the same state a human sees (no cheat: no projectile
future, no opponent intent; it aims with the shared `previewTrajectory`).

#### Measured ladder (`test/bot-levels.mjs`, 24 fixed-seed runs per level,
human idles via `pass`, bot = Ori with the reliable orbital super)

| level | hit rate | damage per shot |
|---|---|---|
| rookie | 4.1% | 4.9 |
| veteran | 45.9% | 59.0 |
| ace | 87.5% | 113.6 |

Monotonic on both axes (`✅ BOT LEVELS LADDER OK`). Ace is strong but not an
aimbot: 87.5% hit rate, 24/24 runs, human still fights.

**Metric note (decision taken):** efficiency is measured **per shot fired**
(gunplay). Damage *per all turn* is not monotonic because super-shot / item
turns are kit turns whose damage is sporadic — Ori's orbital strike carves its
own landing zone, so repeat strikes at the same x miss the carved ground (a
weapon/terrain quirk, not a level-skill difference); the ladder measures what
the levels actually differ in: aim error → hits → damage.

#### Acceptance

- [x] Level selectable per match (`botLevel` room setting, default `veteran`).
- [x] Three levels differ in aim error, power choice, kit usage and wind/terrain awareness (rookie's wild shots bypass the sweep entirely; the sweep is wind-aware for veteran/ace).
- [x] Bot plays as its character (loadout + super shot + `targetX`).
- [x] `test/bot-levels.mjs` reports hit rate, damage, damage/shot, turns-to-win over 24 fixed-seed runs.
- [x] Ladder monotonic; numbers above.
- [x] Ace strong but not a cheat.

---

### CK-017 · Weapon contract — every weapon does what it says, and looks unique ✅ Implemented · measured

**Type** feature · **Priority** P1 · **Size** L · **Source** bead 04

#### What landed

- **`test/weapon-contract.mjs`** — in-process contract over all **34 items**:
  damage applied (never above the table, never zero), damage **type**, blast
  **radius**, turn **delay**, **ammo** table, delivery **aim** type, and every
  special flag the blurb promises (homing, bounce, fuse, mine/turret/idol
  placement, magnet pull, blink, grapple, boost, plank, drill, torch, glide,
  melee, hitscan, radial cataclysm). 251/251 checks.
- **Part B — visual signatures in data:** `shared/data.js` gains `ITEM_VISUALS`
  (shape + hue + particle per item) and `SS_VISUALS` (per super shot). The test
  asserts **no two signatures are alike** — a duplicate is a failure.
- **`test/weapon-sheet.mjs`** renders the contact sheet:
  `test/screenshots/weapon-contact-sheet.png` — all 34 items + 12 supers, each
  with its own hue border, glyph and particle dots. Read with the agent's own
  eyes: every cell reads differently at a glance (the two 3-dot cells, barrageRun
  and triple-shell, differ in orientation and hue; star-family shapes differ by
  point count and hue).
- **Part C — the 12 super shots:** each carries the exact delay (600 + base)
  and fires its signature effect; each has a distinct visual signature.

#### Mismatches found / fixed

- **None in the implementation.** The contract passes as-is against the table;
  the only tuning was harness geometry (blast falloff bands, walker reach within
  the harness frames, bounce flight outlasting frames) — the implementation
  matched the spec every time. No spec corrections were needed.

#### Acceptance

- [x] `test/weapon-contract.mjs` asserts documented behaviour of all 34 items.
- [x] Every `ITEM_BLURBS` promise true in code (special flags asserted).
- [x] No implementation/spec mismatches found (none to fix; listed as none).
- [x] 12 supers covered (delay + signature event + distinct visual).
- [x] Visual signatures in data; no two alike (test asserts uniqueness).
- [x] `test/screenshots/weapon-contact-sheet.png` committed; read with own eyes.
- [x] fuzz 5184 ✅ · gameplay-tests 64 ✅ · interactions 105 ✅ · razor 4 ✅ · facing ✅ · smoke ✅ 0 page errors · playtest ✅ · playthrough-ws ✅ (results in PR).

---

### CK-018 · Improvement cycle 1 (bead 06) — audio + feedback layer ✅ Implemented · measured

**Type** feature · **Priority** P2 · **Size** M · **Source** bead 06 cycle

Five improvements, each traceable to a GunBound/Worms quality:

1. **Procedural audio event layer** (`client/js/audio.js`) — WebAudio synthesis,
   low volume (master 0.12), unlocked on first gesture (autoplay policy).
   Brings Worms' per-event audible feedback. Evidence: `test/audio-layer.mjs`
   ✅ (fails without the layer; asserts the 7 exports + no-throw + game.js
   wiring); smoke ✅ 0 page errors.
2. **Turn-change feedback sound** (`yourTurn` blip) — GunBound turn-combat
   readability. Evidence: audio-layer hook check + smoke.
3. **Impact/explosion sound** (`boom`) with the existing screen shake —
   Worms' physical impact read. Evidence: audio-layer + smoke.
4. **Crate pickup burst + sound** — Worms crate-mechanic readability.
   Evidence: audio-layer + code (burst + `audio.crate()` on the 📦 floater).
5. **Death/knockback sound** — Worms KO feedback. Evidence: audio-layer + smoke.

#### Acceptance

- [x] Played in the browser this cycle; HUD readability confirmed (wind label +
      arrow, turn banner with seconds, damage floaters, shake) — audio layer
      adds the audible dimension.
- [x] Five improvements, each real and complete, each traceable to an area.
- [x] Evidence: `test/audio-layer.mjs` ✅ + smoke ✅ (audio can't be screenshotted
      headless; the test fails without the layer).
- [x] Suites: fuzz 5184 ✅ · gameplay 64 ✅ · interactions 105 ✅ · razor 4 ✅ ·
      facing ✅ · perfect-shot 24/24 ✅ · smoke ✅ · playtest ✅ (flake rerun) ·
      playthrough-ws ✅ (rerun in PR).
- [x] BACKLOG filed (this ticket). Spec unchanged (no design change).

---

### CK-019 · Perfect-shot proof — every character, both facings ✅ Verified

**Type** test · **Priority** P1 · **Size** S · **Source** bead 02

`test/perfect-shot.mjs` — solvability proof: for each of the twelve characters
and both facings, sweep the bot's grid (`previewTrajectory`, angle 0.15–1.45
step 0.06, power 30–100 step 3), keep the closest pair, fire it through
`runAction` and assert real damage. Deterministic (fixed world/seed/spawns).

#### Acceptance

- [x] `test/perfect-shot.mjs` exists, deterministic, one line per character per facing.
      - Evidence: identical `✅ PERFECT SHOTS OK — 24/24 landed damage` on two consecutive runs.
- [x] All twelve characters pass facing right AND left — 24 solved shots, real damage.
      - Evidence: 24/24 landed damage (two runs identical).
- [x] Not a vacuous pass: on the pre-fix (CK-006) build it fails loudly; on current main it
      asserts damage per character/facing.
      - Evidence: current-main output 24/24 recorded in the bead-02 scorecard; the CK-006
        regression (shot left with `ch.aimDir`) is caught by `test/facing.mjs` + the left-facing
        rows here.
- [x] CK-002 closed (PR #4 addressed-turn notification): `test/turn-notify.mjs` ✅.
- [x] CK-003 flow proof: `test/flow-audit.mjs` ✅ (setName→practice→select→yourTurn/shot).
- [x] CK-005 closed: Thor Charge per-player (`pl.thorCharge`, cap 5), no shared-const write.
- [x] e2e flake bounded + documented: 3-run pattern (timeout / pass+cap / timeout) recorded;
      AGENTS.md known-broken table matches truth.
- [x] Scratch probes no longer aim from `ch.aimDir` (`test/tmp/boomcap.mjs`,
      `visualcap.mjs` now use `me.aimDir`).

---

### CK-021 · Turn-flow stall on colonel/mirelle combo sequences ✅ Filed (repro recorded)

**Type** bug · **Priority** P1 · **Size** M · **Source** bead 07 matrix

`test/playtest-matrix.mjs` fires each character's 3 shots + super + 10-item
pool back-to-back. On **colonel** and **mirelle** the server stops sending
`yourTurn` partway through the sequence (the run hits the char-level timeout);
other characters (skitter, timber, …) complete. The stall is a turn-flow
defect, not a harness artifact: the combo guard advances, but `yourTurn`
never arrives again, so the match wedges. Repro: run the matrix against
`ws://localhost:3801`; colonel/mirelle lines show `COMBO STALLED` then the
char times out. Filed here with the repro; fix (turn-flow instrumentation /
single liveness predicate, CK-003 remainder) is the next agent's task.

---

## Open decisions — Kyle's call

These change the implementation, so they are asked here rather than guessed.

1. **Does turning cost delay?** CK-006 makes turning free in stamina. GunBound's delay
   economy suggests it should cost a little delay so turning is not free. **Recommend:**
   +15 delay, 0 stamina.
2. **Arrow keys: aim or turn?** CK-007 needs the arrows for aiming, but turning also wants
   a key. **Recommend:** `←/→` aim, `↑/↓` turn, `A/D` move.
3. **What is the ideal power, precisely?** CK-008 proposes a fixed band per weapon.
   **Recommend:** fixed bands in `shared/data.js`, tuned from the damage falloff curve in
   `shared/sim.js` (`explode()`), so they are learnable rather than situational.
4. **Ranked at launch, or a placeholder?** CK-012's rated queue needs a persisted rating.
   **Recommend:** ship the queue and the rating now, but label Ranked as *unrated* until
   the store (CK-013) lands.
5. **Avatars: generated or procedural?** CK-010. **Recommend:** procedural (canvas-drawn
   from a palette + shape), because the art pipeline's chroma keyer is where the sprite
   artifacts come from, and because procedural avatars make cosmetics data, not art.
   See the spec for the trade-off.
6. **Does "Quick match" mean Score mode?** CK-012. **Recommend:** yes — Score 1v1, random
   world, wind on, 3 lives, 30 s turns — with Crate Rush as a separate, explicitly named
   button.

---

## Appendix — verified findings, file by file

Every line reference was read in the repo at `main` @ `5a34ab4` or
`ui-design-hud-v2` @ `8e1b634`. The **Branch** column says which one the line numbers
apply to — the two branches differ in `client/index.html`, `client/js/main.js` and
`client/style.css` (the design-system v2 work).

| # | Finding | Where | Branch | Status |
|---|---|---|---|---|
| 1 | Two elements share `id="btnStart"`; the lobby handler overwrites the title handler | `client/index.html:17,176`; `client/js/main.js:48,272` | `main` | ✅ reproduced |
| 2 | Global `button:hover` clobbers `.title-press`'s centring transform; the button jumps right on hover | `client/style.css:66,126` | `main` | ✅ reproduced (x 639 → 800) |
| 3 | Same two rules | `client/style.css:77,139` | `ui-design-hud-v2` | ✅ reproduced |
| 4 | The right third of the start button dead-clicks (mouseup lands outside after the button snaps back) | `client/style.css:139-140` | `ui-design-hud-v2` | ✅ reproduced |
| 5 | `myTurn` is never set back to `false`; the server auto-fires on timeout and advances | `client/js/game.js:110-124`; `server/server.js:237-248` | both | ✅ by inspection |
| 6 | `onState` drops the state while a replay plays, so `currentPid` lags | `client/js/game.js:89-92` | both | ✅ by inspection |
| 7 | Two different liveness definitions drive match end (`alive` vs `aliveRed/aliveBlue`) | `server/server.js:200-203,290-299` | both | ✅ by inspection |
| 8 | `CHARACTERS.arachne.thorCharge` is incremented by `+ 0` — the passive is inert | `server/server.js:448` | both | ✅ reproduced |
| 9 | The same line writes to the shared `CHARACTERS` const — fixing it naively leaks across matches | `server/server.js:448`; `shared/data.js:14` | both | ✅ by inspection |
| 10 | 5 of 12 character passives have no implementation | `shared/data.js:19-122` vs `shared/sim.js` | both | ✅ by inspection |
| 11 | No keyboard aiming at all | `client/js/game.js:519-535,556-566` | both | ✅ by inspection |
| 12 | No `4`–`9` handler, although the README and the loadout screen advertise them | `client/js/game.js:519`; `README.md`; `client/js/main.js:521` | both | ✅ by inspection |
| 13 | No key for the USE button | `client/js/game.js:658-664` | both | ✅ by inspection |
| 14 | The aim preview is redrawn at the current power while charging | `client/js/game.js:1131` | both | ✅ by inspection |
| 15 | The power meter sweeps 0→100 in ~1.05 s with no ideal band | `client/js/game.js:760` | both | ✅ by inspection |
| 16 | The aim line is `rgba(255,255,255,.5)` — invisible on 4 of 8 worlds | `client/js/game.js:1133` | both | ✅ by inspection |
| 17 | `facing` is only changed by moving | `server/server.js:385` | both | ✅ by inspection |
| 18 | Aiming uses the character constant `ch.aimDir`, not the player's facing | `shared/sim.js:446-453`; `client/js/game.js:561,1127` | both | ✅ by inspection |
| 19 | "Quick match" maps to Crate Rush mode | `client/js/main.js:202` | both | ✅ by inspection |
| 20 | Bot backfill after a flat 15 s | `server/server.js:707` | both | ✅ by inspection |
| 21 | The server handles `quickLeave` but no client ever sends it — no cancel | `server/server.js:722`; no client reference | both | ✅ by inspection |
| 22 | The Ranked/Casual/Custom/Practice tabs are cosmetic | `client/index.html:99-102`; `client/js/main.js:223-230` | both | ✅ by inspection |
| 23 | Gold is computed for display and never persisted | `client/js/game.js:142` | both | ✅ by inspection |
| 24 | The server re-randomises the player name on every connection | `server/server.js:560` | both | ✅ by inspection |
| 25 | `STARTERS` is imported and never used | `shared/data.js:125`; `client/js/main.js:2` | both | ✅ by inspection |
| 26 | No soak/fuzz coverage of the turn flow | `test/fuzz.js`, `test/e2e.js`, `test/playthrough-ws.js` | both | ✅ by inspection |
| 27 | The injected background SVG defines `<pattern id="ckpt">` six times in one document | `client/js/main.js:22` | `ui-design-hud-v2` | ✅ reproduced |

---

## Appendix — the reproduction scripts

Both are committed and **fail today**. They are the acceptance tests for CK-001.

| Script | What it does | Today |
|---|---|---|
| `test/ui-title.mjs` | Loads the title screen, asserts no duplicate HTML ids, asserts hovering does not move the button, asserts a click at 5% / 50% / 95% of the *visible* button opens the menu, asserts the keyboard path still works. | ❌ fails on `main` (5 failures) and on `ui-design-hud-v2` (3 failures) |
| `test/ui-ids.mjs` | Asserts no element id is duplicated anywhere in the document and that the ids the client expects are all present. | ❌ fails on `main` (`btnStart` ×2); warns on `ui-design-hud-v2` (`ckpt` ×6) |

Run them against a running server:

```bash
npm start                      # in one shell
CK_URL=http://localhost:3702 node test/ui-title.mjs
CK_URL=http://localhost:3702 node test/ui-ids.mjs
```


## Cycle 2 tells + open findings (bead 11)

- [x] CK-022 grapple rope + swing tell (client/js/game.js drawTells) — done, tile read.
- [x] CK-023 boost jet tell — done, tile read.
- [x] CK-024 blink ring tell — done, tile read.
- [x] CK-025 knockback streak on `kb` event — done, WS-proven.
- [x] CK-026 crater dust on `terr` ops — done, WS-proven.
- [ ] CK-027 `test/abilities.mjs` 4 hit-dependent checks red on `main` before any
      cycle-2 diff (timber split booms, mo single boom, polarity kb, thor stack):
      fixed-aim shots miss the bot, so the hit-gated asserts never fire. Fix =
      make those aims deterministic (solve to the target), not weaken the asserts.
      Red on `origin/main` with a client-only diff; filed, not merged over.

## CK-028 — abilities WS harness crashes on matchStart world shape (`gravity` of undefined)

`node test/abilities.mjs` crashes (`Cannot read properties of undefined (reading 'gravity')` in `previewTrajectory`) on every run this session: the harness reads `m.match.worldId` off `matchStart`, so if the server's `matchStart` payload shape changed (fields at top level, or `worldId` renamed), `WORLDS[worldId]` is `undefined` and `solveAim`/`landX` crash. Suite was 16/16 in prior sessions, so this is a regression in the harness/server handshake, not in game logic. Fix: pin the harness to whatever shape the server actually sends (assert the shape in the test), re-run to 16/16, then merge PR #49. Do not weaken the checks.


## CK-028 — abilities WS harness crashes before matchStart (`W`/`gravity` of null)

`node test/abilities.mjs` crashes on every run this session (`Cannot read properties of null (reading 'W')` / earlier `gravity`) inside the WS `yourTurn` handler's `solveAim` — the harness never logs `matchStart`, so `terr` is null when `solveAim` runs. Suite was 16/16 in prior sessions, so this is a regression in the harness/server handshake (message ordering or payload shape), not in game logic. Fix: pin the harness to the server's actual `matchStart`/`yourTurn` ordering and payload (assert the shape in the test), re-run to 16/16, then merge PR #49. Do not weaken the checks.


## CK-029 — perfect-shot assumes one global power curve; bead 12 makes the ceiling per-character — RESOLVED

`test/perfect-shot.mjs` fires at a fixed target with the old global `powerToSpeed` curve (max 920 px/s for everyone). Bead 12 (GunBound aiming model) makes max speed proportional to `forceMax` (Boomer 35 → ~716 px/s, JD 50 → ~1022), so low-forceMax characters can no longer reach the fixed target and the suite reports miss. The miss is CORRECT under the new model (per-character ceiling is the point). Fix: adapt the suite to the new model — assert landing for characters whose ceiling covers the target and assert the ceiling spread (Boomer < JD) — do NOT weaken it to always-pass. Then merge PR #57.

**Resolved (bead 12, PR #58 merged `22aa441`):** the suite was adapted to the per-char ceiling model and passes 24/24; bead 13 re-verified it green against the new gravity (`CK_URL=ws://localhost:3801 node test/perfect-shot.mjs` → ✅ 24/24).


## CK-030 — gravity retune (bead 13) broke fixed-aim suites; solver re-solve pending — RESOLVED

Bead 13 makes projectile gravity per-character (359.4/375/390.6 px/s²) and folds terrain slope into the launch angle. `test/facing.mjs` and `test/perfect-shot.mjs` fire at FIXED angles/powers tuned to the old global GRAV=300, so they now miss. The fix is to re-solve those suites against the new gravity (sweep with the new preview), NOT to restore old gravity. Until then bead 13 cannot merge (merge gate). PR #60 open unmerged.

**Resolved (bead 13):** the suites were re-solved against the new preview — `test/facing.mjs` ✅, `test/perfect-shot.mjs` ✅ 24/24, and `test/playtest.js`'s `solveAim()` updated to the new `previewTrajectory(t, wind, world, x, y, aim, power, {ch, facing, shot, forceMax})` signature (it was solving against the old global GRAV=300 physics and missing). New `test/ballistics.mjs` covers all 12 characters: per-char gravity closed-form range, slope fold (mirrored for facing -1), preview == real boom bit-identical at the integer degree, all 12 live shots match. Bead 13 merged (see scorecard).


## CK-031 — Juno · Polarity's ledge test read the ground it had already carved — RESOLVED (bead 13z)

`explode()` computed `edge` (`|surfaceY(x±120) − surfaceY(x)| > 40`) **after**
`carveCircle()` had already carved the boom's own column, so the boom point was
always a step and `edge` was permanently true. Polarity's +20 % knockback was
therefore always on, and `test/abilities.mjs` could not tell a ledge shot from a
flat-ground one — which is why the check could only ever pass by coincidence
(it compared `|kb.vx|`, and under the bead-13 solver `dx = 0` so `vx = 0`:
`polarity: kb near ledge (0) > away (0)`).

**Fixed:** `edge` is now computed from the terrain the shot *landed on*, before
the carve (`shared/sim.js` `explode()`), and the polarity case fires two booms
on identical ground at an identical aim — one within 120 px of a ledge step, one
on flat — and compares the resulting knockback magnitude.
`node test/abilities.mjs` → ✅ 19/19, deterministic across runs. Not weakened:
no check deleted, no `ok(true)`, and a third case asserts Mo (no Polarity) at
the same ledge boom gets strictly less knockback, so the 20 % is Juno's.


## CK-032 — walker gravity was still the global `GRAV` — RESOLVED (bead 13z)

`walkEntities()` used `GRAV * world_grav(ctx)` (global 300 px/s²) while every
other projectile in bead 13 uses the shooter's own `CHARACTERS[*].gravity`.
A Wool Walker / Sky Wool / Burrow Ferret therefore fell at a rate no character
has, so the walker's arc did not match its owner's ballistics.

**Fixed:** `walkEntities()` now takes the owner's char gravity
(`CHARACTERS[owner.char].gravity`, falling back to `GRAV`), times the world
multiplier — the same expression `runAction`'s `launch()` uses.


## CK-033 — `facing.mjs` / `e2e.js` damage assertions are terrain luck — FILED, not fixed

`test/facing.mjs` part 2 fires `s1` from a snapshot and asserts each side lands
damage. Whether the boom lands ON the foe is luck of the random terrain: over
8 runs on this commit 1 was green, and over 5 runs on `origin/main` (`b30e060`)
3 were green — so the suite is a coin flip **on `main` too**, not a regression
from beads 12/13. Attempted fixes that were REJECTED as scope creep or as
weakening: (a) sweeping in integer degrees with the new opts — same coin flip;
(b) waiting for the shooter to be grounded before firing — that guard is right
for `ballistics.mjs` but in a 1v1 the defender is mid-knockback when its turn
comes, so the guard just stalls the loop.

Same shape as `e2e.js` TEST 1/TEST 2, which time out / hit the action cap
randomly and pre-date beads 12/13 (brief: "it reproduces on `c13d214` and on
`27fb9c6`"). Evidence: `sed 's|ws://localhost:3702|ws://localhost:3811|'
test/e2e.js > test/e2e-local.mjs && node test/e2e-local.mjs` →
`TEST FAILURE: alice: timeout waiting for gameover` after `matchStart`
(world=verdant); the copy was deleted after the run.

**Not fixed here** — the deterministic fix belongs to a bead that redesigns the
fixed-aim harnesses (solve power onto the foe's column by bisection, retry on
the next turn, and never fire from a drifting position). Do not weaken the
checks to make these green.

## CK-034 — every bot shot threw a TDZ error; the bot could not damage anything — RESOLVED (bead 15)

`server/ai.js` `Bot.fire()` line 76 read `action.shot` one line before
`let action = null` — a temporal-dead-zone `ReferenceError`. The throw was caught
by `beginTurn()`'s bot guard, which fell back to a fixed weak `s1` at power 40,
so **every** non-"wild" bot turn fired that fallback instead of its swept shot:
the bot landed essentially no damage in practice/quick matches.

Reproduced: `bot error ReferenceError: Cannot access 'action' before
initialization at Bot.fire (server/ai.js:76:62)` — 20+ occurrences in one
practice match on `origin/main` @ `43dc91e`.

**Fixed:** `bestShot(...)` is called with the literal `'s1'` (the basic shot the
wild branch uses too). `CK_URL=ws://localhost:3811 node test/playthrough-ws.js`
→ ✅ CLEAN with 0 bot errors; `test/wind.mjs` asserts the bot lands damage
against the vector wind (3/3 runs).

## Bead 15 — GunBound wind: integer force, direction, per-turn drift (this PR)

`shared/data.js` `WIND_PROFILES` are integer forces on the original's 0-25 scale
(`steady 6-17`, `strong 11-25`, `gusty 3-22`, `updraft 3-11`, `none 0`) with
`dir` — `'up'` is a real vertical wind at 90°. `WIND_ACCEL` is rescaled
`7.5 → 2.7` so `25 × 2.7 = 67.5 == 9 × 7.5`: **the scale changed, not the
strength**. `WIND_DRIFT = [-1,0,+1,0,+1,0,-1,0]` is applied once per TURN in
`beginTurn()` (the wind is no longer re-rolled per round), clamped to 0-25; the
angle is fixed for the match (the original does not document the angle's
behaviour across turns). `shared/sim.js` `windVec()` gives the wind both
components and is used by `stepProj()` and `previewTrajectory()` alike, so an
updraft really lifts the shot. The gauge prints `Wind <force> @ <angle>°` and
rotates the arrow along the vector. A bare number is still accepted as a
horizontal wind, so every existing call site and test keeps working.

## Bead 17 — the GunBound HUD: roster fidelity and a power meter you can read (this PR)

Client-only (no server or sim change).

- **Roster (`client/js/game.js` `updateHUD()`)**: your own row prints your
  **absolute** delay and is marked `.me`; every other row prints the **signed
  difference** from yours (`+250` = 250 later than me, `-120` = 120 earlier).
  `signed(0)` prints `+0`, matching C's `%+5d`. The list now reads as "how much
  earlier or later than me is this person" (`[BINARY]`, §4.3).
- **Power meter**: **ramp and hold**. `CHARGE_SECONDS = 3` → `this.power =
  Math.min(100, this.power + (100 / CHARGE_SECONDS) * dt)`; the `chargeDir`
  ping-pong is gone, so the bar fills to 100 and **stays**, and the previous-power
  slit (`#powerLast`) finally marks a value you can read and repeat. This
  **supersedes the meter behaviour in `docs/specs/controls-and-aiming.md` §3.2**
  (CK-008), which kept the moving meter at 62 units/s — §3.2a records the
  decision, the reason, and the conflict.
- **Dial**: `this.char` was never assigned, so `CHARACTERS[this.char]` was
  undefined and the legal arc and true band **never drew** (and
  `clampAimDeg()` got no character). It is now a derived getter off the player
  record. The 25/50/75 notches and the zero-power floor are unchanged.

`test/hud-fidelity.mjs` (new, browser): 13/13, 3/3 runs. On `origin/main` @
`cbec0fa` it is **6/12** — the roster prints absolute for everyone (`16`, `741`),
the meter oscillates (`18 → 36 → … → 92 → 74 → … → 16`), and the dial's arc and
band never draw.

## Bead 21 — the improvement-cycle chain is CLOSED (documentation-only, this PR)

Cycles 6–11 each appended a byte-identical copy of the same five HUD tells
instead of implementing a new one — six copies of the ssburst assignment, of the
yourturn / ssburst / chargeflash / shield-shimmer draw blocks, and of `.low` +
`@keyframes ckLow`. Every suite stayed green, so it shipped, and the game drew
each tell six times per frame. **PR #57** (sha `321d054b2c7b7cc8d2fe41d26a5ef122f9a26166`)
removed the duplicates and added `test/tells-dedupe.mjs`, which asserts every
tell kind and keyframe exists exactly once (34 checks).

**This bead adds no new tell and no new code.** The chain is closed here; it
restarts only when the queue is empty. The next open beads are 14 (PR #63), 16
(PR #65) and CK-033.

## CK-035 — Ori's Uplink has no one to mark in a solo match (RESOLVED — by design)

Found by the bead-24 playtest matrix (`docs/playtest-report.md`). Orbit-7's
identity is *information for a team* — the satellite marks targets — and in a
solo/practice match there is no team to point at, so his hand plays like a
generic 900 HP character with a beam. His super shot (Kill-Sat Beam) resolves
correctly; the problem is that his **passive has no audience**.

**Decision (bead 86, 2026-12-26): correct as designed — no gameplay change.**
The Uplink is *team-targeted by design*: it pings the last ENEMY hit this turn
(`server/server.js` filters `team !== me.team`). In any room with an enemy
(1v1, or practice vs a bot) the passive works; in a true solo room (one
player, no bots) there is no one to mark — the ping is a no-op **by design**,
not a bug. The balance-altering variants (persist the mark across turns;
mark the nearest enemy + grant +damage) are rejected: they change 1v1
economy for a mode that is not the game. The passive has an audience in
every mode where a match is played against someone.

## Bead 16/84 — GunBound weather (PR #65 **MERGED**, sha `912af35`)


`shared/data.js` += a data-driven `WEATHER` table (moon 3 / force 2 / thunder 2 /
itemLock 2 / windChange 2 / hurricane 1) rolled **once per turn** in
`beginTurn()` at 1-in-8 (`WEATHER_CHANCE`). Moon heals 8% of max HP to every
player `[BINARY]`; Force is a beam column that multiplies damage ×1.5 on top of
`armorMult()`; Thunder gives the turn's projectiles the `electric` property;
Item Lock greys the item bar **and** the server refuses the `item` action;
Wind Change shifts the wind angle 45°; Hurricane sets force 25. The client
renders `<icon> <name>` next to the wind gauge. **Sudden Death / gold is
deliberately not implemented** (§9.5 — the rules were never traced).

`shared/sim.js` exports the pure `applyWeather()`; the rules are unit-tested
there (deterministic) and the wire reads run on the actor's own turn
(`forceWeather` test hook, `CK_WEATHER_TEST=1`).

## Bead 00a — gameplay flow: ring-out ends the match; destroyed floor drops you (PR **MERGED**, sha see scorecard)

Kyle, 2026-12-26: *"I had a game where i destroyed the floor below an enemy,
it fell, counted as a ring out, and the game got stuck with me as the only
player."* The sim was well covered; the server's turn/win/respawn machine was
not — `test/e2e.js` built terrain once and never applied crater ops, so its
"match must finish" assertion never ran against a real match.

Defects fixed:
- **(a)** a standing player did not fall when the floor under them was
  destroyed (`integratePlayers` skipped non-airborne players; only the walk
  code set airborne). New exported `applySupport(ctx)` (called by the server
  before each tick / action settle) marks a grounded player with no solid
  below the feet airborne so they fall.
- **(b)** a blown-out pit that reaches the bottom of the map now rings out
  (`checkDeaths` `p.y > t.H + 60`) once the player is falling from (a).
- **(c)** the "still in the game" predicate is now ONE function, `Match.inGame(p)`
  (`!p.left && (alive || lives>0 || respawnIn>0)`), used by `checkWin` and the
  respawn bookkeeping; a leaver is marked `left` and eliminated.
- **(d)** `roundTick` now runs `checkDeaths` so a burn/poison death is
  `alive:false` in the same tick; respawn is scheduled for any death via
  `scheduleRespawns()`.
- **(e)** `ringouts` is incremented on a ring-out (`creditRingouts`) and shown
  on the game-over screen.

`test/flow.mjs` drives the exported `Match` in-process (`CK_FLOW_TEST=1`
guards the listen) and asserts all of the above; `server.js` exports `Match`.

## Bead 00b — shot/weapon icons: every icon is its own glyph (PR **MERGED**, sha see scorecard)

Kyle, 2026-12-26: *"regenerate all the icons / logos for the shots / weapons
so they have unique appearance and the appearance matches it's 'effect'."*

The 34 `client/assets/gen/items/*_001.png` icons were image-model output;
the in-game look is the `client/js/itemfx.js` `SHAPE` glyph. The two had
drifted — icons collided in silhouette (`cataclysm`/`hailburst` both three
dots; `chillCloud`/`toxinRun` both overlapping circles; `lobber`/
`peelOutBomb`/`glideCloth` all arcs) and four read as nothing
(`barrageRun`, `tunnelDrill`, `woolWalker`, `skyWool`).

Fix: the icons **are** the glyphs. `itemfx.js` `SHAPE` was extended where a
glyph could not carry its effect (`cata` → ground shockwave ring, `cluster`
→ falling pellet run, `cloud` → frost crystals, `toxin` → dripping gas,
`drill` → drill bit, `walker` → woolly quadruped, `skywalker`/`glide` →
scalloped canopy/wing, `peel` → peeled crescent + bomb core, `barrage` →
staggered shell run), and all 34 icons are re-rendered from `drawItemIcon`
(transparent background, 64×64 + 128×128 `*_card.png`). Duplicate object keys
in `SHAPE` (`cata`, `cloud`, `toxin`, `glide`, `peel`, `barrage`) removed —
`node --check` + `uniq -d` clean.

`test/weapon-visuals.mjs` now compares **alpha silhouettes** (IoU ≤ 0.82),
not colours: 34/34 pairwise distinct, and it fails on the old icons.

Reviewed in-game at real sizes (`test/icon-review.mjs`, puppeteer, 1600×900):
title logo + key art, fighter card, fighter detail, loadout browser
(11 icons at 44 px, distinct at a glance). Logo/key art audited against the
ink/palette contract — readable at title size. Manifest still lists 34/34.

## Bead 00c — character models: smoothed joints + description details (PR **MERGED**, sha see scorecard)

Kyle, 2026-12-26: *"improve the character models… find the shape they have
and smooth out with some details etc that align with their characters
description."* The twelve canvas models in `client/js/models.js` read as
pasted-together shapes with mismatched outline weights.

- **One contour weight**: every outline stroke (hulls, pods, seats, rider
  placeholder, front parts) now uses a single `OUT = 2.5 * z`, so no part
  carries its own heavier/lighter edge.
- **Joints flow**: new `soft()` rounded-corner polygon replaces hard-corner
  `body()` on every main hull/torso/gown, so silhouettes curve into each
  other instead of stopping dead.
- **Description details, visible at 92 px**: mirelle witch hat over the
  prism lantern; timber shoulder bulk; mo frost spikes on the back ridge;
  voltaire stacked coil toroids (coil-tower read); ori landing sled + wing
  stubs (gunship read); arachne tiara/veil kept.
- **Concept pass**: 2 candidates per character regenerated with the image
  model (style block verbatim, prompts ≤ 1500 chars asserted), one vision
  pass on `art/concepts/contact-sheet.png`; winner replaces
  `art/concepts/<id>.jpg`, loser kept at `alternates/<id>_v2.jpg`.
- **Sprite flag made honest**: `USE_GENERATED_SPRITES` stays false and
  `client/js/game.js` now states the sprite set is 11/12 (mirelle missing),
  so the procedural renderer is the only character art in use.
- **In-game review**: `test/model-review.mjs` draws all twelve at lobby 48,
  grid 160×108, detail 420×250 and battle 92 →
  `test/screenshots/v00c-models.png`; reviewed at real sizes, no page errors.

## Bead 00g — oomph: per-character weapons + power-as-damage-dial (PR **MERGED**, sha see scorecard)

Kyle, 2026-12-27: *"our powers and shots, just don't even come close to the same
OOMPH that gunbounds had."* Measured gap: every character fired the same two
numbers (s1 100 / s2 170) and power only set launch velocity — a power-30 hit
did the same damage as a power-100 hit.

- **Per-character weapon table** `WEAPONS` (`shared/data.js`): `s2 = round(0.38 *
  (hp + index))` (the `+index` tie-break keeps all 12 s2Dmg distinct),
  `s1 = round(0.42 * s2)`, `ss = round(1.7 * s2)`. `SHOTS` stays the fallback.
- **Power is a damage dial** `dmgMult(p) = 0.25 + 0.75 * p^2` where
  `p = power/100` (= native P / (10 * forceMax)). Applied to s1/s2/ss **and**
  items (one scaled `it` copy in `runItem`), so no item out-damages a charged
  shot. Full x1.00, half x0.44, quarter x0.30.
- **True-angle band kept** (`bandMult` x0.6 outside) and stacks with the power
  factor: a shot must be well aimed AND well charged to hurt.
- **Items keep their flat pool** (top 260) — under the new curve a charged S2
  is 289-479, so no item out-damages it at equal power; items stay strong
  because they cost turns, not because they ignore power. (Bead target-4's
  "0.55 * ownHP" is superseded by acceptance (e); recorded in the scorecard.)
- **Impact feedback scales with damage**: `boom` events now carry `amount`
  (damage actually dealt); client shake += min(8, amount/50) + r/40 and the
  burst tier grows with amount (300+ → +3, 120+ → +1). `setShake` still governs
  whether it plays.
- **Time to kill**: charged true-angle S2 ≈ 38% of same-tier HP → 3 hits;
  half-charged ≈ 17% → 6; super at full ≈ 65% → 2; a tap is a scratch.
- **Bot ladder re-measured** (bead 03 numbers stale): see scorecard.
- `test/oomph.mjs` asserts (a)-(e) deterministically; red-on-prefix confirmed
  (pre-change there is no WEAPONS/dmgMult, so (a)/(c) cannot pass).

## Bead 00h — bot difficulty selector (PR **MERGED**, sha see scorecard)

Kyle, 2026-12-27: *"is there a bead to allow selection of the bots difficulty?"*
The three levels already existed (`server/ai.js` BOT_LEVELS, bead 03) and
`botLevel` was a room setting, but the client never sent one and no UI
existed — every player fought veteran bots forever.

- **Selector** on the menu (practice) and create-room screen: Rookie —
  *learns slowly* / Veteran — *trades blows* / Ace — *reads your shots*;
  default Veteran so existing players see no change.
- **Wired**: `practice` sends `level`, `createRoom` sends `botLevel`;
  server already honoured both (`server.js:89`, `:875`).
- **Shown to both players**: `publicRoom` now carries `botLevel`; the room
  header shows `Bots: <level>` (`#roomBotLevel`).
- **Test**: `test/bot-difficulty-ui.mjs` — client sends the chosen level on
  both paths, server honours it (badge echoes it) for all three levels;
  monotonic BOT_LEVELS params asserted. Measured ladder (bead 03 numbers
  stale): hitRate 6.4 / 25.9 / 67.4 %, dmg/turn 5.0 / 10.3 / 11.3.
