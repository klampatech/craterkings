# Scorecard — Bead 81 — improvement cycle 13 (DONE)

Agent: pi / craterkings-agent lane. Branch `feat/ck-81-cycle-13` off
`origin/main` @ `cad7c9f`. Own server `:3811` (`CK_WEATHER_TEST=1`); the live
`:3702` and preview `:3703` were never touched. **PR merged.**

## The gate on the merged tip — everything is green

```
✅ FUZZ 5184 checks · ✅ GAMEPLAY 64 · ✅ INTERACTIONS 105 · ✅ TELL DEDUPE 34
✅ WEAPON CONTRACT 251/251 · ✅ PERFECT SHOTS 24/24 · ✅ ABILITIES 19/19
✅ SMOKE (no page errors) · ✅ WS PLAYTHROUGH CLEAN
✅ PLAYTEST MATRIX 122/122 (the floor)
✅ PLAYTEST ×3 — all three runs passed (the CK-033 coin flip did not trip)
```

**Nothing is red**, so there is no weak area the gate points at — the cycle has
nothing to improve. That is the honest result: recorded, not pretended.

## The parked items, named so they are not lost

- **PR #65** (bead 16, weather) — open at 15–16/18. Its per-turn effects are not
  observable through the harness as written: `applyWeather()` broadcasts
  `weather` *before* the state is serialised, and the effect lands on the
  alternating actor, so the read races it. Beads 71–79 record exactly what was
  tried (`CK_WEATHER_TEST=1` is the precondition; the roll fires; the read follows
  the actor) and why it still does not land. **This needs a decision, not another
  guess** — either the weather rules move somewhere the harness can observe them
  (a pure `applyWeather()` unit test over `shared/data.js`), or PR #65 stays
  parked.
- **CK-033** — the `playtest` random-terrain coin flip (it did not trip on this
  cycle's three runs, so it is still open and still flaky).
- **CK-035** — Ori's Uplink has no one to mark in a 1v1 (deliberately not fixed).

## Decisions taken

1. **The gate chose; it is green.** No feature was invented to have something to
   merge.
2. **The parked weather feature is named with its evidence** so the next agent (or
   Kyle) can decide it cold, rather than losing it again.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/76 — **merged**.
- Merge sha: `9b14a11b83a63d76544157228885d856de79cfe7` (read back from `gh pr view 76`).
