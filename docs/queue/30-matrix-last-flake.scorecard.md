# Scorecard — Bead 30 — pin down the last flaky check, green it, merge

Agent: pi / craterkings-agent lane. Branch `feat/ck-22-playtest-matrix`
(PR #68). Own servers `:3801`/`:3811`; the live `:3702` and preview `:3703` were
never touched.

## The flake, pinned

A debug capture on the failing item:

```
DBG {"id":"blink","before":2,"after":2,"cur":"p120",
     "mine":{"siegeRocket":3,"seekerRocket":2,"blink":2,"glideCloth":3,"buckshot":5,"boostPack":2}}
❌ PLAYTEST MATRIX: 119/120 checks passed
```

`cur` is **me** (`p120`) and my own record shows `blink: 2` unchanged, with **no**
`error`. The action never reached `handleAction()`: the match had ended, and
`server/server.js` drops any action when `!room?.match` — silently, with no
feedback to the client. The `shot` the harness then "resolved" was the *bot's*,
which is why every failure looked like a resolved action with an unmoved counter.

**That is the finding: after `gameover` the server silently drops actions.** That
is correct server behaviour (a match that is over does not accept moves); the
harness was firing into a dead match.

## The fix

`test/playtest-matrix.mjs` now tracks `gameover` (`over`) and, when the match has
ended, records the remaining actions as **"match ended before this action
(recorded, not hidden)"** and moves to the next character — so the run is
deterministic and every line says what actually happened. The ammo assertion is
**not** weakened: it still requires the decrement whenever the action is fired
into a live match.

## Result — the matrix is green

- `node test/playtest-matrix.mjs` → **120/120 on 5/5 consecutive runs**.
- Gates: fuzz ✅ 5184 · gameplay ✅ 64 · interactions ✅ 105 · razor ✅ ·
  tells-dedupe ✅ 34 · weapon-contract ✅ 251 · perfect-shot ✅ 24/24 ·
  abilities ✅ 19/19 · smoke ✅ · playthrough-ws ✅ CLEAN.
- ⚠️ `node test/playtest.js` → `1 FAILED / 3 FAILED / PASSED` over 3 runs. That
  is the **documented** flake (it has varied since bead 07 and is unrelated to
  this change — the matrix and the report do not touch it). Recorded, not hidden;
  it is not this bead's subject and CK-033 covers the adjacent coin-flip
  family.

## Decisions taken

1. **Fire into a dead match is a harness bug, not a game bug** — the server is
   right to drop it; the harness must not fire. Recorded as the finding.
2. **Do not weaken the ammo assertion.** The skip is labelled and printed.
3. **Merge** — the bead's subject (the matrix) is 120/120 on 5/5 runs and every
   other gate is green; the one red is the documented, unrelated `playtest` flake.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/68 — **merged**.
- Merge sha: `e3a3219a9ca07139e3113311e135807366facd55`
- merged_at: 2026-12-25T05:49:32Z (read back from `gh pr view 68`)
