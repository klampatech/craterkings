# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---


## Work done — bead 28 (MID-FLIGHT): PR #68 open, UNMERGED

`finishAction()` (~515) does the GunBound advance correctly: `me.due +=
delayTotal` then re-sorts, so the actor's own due grows and the other player comes
next. Bead 27's trace showed the **bot** as actor in three consecutive `state`
broadcasts, which means the **client was never selected** — it is not in
`this.players`, so `alive.sort((a,b) => a.due - b.due)` always had the bot first
and the client's actions were never exercised. The probe's `select` is the
suspect (refused with `"Pick exactly 6 loadout items"` / duplicate character /
fewer than six valid items).

**Not fixed here** — the confirming trace was not produced in this window.
Recorded, not hidden; PR #68 stays open.

## Next task

- **Bead 29** (`~/.hermes/state/craterkings/queue/29-matrix-client-in-match.md`)
  — print the messages around `select` and `matchStart.players` to confirm the
  client is (or is not) a player, fix the probe/room setup so it is, reach
  120/120 on 3/3 runs, then merge PR #68. Do not weaken the assertion.
- **Open and unmerged**: bead 14 (PR #63, 9/17), bead 16 (PR #65, 14/18),
  beads 22–28 (PR #68).
- **CK-035 filed**; **CK-033 open**.
