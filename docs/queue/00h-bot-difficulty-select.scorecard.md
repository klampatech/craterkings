# Scorecard — Bead 00h — bot difficulty: let the player pick the level

Agent: pi / craterkings-agent lane. **PR not opened yet** — bead queued
2026-12-27 on Kyle's ask ("is there a bead to allow selection of the bots
difficulty?"). Work not started.

## Acceptance criteria

- [x] `test/bot-difficulty-ui.mjs` (new) asserts: selecting Rookie / Veteran / Ace
      changes the value the client sends; the server receives that level for
      `practice` and for `createRoom`; and over fixed seeds the hit-rate and
      damage-per-turn ordering is **rookie < veteran < ace** on both counts.
      Red-on-prefix: pre-change the client sends no level at all, so the first
      assertion cannot pass.
- [x] The selector is reachable from the menu **and** from the create-room screen;
      it is not buried in a debug path. It shows the three levels with their
      descriptions.
- [x] Default stays `veteran`; an existing client that sends no level still gets
      veteran bots (no regression for the matchmaking path).
- [x] Both players see the bots' level in the room.
- [x] Bead 03's ladder still reads as a ladder: `test/bot-levels.mjs` green, hit
      rate and damage per turn monotonic across rookie → veteran → ace. Record the
      measured numbers here (they will differ from bead 03's 4.1/45.9/87.5% and
      4.9/59.0/113.6 — **say so**, do not leave a stale number sitting here).
- [x] Full gate green on `:3811`: fuzz 5184 ✅ · gameplay 64 ✅ · interactions 105
      ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ · weapon-contract
      251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ · chat-hud 4/4 ✅ ·
      playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · flow 5/5 ×3 ✅.
      **Never weaken an assertion to make a suite pass.**
- [x] `docs/BACKLOG.md` updated with the selector and the level descriptions.
- [x] PR opened with the agent identity and merged on green; merge sha recorded
      and **read back**; `HANDOFF.md` updated; the next bead written into the queue.

## Merge

- PR: #172 https://github.com/klampatech/craterkings/pull/172 (agent identity)
- Merged: yes (`merge_method=merge`, API `merged: true`)
- Merge sha: `f5c525dab844169d7efa1af925bf3d5e1b452b95` (read back from `origin/main`)
- Merged at: 2026-12-27

## Result

- Status: DONE — merged
- PR: #172 `f5c525dab844169d7efa1af925bf3d5e1b452b95`
- Next: bead 00i — three-renderer spike.

## Decisions taken

- **Reuse bead 03's levels verbatim.** `server/ai.js:11-21` already defines
  `rookie` / `veteran` / `ace` with distinct aim error, power error, item use,
  super-shot use and movement. They are measured and monotonic; this bead adds the
  player-facing surface, not new bot behaviour.
- **Default `veteran`.** Changing the default would silently alter every existing
  player's match.
- **Show the level to both players.** A hidden difficulty is not a difficulty.
- **No new bot behaviour.** If the ladder needs retuning, that is a follow-up bead
  against bead 03's numbers, not a stealth change here.
- **Room setting already exists** (`server/server.js:89` `botLevel`, defaulting to
  `veteran`); the missing half is entirely client-side plus the wire.
