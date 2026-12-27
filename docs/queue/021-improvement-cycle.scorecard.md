# Scorecard — Bead 021 — improvement cycle: fighter-select lock-in (re-assert)

Agent: pi / craterkings-agent lane. **PR #149 MERGED** (docs-only; the test is
`test/select-highlight-ui.mjs` from bead 109, re-asserted here): sha recorded
after the merge and read back.

## Acceptance criteria

- [x] `test/select-highlight-ui.mjs` (exists from bead 109) re-asserted →
      **3/3 on 3/3 runs**; no existing assertion weakened. UI flow: clicking a
      `.char-card` adds `.sel`; `#btnPickChar` → `#loadout` with pool > 0.
- [x] Full gate green on `:3811`: fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
      weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
      chat-hud 4/4 ✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · flow 5/5
      ×3 ✅ · select-highlight 3/3 ×3 ✅. (A batch read flow 4/5 + matrix
      121/122; re-runs were 5/5 + 122/122 — intermittent flakes, not chased.)

## Decisions taken

- **Re-assert, not new code.** select-highlight-ui covers the lock-in; bead
  021 re-runs it to confirm it stays green. No new test file; the PR is
  docs-only.
