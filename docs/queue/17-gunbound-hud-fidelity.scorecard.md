# Scorecard — Bead 17 — the GunBound HUD: roster fidelity + a power meter you can read

Agent: pi / craterkings-agent lane. Branch `feat/ck-17-hud` (off `origin/main`
@ `cbec0fa`). Own server `:3811`; the live `:3702` and preview `:3703` were never
touched. Client-only change — no server or sim edits.

## Decisions taken

1. **The meter RAMP AND HOLDS: full charge in 3 s, no oscillation.** The
   original has no ping-pong (§3.1/§3.3) and the previous-power slit only means
   something if the value can be read and held. `CHARGE_SECONDS = 3`
   (`100 / CHARGE_SECONDS` units/s ≈ 33.3/s); the `chargeDir` flips at 0/100 are
   deleted, so the bar reaches 100 and stays.
   **Conflict with an accepted spec, recorded:** `docs/specs/controls-and-aiming.md`
   §3.2 (CK-008) keeps the moving meter at 62 units/s. Kyle's own words in that
   spec are that *"in match aiming makes little sense with the power meter. Very
   hard to gauge as it fills very fast."* A 3 s ramp-and-hold is slower to read
   (his complaint), makes "hold to full" a real strategy instead of impossible,
   and keeps the notch + slit affordances functional. §3.2a of the spec now
   records the decision and the conflict; the ideal-trajectory band and the live
   trajectory are unchanged.
2. **The roster: your row absolute, everyone else signed relative** (`[BINARY]`
   §4.3 — `%5d` for your row, `%+5d` for the rest). `signed(0)` prints `+0`,
   matching C's `%+d` on zero, so the list never shows a bare `0`.
3. **`this.char` is now a derived getter.** It was never assigned, so
   `CHARACTERS[this.char]` was undefined and the dial's legal arc and true band
   never drew (and `clampAimDeg()` received no character). Deriving it from the
   player record avoids a second copy that can drift.
4. **The notches and the zero-power floor are unchanged** — verified, not "fixed":
   the 0/25/50/75 ticks are still in the markup and `powerToSpeed(0)` returns
   141.7 px/s (never zero).
5. **Sudden Death / time-spent** untouched — the time-spent term already exists
   (`finishAction()` adds `Math.round(10 * timeSpent)`); the doc's §7 row is wrong.

## Acceptance

- [x] The roster shows your own row **absolute** and every other row **signed
      relative**, consistent with each other.
      - Evidence: `node test/hud-fidelity.mjs` → `✓ your own row prints an
        ABSOLUTE delay (27)`, `✓ every other row prints a SIGNED relative value
        (+1)`, `✓ the numbers are consistent — each relative value is a signed
        integer offset from your 27`.
- [x] The power meter **ramps to full in ~3 s and holds** — it does not reverse —
      and the previous-power marker shows where the last shot stopped.
      - Evidence: `✓ the meter reached full (100)`, `✓ the meter NEVER reverses —
        it holds at the top (samples: 10 → 20 → 31 → 41 → 51 → 61 → 71 → 81 → 91
        → 100 → 100 → 100)`, `✓ a full charge takes 3 s (CHARGE_SECONDS = 3)`,
        `✓ the previous-power slit shows where the last shot stopped`.
- [x] The 25/50/75 notches are still drawn and the zero-power floor holds.
      - Evidence: `✓ the 0/25/50/75 notches are still drawn (0/1/2/3/4…)`,
        `✓ the zero-power floor holds: powerToSpeed(0) = 141.7 px/s — never zero`.
- [x] The angle readout is an **integer degree** and equals the fired angle.
      - Evidence: `✓ the readout is an integer degree (40°)`; `fireShot()` sends
        `angle: this.aimAngle` derived from that integer.
- [x] The dial shows the legal arc and the true band for the selected weapon and
      character.
      - Evidence: `✓ the legal arc is drawn for the selected weapon
        (M108.3 75.1L108.0 …)`, `✓ the true band is drawn (M106.4 69.3L106.1 …)`.
        (An ITEM weapon legitimately has no band; the test selects Shot 1 first.)
- [x] `docs/specs/controls-and-aiming.md` §3.2a records the new behaviour, the
      CK-008 conflict and the decision.
- [x] `test/hud-fidelity.mjs` exists, covers all of the above, and **fails on
      `origin/main`**, with the real before/after recorded.
      - After: `✅ HUD FIDELITY: 13/13 checks passed`, **3/3 runs**.
      - Before (`origin/main` @ `cbec0fa`, changes stashed, own server on
        `:3811`): `❌ HUD FIDELITY: 6/12` —
        `✗ no row is marked as yours: [{"me":false,"v":"16"},{"me":false,"v":"741"}]`,
        `✗ other rows are not all signed: 16, 741`,
        `✗ the meter oscillated: 18 → 36 → 54 → 73 → 91 → 92 → 74 → 56 → 37 → 19
        → 1 → 16`, `✗ the legal arc is not drawn: ""`,
        `✗ the true band is not drawn: ""`.
- [x] `node test/fuzz.js` ✅ 5184 · `gameplay-tests` ✅ 64 · `interactions` ✅
      105 · `razor-blast` ✅ bounded · `tells-dedupe` ✅ 34.
- [x] `weapon-contract` ✅ 251 · `perfect-shot` ✅ 24/24 · `smoke` ✅ no page errors.
- [x] `playtest` ✅ (known flake aside; rerun 3×): `ALL PLAYTEST CHECKS PASSED`,
      `ALL PLAYTEST CHECKS PASSED`, `1 CHECK(S) FAILED` — the documented flake.
- [x] `playthrough-ws` ✅ CLEAN — 0 errors, 0 stalls.
- [x] `e2e` — TEST 1 ✅ 3/3 (`GAME OVER winner=red/blue/red`); TEST 2 ❌ 3/3
      `winner=undefined` at 697 actions — the documented action-cap flake (CK-033).
- [x] The branch is pushed, the PR opened with the bot identity, and **merged**;
      the sha is below.
- [x] `HANDOFF.md` updated · scorecard filled in and committed.
- [x] **Every doc claim about the merge is true when written** — the sha was read
      back after `merged=true`.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/66
- Merged: yes — `merged=true`, `merged_at=2026-12-25T01:50:04Z`
- Merge sha: `54aeafea58b01bce2c14f20341bf81e992ecda9f`
- Commit author: `evo-bot-app[bot]`

## Result

- Status: DONE, merged.
- Still open: **CK-033** (`e2e.js` TEST 2 / `facing.mjs` random-terrain coin
  flips), **bead 14** (PR #63, turn economy, suite 9/17) and **bead 16**
  (PR #65, weather, suite 14/18) — both recorded as mid-flight and unmerged.
- Next bead: 21 — improvement cycle 12.
