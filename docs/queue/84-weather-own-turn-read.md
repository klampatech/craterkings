# Bead 84 — read the effect on the actor's own turn, green, merge PR #65

**Goal:** bead 83 asserted the published contract (green, deterministic) but the
applied-effect reads still race: `✗ the Moon healed 200, expected 64 of 800` (a
different actor), `✗ the item action was not refused: ["Not your turn"]`. The
effect lands on the **actor**, and `beginTurn()` rolls the weather *before* it
serialises the state — so the state that accompanies the actor's own `yourTurn`
**is** the one carrying it. **Read on the actor's own turn, reach 18/18 (or all
green) on 3/3 runs, then merge PR #65.** Do not weaken an assertion; do not
invent a feature.

## How

`beginTurn()` → `rollWeather()` (applies + broadcasts `weather`) → `state` →
`yourTurn`. So: wait for the actor's own `yourTurn` and read `st` from it — the
state sent with it already carries the effect. For the Item Lock check, send the
item on that same actor turn (no auto-pass underneath it).

## Acceptance criteria

- [ ] `node test/weather.mjs` → **all green on 3/3 consecutive runs**, identical
      output; no assertion weakened.
- [ ] `node test/fuzz.js` ✅ · `gameplay-tests` ✅ · `interactions` ✅ ·
      `razor-blast` ✅ · `tells-dedupe` ✅ · `abilities` ✅ ·
      `weapon-contract` ✅ · `perfect-shot` ✅ · `smoke` ✅ ·
      `playthrough-ws` ✅ · `playtest` ✅ · `playtest-matrix` ✅ 122/122.
- [ ] PR #65 is merged **only after every suite has passed**; the merge sha goes
      in the scorecard, **written after the merge and read back**.
- [ ] `HANDOFF.md` updated; the next bead written into the queue.

## Decisions taken

- **Read on the actor's own turn.** That is where the effect is.
- **Green before merged.**
