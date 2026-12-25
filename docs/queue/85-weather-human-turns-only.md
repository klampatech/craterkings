# Bead 85 — drive only the human's turns, green, merge PR #65

**Goal:** bead 84 added `onMyTurn()` (wait for the actor's own `yourTurn`) but
`test/weather.mjs` is 27/31 with the reds varying (`✗ the Moon healed -150`,
`✗ the item action was not refused: []`, `✗ Hurricane set the force to 24`) —
the practice room's **bot turn runs between the force and the read**, so the
state picked up is not the one the forced weather applied to. **Drive only the
human's turns, reach all-green on 3/3 runs, then merge PR #65.** Do not weaken an
assertion; do not invent a feature.

## How

The room is a practice room with a pinned bot, so turns alternate
human → bot → human. Drive **only the human's** turns: `force(id)` arms the
weather, then wait for the **human's** `yourTurn` and read the `state` sent with
it (which carries the effect, since `beginTurn()` rolls before serialising). Do
not let the bot's turn enter the read — hold the cycle at the human's turn. For
Item Lock, send the item on that same human turn.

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

- **Human turns only.** The bot's turn is what the read was racing.
- **Green before merged.**
