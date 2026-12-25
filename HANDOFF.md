# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---


## Work done — bead 24 (MID-FLIGHT): PR #68 open, UNMERGED

- **Deterministic room:** `createRoom {size:1, lives:99, botLevel:'veteran',
  world:'cinder'}` + one pinned `addBot {char:'marlo'}` + `select` with exactly
  six valid non-ultimate items (99 lives means a KO only respawns, so all nine
  actions per character get their turn).
- **Two turn races fixed:** `yourTurn` can arrive before `nextTurn()` is armed
  (buffered via `pendingTurn`), and a `yourTurn` buffered for the *previous*
  character must not be consumed by the next character's first action.
- **`docs/playtest-report.md` written** — twelve sections with verdicts, and one
  ticket filed: **CK-035** (Ori's Uplink has no one to mark in a 1v1),
  deliberately not fixed (it is a design decision).
- **Not green:** `test/playtest-matrix.mjs` is **120/120 in 2 of 3 runs,
  119/120 in 1**. The single flake is an item whose ammo never decrements within
  the bounded retry, with no `error` and a resolved event stream. A bounded poll
  was added and did not remove it, so it is a race in *which* broadcast the
  loadout comes from — not fixed in this window. **Not merged**: the guard
  requires every suite to have actually passed.

Other gates on this tree: fuzz ✅ 5184 · gameplay ✅ 64 · interactions ✅ 105 ·
razor ✅ · tells-dedupe ✅ 34 · weapon-contract ✅ 251 · perfect-shot ✅ 24/24 ·
abilities ✅ 19/19 · smoke ✅ · playthrough-ws ✅ CLEAN ·
playtest ⚠️ `1 FAILED / PASS / 1 FAILED` over 3 runs (documented flake).

Beads 14 (PR #63), 16 (PR #65) and 22/23/24 (PR #68) are open and unmerged,
recorded as mid-flight. **Do not describe any of them as done.**

## Next task

- **Bead 25** (`~/.hermes/state/craterkings/queue/25-playtest-matrix-green.md`)
  — read the ammo off the `state` the server sends *after* the action (not a
  poll), reach 120/120 on 3/3 runs, then merge PR #68.
- **Open and unmerged**: bead 14 (PR #63, 9/17), bead 16 (PR #65, 14/18),
  beads 22–24 (PR #68, matrix 119–120/120).
- **CK-035 filed** (Ori's Uplink has no audience in a 1v1). **CK-033 open**
  (`facing.mjs` / `e2e.js` TEST 2 random-terrain coin flips).
