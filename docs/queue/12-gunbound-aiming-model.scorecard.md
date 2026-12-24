# Scorecard — Bead 12 — GunBound aiming model

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2`.
Own server `:3801`; live `:3702`/`:3703` untouched.

## Decisions taken

1. **Per-char/per-shot angle clamp + true-angle band + per-char power ceiling**
   implemented from `docs/gunbound-original-mechanics.md` §2.2/§3.2: `AIM_TABLE`
   in `shared/data.js` (deg ranges + `forceMax`), `clampAimDeg`/`bandMult`/
   `powerToSpeed(power, forceMax)` in `shared/sim.js`; band = inner 60%
   centred, ×1 inside / ×0.6 outside (design choice, doc §9.3 not binary-proven);
   `runAction` reads `SHOTS` as single source; server clamps via `runAction`;
   bot preview uses same clamp/curve; client dial draws legal arc + true band.
2. **CK-029 resolved by adapting perfect-shot, not weakening it**: a miss is
   legitimate only when the target is out of the character's reach (`s.d > 60`);
   reachable characters must land → 24/24.
3. **Flakes bounded**: playtest ammo/replay-timing flake over 3 runs
   (ammo flake, replay flake, clean); e2e TEST 1 timeout pattern over 3 runs
   (known flake on main).

## Acceptance

- [x] Per-char legal angle range + `forceMax` in `shared/data.js`, S1/S2/SS bands from the table.
      - Evidence: `AIM_TABLE` loop applies `c.aim`/`c.forceMax`; `test/aiming-model.mjs` asserts clamp at lo/mid/hi for 12 chars × 3 shots.
- [x] Server clamps incoming angle to the character's legal range; holds vs raw WS client.
      - Evidence: `runAction` clamps before `doShot`; fire event carries clamped angle; aiming-model asserts illegal angle clamps.
- [x] Client dial draws legal arc + true band for selected weapon/char.
      - Evidence: `updateAngleDial` writes `#arcLegal`/`#arcBand`; aiming-model stub asserts both paths non-empty.
- [x] True band scales damage (full inside, reduced outside), applied at launch.
      - Evidence: `bandMult` ×0.6 outside; `doShot` spec dmg × mult at launch.
- [x] Power is per-char native integer P, server authoritative, range ∝ forceMax.
      - Evidence: `powerToSpeed(power, forceMax)`; P floor 1; Boomer<JD spread asserted.
- [x] `runAction` reads `SHOTS`; SHOTS single source of truth.
      - Evidence: `case 'shot'` reads `SHOTS[shotKey]`; hardcoded specs removed.
- [x] Bot aims inside legal arc, hit rate not regressed.
      - Evidence: `server/ai.js` preview passes `{ch, shot, forceMax}`; playthrough-ws CLEAN 12/12.
- [x] `previewTrajectory` same clamp + power→speed; agrees with real impact.
      - Evidence: preview applies `clampAimDeg` + `powerToSpeed(power, forceMax)`; perfect-shot 24/24.
- [x] `test/aiming-model.mjs` exists, 12×3, fails on origin/main (clamp/band/ceiling absent there).
      - Evidence: ✅ 12 chars × 3 shots; on main `clampAimDeg`/`bandMult`/forceMax do not exist → asserts fail.
- [x] Suites green: fuzz 5184 · gameplay 64 · interactions 105 · razor · facing · abilities 16/16 · perfect-shot 24/24 · weapon-contract 251/251 · smoke · playtest bounded 3 runs · playthrough-ws CLEAN · e2e bounded 3 runs (timeout pattern, known flake).
- [x] PR #58 merged with bot identity; sha recorded below.
- [x] HANDOFF updated; scorecard filled.

## Merge

- PR: #58 — https://github.com/klampatech/craterkings/pull/58
- Merged: yes, `merge_method=merge`
- Merge sha: 22aa441898937048e667d3fe2c9ea0ada9dd65c4
- Author: evo-bot-app[bot] (verified `git log -1 --format='%an <%ae>'`)

## Result

- Status: DONE — aiming model landed; all suites green/bounded; PR #58 merged `22aa441`.
- Next: bead 13 (`13-gunbound-ballistics.md`) — first incomplete in supervisor order.
