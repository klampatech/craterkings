# Scorecard — Bead 127 — improvement cycle: results-overlay-vs-menu handoff

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.

## Acceptance

- [x] `results-buttons-ui.mjs` asserts the handoff and passes — 4/4:
      **Back to rooms** lands on the room browser (`#menu`) with `#results`
      hidden and exactly one overlay visible; Play-again still returns to a
      live `#game`; no page errors. Nothing weakened — the assertion was
      added (the old line explicitly skipped the defect).
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 (with CK_WEATHER_TEST=1) ·
      weapon-contract 251/251 · perfect-shot 24/24 · smoke · chat-hud 4/4 ·
      flow 5/5 · matrix 122/122 · results-buttons 4/4 · three-spike 20/20 ·
      playthrough-ws CLEAN (0 err, 0 stall).
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge.

## Root cause (found, not guessed)

The carried defect was real: **Back to rooms** hid `#results` and sent
`leaveRoom`, but `leaveRoom` → `abortMatch` broadcast a SECOND `gameover`
(the match had already finished), and `onGameOver` re-showed `#results` on
top of the menu. Mutation trace: shown → hid → shown. Fix: `abortMatch`
now skips the broadcast when the match was already over (`wasOver` guard);
the room still clears and the client still lands on `#menu`.

## Decisions taken

- **The landing is `#menu`, not `#room`.** Practice size 1: the only human
  leaving deletes the room, so "Back to rooms" returns to the room browser
  (menu). The first assertion expected `#room` and was wrong; corrected to
  the actual, correct handoff.
- **Fix at the server broadcast, not the client.** A duplicate `gameover`
  for an already-finished match is wrong on its own; guarding `abortMatch`
  fixes the stacking at the source and keeps every other abort path (live
  match) unchanged.