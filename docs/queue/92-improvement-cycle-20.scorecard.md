# Scorecard — Bead 92 — improvement cycle 20: browser proof of the fighter-select / loadout UI

Agent: pi / craterkings-agent lane. **PR #89 MERGED**: sha
`872fea29f60d37050809e520a9d7e296ac6eac11`, merged_at 2026-12-26T06:05:50Z
(read back; `origin/main` heads at it).

## Acceptance criteria

- [x] `test/loadout-ui.mjs` → **4/4 on 3/3 runs**; no existing assertion
      weakened. Practice room (size 1), UI flow only:
      - the loadout screen renders Marlo's **whole 10-item pool** in its three
        groups (Attack / Traps and movement / Ultimates);
      - six picks set `#loadoutCount` to `6/6` and enable
        `#btnSubmitLoadout` ("Lock in loadout");
      - submitting locks the loadout and the practice channel auto-starts:
        `#game` shows with 6 item buttons carrying `×<ammo>` metas.
- [x] Screenshot looked at with own vision (`test/screenshots/v92/`):
      `01-six.png` shows six ✓ Packed pool cards, the "Your loadout 6/6"
      panel with six entries and the enabled brass "Lock in loadout" button.
- [x] Full gate green on `:3811`: fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
      weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
      weather-hud 15/15 ✅ · wind-hud 5/5 ✅ · timer-stamina 5/5 ✅ ·
      item-bar 4/4 ✅ · turn-order 3/3 ✅ · playthrough-ws CLEAN ✅ ·
      matrix 122/122 ✅ · loadout-ui 4/4 ×3 ✅. `playtest.js` flake:
      documented intermittent main-side (2/3 red) — not chased.
- [x] PR #89 opened with the agent identity, merged on green; merge sha
      `872fea2…` written after the merge and read back.
- [x] `HANDOFF.md` updated; bead 93 written into the queue.

## Decisions taken

- **Label is "Lock in loadout", not "To battle!"** — the brief's guessed
  label was wrong; the assertion is enabled + `6/6`, and the render label is
  recorded here and in the screenshot.
- **Browser proof, not new gameplay.** The loadout rules are beads 26/34's;
  this closes the select/loadout render loop.