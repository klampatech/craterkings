# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done

**Skill-based aiming rework (branch `feat/skill-aiming`, PR against `main`).**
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

- **CK-002 turn desync fix** (prerequisite — without it none of the above could be
  verified, and real players hit it on the opening turn): `applyState()` now derives
  `myTurn` from the authoritative `currentPid` in every state message, instead of
  relying solely on the one-way `yourTurn` notification. The server sends the first
  actor's `yourTurn` from inside the `Match` constructor — *before* the `matchStart`
  packet — so a notification-only flag was always `false` on the opening turn
  ("It's my turn but I can't shoot"). `test/keyboard-play.mjs`'s previously-failing
  20th check ("the turn advances after a keyboard-fired shot") now passes.
- **Tests updated, not weakened**: `test/keyboard-play.mjs`'s Q/E section assumed the
  movement section left the machine facing right; with facing-follows-movement that
  assumption is invalid, so the test now forces a known facing (press E) before
  checking the Q transition. Same assertions, deterministic precondition.
- **Docs**: `docs/BACKLOG.md` CK-008 re-labelled "🔁 Redefined" with a note that the
  landing-marker design is superseded by the skill-based indicator; `README.md`
  controls table updated (stub, last-shot mark, tap mode, A/D turn).

## Verification

All against a worktree server on `:3802` (`PORT=3802 npm start`, `CK_URL=…`):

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
untouched `main` checkout) — the documented flake, not a regression from this branch.
Per `AGENTS.md`, a single red run of that suite is not read as a regression.

A scratch puppeteer probe (`test/tmp/aiming-probe.mjs`, gitignored) additionally
verified in a live match: charge rate ~60/s, release fires (hold), second tap fires
(tap), key/mouse release never fires in tap mode, A/D send `face`+`move` and flip
`aimDir`, the last-shot mark tracks `lastPower`, and the settings toggle persists
`chargeTap` through the real Settings UI.

## Next task

- **CK-002 residual**: `myTurn` is now state-derived, but the client still never
  *clears* `moveUsed`/point-target state on turn change except via `yourTurn`. With
  the desync fixed this is minor, but a cleanup pass over turn-transition state
  (single owner for turn bookkeeping) would be the next hardening step.
- Then **CK-009** (abilities) — the last unstarted Wave 1/2 ticket.