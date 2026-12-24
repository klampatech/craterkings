# Scorecard — Bead 10 — every weapon: what it says AND what it looks like

**Agent: pi / craterkings-agent lane — WIP, in progress.** Flip every `- [ ]` to `- [x]` ONLY when you have
run the thing and it passed. Put the evidence (the command, its real output,
the file and line, the PR URL) in the *Evidence* line for that item.
The supervisor reads this file to decide whether the bead is done — an
unchecked item means the bead is NOT done.


## Decisions taken (WIP)

1. **Visual captures are rendered offline** from the per-item signatures in
   `shared/data.js` `ITEM_VISUALS` (shape + hue + particle, all 34 unique —
   bead 04), via a new `client/js/itemfx.js` shape registry that the game's
   own draw code and the test share. Live captures of a random match would
   not be deterministic per item; the signatures are the game's look contract.
2. **Walkers need server streaming to be drawn in-game.** `walkEntities`
   (shared/sim.js:925) simulates walkers server-side and only emits
   `walkerArrive`; the client never sees mid-walk positions. In-game walker
   animation is therefore a follow-up (server streams walker frames); this
   increment proves the walk GAIT and detonation look offline.
3. **Live logic for all 34**: `playthrough-ws.js` already uses every pool
   item live across the twelve characters with 0 errors / 0 stalls; per-item
   effect asserts are the next increment (kind-level observables: placed →
   object in state.objects; walker → walkerArrive; strike → flash event;
   utility → no damage + effect).
## Acceptance

- [ ] `test/weapon-visuals.mjs` exists and covers all 34 items, printing one line per item.
      - Evidence:
- [ ] Every item's logic is asserted and the test fails loudly on `origin/main` for at least one item.
      - Evidence:
- [ ] Every item has a distinct visual and the five kinds are visually separable.
      - Evidence:
- [ ] Every item's icon matches the item's in-game look.
      - Evidence:
- [ ] The visual captures for all 34 are committed under `test/screenshots/v3/weapons/`.
      - Evidence:
- [ ] `node test/fuzz.js` passes (5184 checks).
      - Evidence:
- [ ] `node test/gameplay-tests.js` passes.
      - Evidence:
- [ ] `node test/interactions.js` passes.
      - Evidence:
- [ ] `node test/razor-blast.mjs` passes.
      - Evidence:
- [ ] `node test/facing.mjs` passes.
      - Evidence:
- [ ] `node test/perfect-shot.mjs` passes (from bead 02).
      - Evidence:
- [ ] `node test/weapon-contract.mjs` passes (from bead 04).
      - Evidence:
- [ ] `CK_URL=http://localhost:38xx node test/smoke.js` passes with zero page errors.
      - Evidence:
- [ ] `CK_URL=http://localhost:38xx node test/playtest.js` passes (known flake aside; rerun and note it).
      - Evidence:
- [ ] `CK_URL=ws://localhost:38xx node test/playthrough-ws.js` is clean.
      - Evidence:
- [ ] `node test/e2e-local.mjs` — TEST 1 and TEST 2 pass, or the failures are shown to be the known flake by running it three times.
      - Evidence:
- [ ] The spec and `docs/specs/abilities.md` are updated for any item whose description or effect changed.
      - Evidence:
- [ ] The branch is pushed and the PR is opened against `main` with the bot identity, then **merged** with `merge_method=merge`. The merge sha is recorded below.
      - Evidence:
- [ ] `HANDOFF.md` is updated.
      - Evidence:
- [ ] The scorecard is filled in with the evidence and committed.
      - Evidence:

## Merge

- PR: #
- Merged: no
- Merge sha:
- Merged at:

## Result

- Status: NOT STARTED
- PR:
- Tests run (command -> result):
- Notes / what is still open:
