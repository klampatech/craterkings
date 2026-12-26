# Scorecard — Bead 87 — improvement cycle 15: browser proof of the weather HUD

Agent: pi / craterkings-agent lane. **PR #79 MERGED**: sha
`3c4bf1f779d308bee4561c74d9d9d5c0414fbdc8`, merged_at 2026-12-26T03:43:34Z
(read back; `origin/main` heads at it).

## What landed

The browser render was **broken**: `client/js/game.js` has `case 'weather'`,
but `'weather'` was missing from `MATCH_MSGS` in `main.js`, so
`game.handle()` never saw the message — `#weatherLabel` never updated and
Item Lock never greyed the bar client-side. The wire rules were asserted
(`weather.mjs`), the render was not. One-word routing fix (`'weather'` joins
`MATCH_MSGS`) + `test/weather-hud.mjs`: solo BEACON room driven over the
client's own socket (WebSocket captured via `evaluateOnNewDocument`), each
event forced with the `forceWeather` test hook and read on the actor's own
turn.

## Acceptance criteria

- [x] `test/weather-hud.mjs` → **15/15 on 3/3 runs**, identical output; no
      existing assertion weakened. Label text per id (`🌕 Moon`,
      `🌀 Wind Change`, `🌪 Hurricane`, `⚡ Thunder`, `☀ Force Beam`,
      `🔒 Item Lock`) + `.on` class; no-weather reads `No weather` with `.on`
      off and all 3 item buttons enabled; **Item Lock: all 3 item buttons
      DISABLED while the shot buttons stay enabled** (the lock, not a lost
      turn — solo room, own turn).
- [x] Screenshots looked at with own vision (`test/screenshots/v87/`):
      `02-itemlock.png` shows `🔒 Item Lock` beside the wind gauge with the
      three item buttons greyed while Shot 1/2 + Swarm are live on
      "YOUR TURN — 20s"; `01-moon.png` shows `🌕 Moon` with the bar enabled.
- [x] Full gate green on `:3811`: fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
      weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
      playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · weather 33/33 ✅ ·
      hud 15/15 ×3 ✅. `playtest.js`: the documented main-side flake
      (1/3 red in the batch run) — not chased as a regression (AGENTS.md §5).
- [x] PR #79 opened with the agent identity, merged on green; merge sha
      `3c4bf1f…` written after the merge and read back.
- [x] `HANDOFF.md` updated; bead 88 written into the queue.

## Decisions taken

- **Routing fix, not new gameplay.** The HUD code already existed; it was
  simply never fed. No tell duplicated (tells-dedupe 34 ✅).
- **Solo BEACON room** for the proof: own turn every turn, so a greyed bar is
  unambiguously the LOCK. The practice-room (bot-alternating) variant would
  make "greyed" ambiguous with "not your turn".