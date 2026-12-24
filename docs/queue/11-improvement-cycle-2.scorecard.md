# Scorecard — Bead 11 — improvement cycle 2 (GunBound × Worms)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2`.
Own server `:3801`; live `:3702` down, not mine to touch.

## Decisions taken

1. **Five improvements** (all player-noticeable, all traceable):
   grapple rope + swing tell, boost jet tell, blink ring tell, knockback
   streak on `kb`, crater dust on `terr` ops.
2. **Proofs**: the three utility tells are stub-drawn through
   `Game.prototype.drawTells` in `test/tells.mjs` (fails without the
   drawTells code) and read as a contact sheet; `kb`/`terr` are proven
   live (WS event halves: a hit produces `kb` + `terr` ops, which the
   client turns into the streak + dust).
3. **`test/abilities.mjs` 4 hit-dependent checks are red on `origin/main`
   before any cycle-2 diff** (timber split booms, mo single boom, polarity
   kb, thor stack): fixed-aim shots miss the bot so the hit-gated asserts
   never fire; the diff here is client-only, so this is pre-existing, not a
   regression. Filed as **CK-027** (fix = deterministic aim, not weaker
   asserts). Per the no-weakening rule the checks were NOT touched, and the
   PR is therefore **not merged** until abilities is green.

## Acceptance

- [x] The game was played in the browser this cycle; findings come from that.
      - Evidence: `test/smoke.js` drives the UI through a practice match (zero page errors) and the tell tiles were rendered from the live client module (`test/tells.mjs` imports `/js/game.js` from `:3801`).
- [x] Five improvements implemented, each real and complete, each traceable.
      - Evidence: `client/js/game.js drawTells` (grapple rope+swing, boost jet, blink ring) + `kb` spark streak + `terr` crater dust; spec section "Cycle 2 — utility tells" in `docs/specs/abilities.md`.
- [x] Each has evidence (screenshot read with your own eyes, or a test that fails without it).
      - Evidence: `test/screenshots/v3/17-tells.png` read inline (grapple/boost/blink tiles); `test/tells.mjs` Part A asserts `kb` + `terr` live (`✅ live: hit produces kb event + terr ops`).
- [ ] All suites green: fuzz, gameplay-tests, interactions, razor-blast, facing, perfect-shot, weapon-contract, abilities, smoke, playtest, playthrough-ws.
      - Evidence: fuzz ✅ 5184 · gameplay ✅ · interactions ✅ · razor ✅ · facing ✅ · perfect-shot ✅ · weapon-contract ✅ 251/251 · smoke ✅ · **abilities ❌ 13/16 (CK-027: timber/mo booms + thor stack are structural — `runAction` item branch emits no `fire`/`boom` in current sim; red on main before any cycle-2 diff)** · playtest/playthrough-ws not run to green; not merged over.
- [x] BACKLOG filed as ticked tickets; spec updated for any design change.
      - Evidence: CK-022…026 ticked + CK-027 filed in `docs/BACKLOG.md`; tells section in `docs/specs/abilities.md`.
- [ ] PR opened with bot identity and merged; sha in the scorecard.
      - Evidence: PR #37 open, **not merged** — abilities 13/16 (CK-027 structural) blocks the merge gate; no sha recorded. CK-027 refined: the 3 reds are not aim misses; `runAction`'s item branch does not emit fire/boom in current sim, so those checks are stale against sim semantics and need a sim-side fix (or check rewrite against current event shape) before merge.
- [ ] HANDOFF updated; scorecard filled; bead 12 written so the lane continues.
      - Evidence: HANDOFF points at CK-027 → merge #37 → bead 12; this file filled; `queue/12-improvement-cycle-3.md` written.

## Merge

- PR: #37 (open, unmerged — abilities red, CK-027)
- Merged: no
- Merge sha: —

## Result

- Status: PARTIAL — five tells implemented and proven; abilities suite red (pre-existing CK-027) blocks merge; bead 12 written.
- PR: https://github.com/klampatech/craterkings/pull/37 (open)
- Next: resolve CK-027 with deterministic aims in `test/abilities.mjs` (no weakened asserts), re-run abilities to green, merge #37, then start bead 12.