# Scorecard — Bead 84 — read the effect on the actor's own turn (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-84-weather-own-turn` off
`feat/ck-83-weather-broadcast` (PR #65). Own server `:3811` (`CK_WEATHER_TEST=1`);
the live `:3702` and preview `:3703` were never touched. **PR #65 unmerged.**

## What I changed

1. **`onMyTurn()`** waits for the actor's own `yourTurn` — the state sent with it
   carries the effect (`beginTurn()` rolls the weather *before* serialising) —
   and is awaited before the Moon, Wind Change, Hurricane and Item Lock reads,
   with the cycle held on that turn.
2. **Solo room.** The practice room added a **bot whose turn ran between the
   force and the read**, so the roll landed on the wrong actor. The suite now
   creates a room and plays it **solo** (`createRoom {size:1, lives:99,
   botLevel:'veteran', world:'cinder'}`, no bot), so every turn is ours and the
   forced weather is applied to us.

## What is not green

`node test/weather.mjs` → **5 checks fail**, and the one that remains is:

```
✗ the Force beam has no position: {"id":"moon","name":"Moon","icon":"🌕","weight":3,"healPct":0.08}
```

i.e. the check asserts the published `force` weather carries an `x` — but `x` is
assigned **per match** at roll time (`WEATHER.force` publishes `w: 240` and no
`x`), so "has no position" is the data being right, not the rule failing.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **Solo play is the fix for the race** — the bot's turn was what the read was
   racing; with no bot, every turn is ours.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 5 reds. Bead 85 is written as the continuation: assert the
  published `force` rule (`mult`, `w`) rather than a per-match `x`, drive only the
  human's turns, then green and merge.
