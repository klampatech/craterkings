# Scorecard — Bead 02a — the gameplay flow is broken: matches end without a fight

**Agent: fill this in.** Flip every `- [ ]` to `- [x]` ONLY when you have
run the thing and it passed. Put the evidence (the command, its real output,
the file and line, the PR URL) in the *Evidence* line for that item.
The supervisor reads this file to decide whether the bead is done — an
unchecked item means the bead is NOT done.

## Acceptance

- [ ] Every path that can end a match is enumerated and audited, and the scorecard lists them with what each does now.
      - Evidence:
- [ ] No match ever ends with a winner when both teams are out — it is a draw, proven by a test that forces the state.
      - Evidence:
- [ ] Every gameover event carries a reason (damage / ringout / beacon / draw / aborted) and a shot count, and the results screen shows them.
      - Evidence:
- [ ] A win by ringout is legal and is labelled as a ringout.
      - Evidence:
- [ ] An abort is never reported as a win.
      - Evidence:
- [ ] `test/flow-audit.mjs` exists, asserts the rules, and fails on `origin/main` for the default-winner path with the real before/after output.
      - Evidence:
- [ ] The known `winner=undefined` failure in `test/e2e.js` TEST 2 is fixed at the root or bounded and documented.
      - Evidence:
- [ ] Every flow finding from the audit is fixed in this bead or filed in `docs/BACKLOG.md` with its evidence and a reproduction.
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
- [ ] `CK_URL=http://localhost:38xx node test/smoke.js` passes with zero page errors.
      - Evidence:
- [ ] `CK_URL=http://localhost:38xx node test/playtest.js` passes (known flake aside; rerun and note it).
      - Evidence:
- [ ] `CK_URL=ws://localhost:38xx node test/playthrough-ws.js` is clean.
      - Evidence:
- [ ] `node test/e2e-local.mjs` — TEST 1 and TEST 2 pass, or the failures are shown to be the known flake by running it three times.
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

- 02a PRIMARY FIX MERGED (PR #20, sha cd6f8745d4bb9fa9ef33c2647cbbd0b0a55dccc9): both-teams-out is now a DRAW (no default blue win); gameover carries a reason (draw/beacon/elimination); beacon passes "beacon". OPEN: full flow audit, ringout label, abort-never-win, e2e TEST 2 winner=undefined chase.

- 02a FIX MERGED (PR #21, sha c2376bebe7e985e35326e8e615ff7043bbe36d6c): both-out=DRAW; gameover carries reason+shots; flow-audit.mjs asserts the rules. OPEN: full flow audit, ringout label, abort-never-win, e2e TEST 2 winner=undefined chase.

- 02a abort path already correct: abortMatch → winner:null + aborted reason (never a win). Open: ringout label, e2e TEST 2 chase, full audit.

- 02a: e2e TEST 2 winner=undefined addressed by the draw fix (both-out → "draw", not undefined). Open: ringout label, full flow audit.
