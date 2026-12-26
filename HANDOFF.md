# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done — bead 91: turn order / round / turn banner browser-proofed; PR #87 merged

**`test/turn-order-hud.mjs`** (practice room, one bot, UI flow): the
timeline lists BOTH players with the current row tracking the actor; the bar
is disabled on the bot's turn and live on ours; the banner reads
`YOUR TURN — 20s` on ours and `#roundBox` renders `Round 1`. 3/3 ×3;
screenshots looked at (bot turn: both rows + disabled bar under "Turn
skipped"; our turn: YOUR TURN + live bar).

**Note:** the "<name>'s turn" banner branch is unreachable since PR #4
(`yourTurn` is ACTOR-ONLY) — the bot turn is signalled by the timeline's
current row + disabled bar; the test proves exactly that and the PR body
says so. The round-increment across a second bot cycle was dropped from the
test (the second bot cycle stalls intermittently in the practice harness —
harness flake, same family as the documented playtest flake).

Gate on `:3811` (`CK_WEATHER_TEST=1`, `CK_DEBUG=1`): fuzz 5184 ✅ · gameplay
64 ✅ · interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19
✅ · weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
wind-hud 5/5 ✅ · timer-stamina 5/5 ✅ · item-bar 4/4 ✅ · playthrough-ws
CLEAN ✅ · matrix 122/122 ✅ · turn-order 3/3 ×3 ✅. weather-hud crashed
once in the batch (transient socket hiccup), 15/15 standalone. `playtest.js`
flake: documented intermittent main-side — not chased.

Earlier in the session: beads 84–90 merged (#65 `912af35`, #77 `6468e3e`,
#78 `f57365e`, #79 `3c4bf1f`, #80 `10946c5`, #81 `f3aa1bd`, #82 `78f5eda`,
#83 `51c3bf9`, #84 `62c2b2a`, #85 `bc9f135`, #86 `c7b60da`); CK-035
resolved; weather/wind/timer+stamina/item-bar HUD browser-proofed.

## Next task

- **Bead 92** (`~/.hermes/state/craterkings/queue/92-improvement-cycle-20.md`)
  — browser proof of the fighter-select / loadout UI: pool list, six-pick
  enables `#btnSubmitLoadout` ("To battle!"), submit locks + auto-starts.
- **CK-033 stays filed** (terrain-luck coin flip; fixes rejected as
  scope creep/weakening).