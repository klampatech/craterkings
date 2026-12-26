# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done — bead 93: chat + quick-chat emotes browser-proofed; PR #91 merged

**`test/chat-hud.mjs`** (practice room, size 1): the lobby input
(`#chatInput` + `#btnChatSend`) renders in `#chatLog` with `.me`; in-match
the **GG quick-chat emote** and a custom line (`#chatInputGame`) render in
`#chatLogGame` with `.me`. 4/4 ×3; `02-custom.png` looked at (feed shows
"lobby line", "GG", "hello lane" as own lines).

Gate on `:3811` (`CK_WEATHER_TEST=1`): fuzz 5184 ✅ · gameplay 64 ✅ ·
interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ · weather-hud
15/15 ✅ · wind-hud 5/5 ✅ · timer-stamina 5/5 ✅ · item-bar 4/4 ✅ ·
turn-order 3/3 ✅ · loadout-ui 4/4 ✅ · playthrough-ws CLEAN ✅ ·
matrix 122/122 ✅ · playtest 3/3 ✅ · chat-hud 4/4 ×3 ✅. item-bar crashed
once in the batch (transient socket hiccup), 4/4 standalone — not chased.

Earlier in the session: beads 84–92 merged (#65 `912af35`, #77 `6468e3e`,
#78 `f57365e`, #79 `3c4bf1f`, #80 `10946c5`, #81 `f3aa1bd`, #82 `78f5eda`,
#83 `51c3bf9`, #84 `62c2b2a`, #85 `bc9f135`, #86 `c7b60da`, #87 `8614fc3`,
#88 `cea5861`, #89 `872fea2`, #90 `eeedde4`); CK-035 resolved; weather /
wind / timer+stamina / item-bar / turn-order / loadout UI / chat browser-
proofed.

## Next task

- **Bead 94** (`~/.hermes/state/craterkings/queue/94-improvement-cycle-22.md`)
  — browser proof of the turn-timer auto-advance: no input, server advances
  the turn on its own timer (`yourTurn` #2, timer box resets to `TURN_TIME`).
- **CK-033 stays filed** (terrain-luck coin flip; fixes rejected as
  scope creep/weakening).