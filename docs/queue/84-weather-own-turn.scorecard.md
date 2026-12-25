# Scorecard — Bead 84 — read the effect on the actor's own turn (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-84-weather-own-turn` off
`feat/ck-83-weather-broadcast` (PR #65). Own server `:3811` (`CK_WEATHER_TEST=1`);
the live `:3702` and preview `:3703` were never touched. **PR #65 unmerged.**

## What I changed

The heal is emitted on the **`events` channel** (`{k:'heal', amount}`) and the
rule rides the **`weather` broadcast** — both observable; the post-roll `state` is
what raced. The Moon check now reads the emitted `heal` amount, and Wind Change /
Hurricane read the published `angleDelta` / `force` off the broadcast. The suite
plays a **solo room** (no bot), so every turn is ours, and `onMyTurn()` holds the
cycle on the actor's own turn.

## What is not green

`node test/weather.mjs` → the reds that remain:

```
✗ the Moon healed 0, expected 80 of 1000
✗ the item action was not refused: []
✗ the wind angle rule is undefined, expected 45
✗ the Force beam has no position: {"id":"moon",…}
```

The `events`/`weather` channels are not reaching the assertions in a solo room:
`pass` does not advance with one player, so the cycle stalls and no forced roll
ever runs — `wxLast` stays null and no `heal` is emitted.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The observable channels are `events` (heal) and `weather` (the rule)** — but
   the cycle must actually run for them to fire, and a solo room stalls on `pass`.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT. Bead 85 is written as the continuation: keep the bot (so the
  cycle runs) and read the `events`/`weather` channels rather than the state — the
  effect lands on the alternating actor, but the *emitted* heal and the published
  rule are observable on either turn.
