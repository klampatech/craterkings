# Scorecard — Bead 129 — improvement cycle: controls cheat sheet (?) overlay

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/controls-help.mjs` **8/8**.

## Acceptance

- [x] cheat-sheet toggle + input-focus guard asserted — 8/8: no overlay
      before `?`; `?` opens it ("Controls" … "Press ? again to close");
      `?` closes it; a focused chat input (panel opened via the "Chat"
      emote) eats the `?` (types it, sheet stays closed); sheet toggles
      again after the guard press and closes clean; no page errors.
      Screenshot `test/screenshots/v129/00-sheet.png` shows the card.
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 4/4 · flow 5/5 ·
      matrix 122/122 · results-buttons 4/4 · controls-help 8/8 ·
      three-spike 23/23 (one run flaked at 22/23 on a ~3 fps software
      raster timing wait; two consecutive re-runs 23/23 — recorded as a
      spike-suite timing flake, not chased) · playthrough-ws CLEAN.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Decisions taken

- **The focus guard needs the chat panel open.** `#chatInputGame` is
  collapsed in-match until the "Chat" emote opens it; focusing it while
  collapsed silently fails (activeElement stays BODY) and the `?` toggles —
  the first run proved that (guard "failed" because the input wasn't
  focusable). The test opens the panel first, then asserts the guard.
- **Escape does not close the sheet** (it arms leave-match). The brief's
  "(or Escape)" was wrong; the assertion follows the real behavior: `?`
  toggles, Escape leaves.