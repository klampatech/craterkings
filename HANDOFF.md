# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done

**CK-015 — the razor super shot could hang the server (P0).**

- Found while verifying CK-006 (free facing, merged as PR #9). Kestrel's Razor
  Return doubles its own blast radius every simulation step once the
  projectile is 4 s old; over a 360-step flight the radius reached
  `120 × 2^120 ≈ 1.6e38`. `explode()` hands that to `carveCircle()`, a nested
  cell loop over the radius, which then never ends. The server pinned its
  event loop at 100% CPU, could not answer SIGINT (only SIGKILL), and the whole
  match stalled — every client then reported the server unreachable.
- Fixed in `shared/sim.js`:
  - `RAZOR_MAX_RADIUS = 480` — the razor still grows, it just stops at 4× its
    starting radius.
  - `MAX_CARVE_CELLS = 80` — a hard ceiling on any single terrain carve, so a
    non-finite radius can never reach the loop.
- Also closed the last four `ch.aimDir` paths that CK-006 missed: the
  `hitscan()` ray origin, the `undermine` burrow direction, and the
  `killSatBeam` / `thorsReckoning` strike positions. They used the character
  constant while the angle used the player's — the ray started 26 px on the
  wrong side of the player while travelling the right way.
- New test `test/razor-blast.mjs` (+ `test/razor-blast/child.mjs`). The
  dangerous work runs in a **child process with a timeout**, because on
  unpatched code it never returns — so the bug shows up as a failed assertion
  instead of a hung test run.
- New board ticket `CK-015` in `docs/BACKLOG.md`.

**Earlier in the session (merged already):**

- PR #9 — CK-006 free facing: the shot follows the player, not the character;
  a `{t:'face'}` action that costs no stamina and no turn; movement no longer
  changes your facing. This fixed a P0 where the blue-side player was
  **physically unable to damage** the red-side player (176 turns, 356 shots,
  0 damage, `winner=undefined`).
- PR #6 — the e2e aim helper (merged).

## Verification

```
node test/razor-blast.mjs    ✅ 4 checks  (fails on main — the child is killed by its timeout)
node test/fuzz.js            ✅ 5184 checks
node test/gameplay-tests.js  ✅ 64 checks
node test/interactions.js    ✅ 105 checks
node test/smoke.js           ✅ passed, zero page errors
node test/facing.mjs         ✅ (CK-006, already merged)
node test/playthrough-ws.js  ✅ clean
node test/playtest.js        ⚠ 1 flake — "siegeRocket ammo decremented" — also on main
node test/e2e.js             ⚠ TEST 1 and TEST 2 are flaky on main too — see below
```

**`test/e2e.js` is flaky on `origin/main` as well**, so neither e2e failure is a
regression from this work. Measured on `origin/main` @ `f885a24`, same commit,
back to back: one run reached `GAME OVER: winner=red shots=27`, the next timed
out waiting for `gameover`. The world, the bot's character and the terrain are
all random, so the practice match sometimes does not settle inside the test's
240 s window. `AGENTS.md`'s known-broken table has been corrected to say so —
it previously claimed TEST 1 would fail *every* time and that a red run after
PR #4 was a new regression, which was wrong.

What the e2e does prove, run for run, is the CK-006 fix — the blue bot's
damage on the same test:

```
origin/main      GAME OVER: winner=red shots=27   the blue bot dealt 0 damage
CK-006 branch    GAME OVER: winner=red shots=37   the blue bot dealt 191 damage
```

On `main` the bot physically could not hit the human; after the fix it can.

## Next task

- **CK-001** — the title screen's start button. Two things are wrong: on
  `main` the title and the lobby both use `id="btnStart"` so the lobby handler
  overwrites the title handler (clicking does nothing; Enter works), and the
  global `button:hover` clobbers `.title-press`'s centring transform so the
  button jumps ~161 px right on hover and its right third dead-clicks. The
  acceptance tests are already committed and **fail today**:
  `test/ui-title.mjs`, `test/ui-ids.mjs`.
- Then **CK-007** (full keyboard control) and **CK-008** (the ideal-power
  landing marker) — the playtest report's #2 and #4.
- Open: the `test/tmp/*.mjs` scratch probes that came in with PR #7 still
  compute the muzzle origin from `ch.aimDir`; they should use `pl.aimDir` now
  that the shot follows the player. They are debug scripts, not part of any
  suite, so they are not failing anything — but they will aim wrong.
