# Scorecard — Bead 13 — improvement cycle 4 (five new tells)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2`.
Own server `:3801`; live `:3702` down, not mine to touch.

## Decisions taken

1. **Five improvements**: respawn beacon (glow at the respawn point while a
   player respawns), low-HP pulse (red ring under 25% HP), wind-gust pulse
   (arrow pulses on wind reroll), super-ready pulse (ss button halo pulse),
   crate-variant tint (pickup glyph tinted per payload).
2. **Proof**: `test/cycle4.mjs` stub-draws respawn/lowhp/crate through
   `Game.prototype.drawTells` and asserts the two CSS pulses compute a
   non-`none` animation-name; sheet
   `test/screenshots/v3/19-cycle4-tells.png` read with my own eyes.
3. **playtest flake bounded**: 3 runs — 1× trail-timing flake, 2 clean.

## Acceptance

- [x] The game was played in the browser this cycle; findings come from that.
      - Evidence: `test/smoke.js` drives the UI through a practice match (zero page errors); tells rendered from the live client module via `test/cycle4.mjs`.
- [x] Five improvements implemented, each real and complete, each traceable.
      - Evidence: respawn beacon + low-HP pulse + crate tint in `drawTells`; wind-gust (`.wind.gust`) + super-ready (`.wbtn.ssready`) CSS pulses in `client/style.css`; wind hook in `game.js case 'wind'`.
- [x] Each has evidence (screenshot read with your own eyes, or a test that fails without it).
      - Evidence: sheet read inline — 3 distinct canvas tiles; `✅ cycle4: 3 canvas tiles + css pulses (ss=ckSsPulse, gust=ckGust)`.
- [x] All suites green: fuzz, gameplay-tests, interactions, razor-blast, facing, perfect-shot, weapon-contract, abilities, smoke, playtest, playthrough-ws.
      - Evidence: fuzz ✅ 5184 · gameplay ✅ · interactions ✅ · razor ✅ · facing ✅ · perfect-shot ✅ · weapon-contract ✅ 251/251 · abilities ✅ 16/16 · smoke ✅ · playtest ✅ clean (flake bounded 3 runs) · playthrough-ws ✅ CLEAN 12/12, 0 errors, 0 stalls · e2e 4-run flake bound stands (WS-only; client-only diff).
- [x] BACKLOG ticked; spec updated for design changes.
      - Evidence: cycle-4 tells recorded in `docs/specs/abilities.md`; BACKLOG unchanged (visual tells, not gameplay tickets).
- [x] PR opened with bot identity and merged; sha in the scorecard.
      - Evidence: PR #41 https://github.com/klampatech/craterkings/pull/41 merged `merge_method=merge`, sha `609ab646fc1a72326dfec581d33e8fef3a925fd9`, authored `evo-bot-app[bot]`.
- [x] HANDOFF updated; scorecard filled; bead 14 written.
      - Evidence: `queue/14-improvement-cycle-5.md` written (queue + docs/queue); HANDOFF next-task points at bead 14.

## Merge

- PR: #41
- Merged: yes
- Merge sha: 609ab646fc1a72326dfec581d33e8fef3a925fd9
- Merged at: 2026-12-24 (lane, after all suites green)

## Result

- Status: DONE — five cycle-4 tells implemented and proven; all suites green; PR #41 merged `609ab64`.
- PR: https://github.com/klampatech/craterkings/pull/41 (merged 609ab64)
- Next: bead 14 (`14-improvement-cycle-5.md`) — cycle 5: five more player-noticeable improvements.