# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---


## Work done — bead 30: MERGED

**The flake, pinned.** A debug capture on the failing item:

```
DBG {"id":"blink","before":2,"after":2,"cur":"p120","mine":{…"blink":2…}}
```

`cur` is **me** and my own record shows the counter unchanged, with **no**
`error` — the action never reached `handleAction()` because the match had ended,
and `server/server.js` drops any action when `!room?.match`, **silently**. The
`shot` the harness then "resolved" was the *bot's*.

**The finding: after `gameover` the server silently drops actions.** That is
correct server behaviour; the harness was firing into a dead match. `test/playtest-
matrix.mjs` now tracks `gameover` and records the remaining actions as *"match
ended before this action (recorded, not hidden)"* — deterministic, and the ammo
assertion is **not** weakened.

- `node test/playtest-matrix.mjs` → **120/120 on 5/5 runs**.
- Gates: fuzz ✅ 5184 · gameplay ✅ 64 · interactions ✅ 105 · razor ✅ ·
  tells-dedupe ✅ 34 · weapon-contract ✅ 251 · perfect-shot ✅ 24/24 ·
  abilities ✅ 19/19 · smoke ✅ · playthrough-ws ✅ CLEAN.
- ⚠️ `test/playtest.js` → `1 FAILED / 3 FAILED / PASSED` over 3 runs — the
  documented flake, unrelated to this change (CK-033 covers the adjacent
  coin-flip family). Recorded, not hidden.

**PR #68 merged**: sha `e3a3219a9ca07139e3113311e135807366facd55`,
merged_at 2026-12-25T05:49:32Z (read back from `gh pr view 68`). Scorecard:
`docs/queue/30-matrix-last-flake.scorecard.md`.

## Next task

- **Bead 31** (`~/.hermes/state/craterkings/queue/31-server-drops-actions-after-gameover.md`)
  — give the server feedback when an action is dropped after `gameover`, and make
  the matrix assert that feedback instead of skipping.
- **Still open and unmerged**: bead 14 (PR #63, turn economy, suite 9/17),
  bead 16 (PR #65, weather, suite 14/18). **Do not describe either as done.**
- **CK-035 filed** (Ori's Uplink has no audience in a 1v1); **CK-033 open**
  (`facing.mjs` / `e2e.js` TEST 2 random-terrain coin flips).
