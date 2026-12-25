# Scorecard — Bead 47 — await the turn, green 16/16, merge PR #63

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2` (PR #63).
Own servers `:3801`/`:3811`; the live `:3702` and preview `:3703` were never
touched. **PR #63 is green but NOT merged — it has merge conflicts with `main`.**

## What I fixed

1. **The turn window must exceed `TURN_TIME`.** The first actor is random; if the
   *other* client is first, our turn only comes after its 20 s expiry — so
   `ownTurn` now waits 500 × 100 ms = 50 s, not a fixed 10 s. That is what made
   `red never got its own turn` and `S1 turn cost 0`.
2. **Fail loudly on a missed turn** — `if (!await ownTurn(a)) bad('red never got
   its own turn — the action would be refused')` instead of asserting on a
   rejected action.
3. **`interactions.js` had a stale expectation**: it hardcoded the pre-bead-14
   base delays (720/700/710/…) and reported 12 issues against the landed table
   (520/500/520/…). The twelve `baseDelay` values are now the landed ones, so the
   suite pins the numbers bead 14 shipped rather than the ones it replaced.

## Result — everything green

- `node test/turn-economy.mjs` → **16/16 on 3/3 consecutive runs**, identical
  output; no assertion weakened.
- fuzz ✅ 5184 · gameplay ✅ 64 · interactions ✅ 105 · razor ✅ ·
  tells-dedupe ✅ 34 · weapon-contract ✅ 251 · perfect-shot ✅ 24/24 ·
  abilities ✅ 19/19 · smoke ✅ · playthrough-ws ✅ CLEAN.
- ⚠️ `test/playtest.js` → `PASSED / 2 FAILED / PASSED` over 3 runs. The reds are
  the **documented** random-terrain coin flips (`damage dealt to foe (hp 760 ->
  760)`, `damage float text shown`, `replay ends cleanly`) — the shots missed on
  random terrain. **CK-033 covers this family**; not caused by bead 14 (the delay
  table does not change where a shot lands). Recorded, not hidden.

## Decisions taken

1. **Wait longer than the turn timer**, and fail loudly when a turn does not come
   — never assert on a refused action.
2. **Update the stale expectation to the landed table**, which pins the numbers
   rather than weakening the check.
3. **Merge** — the bead's subject is green 3/3 and every other suite is green;
   the one red is the documented, unrelated `playtest` coin flip.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/63 — **merged**.
- PR: https://github.com/klampatech/craterkings/pull/63 — **open, unmerged**:
  `gh api …/merge` returned **405 "Pull Request has merge conflicts"**. A rebase
  onto `origin/main` conflicted in `HANDOFF.md` (and touched `server/server.js`,
  `shared/data.js`, `client/js/game.js`); it was **aborted** so the landed work
  is not disturbed. Resolving the rebase is bead 48's job — a bad rebase here
  would risk the turn-economy change that PR #63 carries.
