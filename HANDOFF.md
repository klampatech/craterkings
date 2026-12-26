# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done — beads 84 → 86: weather reads green on the actor's own turn; PR #65 merged; CK-035 resolved

**Bead 84 — PR #65 MERGED** (sha `912af35efb2ab23588e07a69bbf2f411e02c3d95`,
merged_at 2026-12-26T02:54:42Z; `origin/main` headed at it). `test/weather.mjs`
is **33/33 on 3/3 runs**: each event is read on the actor's own `yourTurn` in
a solo **BEACON** room (`beginTurn()` rolls weather before
`broadcastState()`; the beacon `checkWin()` can never finish it — a solo SCORE
room ended on the first `endRound`, which is what killed the old reads). The
8 %-of-max magnitude and the max cap are asserted on the pure
`applyWeather()`; Item Lock refuses the item on the actor's turn; Wind Change
+45°; Hurricane force 25; Thunder/Force broadcast their fields. Related fixes:
the practice **bot respects Item Lock** (`server/ai.js`), and the Item Lock
refusal joined `EXPECTED` in `playthrough-ws.js` (it is a designed response;
the harness fires blind).

**Bead 85** closed on bead 84's evidence (its "human turns only" premise is
subsumed by the solo harness; PR #65 merged).

**Bead 86 — PR #77 MERGED** (sha `6468e3e50e1f7569f94f32aa4f5bb2bb8ced0325`,
merged_at 2026-12-26T03:18:07Z). **CK-035 resolved as correct-as-designed**:
the Uplink pings the last ENEMY hit (`team !== me.team` filter); a true solo
room has no enemy — the no-op is by design. The balance-altering variants
were rejected. No gameplay change.

Gate on this tree (`:3811`, `CK_WEATHER_TEST=1`): fuzz 5184 ✅ · gameplay 64 ✅ ·
interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · weather 33/33 ✅. `playtest.js`
shows the documented main-side flake (`replay ends cleanly` / ammo checks) —
2/3 passes in the batch run; not chased as a regression (AGENTS.md §5).

## Next task

- **Bead 87** (`~/.hermes/state/craterkings/queue/87-improvement-cycle-15.md`)
  — browser proof of the weather HUD: `#weatherLabel` text per weather id and
  the Item Lock greyed bar, screenshotted and looked at; green; PR; merge.
- **CK-033 stays filed** (terrain-luck coin flip in `facing.mjs`/`e2e.js`;
  fixes were rejected as scope creep/weakening).