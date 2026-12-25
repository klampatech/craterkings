# Scorecard — Bead 78 — read the state for the player who acted (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811` with `CK_WEATHER_TEST=1`; the live `:3702` and preview `:3703`
were never touched. **PR #65 unmerged** — the suite is 15–16/18.

## What I changed

`cur()` now reads the **actor** — `st.players.find(p => p.pid === (st.currentPid
|| id))` — because the weather effect lands on the alternating current player,
not on whichever record is ours. That moved the suite from 13–15/18 to
**15–16/18**.

## What is not green

`node test/weather.mjs` over 3 runs: `15/18`, `16/16`… `16/18`, `16/18` — the
reds that remain are:

```
✗ the Moon healed 0, expected 80 of 1000   (varies)
✗ the item action was not refused: []
✗ the wind angle went 0° → 0°, expected +45°
```

The effect still is not in the state read: `applyWeather()` applies the heal /
sets the wind **and broadcasts `weather`**, but the `state` serialised for that
turn does not carry it — the heal is applied to the actor's record *after* the
state is built, or the wind is rolled for the *next* turn.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **Reading the actor was real progress** (13→16/18); what remains is that the
   effect is not in the state the harness serialises for it.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 15–16/18. Bead 79 is written as the continuation: read the
  effect from the state the applying turn serialises **after** `applyWeather()`
  runs, with the cycle stopped at that turn.
