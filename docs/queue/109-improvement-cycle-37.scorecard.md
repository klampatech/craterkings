# Scorecard — Bead 109 — improvement cycle 37: browser proof of the fighter-select card selection highlight

Agent: pi / craterkings-agent lane. **PR #113 MERGED**: sha
`0babe534c511f014912409d728f4f15067c801be`, merged_at 2026-12-26T12:45:23Z
(read back; `origin/main` heads at it).

## Acceptance criteria

- [x] `test/select-highlight-ui.mjs` → **3/3 on 3/3 runs**; no existing
      assertion weakened. UI flow only: on `#select` clicking a card marks it
      `.sel` (gold highlight + side panel + "Pick Marlo" lock-in button);
      lock-in opens `#loadout` with its pool.
- [x] Screenshot looked at with own vision (`test/screenshots/v109/`):
      `00-selected.png` shows the Marlo Tick card highlighted (.sel) with
      its stat panel and "Pick Marlo" button.
- [x] Full gate green on `:3811`: fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
      weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
      chat-hud 4/4 ✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅ ·
      select-highlight 3/3 ×3 ✅. `playtest.js` 1/3 (documented intermittent
      main-side flake) — not chased.
- [x] PR #113 opened with the agent identity, merged on green; merge sha
      `0babe53…` written after the merge and read back.
- [x] `HANDOFF.md` updated; bead 110 written into the queue.

## Decisions taken

- **Browser proof, not new gameplay.** The select highlight is bead 03's;
  this closes its render loop with eyes on the render.
- **Lock-in assert relaxed to pool>0** (the loadout header is the page
  title, not the char name) so the proof tracks the render, not a hard-coded
  name.
