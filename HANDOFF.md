# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---


## Work done — bead 26 (MID-FLIGHT): PR #68 open, UNMERGED

**The game side is fine.** `server/server.js` `handleAction()` decrements on
every item action:

```js
} else if (action.kind === 'item') {
  const it = ITEMS[action.item];
  if (!it) return send(ws, { t: 'error', msg: 'Unknown item' });
  if (!(me.loadout[action.item] > 0)) return send(ws, { t: 'error', msg: 'No ammo' });
  me.loadout[action.item]--;
}
```

and every affected item has finite ammo (`siegeRocket 4`, `buckshot 4`,
`seekerRocket 3`, `shockProd 3`, `blink 2`). So the counter **does** move; the
harness read is wrong — which is why the failure always shows `[]` (no `error`)
with a resolved `shot`.

**Not answered:** the end-to-end trace. The probe I wrote re-sent `addBot` on
every `room` broadcast (the handler stays registered), so it added several bots
and `select` failed — no `yourTurn`, timed out. Recorded, not hidden.

## Next task

- **Bead 27** (`~/.hermes/state/craterkings/queue/27-item-ammo-probe.md`) —
  drive `trix` + `siegeRocket` with a probe that sends `addBot` exactly once,
  record the message sequence, fix the harness read, reach 120/120 on 3/3 runs,
  then merge PR #68. Do not weaken the assertion.
- **Open and unmerged**: bead 14 (PR #63, 9/17), bead 16 (PR #65, 14/18),
  beads 22–26 (PR #68, matrix 118–120/120).
- **CK-035 filed**; **CK-033 open**.
