# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done — bead 84: the weather effect is read on the actor's own turn; the gate is green

**`test/weather.mjs` → 33/33 on 3/3 consecutive runs**, identical output. No
assertion weakened.

The old wire reads raced because the room was a SCORE match: with one player
and no bots, the first `endRound()` → `checkWin()` sees no blue team and
finishes the match (`gameover`), so every turn after the first `pass` was
stale. The harness now runs a **solo BEACON room** (`createRoom` with
`room: {mode:'beacon', …}` — the server reads `m.room`, the old top-level
fields were silently ignored): every `beginTurn()` is the client's own turn,
`rollWeather()` runs before `broadcastState()`, and the beacon `checkWin()`
branch can never finish without a beacon score. Each event is forced with the
`forceWeather` test hook (`CK_WEATHER_TEST=1`), the turn is advanced with
`pass`, and the read is taken on the actor's own `yourTurn` — the state sent
with it already carries the effect.

- **Moon**: a `heal` event is emitted for the actor; hp never exceeds max.
  The 8 %-of-max magnitude and the max cap are asserted on the **pure**
  `applyWeather()` (500 → 564, heal 64; 780 → 800 cap).
- **Item Lock**: the server refuses the item on the actor's own turn
  ("Item Lock: items are disabled this turn").
- **Wind Change**: the angle shifts +45° on the actor's state (90° → 135°).
- **Hurricane**: force 25 on the actor's state.
- **Thunder / Force**: broadcast with `type=electric` / beam column
  (`×1.5, x, w`); the amplification and the electric boom are asserted in
  the pure in-process section B.

Two related fixes, both keeping the game consistent:

- **`server/ai.js`**: the practice bot no longer fires an item on an Item
  Lock turn (`!match.weather?.lockItems` in the item branch) — a human
  client's bar is greyed on that turn; the bot must respect the same rule.
- **`test/playthrough-ws.js`**: the Item Lock refusal is a DESIGNED server
  response (asserted by `weather.mjs`), so it joins the `EXPECTED` list of
  legitimate refusals alongside "not your turn" / "no ammo". The harness
  fires its loadout blind (no weather tracking); the refusal under an active
  Item Lock turn is not a bug. No assertion removed.

**Gate — every suite green (run 2026-12-25 on `:3811`, `CK_WEATHER_TEST=1`):**
weather 33/33 ×3 · fuzz 5184 ✅ · gameplay 64 ✅ · interactions 105 ✅ ·
razor-blast ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ · weapon-contract
251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ · playthrough-ws CLEAN ×3 ✅ ·
playtest-matrix 122/122 ✅ · playtest ✅ (the flaky `replay ends cleanly`
check passed 3 consecutive runs; it is the documented main-side flake).

The branch also carries the merge of `origin/main` (HANDOFF + BACKLOG
conflicts resolved) so PR #65 merges cleanly.

## Next task

- **PR #65** (`feat: 16 — GunBound weather`) is the weather PR; its head is
  being fast-forwarded to `feat/ck-84-weather-own-turn` and merged on the
  green gate above. **Merge sha**: recorded in
  `~/.hermes/state/craterkings/queue/84-weather-own-turn-read.scorecard.md`
  after the merge lands — read it back from the PR before claiming it.
- **Bead 85** (`~/.hermes/state/craterkings/queue/85-weather-human-turns-only.md`)
  is next in the queue. Its brief is STALE: it assumes an alternating
  human/bot turn cycle; bead 84's solo-beacon harness already drives only
  the human's turns and is green. Close 85 against that evidence, then
  write bead 86.
- **CK-035 filed**; **CK-033 open**.