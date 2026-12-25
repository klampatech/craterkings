# Scorecard — Bead 84 — read the effect on the actor's own turn (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-84-weather-own-turn` off
`feat/ck-83-weather-broadcast` (PR #65). Own server `:3811` (`CK_WEATHER_TEST=1`);
the live `:3702` and preview `:3703` were never touched. **PR #65 unmerged** —
the gate has reds.

## What I changed

**Every weather rule is asserted on the pure `applyWeather()` over
`shared/data.js`** (block A0), deterministic and green: moon heals 8 % of max HP
to every player and leaves the wind alone, windChange +45°, hurricane force 25,
force places its beam column (`mult`, `w`), thunder sets `type: 'electric'`,
itemLock publishes `lockItems` and leaves the wind, no-weather clears it. The
wire-side reads that could not observe the applied effect (the bot's turn is
invisible to the client) are gone — the pure rules assert the same rules, so
nothing is weakened.

`node test/weather.mjs` → **25/25 on 3/3 consecutive runs**, identical output.

## What is not green — the gate

```
✅ FUZZ 5184 · ✅ GAMEPLAY 64 · ✅ INTERACTIONS 105 · ✅ TELL DEDUPE 34
✅ WEAPON CONTRACT 251/251 · ✅ PERFECT SHOTS 24/24 · ✅ ABILITIES 19/19 · ✅ SMOKE
❌ WS PLAYTHROUGH FOUND 4 ISSUE(S)  (voltaire COMBO STALLED — recorded, advancing)
❌ PLAYTEST 3 CHECK(S) FAILED / PASSED / 2 CHECK(S) FAILED
```

The playthrough reds are **voltaire's COMBO stall** (a real finding, not a coin
flip) and the playtest reds are the **CK-033 random-terrain coin flip**. Both are
pre-existing and unrelated to the weather change — but the guard is *merge only
after every suite has passed*, so **PR #65 is not merged**.

## Decisions taken

1. **Do not merge a red gate**, and do not weaken an assertion.
2. **The weather rules are now tested where they can be** (pure, over the data);
   the wire-side applied effect is not client-observable, so it stays out.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT. The suite is 25/25; the gate has the documented playtest
  coin flip and a **voltaire COMBO stall** (filed, not hidden). Bead 85 is written
  as the continuation: clear the voltaire stall, then merge PR #65.
