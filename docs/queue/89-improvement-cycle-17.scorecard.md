# Scorecard — Bead 89 — improvement cycle 17: browser proof of the turn timer + stamina

Agent: pi / craterkings-agent lane. **PR #83 MERGED**: sha
`51c3bf9e3fe16cf2746bca1dbc5cc75c32d11b5d`, merged_at 2026-12-26T04:33:54Z
(read back; `origin/main` heads at it).

## What landed

**Client fix**: the stamina bar (and timer box) only redrew on `state`
echoes — which are broadcast *before* `onYourTurn` resets `moveUsed` — so
across a turn flip the bar kept the previous turn's spend until the next
state. One-line fix: `this.updateHUD()` in `onYourTurn`
(`client/js/game.js`). **`test/timer-stamina-hud.mjs`**: solo BEACON room,
`turnTime: 10` pinned so the countdown and the ≤5 urgent state are reached in
seconds; asserts `#timerBox` counts down one per second, `urgent` tracks ≤5,
one step (key A, the client's own move path) drops the bar to
`(stamina−1)/stamina` = 75 % (marlo stamina 4), and the next turn refills to
100 %.

- [x] `test/timer-stamina-hud.mjs` → **5/5 on 3/3 runs**; no existing
      assertion weakened.
- [x] Screenshots looked at with own vision (`test/screenshots/v89/`):
      `01-urgent.png` shows the red `5` urgent timer badge; `02-stamina.png`
      shows the bar at 75 % with "YOUR TURN — 5s".
- [x] Full gate green on `:3811`: fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
      weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
      weather-hud 15/15 ✅ · wind-hud 5/5 ✅ · playthrough-ws CLEAN ✅ ·
      matrix 122/122 ✅ · timer-stamina 5/5 ×3 ✅. `playtest.js`: the
      documented intermittent main-side flake (3 reds in the batch, then a
      clean run) — not chased as a regression (AGENTS.md §5).
- [x] PR #83 opened with the agent identity, merged on green; merge sha
      `51c3bf9…` written after the merge and read back.
- [x] `HANDOFF.md` updated; bead 90 written into the queue.

## Decisions taken

- **Redraw on `yourTurn`.** The stale bar was a render-order artifact
  (state echo precedes `yourTurn`); redrawing in `onYourTurn` is the minimal
  correct fix — no gameplay change, no tell duplicated (tells-dedupe 34 ✅).
- **Key A, not a raw socket move.** The gauge tracks the client's own
  `moveUsed`; driving the client's move path is what moves the bar.
- **`turnTime: 10`** pins the countdown so the ≤5 urgent state is reached in
  seconds instead of half a minute.