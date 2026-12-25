# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---


## Work done — bead 25 (MID-FLIGHT): PR #68 open, UNMERGED

Read the ammo off the `state` the server broadcasts **after** the action,
event-driven (`await wait('state')`) instead of a timed poll — bead 24's
recommendation. **It did not remove the flake:** 4 runs gave `119/120`,
`118/120`, `120/120`, `119/120`, always failing on a single item
(`✗ trix/siegeRocket: [] ammo 4->4`) with **no** `error` and a resolved `shot`.

**The diagnosis changed.** Bead 24 called it a broadcast-ordering race; the
evidence now says it is **game-side** — some item actions do not move their
counter even though every affected item has finite ammo (`siegeRocket 4`,
`buckshot 4`, `seekerRocket 3`, `shockProd 3`, `blink 2`, all
`kind: projectile|utility`). That is a finding about the game, not a harness
bug, and it is what bead 26 must resolve. The assertion was **not** weakened.

Other gates on this tree: fuzz ✅ 5184 · gameplay ✅ 64 · interactions ✅ 105 ·
razor ✅ · tells-dedupe ✅ 34 · weapon-contract ✅ 251 · perfect-shot ✅ 24/24 ·
abilities ✅ 19/19 · smoke ✅ · playthrough-ws ✅ CLEAN.

Beads 14 (PR #63), 16 (PR #65) and 22–25 (PR #68) are open and unmerged,
recorded as mid-flight. **Do not describe any of them as done.**

## Next task

- **Bead 26** (`~/.hermes/state/craterkings/queue/26-item-ammo-truth.md`) —
  trace one failing action, decide whether the item is unlimited by design or a
  bug, assert the truth, reach 120/120 on 3/3 runs, then merge PR #68.
- **Open and unmerged**: bead 14 (PR #63, 9/17), bead 16 (PR #65, 14/18),
  beads 22–25 (PR #68, matrix 118–120/120).
- **CK-035 filed** (Ori's Uplink has no audience in a 1v1); **CK-033 open**
  (`facing.mjs` / `e2e.js` TEST 2 random-terrain coin flips).
