# Scorecard — Bead 00a — gameplay flow: ring-out ends the match; destroyed floor drops you

Agent: pi / craterkings-agent lane. **PR #133 MERGED**: sha
`d8541ef0fcc96e02a5a0414c3cc9c9fd49173df7`, merged_at 2026-12-26T20:10:08Z
(read back; `origin/main` heads at it).

Follow-through (this session): **PR #163 MERGED**: sha
`95bea02d898c7c389389f0ebf910cb6d797e2ee9` (read back; `origin/main` heads
at it) — `test/e2e.js` reads `CK_URL` like every other suite, and the full
gate was re-run against a private `:3821` server on this tree.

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
- [x] `test/e2e.js` harness terrain-sync (part 3.3) — crater-op sync landed
      in 00b (#135); this session also made e2e read `CK_URL` (#163) so it
      can run against a worktree server. **Fresh evidence on this tree:**
      `CK_URL=ws://localhost:3821 node test/e2e.js` → 3/3 PASS with real
      `gameover` (`winner=red` / `winner=blue`), ring-out credited
      (`"ringouts":1`), no timeout raised.
- [x] Full gate re-run on `:3821` (this tree): fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
      weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · abilities ✅ ·
      smoke ✅ · playtest run 2 ALL PASS (run 1 hit the documented
      intermittent damage flake, 2/3 pattern per AGENTS.md) ·
      playthrough-ws CLEAN (12/12 chars × powers, 224 actions, 0 errors,
      0 stalls) · flow 5/5 ✅ · e2e 3/3 ✅.
      `facing.mjs` is red **on `main`** (CK-030, "facing re-solve pending",
      PR #60 unmerged) — proven pre-existing by running it against committed
      `origin/main` with the diff stashed; not chased here, not touched by
      this diff.

## Decisions taken

- **applySupport outside integratePlayers** (called by the server per tick /
  action settle) so the in-process fuzz (which drives the sim directly) stays
  green while the server resolves the fall.
- **e2e terrain-sync deferred** to 00b rather than chasing the flaky e2e here.
- **CK_URL, not a hand-edited copy** (#163): e2e was the only suite that
  hardcoded `ws://localhost:3702`; reading `process.env.CK_URL` first makes
  it consistent with playtest/smoke/playthrough-ws and lets it run against a
  worktree server without editing the file.
- **facing.mjs left red, stated, not weakened**: its failure reproduces on
  committed `origin/main` (side-varying, real damage dealt each run) —
  CK-030 territory, per AGENTS.md §3 not chased in this bead.
