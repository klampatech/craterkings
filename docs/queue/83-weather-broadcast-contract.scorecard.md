# Scorecard — Bead 83 — assert the weather contract on the broadcast (MID-FLIGHT, started)

Agent: pi / craterkings-agent lane. Branch `feat/ck-83-weather-broadcast` off
`feat/ck-82-weather-unit` (PR #65). Own server `:3811` (`CK_WEATHER_TEST=1`);
the live `:3702` and preview `:3703` were never touched. **PR #65 unmerged** —
the suite is 26–27/31.

## What I added

The **published contract**, asserted on the table the server actually broadcasts
(`shared/data.js`): each of the six ids is published, `moon` heals 8 % of max HP
(`healPct 0.08`), `force` multiplies ×1.5 over a 240 px column, `thunder` gives
`type: 'electric'`, `itemLock` locks items, `windChange` shifts +45°,
`hurricane` sets force 25, and the weights are `3/2/2/2/2/1` with a 1-in-8
chance. Those checks are **green and deterministic** — they measure the rule, not
a racy state read.

## What is not green

`node test/weather.mjs` over 3 runs: `26/31`, `27/31`, `27/31`, with the old
racy reads still red:

```
✗ the Moon healed 200, expected 64 of 800
✗ the item action was not refused: ["Not your turn"]
✗ the Force beam has no position: {"id":"hurricane",…,"force":25}
```

The heal reads **200 of 800** — i.e. it is now measuring a *different* actor (the
alternating one), which is the race bead 78/79 recorded. The Item Lock action is
off the actor's turn. **Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The contract checks are real progress** (the rules are now measured); what
   remains is the applied-effect reads, which need the turn tied to the actor.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT (started), 26–27/31. Next: tie the applied-effect reads to
  the actor's own turn (hold the cycle at the turn that received the effect).
