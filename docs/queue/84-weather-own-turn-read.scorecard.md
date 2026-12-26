# Scorecard — Bead 84 — read the effect on the actor's own turn (repo copy; the
# signal copy lives in `~/.hermes/state/craterkings/queue/`)

Agent: pi / craterkings-agent lane. Branch `feat/ck-84-weather-own-turn`;
own server `:3811` (`CK_WEATHER_TEST=1`). The live `:3702` and preview
`:3703` were never touched.

## Acceptance criteria

- [x] `node test/weather.mjs` → **33/33 on 3/3 consecutive runs**, identical
      output; no assertion weakened. (Read on the actor's own `yourTurn`:
      `beginTurn()` rolls weather before `broadcastState()`, and the room is a
      solo BEACON room so every turn is the client's own and `checkWin()`'s
      beacon branch can never finish it — a solo SCORE room ended on the first
      `endRound`, which is what killed the old reads.)
- [x] Gate, one consistent pass on `:3811` (2026-12-25): fuzz 5184 ✅ ·
      gameplay 64 ✅ · interactions 105 ✅ · razor-blast ✅ · tells-dedupe 34 ✅ ·
      abilities 19/19 ✅ · weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ ·
      smoke ✅ · playthrough-ws CLEAN ×3 ✅ · playtest ✅ (flaky
      `replay ends cleanly` passed 3 consecutive runs) · playtest-matrix
      122/122 ✅.
- [ ] PR #65 merged **only after every suite passed**; merge sha written after
      the merge and read back. → merge sha is recorded in the queue scorecard
      (`~/.hermes/.../84-weather-own-turn-read.scorecard.md`) after the merge
      lands; the head is fast-forwarded to this branch first.
- [ ] `HANDOFF.md` updated (done — see repo); next bead (85) exists in the
      queue and is STALE — close it against bead 84's evidence, then write 86.

## Decisions taken

1. **Solo BEACON room as the harness.** The old reads raced because a solo
   SCORE room finishes on the first `endRound` (no blue team → `checkWin`
   → `finish`). Beacon's `checkWin` branch can never finish without a beacon
   score, and weather rolls once per turn in every mode — the mode is a test
   vessel, not a feature change.
2. **Bot respects Item Lock** (`server/ai.js`): the bot no longer fires an
   item on a locked turn — the human client's bar is greyed there; the same
   rule applies to the bot. No test weakened.
3. **Item Lock refusal joins `EXPECTED`** in `playthrough-ws.js`: it is a
   designed server response (asserted by `weather.mjs`); the harness fires
   blind without tracking weather. Nothing removed from the check.