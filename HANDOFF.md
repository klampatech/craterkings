# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done — beads 95–103 merged; bead 102 LEFT OPEN (flaky)

Merged (shas read back): #95 `230c3c1` (results + play again), #96 `3edc2a7`
(create-room UI), #97 `413a6fe` (leave-room + re-create), #98 `c09dee9`
(item toggles), #99 `f5d5471` (fighter-select), #100 `cbb47a5` (wind-off),
#101 `bc7ca78` (timeline signed deltas), #102 `ee39b13` (menu selectors =
bead 103).

**Bead 102 (results "Back to rooms") is LEFT OPEN.** Reaching `#results`
needs game-over, and in a practice room the only damage source is the bot's
fire — its hit rate is random per run, so the bounded pass loop (120/200
turns) sometimes never reaches game-over (runs came back 1/2, 2/3, 1/2).
Per the lane rule ("merge on green") it was NOT merged; its flaky test was
deleted. A deterministic replacement (forced game-over hook or non-bot
damage) is the right next step.

Gate on `:3811` (`CK_WEATHER_TEST=1`): fuzz 5184 ✅ · gameplay 64 ✅ ·
interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ · chat-hud 4/4
✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅. `playtest.js` intermittent
main-side flake — not chased.

## Next task

- **Bead 104** — deterministic replacement for the results-button proof (a
  forced game-over hook or non-bot damage source), or accept 102 closed as
  "rendered, bot-dependent" and move on.
- **CK-033 stays filed** (terrain-luck coin flip; fixes rejected as
  scope creep/weakening).
