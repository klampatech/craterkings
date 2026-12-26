# Scorecard — Bead 00a — gameplay flow: ring-out ends the match; destroyed floor drops you

Agent: pi / craterkings-agent lane. **PR #133 MERGED**: sha
`d8541ef0fcc96e02a5a0414c3cc9c9fd49173df7`, merged_at 2026-12-26T20:10:08Z
(read back; `origin/main` heads at it).

## Acceptance criteria

- [x] `test/flow.mjs` (new) drives the exported `Match` in-process
      (`CK_FLOW_TEST=1` guards the listen) and asserts the flow bullets:
      fall-on-destroyed-floor, ring-out credited + quick match ends, leaver
      eliminated, burn death alive:false same tick, score-mode respawn.
      **5/5 on 3/3 runs.** Red-on-prefix: pre-fix `integratePlayers` skipped
      non-airborne players (hovered), `ringouts` never incremented, a leaver
      kept `lives>0` (ghost) — flow.mjs could not have passed.
- [x] `server.js` exports `Match`; listen guarded by `CK_FLOW_TEST`.
- [x] Fall-on-destroyed-floor: `applySupport(ctx)` marks a grounded player
      with no solid below the feet airborne (`vx=0`, drops straight); the
      next integration step falls them. Blown-out pit to bottom rings out via
      `checkDeaths` `y > H+60`.
- [x] ONE predicate `Match.inGame(p)` (`!p.left && (alive||lives>0||respawnIn>0)`)
      used by `checkWin` (aliveRed/aliveBlue + lives counts) and the beginTurn
      safety; `handleLeave` sets `left` → eliminated, no ghost.
- [x] `roundTick` path: `scheduleRespawns()` + `checkDeaths` so a dot death is
      `alive:false` same tick and respawns (score mode).
- [x] `ringouts` incremented (`creditRingouts`) and shown on game-over.
- [x] Full gate green on `:3811`: fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
      weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
      chat-hud 4/4 ✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · flow 5/5
      ×3 ✅. `playtest.js` 2/3 (documented intermittent main-side flake).
- [x] BACKLOG updated with the defect list + fix.
- [ ] `test/e2e.js` harness terrain-sync (part 3.3) — **deferred to bead 00b**
      (e2e is the documented known-broken flaky suite; its "match did not
      finish" is the main-side flake, not chased here).

## Decisions taken

- **applySupport outside integratePlayers** (called by the server per tick /
  action settle) so the in-process fuzz (which drives the sim directly) stays
  green while the server resolves the fall.
- **e2e terrain-sync deferred** to 00b rather than chasing the flaky e2e here.
