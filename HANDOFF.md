# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done

**Skill-based aiming rework** (branch `feat/skill-aiming`, PR #12, merged into `main`).
Kyle's direction: the shot indicator must NOT reveal where the shot lands — power is a
skill you dial in by feel, calibrated against your previous shot. Five changes, all
client-side:

- **Short shot indicator** (`client/js/game.js` `drawAim`): the full-trajectory preview
  and the landing dot are gone. In their place a fixed ~130 px stub of the arc is drawn
  from the muzzle — a 3 px ink line under a 2 px marching-ants light line (the design
  system's outlined-stroke rule, so it reads on pale skies too, per the old CK-008
  complaint). The stub still uses the shared `previewTrajectory()`, so what it shows is
  the true first instants of the real shot.
- **Last-shot mark on the power gauge**: `this.lastPower` is recorded on every
  `fireShot()`, and a dashed ink tick (`.pw-last` in `client/style.css`, `#powerLast`
  in `client/index.html`) marks that power on the gauge whenever it is visible (i.e.
  while charging). Every shot is now a calibration against the last one.
- **Slower meter**: charge rate 95 → 60 units/s (0 → 100 in ~1.7 s instead of ~1.05 s),
  matching the sweep target the old CK-008 spec asked for.
- **Charge-mode toggle** (Settings → Controls, "Tap-to-fire mode", persisted in
  `ck_settings` as `chargeTap`, exposed as `window.__ckChargeTap`):
  - **Hold** (default, unchanged): hold Space/mouse to charge, release to fire.
  - **Tap**: first tap starts the meter, second tap fires. Key/mouse *release* never
    fires in tap mode. The hint line and the fire button label switch wording
    accordingly.
- **A/D (and ←/→) now turn you toward the way you move**: `move(dir)` sends the free
  `face` action before the `move`, so you always fire the way you face. Q/E remain the
  explicit turn keys.

**CK-002 turn desync fix** (prerequisite for the above — without it none of the aiming
changes could be verified, and real players hit it on the opening turn): `applyState()`
now derives `myTurn` from the authoritative `currentPid` in every state message, instead
of relying solely on the one-way `yourTurn` notification. The server sends the first
actor's `yourTurn` from inside the `Match` constructor — *before* the `matchStart`
packet — so a notification-only flag was always `false` on the opening turn
("It's my turn but I can't shoot").

**Tests updated, not weakened**: `test/keyboard-play.mjs`'s Q/E section assumed the
movement section left the machine facing right; with facing-follows-movement that
assumption is invalid, so the test now forces a known facing (press E) before
checking the Q transition. Same assertions, deterministic precondition.

**Docs**: `docs/BACKLOG.md` CK-008 re-labelled "🔁 Redefined" with a note that the
landing-marker design is superseded by the skill-based indicator; `README.md`
controls table updated (stub, last-shot mark, tap mode, A/D turn).

---

**Placeholder-art mode: the generated sprite images are disabled and every character is
drawn by the procedural renderer** (branch `chore/placeholder-art`, PR #13, one flag in
`client/js/game.js`).

### Why

Kyle is replacing the generated character art, and in the meantime the current sprite set
is actively wrong: the renderer assumes every sprite "faces right" and only mirrors when
the player faces left, but the generated batch doesn't honor that — Trix, Marlo, Mo,
Kestrel and Voltaire came back facing **left**, and the rest came back front-on. The
result: when a left-facing sprite is shown facing right, the character art and
the facing arrow disagree.

### The change

`USE_GENERATED_SPRITES = false` (a clearly-commented constant at the top of
`client/js/game.js`):

- the sprite URLs are no longer added to the preload list, and
- the draw path skips `loadedImage(ASSET.sprite(...))` and falls through to the existing
  `drawCharacterBody()` procedural renderer, which draws each character from its `shape`
  + palette and **honours facing** (it draws in the `face` direction rather than
  assuming a fixed orientation).

The files on disk (`client/assets/gen/sprites/*.png`) are untouched — nothing was
deleted. Flipping the flag back to `true` restores the generated sprites the moment the
replacement art lands (the manifest-driven fallback does the rest).

### Scope

In-match renderer only. The character-select and loadout screens use the `portraits/`
and `cards/` assets, which are a separate set and were not touched. The turn-order
panel, nameplates, HP bars, facing arrows and the weapon bar are unchanged.

## Verification

Aiming rework, against a worktree server on `:3802` (`PORT=3802 npm start`,
`CK_URL=…`):

```
node test/fuzz.js            ✅ 5184 checks
node test/interactions.js    ✅ 105 checks
node test/gameplay-tests.js  ✅ 64 checks
node test/turn-notify.mjs    ✅ actor-only turn notification
node test/smoke.js           ✅ passed, zero page errors
node test/playtest.js        ✅ ALL PLAYTEST CHECKS PASSED
node test/keyboard-play.mjs  ✅ 25/25 (the previously-failing turn-advance check passes)
node test/ui-ids.mjs         ✅ no duplicate or missing ids (new: #powerLast, #setChargeTap)
node test/ui-title.mjs       ✅ title screen OK
node test/e2e.js (baseline)  TEST 1 ✅, TEST 2 ❌ "winner=undefined" at the 697-action cap
```

The `e2e.js` TEST 2 failure was reproduced **identically on the baseline** (`:3702`,
untouched `main` checkout) — the documented flake, not a regression. Per `AGENTS.md`,
a single red run of that suite is not read as a regression.

Placeholder-art mode: all of the above against the merged tree (worktree on `:3803`),
plus:

```
node --check client/js/game.js   ✅
node test/screenshots.mjs       ✅ regenerated; visually confirmed both fighters render
                                  as procedural stand-ins with correct facing
```

## Next task

- **Replace the generated character art.** When the new sprite set lands, flip
  `USE_GENERATED_SPRITES` back to `true` and re-run `test/screenshots.mjs` to confirm
  every character's facing matches the facing arrow. If the new art has per-character
  orientation quirks, a `baseFacing` field in `shared/data.js` (and mirror logic of
  `if (face !== ch.baseFacing)`) is the permanent fix — the art should honor the
  "faces right" convention, but the renderer shouldn't have to assume it blindly.
- **CK-002 residual**: `myTurn` is now state-derived, but the client still never
  *clears* `moveUsed`/point-target state on turn change except via `yourTurn`. With
  the desync fixed this is minor, but a cleanup pass over turn-transition state
  (single owner for turn bookkeeping) would be the next hardening step.
- Then **CK-009** (abilities) — the last unstarted Wave 1/2 ticket.