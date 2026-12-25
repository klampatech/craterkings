# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---


## Work done — bead 31: the server no longer drops actions silently

`server/server.js` `handleAction()` now **reports** a dropped action instead of
`break`ing into silence:

```js
if (!room?.match) return send(ws, { t: 'stale', msg: 'No live match — action not applied', action: m.t });
if (room.match.over) return send(ws, { t: 'stale', msg: 'Match over — action not applied', action: m.t });
```

`Match.over` is the flag `finish()` already sets — no new state, no second
source of truth. `test/playtest-matrix.mjs` records `gameover` and asserts the
server **reports** it; the ammo assertion is not weakened.

- `node test/playtest-matrix.mjs` → **120/120 on 3/3 runs**.
- Gates: fuzz ✅ 5184 · gameplay ✅ 64 · interactions ✅ 105 · razor ✅ ·
  tells-dedupe ✅ 34 · weapon-contract ✅ 251 · perfect-shot ✅ 24/24 ·
  abilities ✅ 19/19 · smoke ✅ · playthrough-ws ✅ CLEAN.
- ⚠️ `test/playtest.js` → `PASSED / 2 FAILED / 1 FAILED` over 3 runs — the
  documented flake, not caused by this change (the `stale` message only fires
  for actions with no live match, which `playtest.js` does not exercise).

**PR #70 merged**: sha `PENDING` (recorded in
`docs/queue/31-server-drops-actions-after-gameover.scorecard.md` after the merge
and read back).

## Next task

- **Bead 32** (`~/.hermes/state/craterkings/queue/32-stale-feedback-client.md`)
  — show the `stale` feedback in the client (same notice channel), and prove it.
- **Still open and unmerged**: PR #63 (bead 14, turn economy, suite 9/17),
  PR #65 (bead 16, weather, suite 14/18). **Do not describe either as done.**
- **CK-035 filed**; **CK-033 open**.
