# Scorecard — Bead 88 — improvement cycle 16: browser proof of the wind gauge

Agent: pi / craterkings-agent lane. **PR #81 MERGED**: sha
`f3aa1bdb5e74ef2366eafdd71bd1bcab8b1593ef`, merged_at 2026-12-26T04:06:46Z
(read back; `origin/main` heads at it).

## Acceptance criteria

- [x] `test/wind-hud.mjs` → **5/5 on 3/3 runs**; no existing assertion
      weakened. Wind messages are captured at the SOCKET level (every
      `beginTurn` broadcasts one, starting with the constructor's #1), so the
      drift index (`WIND_DRIFT[i-1]` for message *i*) does not depend on when
      the game wrapper is installed — the earlier game-level capture raced the
      first turn and gave an off-by-one.
      - Readout: `Wind <force> @ <angle>°` (and `Wind calm` under 1).
      - Arrow: `rotate(-angle 60 28)` + force-scaled arrowhead
        (`k = 0.45 + min(1, force/25)*0.55`).
      - Drift: 6 consecutive turns each move force one `WIND_DRIFT` step and
        the readout/arrow follow.
      - Hurricane: force 25 on the state; the next turn's drift steps from 25
        (`Wind 24 @ 90°` with D[0] = −1).
- [x] Screenshot looked at with own vision (`test/screenshots/v88/`):
      `02-hurricane.png` shows `Wind 25 @ 90° / 🌀 Hurricane` beside the wind
      gauge on "YOUR TURN — 20s" with the bar live.
- [x] Full gate green on `:3811` (`CK_WEATHER_TEST=1`): fuzz 5184 ✅ ·
      gameplay 64 ✅ · interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ ·
      abilities 19/19 ✅ · weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ ·
      smoke ✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · weather 33/33 ✅ ·
      hud 15/15 ✅ · wind-hud 5/5 ×3 ✅. `playtest.js`: the documented
      main-side flake (1/3 red in the batch) — not chased.
- [x] PR #81 opened with the agent identity, merged on green; merge sha
      `f3aa1bd…` written after the merge and read back.
- [x] `HANDOFF.md` updated; bead 89 written into the queue.

## Decisions taken

- **Socket-level capture.** The first attempt wrapped `game.handle`, which
  misses/races beginTurn #1's wind message and produced an off-by-one drift
  index. Capturing every message at the socket removes the timing dependence
  entirely.
- **Browser proof, not new gameplay.** The gauge math is bead 15's; this
  closes its render loop.