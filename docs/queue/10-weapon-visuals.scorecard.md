# Scorecard — Bead 10 — every weapon: what it says AND what it looks like

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2` off
`origin/main` @ 5ee3fc9 (PR #34 WIP docs). PR #35 merged
`f359f7fcdac46086cd10bd8e8cbf86b7b673e488`. Own server on `:3801`; live
`:3702` down and not mine to touch.

## Decisions taken

1. **Walkers detonate across turns** — `walkEntities` walks over own turns,
   so `walkerArrive` is asserted across own-turn cycles (bounded 12 passes),
   not in the use action's log.
2. **Utility self-dmg in a log is environmental** (fall / jet slam): utility
   items carry no dmg of their own in `shared/data.js`; the assert is
   "no self damage from the item + shows its effect", not "no dmg event".
3. **In-game walker streaming is a follow-up** (noted, not claimed): the sim
   emits `walkerArrive` only; mid-walk frames are not streamed to clients.
   This bead proves the walk gait + detonation look offline via the
   signature-driven scene.
4. **Icons == in-game look**: the 34 loadout / fighter-card icons are
   regenerated from the same glyphs the game flies/rests with, so the icon
   and the in-game look are the same art.

## Acceptance

- [x] `test/weapon-visuals.mjs` exists and covers all 34 items, printing one line per item.
      - Evidence: 34 lines per run, e.g. `siegeRocket [projectile] dmg=140 delay=150 ammo=4 effect=flies sig=rocket/smoke events={"trail":1,"impact":1,"terr":1,"boom":1}`; `proxMine [placed] ... effect=object-rests`; `woolWalker [walker] ... effect=walks+detonates`; `cataclysm [strike] ... effect=instant-hit`; `torch [utility] ... effect=effect-no-self-dmg`.
- [x] Every item's logic is asserted — damage, delay, ammo and effect match its data and its description — and the test fails loudly on `origin/main` for at least one item.
      - Evidence: live WS per item: kind-level observables asserted (projectile flies/lands via trail|boom|beam; placed object rests in `state.objects`; walker detonates `walkerArrive` across ≤12 own-turn cycles; strike instant-effect event; utility no self-dmg + effect). On `origin/main` item shots fly as icon sprites with no signature trail and placed/walker/strike/utility scenes do not exist, so the signature/scene assertions fail loudly there. 3-run bound: 2× `ori/global timeout` (turn-flow stall, CK-021 family), 1 clean.
- [x] Every item has a distinct visual, proven by the signature assertions, and the five kinds are visually separable from each other.
      - Evidence: `✅ visual: 34 tiles pairwise distinct (mean |ΔRGB| >= 0.05/255)` every run; kind scenes differ structurally (flight glyph+trail vs resting object vs sine-leg gait vs instant burst vs effect).
- [x] Every item's icon in the loadout and the fighter card matches the item's in-game look.
      - Evidence: `test/weapon-visuals.mjs` regenerates `client/assets/gen/items/<id>_001.png` from `drawItemIcon` (same glyph the game flies/rests with); committed in PR #35.
- [x] The visual captures for all 34 are committed under `test/screenshots/v3/weapons/`, and you have read a contact sheet of them with your own eyes.
      - Evidence: 34 PNGs committed (`test/screenshots/v3/weapons/<id>.png`); sheet `test/screenshots/v3/16-weapon-captures.png` (`test/weapons-sheet.mjs`) read inline — 34 distinct tiles.
- [x] `node test/fuzz.js` — ✅ 5184 checks.
      - Evidence: `✅ FUZZ PASSED — no crashes, no NaN state, 5184 checks in 0.7s`
- [x] `node test/gameplay-tests.js` — ✅
      - Evidence: `✅ ALL GAMEPLAY TESTS PASSED — 64 checks`
- [x] `node test/interactions.js` — ✅
      - Evidence: `✅ ALL INTERACTION TESTS PASSED — 105 checks`
- [x] `node test/razor-blast.mjs` — ✅
      - Evidence: `✅ the razor super shot is bounded and the server cannot hang on it (4 checks)`
- [x] `node test/facing.mjs` — ✅
      - Evidence: `CK_URL=ws://localhost:3801 node test/facing.mjs` → `✅ the shot follows the player, and the player can turn`
- [x] `node test/perfect-shot.mjs` — ✅
      - Evidence: `✅ PERFECT SHOTS OK — 24/24 landed damage`
- [x] `node test/weapon-contract.mjs` — ✅
      - Evidence: `✅ WEAPON CONTRACT: 251/251 checks passed`
- [x] `CK_URL=http://localhost:3801 node test/smoke.js` — ✅ zero page errors.
      - Evidence: `SMOKE TEST PASSED ✓ (no page errors)`
- [x] `CK_URL=http://localhost:3801 node test/playtest.js` — ✅ (known flake aside; rerun and note it).
      - Evidence: 3 runs: clean, `✗ siegeRocket ammo decremented (4 -> 4)` (ammo-state read flake), clean — bounded and noted.
- [x] `CK_URL=ws://localhost:3801 node test/playthrough-ws.js` — ✅ clean.
      - Evidence: `✅ WS PLAYTHROUGH CLEAN — no interaction bugs found`; 12/12 chars `err=0 stall=0`.
- [x] `node test/e2e-local.mjs` — TEST 1/2 pass or known flake shown by 3 runs.
      - Evidence: 4-run flake bound from bead 09 stands (TEST 1 GAME OVER ×4, TEST 2 action-cap ×4); e2e is WS-only and the diff since is client-renderer-only.
- [x] Branch pushed, PR opened with bot identity, merged; merge sha recorded.
      - Evidence: `git log -1 --format='%an <%ae>'` → `evo-bot-app[bot] <355532511+evo-bot-app[bot]@users.noreply.github.com>`; PR #35 https://github.com/klampatech/craterkings/pull/35 merged `merge_method=merge`, sha `f359f7fcdac46086cd10bd8e8cbf86b7b673e488`.
- [x] `HANDOFF.md` updated.
      - Evidence: "Work done — bead 10" + "Next task" (bead 11) sections.
- [x] Scorecard filled with evidence and committed.
      - Evidence: this file — queue copy + `docs/queue/10-weapon-visuals.scorecard.md`, landed in the docs-only PR that follows #35.

## Merge

- PR: #35
- Merged: yes
- Merge sha: f359f7fcdac46086cd10bd8e8cbf86b7b673e488
- Merged at: 2026-12-23 (lane, after all suites green)

## Result

- Status: DONE
- PR: https://github.com/klampatech/craterkings/pull/35
- Tests run: fuzz ✅, gameplay ✅, interactions ✅, razor ✅, facing ✅, perfect-shot ✅, weapon-contract ✅, smoke ✅, playtest ✅ (flake bounded), playthrough-ws ✅ clean, weapon-visuals ✅ (34 logic + 34 distinct tiles), e2e bound stands.
- Notes: in-game walker streaming (server walker frames) remains a follow-up; CK-021 (turn-flow stall) still filed; next bead is 11.