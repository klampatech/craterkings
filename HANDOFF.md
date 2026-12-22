# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done

**Merged the diverged working tree (CK-001 title screen, CK-007 keyboard control) onto
`origin/main` as the branch `feat/controls-keyboard`.**

The working tree had drifted from `origin/main` (which already carries the authoritative
CK-006 free-facing implementation and the CK-015 razor hang fix). Rather than copy the
stale working tree over the authoritative base, the merge keeps `origin/main` as the base
and layers only the genuinely unique, correct work on top:

- **CK-001 — title screen start button** (`client/style.css`, `client/js/main.js`,
  `client/index.html`):
  - `.title-press` now centres with the independent `translate` property (`translate:
    -50% 0`) instead of `transform: translateX(-50%)`. The global `button:hover` /
    `button:active` rules set `transform` (specificity 0-1-1 beats the component's
    0-1-0), so a transform-based centring was clobbered on hover: the button jumped right
    and its right third dead-clicked. `translate` and `transform` compose, and the global
    rules never touch `translate`. Added `.title-press:hover { transform: none }` (hover
    feedback is brightness only — the button must not move) and
    `.title-press:active { transform: translateY(3px) }` (press-down). The
    `@media (max-width: 1100px)` centring for `.menu-logo, .menu-card` moved to `translate`
    too, since `.menu-logo` carries the `bob` animation whose keyframes set `transform`.
  - `bgLayer()` in `client/js/main.js` now mints a unique SVG id per injected pattern/group
    (`ckpt1…`, `ckcf…`) via a `bgSeq` counter, instead of six screens sharing one
    `id="ckpt"`. SVG ids resolve document-wide to the FIRST definition, so every screen
    was rendering the first screen's pattern.
  - The start button is relabelled "Click or press any key to start".

- **CK-007 — full keyboard control** (`client/js/game.js`, `client/index.html`,
  `README.md`, `test/keyboard-play.mjs`):
  - The keydown handler now covers the whole keymap: **↑/↓ aim** (`adjustAim`, 0.5° fine /
    2° with Shift), **←/→ and A/D move**, **Q/E turn** (the `face` method sends
    `{ t: 'face', dir }` and no-ops if already facing that way), **1/2/3 weapons**,
    **4–9 loadout slots** (`selectLoadoutSlot`), **U/0 USE** (`useSelected`),
    **Tab cycles** (`cycleWeapon`), **? overlay** (`toggleControls`), **Esc leave**
    (`leaveMatch`, two-step off-turn). The INPUT guard was widened to also cover TEXTAREA.
  - A new `face` event case in `renderEvent` applies the server's facing instantly, without
    waiting for the state message.
  - The Settings → Controls panel and the README controls table now list the real keymap.
  - New acceptance test `test/keyboard-play.mjs`: a practice match played **only** through
    `page.keyboard`.

**Deliberately NOT taken from the working tree** (these were regressions against
`origin/main`): the working tree's `shared/sim.js` lacked the CK-015 razor hang fix
(`RAZOR_MAX_RADIUS`, `MAX_CARVE_CELLS`), and its `client/js/game.js` dropped the muzzle
offset in `updateAim` and deleted the facing indicator arrow. `origin/main`'s versions are
kept.

## Verification

```
node test/fuzz.js            ✅ 5184 checks
node test/interactions.js    ✅ 105 checks
node test/gameplay-tests.js  ✅ 64 checks
node test/turn-notify.mjs    ✅ turn notification addressed to the acting player only
node test/smoke.js           ✅ passed, zero page errors
node test/playtest.js        ✅ ALL PLAYTEST CHECKS PASSED
node test/ui-title.mjs       ✅ title screen OK
node test/ui-ids.mjs         ✅ no duplicate or missing element ids
node test/keyboard-play.mjs  ⚠ 19/20 — see below
```

`test/keyboard-play.mjs` passes 19 of 20 checks. The one failure — "the turn advances
after a keyboard-fired shot" — is **not** a gap in the controls. The test polls the
client-side `myTurn` flag, which only ever flips on a `yourTurn` message, and the server
sends `yourTurn` to the **actor** alone. A non-acting client's flag therefore goes stale,
so the check can never pass. That is the open **CK-002** turn-desync ticket
("It's my turn but I can't shoot"), not a controls bug.

## Next task

- **CK-002** — client/server turn desync. The client's belief about whose turn it is
  (`myTurn`) is only ever set to `true` by `onYourTurn` and is never cleared, so after the
  server auto-fires on the turn timer and advances, the client still shows "YOUR TURN" and
  lets the player charge and release into a "Not your turn" refusal. The fix is to make the
  turn ownership authoritative on the client (e.g. carry `currentPid` in the state message
  and derive `myTurn` from it) rather than relying on a one-way notification.
- Then **CK-008** — the ideal-power landing marker (the playtest report's #4).