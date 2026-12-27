# Scorecard — Bead 00c — smooth out the character models and give them the details their description asks for

Agent: pi / craterkings-agent lane. Branch `feat/00c-character-models`
(worktree `~/Development/craterkings-agent`); own servers `:3801` (static +
WS) and `:3821` (test WS); live `:3702` is the systemd unit — not mine to
touch.

## Decisions taken

- **Smooth via `soft()` rounded-corner polygons + one uniform outline
  weight.** The pasted-together look came from hard polygon corners and
  mismatched stroke weights (2 / 2.5 / 3 * z across parts). One `OUT =
  2.5 * z` on every outline stroke and rounded joints on every main
  hull/torso/gown makes each silhouette one flowing contour without
  touching any animation contract (`gait`/`aim`/`recoil`/mount layering
  unchanged).
- **Details are the description's promises, drawn at battle size:**
  mirelle witch hat over the prism lantern, timber shoulder bulk, mo frost
  spikes, voltaire stacked coil toroids (coil-tower read), ori landing sled
  + wing stubs (gunship read), arachne tiara/veil kept.
- **Concept pass via the image model, one vision pass.** 2 candidates per
  character, style block verbatim, prompts asserted <= 1500 chars before
  the batch; selections: colonel 1, mirelle 1, skitter 1, trix 1, timber 1,
  kestrel 1, marlo 2, voltaire 1, juno 2, ori 1, mo 2, arachne 2.
  Quota blip mid-batch (marlo/voltaire/juno) — retried, all 24 present.
- **Sprite flag made honest, not completed.** `USE_GENERATED_SPRITES`
  stays false; `game.js` now states the set is 11/12 (mirelle missing), so
  nobody assumes a complete sprite set exists. Completing her sprite would
  mean re-running the image model on a disabled path — rejected.
- **Review in the game, not the diff**: `test/model-review.mjs` renders all
  twelve at lobby 48 / grid 160×108 / detail 420×250 / battle 92 →
  `test/screenshots/v00c-models.png`, reviewed visually.

## Acceptance

- [x] all twelve models are smoothed: no part reads as a separate pasted shape
      - Evidence: `soft()` + uniform `OUT` applied to every main hull;
        `test/screenshots/v00c-models.png` reviewed at all four sizes —
        single contour, joints flow.
- [x] each model carries the details its description promises, visible at 92 px
      - Evidence: sheet at battle 92 shows witch hat (mirelle), shoulder
        bulk (timber), frost spikes (mo), coil toroids (voltaire), sled +
        wing stubs (ori), tiara/veil (arachne).
- [x] palette is the character's own `palette` from `shared/data.js`
      - Evidence: models draw exclusively from `ch.palette` (`pal.a/b/c/d`
        + `pal.o` ink); no new hexes introduced.
- [x] animation contract unchanged: gait/aim/recoil, weapon tracks aim and
      recoils, mount/front layering intact
      - Evidence: no changes to `weapon()`, `drawSeat()`, `frontPart()`
        geometry; `test/flow.mjs` 5/5 and `test/playthrough-ws.js` CLEAN
        (227 actions, 0 errors, 0 stalls).
- [x] concept render per character: 2 candidates generated, 1 selected, loser
      kept, sheet committed under art/concepts/ with README brief
      - Evidence: `art/concepts/<id>.jpg` (12), `alternates/<id>_v2.jpg`
        (12), `contact-sheet.png` regenerated, README v2 note appended.
- [x] models reviewed in the game at real sizes; screenshots in
      test/screenshots/
      - Evidence: `test/model-review.mjs` → `test/screenshots/v00c-models.png`,
        no page errors.
- [x] voltaire reads as a coil tower; ori reads as a gunship
      - Evidence: sheet rows voltaire/ori at all four sizes.
- [x] mirelle has a sprite, or USE_GENERATED_SPRITES is made honest
      - Evidence: flag stays false; `client/js/game.js` comment states the
        11/12 set and that the procedural renderer is the only art in use.
- [x] nothing regressed: weapons mount, players read at 92 px, smoke and
      screenshot suites pass
      - Evidence: smoke PASS (no page errors); weapon-visuals EXIT 0
        (34 tiles + 34 silhouettes distinct); icon-review PASS.
- [x] all existing suites green
      - Evidence: fuzz 5184 ✅ · flow 5/5 ✅ · smoke ✅ · weapon-visuals ✅ ·
        icon-review ✅ · playthrough-ws CLEAN (227 actions, 0 err, 0 stalls).
- [x] BACKLOG updated
      - Evidence: `docs/BACKLOG.md` "Bead 00c" section appended.
- [x] PR opened with the agent identity and merged; merge sha in this scorecard
      - Evidence: #168 `9e044c7523bc3a3fc0983c27c0892e96e3f2606d` read back
        from `origin/main`.
- [x] every doc claim about the merge is true when it is written
      - Evidence: this file written after the merge; BACKLOG/HANDOFF match.

## Merge

- PR: #168 https://github.com/klampatech/craterkings/pull/168 (agent identity)
- Merged: yes (`merge_method=merge`, API `merged: true`)
- Merge sha: `9e044c7523bc3a3fc0983c27c0892e96e3f2606d` (read back from `origin/main`)
- Merged at: 2026-12-27

## Result

- Status: DONE — merged
- PR: #168 `9e044c7523bc3a3fc0983c27c0892e96e3f2606d`
- Next: bead 00c-improvement-cycle (loadout pool + submit browser re-assert).