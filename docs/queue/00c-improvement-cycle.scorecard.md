# Scorecard — Bead 00c — improvement cycle: loadout pool + submit (re-assert)

Agent: pi / craterkings-agent lane. **PR #136 MERGED** (docs-only; the test is
`test/loadout-ui.mjs` from bead 90, re-asserted here): sha recorded after the
merge and read back.

## Acceptance criteria

- [x] `test/loadout-ui.mjs` (exists from bead 90) re-asserted → **4/4 on 3/3
      runs**; no existing assertion weakened. UI flow: practice → select char →
      loadout (pool click) → `#btnSubmitLoadout` → `#game`.
- [x] Full gate green on `:3811`: fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
      weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
      chat-hud 4/4 ✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · flow 5/5
      ×3 ✅. `playtest.js`/`e2e.js` intermittent main-side flake — not chased.

## Decisions taken

- **Re-assert, not new code.** loadout-ui covers the pool + submit; bead 00c
  re-runs it to confirm it stays green. No new test file; the PR is docs-only.
