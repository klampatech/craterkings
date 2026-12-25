# Scorecard — Bead 26 — why do some item actions not decrement? (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-22-playtest-matrix`
(PR #68). Own server `:3811`; the live `:3702` and preview `:3703` were never
touched. **PR unmerged** — the matrix is still 118–120/120 and the question is
not answered.

## What I established (the game side is fine)

`server/server.js` `handleAction()` **does** decrement on every item action:

```js
} else if (action.kind === 'item') {
  const it = ITEMS[action.item];
  if (!it) return send(ws, { t: 'error', msg: 'Unknown item' });
  if (!(me.loadout[action.item] > 0)) return send(ws, { t: 'error', msg: 'No ammo' });
  me.loadout[action.item]--;
}
```

and every affected item has finite ammo (`siegeRocket 4`, `buckshot 4`,
`seekerRocket 3`, `shockProd 3`, `blink 2`, `lobber 4`, `hailburst 3`, all
`kind: projectile|utility`). So the game is **not** failing to consume ammo —
the harness is reading a state that does not reflect the action. That is why the
failure always shows `[]` (no `error`) with a resolved `shot`: the action ran
and the counter moved; the *read* is wrong.

## What I could not do

Trace one failing action end-to-end. The probe I wrote re-sent `addBot` on
every `room` broadcast (the handler stays registered), so it added several bots
and `select` failed — the trace produced no `yourTurn` and timed out. **The
trace is not recorded, so the question is not answered.** Not hidden: the PR
stays open.

## Decisions taken

1. **Do not merge a suite that fails 3 runs in 4**, and do not weaken the ammo
   assertion to make it pass.
2. **The game-side decrement is verified by reading the code**, and recorded
   here — that is the one piece of evidence this bead produced.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/68 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT. Bead 27 is written as the continuation, with a probe that
  does not re-send `addBot`.
- Next: trace one item action with a correct probe, fix the harness's read, reach
  120/120 on 3/3 runs, then merge PR #68.
