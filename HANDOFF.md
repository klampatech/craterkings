# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done — bead 92: fighter-select / loadout UI browser-proofed; PR #89 merged

**`test/loadout-ui.mjs`** (practice room, size 1, UI flow only): the loadout
screen renders Marlo's whole 10-item pool in its three groups; six picks set
`#loadoutCount` to `6/6` and enable `#btnSubmitLoadout` ("Lock in loadout");
submitting locks the loadout and the practice channel auto-starts with 6
item buttons carrying `×<ammo>` metas. 4/4 ×3; `01-six.png` looked at (six
✓ Packed cards, 6/6 panel, enabled brass button).

Gate on `:3811` (`CK_WEATHER_TEST=1`): fuzz 5184 ✅ · gameplay 64 ✅ ·
interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ · weather-hud
15/15 ✅ · wind-hud 5/5 ✅ · timer-stamina 5/5 ✅ · item-bar 4/4 ✅ ·
turn-order 3/3 ✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅ ·
loadout-ui 4/4 ×3 ✅. `playtest.js` flake (documented intermittent
main-side) — not chased.

Earlier in the session: beads 84–91 merged (#65 `912af35`, #77 `6468e3e`,
#78 `f57365e`, #79 `3c4bf1f`, #80 `10946c5`, #81 `f3aa1bd`, #82 `78f5eda`,
#83 `51c3bf9`, #84 `62c2b2a`, #85 `bc9f135`, #86 `c7b60da`, #87 `8614fc3`,
#88 `cea5861`); CK-035 resolved; weather/wind/timer+stamina/item-bar/
turn-order/loadout UI browser-proofed.

## Next task

- **Bead 93** (`~/.hermes/state/craterkings/queue/93-improvement-cycle-21.md`)
  — browser proof of chat + quick-chat emotes (GG/Nice/Oops/Chat) in the
  in-match feed and the lobby feed.
- **CK-033 stays filed** (terrain-luck coin flip; fixes rejected as
  scope creep/weakening).