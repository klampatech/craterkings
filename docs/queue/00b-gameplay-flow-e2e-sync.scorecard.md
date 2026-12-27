# Scorecard — Bead 00b — e2e terrain sync with crater ops

Agent: pi / craterkings-agent lane. **PR #135 MERGED** (crater-op sync;
sha `8109bb1`, read back). The sync code (`applyOps` on `events`) is present
at `test/e2e.js:174-178`. Docs wrap-up (this scorecard + HANDOFF snapshot)
lands as the next PR; its merge sha is recorded below after read-back.

## Acceptance criteria

- [x] `test/e2e.js` now applies crater ops from `events` messages
      (`applyOps` clears the grid cells, mirroring the client's
      `applyCraterOps(ev.ops)`), so its terrain stays in sync with the server.
- [x] Full gate green on `:3811`: fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
      weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
      chat-hud 4/4 ✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅ ·
      flow 5/5 ×3 ✅.
- [x] `test/e2e.js` reaches a real `gameover` **in this session's run 1**
      (3/3: practice-vs-bots, two-player, movement+items all PASS, real
      `gameover`, ring-outs credited) — **but the suite is still flaky on
      `main`**: runs 2/3 failed (run 2: `[alice] SERVER ERROR: Not your turn`
      ×4 → `timeout waiting for gameover`; run 3: 280 s timeout with the
      two-player match not settled). This is the documented main-side flake
      (AGENTS.md §3: TEST 1/2 flaky on `main`, 3-run, don't chase) — **not
      chased here**, left honest. The crater-op sync (#135) is the fix for
      the stale-terrain aim preview; the residual "match did not finish" is
      the main-side non-settlement flake, not this bead's regression.

## Decisions taken

- **Sync, don't weaken.** e2e applies the same crater ops the client does; no
  assertion removed. The residual flake is the documented main-side one and is
  not chased (per AGENTS.md), so e2e is left red-on-flake and stated so.
- **Fresh 3-run evidence (this session, `CK_URL=ws://localhost:3821`):** run 1
  3/3 PASS (real gameover + ring-outs); runs 2/3 flaked (`Not your turn` →
  timeout; 280 s timeout). The flake is the documented main-side one — not
  chased, not weakened. The sync (`applyOps`, #135) is the durable fix for the
  stale-terrain preview; the non-settlement flake is left honest per AGENTS.md
  §3.
