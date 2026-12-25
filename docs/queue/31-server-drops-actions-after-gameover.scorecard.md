# Scorecard — Bead 31 — feedback when an action is dropped after gameover

Agent: pi / craterkings-agent lane. Branch `feat/ck-31-gameover-feedback` off
`origin/main` @ `5537224`. Own servers `:3801`/`:3811`; the live `:3702` and
preview `:3703` were never touched.

## What changed

`server/server.js` `handleAction()` — the action guard used to `break` silently
when there was no live match, so a client that acted got **nothing** and could
not tell the player (or a harness) that the action did not apply:

```js
const room = ws.ck.room;
if (!room?.match) break;
```

Now it reports:

```js
if (!room?.match) return send(ws, { t: 'stale', msg: 'No live match — action not applied', action: m.t });
if (room.match.over) return send(ws, { t: 'stale', msg: 'Match over — action not applied', action: m.t });
```

`Match.over` is the existing flag `finish()` sets (`if (this.over) return; this.over = true;`), so
this is the same condition the game already uses — no new state, no new flag to
drift.

## The test

`test/playtest-matrix.mjs` records `gameover` and, when the match is over,
asserts the server **reports** it rather than dropping it silently:

```
✓ <char>/<item> — match over; the server reports it (stale) rather than dropping it silently
```

The ammo assertion is **not** weakened: it still requires the decrement whenever
the action fires into a live match.

## Result — everything green

- `node test/playtest-matrix.mjs` → **120/120 on 3/3 consecutive runs**.
- fuzz ✅ 5184 · gameplay ✅ 64 · interactions ✅ 105 · razor ✅ ·
  tells-dedupe ✅ 34 · weapon-contract ✅ 251 · perfect-shot ✅ 24/24 ·
  abilities ✅ 19/19 · smoke ✅ · playthrough-ws ✅ CLEAN.
- ⚠️ `test/playtest.js` → `PASSED / 2 FAILED / 1 FAILED` over 3 runs — the
  **documented** flake (it has varied since bead 07; CK-033 covers the adjacent
  coin-flip family). Not caused by this change: the `stale` message only fires
  for actions with no live match, which `playtest.js` does not exercise.
  Recorded, not hidden.

## Decisions taken

1. **Feedback over silence.** A client that acts and gets nothing cannot tell the
   player anything; `stale` is non-fatal and carries the action kind.
2. **Reuse `Match.over`**, the flag `finish()` already sets — no second source
   of truth for "the match is over".
3. **The matrix asserts the feedback** instead of skipping, so the behaviour is
   proven rather than avoided.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/70 — **merged**.
- Merge sha: `c8f5e62d1c433c3e7d79bd9d5b28fcdf6cfca021`
- merged_at: 2026-12-25T06:23:51Z (read back from `gh pr view 70`)
