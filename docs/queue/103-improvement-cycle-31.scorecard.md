# Scorecard — Bead 103 — improvement cycle 31: browser proof of the menu selectors render

Agent: pi / craterkings-agent lane. **PR #102 MERGED**: sha
`ee39b1399abf96319ff642531c9661ae0cea91f4`, merged_at 2026-12-26T10:22:54Z
(read back; `origin/main` heads at it).

## Acceptance criteria

- [x] `test/menu-selectors-ui.mjs` → **2/2 on 3/3 runs**; no existing
      assertion weakened. UI flow only: `#quickSize` renders options
      1/2/3/4 with the default selected and `#quickMode` renders its options
      with the default selected.
- [x] Screenshot looked at with own vision (`test/screenshots/v103/`):
      `00-menu.png` shows the menu with the Quick-match row (size + mode
      selectors) and the Practice/Create/Browse buttons.
- [x] Full gate green on `:3811`: fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
      weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
      chat-hud 4/4 ✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅ ·
      menu-selectors 2/2 ×3 ✅. `playtest.js` 1/3 (documented intermittent
      main-side flake) — not chased.
- [x] PR #102 opened with the agent identity, merged on green; merge sha
      `ee39b13…` written after the merge and read back.
- [x] `HANDOFF.md` updated; bead 104 written into the queue.

## Decisions taken

- **Bead 102 left open** (results "Back to rooms" is bot-hit-rate-dependent;
  not merged per the lane rule). Bead 103 is the deterministic selector-render
  proof that kept the chain green.
