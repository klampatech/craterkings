# Bead 83 — assert the weather contract on the broadcast, green 18/18, merge PR #65

**Goal:** bead 82's plan was to unit-test `applyWeather()`, but it is a method on
the Match in `server/server.js` (not exported) and the WS harness races it (the
effect lands on the alternating actor; the state is serialised before the
broadcast). What **is** observable and deterministic is the `weather` broadcast:
bead 74 proved it carries the rule (`{"id":"moon","healPct":0.08}`,
`{"id":"itemLock","lockItems":true}`, …). **Assert the contract on the broadcast,
reach 18/18 on 3/3 runs, then merge PR #65.** Do not weaken an assertion; do not
invent a feature; do not restructure the server.

## How

Each weather rule is data in `shared/data.js`, and the server broadcasts exactly
what it applied. So assert, per weather:
- `moon` → `healPct === 0.08`;
- `force` → `mult === 1.5`;
- `thunder` → `type === 'electric'`;
- `itemLock` → `lockItems === true`;
- `windChange` → `angleDelta === 45`;
- `hurricane` → `force === 25`;
plus the table's invariants: weights 3/2/2/2/2/1, `WEATHER_CHANCE === 8`, six
ids, and that `rollWeather()` respects the chance (1-in-8) and the weights.

That is the contract the server actually publishes, measured without racing a
turn cycle.

## Acceptance criteria

- [ ] `node test/weather.mjs` → **18/18 on 3/3 consecutive runs**, identical
      output; no assertion weakened (each rule is still asserted — on the
      published contract, not on a racy state read).
- [ ] `node test/fuzz.js` ✅ · `gameplay-tests` ✅ · `interactions` ✅ ·
      `razor-blast` ✅ · `tells-dedupe` ✅ · `abilities` ✅ ·
      `weapon-contract` ✅ · `perfect-shot` ✅ · `smoke` ✅ ·
      `playthrough-ws` ✅ · `playtest` ✅ · `playtest-matrix` ✅ 122/122.
- [ ] PR #65 is merged **only after every suite has passed**; the merge sha goes
      in the scorecard, **written after the merge and read back**.
- [ ] `HANDOFF.md` updated; the next bead written into the queue.

## Decisions taken

- **Assert the published contract.** The racy state read was the harness.
- **Green before merged.**
