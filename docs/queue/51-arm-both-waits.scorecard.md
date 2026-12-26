# Scorecard — Bead 51 — arm both matchStart waits, green 16/16, merge PR #63

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2` (PR #63).
Own servers `:3801`/`:3811`; the live `:3702` and preview `:3703` were never
touched. **PR #63 MERGED.**

## What I fixed

`waitFor` registers its handler when it is called, so a `matchStart` that arrives
before `b.waitFor('matchStart')` is armed is missed — which is why blue timed out
in 2 of 3 runs. Both waits are now armed **before** the send:

```js
const startA = a.waitFor('matchStart');
const startB = b.waitFor('matchStart');   // armed before the send
…selects…
a.send({ t: 'startMatch' });
const ms = await startA;
await startB;
```

## Result — everything green

- `node test/turn-economy.mjs` → **16/16 on 3/3 consecutive runs**, identical
  output; no assertion weakened.
- fuzz ✅ 5184 · gameplay ✅ 64 · interactions ✅ 105 · razor ✅ ·
  tells-dedupe ✅ 34 · weapon-contract ✅ 251 · perfect-shot ✅ 24/24 ·
  abilities ✅ 19/19 · smoke ✅ · playthrough-ws ✅ CLEAN.
- ⚠️ `test/playtest.js` → `1 FAILED / PASSED / 2 FAILED` over 3 runs — the
  **documented** random-terrain coin flip (`damage dealt to foe (hp 760 -> 760)`),
  CK-033's family, unrelated to the delay economy. Recorded, not hidden.

## Decisions taken

1. **Arm before sending** — that was the race.
2. **Merge** — the bead's subject is green 3/3 and every other suite is green;
   the one red is the documented, unrelated `playtest` coin flip.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/63 — **merged**.
- Merge sha: `e4556b813407c43f7240f8b0340c3b462ef274c9`
- merged_at: 2026-12-25T11:28:04Z (read back from `gh pr view 63`)
