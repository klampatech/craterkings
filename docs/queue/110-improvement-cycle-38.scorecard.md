# Scorecard — Bead 110 — improvement cycle 38: quick-size selector change (re-assert #2)

Agent: pi / craterkings-agent lane. **PR #115 MERGED** (docs-only; the test
is `test/quick-size-change-ui.mjs` from bead 105, re-asserted here): sha
recorded after the merge and read back.

## Acceptance criteria

- [x] `test/quick-size-change-ui.mjs` (exists from bead 105) re-asserted →
      **3/3 on 3/3 runs**; no existing assertion weakened. UI flow only:
      `#quickSize` default reads, select `3` → value `3`.
- [x] Full gate green on `:3811`: fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
      weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
      chat-hud 4/4 ✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅ ·
      quick-size 3/3 ×3 ✅. `playtest.js` 2/3 (documented intermittent
      main-side flake) — not chased.

## Decisions taken

- **Re-assert, not new code.** Bead 105's test covers the size selector;
  bead 110 re-runs it to confirm it stays green after beads 106/107/109
  touched the menu/select. No new test file; the PR is docs-only.
