# Scorecard — Bead 01c — the v3 loadout screen

**Agent: fill this in.** Flip every `- [ ]` to `- [x]` ONLY when you have
run the thing and it passed. Put the evidence (the command, its real output,
the file and line, the PR URL) in the *Evidence* line for that item.
The supervisor reads this file to decide whether the bead is done — an
unchecked item means the bead is NOT done.

## Acceptance

- [ ] The left column shows the portrait, name, role tags as pills, three labelled stat rows with bars and numeric text, a styled passive panel and a styled super-shot panel.
      - Evidence:
- [ ] The centre panel shows the bar legend, the three sections with subtitles, and item cards with icon, name, description, red DMG bar, blue delay bar, yellow ammo squares and the correct state tag.
      - Evidence:
- [ ] Utility items show `UTILITY, NO DAMAGE` and no damage bar.
      - Evidence:
- [ ] The right panel shows `Your loadout N of 6`, slot rows 4-9 with icon/name/ammo/working remove button, the dashed empty row, and a disabled-until-full `Pick N more to lock in` button.
      - Evidence:
- [ ] Every item has a `desc` in `shared/data.js`, and `docs/specs/abilities.md` is updated.
      - Evidence:
- [ ] The panels fill the viewport height — no dead space below.
      - Evidence:
- [ ] The bars are driven by the data, proven by a test.
      - Evidence:
- [ ] Picking and removing items still works end to end and a full loadout reaches the match.
      - Evidence:
- [ ] A before/after screenshot pair is committed under `test/screenshots/v3/`.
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
- [ ] `CK_URL=http://localhost:38xx node test/smoke.js` passes with zero page errors.
      - Evidence:
- [ ] `CK_URL=http://localhost:38xx node test/playtest.js` passes (known flake aside; rerun and note it).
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
