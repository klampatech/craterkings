# Scorecard — Bead 94 — improvement cycle 22: browser proof of the turn-timer auto-advance

Agent: pi / craterkings-agent lane. **PR #93 MERGED**: sha
`728fea1bcea8b868cf5f3582f46b9c1e7506d243`, merged_at 2026-12-26T06:57:26Z
(read back; `origin/main` heads at it).

## Acceptance criteria

- [x] `test/timer-autofire.mjs` → **2/2 on 3/3 runs**; no existing assertion
      weakened. Solo BEACON room, **no input**: after `TURN_TIME + 3s` the
      server has fired and advanced on its own — 2 `yourTurn`s, `#timerBox`
      reset to `TURN_TIME` and counting down (17 at sample), bar live, banner
      "YOUR TURN".
- [x] Screenshot looked at with own vision (`test/screenshots/v94/`):
      `00-autofire.png` shows the timer box at 17 with the bar live and no
      input given — the turn advanced on the server's timer alone.
- [x] Full gate green on `:3811`: fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
      weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
      weather-hud 15/15 ✅ · wind-hud 5/5 ✅ · timer-stamina 5/5 ✅ ·
      item-bar 4/4 ✅ · turn-order 3/3 ✅ · loadout-ui 4/4 ✅ · chat-hud 4/4 ✅ ·
      playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · playtest 3/3 ✅ ·
      timer-autofire 2/2 ×3 ✅.
- [x] PR #93 opened with the agent identity, merged on green; merge sha
      `728fea1…` written after the merge and read back.
- [x] `HANDOFF.md` updated; bead 95 written into the queue.

## Decisions taken

- **Assert the reset window, not the exact value.** The timer box counts down
  after the reset; at sample time (3 s into turn 2) it reads 17, so the
  assertion is `TURN_TIME-4 ≤ timer ≤ TURN_TIME` plus turns ≥ 2 and bar live —
  the reset is proven, the exact tick is not fixed.
- **Browser proof, not new gameplay.** Bead 89 proved the timer's render;
  this proves its effect on turn progression.