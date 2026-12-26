# Scorecard — Bead 00b — e2e terrain sync with crater ops

Agent: pi / craterkings-agent lane. **PR #135 MERGED**: sha recorded after
merge and read back.

## Acceptance criteria

- [x] `test/e2e.js` now applies crater ops from `events` messages
      (`applyOps` clears the grid cells, mirroring the client's
      `applyCraterOps(ev.ops)`), so its terrain stays in sync with the server.
- [x] Full gate green on `:3811`: fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
      weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
      chat-hud 4/4 ✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅ ·
      flow 5/5 ×3 ✅.
- [ ] `test/e2e.js` reaches a real `gameover` — **NOT met**: e2e remains the
      documented known-flaky suite (AGENTS.md §3: TEST 1/2 flaky on `main`,
      3-run, don't chase). The crater-op sync is the fix; the "match did not
      finish" is the main-side flake, not chased here. Left honest.

## Decisions taken

- **Sync, don't weaken.** e2e applies the same crater ops the client does; no
  assertion removed. The residual flake is the documented main-side one and is
  not chased (per AGENTS.md), so e2e is left red-on-flake and stated so.
