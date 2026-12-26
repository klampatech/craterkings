# Scorecard — Bead 90 — improvement cycle 18: browser proof of the item bar ammo

Agent: pi / craterkings-agent lane. **PR #85 MERGED**: sha
`bc9f13584e018956da0e6dc17093098d6d0a02b2`, merged_at 2026-12-26T04:58:44Z
(read back; `origin/main` heads at it).

## Acceptance criteria

- [x] `test/item-bar-hud.mjs` → **4/4 on 3/3 runs**; no existing assertion
      weakened. Solo BEACON room over the captured socket:
      - bar shows `Llobber ×4 +150` at turn start;
      - selecting it and releasing Space (aim=ap) drops the meta to `×3` on
        the state echo;
      - `Proximity Mine` (aim=self) grows a USE button; three uses (each
        deploy ENDS the turn, so the loop re-selects per use) exhaust it to
        `×0` → `out` class + disabled.
- [x] Screenshot looked at with own vision (`test/screenshots/v90/`):
      `02-out.png` shows the `×0 +200` meta on the dimmed Proximity Mine
      button on "YOUR TURN — 20s".
- [x] Full gate green on `:3811`: fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
      weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
      weather-hud 15/15 ✅ · wind-hud 5/5 ✅ · timer-stamina 5/5 ✅ ·
      playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · item-bar 4/4 ×3 ✅.
      `playtest.js`: the documented intermittent main-side flake (2/3
      passes) — not chased.
- [x] PR #85 opened with the agent identity, merged on green; merge sha
      `bc9f135…` written after the merge and read back.
- [x] `HANDOFF.md` updated; bead 91 written into the queue.

## Decisions taken

- **Re-select per use.** A deploy ends the turn and `onYourTurn` resets the
  weapon to s1, so the USE button only exists while the item is selected on
  that turn; the loop clicks the item button before each USE. Not a game
  defect — the bar is correct per turn.
- **Browser proof, not new gameplay.** The ammo rules are beads 26/34's; this
  closes the bar render loop.