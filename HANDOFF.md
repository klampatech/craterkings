# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---


## Work done — bead 21: the improvement-cycle chain is CLOSED (docs only)

**No code changed.** Cycles 6–11 each appended a byte-identical copy of the same
five HUD tells instead of a new one (six copies of the ssburst assignment, of
the yourturn / ssburst / chargeflash / shield-shimmer draw blocks, and of `.low` +
`@keyframes ckLow`); every suite stayed green, so it shipped, and the game drew
each tell six times per frame. **PR #57** (sha `321d054b2c7b7cc8d2fe41d26a5ef122f9a26166`)
removed the duplicates and added `test/tells-dedupe.mjs` — 34 checks, every tell
kind and keyframe exactly once. This bead records the closure and adds nothing.

**Decisions:** no new tell here (a seventh copy would repeat the failure being
closed); do not start another cycle bead — the chain restarts only when the queue
is empty; take the first incomplete bead in the supervisor's order.

### Suites (this tree)

fuzz ✅ 5184 · gameplay ✅ 64 · interactions ✅ 105 · razor ✅ ·
**tells-dedupe ✅ 34** · weapon-contract ✅ 251 · perfect-shot ✅ 24/24 ·
abilities ✅ 19/19 · smoke ✅ · playthrough-ws ✅ CLEAN ·
playtest ⚠️ `PASS / 2 FAILED / 2 FAILED` over 3 runs (documented flake) ·
facing ⚠️ 0/3 (CK-033 coin flip).

## Next task

- **Bead 14** (PR #63, turn economy) and **bead 16** (PR #65, weather) are both
  open and unmerged, recorded as mid-flight — finish their harnesses.
- **CK-033 open**: `facing.mjs` and `e2e.js` TEST 2 are random-terrain coin
  flips that reproduce on `main`.
- The improvement chain is **CLOSED** — do not append another cycle bead.
