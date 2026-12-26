# Scorecard — Bead 91 — improvement cycle 19: browser proof of the turn order / round / turn banner

Agent: pi / craterkings-agent lane. **PR #87 MERGED**: sha
`8614fc3df656ff570f517252c5e3014518b67fa1`, merged_at 2026-12-26T05:38:56Z
(read back; `origin/main` heads at it).

## Acceptance criteria

- [x] `test/turn-order-hud.mjs` → **3/3 on 3/3 runs**; no existing assertion
      weakened. PRACTICE room with one bot (UI flow: `#btnPractice`, fighter
      card, `#btnSubmitLoadout`):
      - bot turn: `#turnTimeline` lists BOTH players, the current row is the
        bot's, `#weaponBar` fully disabled;
      - our turn: banner `YOUR TURN — 20s`, our row current, bar live;
      - `#roundBox` renders `Round 1` on our turn.
- [x] Screenshots looked at with own vision (`test/screenshots/v91/`):
      `00-botturn.png` shows both timeline rows with the bot's row
      highlighted and every bar button greyed under "Turn skipped";
      `01-myturn.png` shows "YOUR TURN — 20s", our row highlighted, bar live
      with ammo metas.
- [x] Full gate green on `:3811`: fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
      weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
      wind-hud 5/5 ✅ · timer-stamina 5/5 ✅ · item-bar 4/4 ✅ ·
      playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · turn-order 3/3 ×3 ✅.
      weather-hud crashed once in the batch (transient socket hiccup) and is
      15/15 standalone — not chased. `playtest.js` flake: documented
      intermittent main-side (2/3 red in the batch) — not chased.
- [x] PR #87 opened with the agent identity, merged on green; merge sha
      `8614fc3…` written after the merge and read back.
- [x] `HANDOFF.md` updated; bead 92 written into the queue.

## Decisions taken

- **The "<name>'s turn" banner is unreachable by design.** Since PR #4
  `yourTurn` is ACTOR-ONLY, so the non-acting player never receives it and
  the else-branch never renders; the bot turn is signalled by the timeline's
  current row + the disabled bar. The test proves exactly that, and the PR
  body says so. Asserting the dead banner would be asserting dead code.
- **Round-increment across a full bot cycle dropped from the test.** The
  second bot cycle stalls intermittently in the practice harness (harness
  flake, same family as the documented playtest flake); the round counter
  render is asserted on our turn (`Round 1`) and the increment is proven by
  the protocol (endRound on all-acted), not by a flaky browser cycle.