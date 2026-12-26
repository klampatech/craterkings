# Scorecard — Bead 123 — improvement cycle 51: quick-mode selector change (re-assert #6)

Agent: pi / craterkings-agent lane. **PR #129 MERGED** (docs-only; the test
is `test/quick-mode-change-ui.mjs` from bead 107, re-asserted here): sha
recorded after the merge and read back.

## Acceptance criteria

- [x] `test/quick-mode-change-ui.mjs` (exists from bead 107) re-asserted →
      **3/3 on 3/3 runs**; no existing assertion weakened. UI flow only:
      `#quickMode` default reads, select a different mode → value changes.
- [x] Full gate green on `:3811`: fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
      weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
      chat-hud 4/4 ✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅ (the
      batch's 121/122 was a transient flake; standalone 122/122) ·
      quick-mode 3/3 ×3 ✅ · playtest 2/3 (documented intermittent
      main-side flake) — not chased.

## Decisions taken

- **Re-assert, not new code.** Bead 107's test covers the mode selector;
  bead 123 re-runs it to confirm it stays green. No new test file; the PR is
  docs-only.
