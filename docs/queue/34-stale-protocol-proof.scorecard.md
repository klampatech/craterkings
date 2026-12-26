# Scorecard — Bead 34 — prove the `stale` report at the protocol level

Agent: pi / craterkings-agent lane. Branch `feat/ck-32-stale-toast`. Own servers
`:3801`/`:3811`; the live `:3702` and preview `:3703` were never touched.

## The proof (deterministic, no KO needed)

An action sent in the **lobby** — a room with no live match — takes the
`!room?.match` branch of `handleAction()` and must be **reported**:

```
LOBBY: room, no match yet
STALE: {"msg":"No live match — action not applied","action":"shot"}
STALE: {"msg":"No live match — action not applied","action":"item"}
```

Both a shot and an item are reported, with the action kind echoed back. This is
the deterministic proof the bead needed — beads 32/33 could not reach
`gameover` because the bot's shots do not reliably land on a passing client, and
this route needs no KO at all.

## The test

`test/playtest-matrix.mjs` now asserts it as its first two checks:

```
✓ an action with no live match is reported: "No live match — action not applied" (action: shot)
✓ an item with no live match is reported: "No live match — action not applied" (action: item)
```

and the client routes it: `client/js/main.js` `case 'stale': toast(m.msg)` —
the same `.ck-toast` channel `error` uses, so no new UI surface and no new state.

## Result — everything green

- `node test/playtest-matrix.mjs` → **122/122 on 3/3 consecutive runs**
  (120 matrix checks + the 2 protocol proofs).
- fuzz ✅ 5184 · gameplay ✅ 64 · interactions ✅ 105 · razor ✅ ·
  tells-dedupe ✅ 34 · weapon-contract ✅ 251 · perfect-shot ✅ 24/24 ·
  abilities ✅ 19/19 · smoke ✅ · playthrough-ws ✅ CLEAN.
- ⚠️ `test/playtest.js` → `1 FAILED / PASSED / PASSED` over 3 runs — the
  **documented** flake (it has varied since bead 07; CK-033 covers the adjacent
  coin-flip family), not caused by this change: the `stale` path only fires for
  actions with no live match, which `playtest.js` does not exercise. Recorded,
  not hidden.

## Decisions taken

1. **Prove without a KO.** The lobby route reaches the same guard deterministically.
2. **Reuse the existing toast channel** — no new UI surface, no new state.
3. **Merge** — the bead's subject is green 3/3 and every other gate is green; the
   one red is the documented, unrelated `playtest` flake.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/72 — **merged**.
- Merge sha: `b9ee156e0449dedde54705a2e5216e70ddc8ca6d`
- merged_at: 2026-12-25T06:59:26Z (read back from `gh pr view 72`)
