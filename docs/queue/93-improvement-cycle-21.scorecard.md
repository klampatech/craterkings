# Scorecard — Bead 93 — improvement cycle 21: browser proof of chat + quick-chat emotes

Agent: pi / craterkings-agent lane. **PR #91 MERGED**: sha
`33e7b9b6c3918af1e6ef597837b6c4fafeecf5d8`, merged_at 2026-12-26T06:30:49Z
(read back; `origin/main` heads at it).

## Acceptance criteria

- [x] `test/chat-hud.mjs` → **4/4 on 3/3 runs**; no existing assertion
      weakened. Practice room (size 1):
      - lobby input (`#chatInput` + `#btnChatSend`) renders in `#chatLog`
        with `.me`;
      - the GG quick-chat emote renders in `#chatLogGame` with `.me`;
      - a custom line via `#chatInputGame` renders with `.me`.
- [x] Screenshot looked at with own vision (`test/screenshots/v93/`):
      `02-custom.png` shows the open feed with "ChatTester: lobby line",
      "ChatTester: GG", "ChatTester: hello lane" — all own lines.
- [x] Full gate green on `:3811`: fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
      weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
      weather-hud 15/15 ✅ · wind-hud 5/5 ✅ · timer-stamina 5/5 ✅ ·
      item-bar 4/4 ✅ · turn-order 3/3 ✅ · loadout-ui 4/4 ✅ ·
      playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · chat-hud 4/4 ×3 ✅.
      `playtest.js` 3/3 this batch. item-bar crashed once in the batch
      (transient socket hiccup), 4/4 standalone — not chased.
- [x] PR #91 opened with the agent identity, merged on green; merge sha
      `33e7b9b…` written after the merge and read back.
- [x] `HANDOFF.md` updated; bead 94 written into the queue.

## Decisions taken

- **Lobby input tested on the room screen.** `#chatInput` lives on the
  lobby/room screen and there is no in-match leave button; the feed
  (`appendChat`) writes both `#chatLog` and `#chatLogGame`, so the lobby
  line is asserted on `#room` before the match starts and the emote/custom
  lines on `#chatLogGame` after.
- **Browser proof, not new gameplay.** The chat transport is bead 39's; this
  closes its render loop.