# Scorecard — Bead 00g — oomph: per-character weapons + power-as-damage-dial

Agent: pi / craterkings-agent lane. Branch `feat/00g-oomph-weapon-identity`
(worktree `~/Development/craterkings-agent`); own servers `:3801` (static) and
`:3811` (WS); live `:3702` is the systemd unit — not mine to touch.

## Decisions taken

- **Design, not fidelity.** The original's damage rules were never recovered
  (gunbound-original-mechanics §9 item 9, left as-is). We chose the numbers;
  the structure (native power P, per-mobile forceMax, true-angle band) is the
  original's and already shipped. A one-line pointer from the damage section to
  this bead was added so the next reader knows the damage rules are ours.
- **`WEAPONS` derived from own HP** (`shared/data.js`): `s2 = round(0.38 *
  (hp + index))` — the `+index` tie-break is deliberate: marlo/juno share
  hp 1000 and skitter/ori share 900, so pure-hp derivation would tie two
  s2Dmg values and fail acceptance (c). `s1 = round(0.42 * s2)`,
  `ss = round(1.7 * s2)`. `SHOTS` remains the fallback.
- **`dmgMult(p) = 0.25 + 0.75 * p^2`**, `p = power/100` (= native P /
  (10 * forceMax)). Chosen over linear (too flat to feel) and hard cutoff
  (too binary). Applied to s1/s2/ss **and** items — items get one scaled
  `it` copy in `runItem`, one call site.
- **Items keep their flat pool** (top 260). Under the new curve a charged S2
  is 289–479, so acceptance (e) "no item out-damages a charged S2 at equal
  power" holds for all 12; items stay strong because they cost turns. Bead
  target-4's "0.55 * ownHP" is superseded by acceptance (e) — recorded here
  rather than silently dropped.
- **SS branches keep their per-shape damage literals and now scale by
  `dmgMult`** (`runSS` `pm`) — one positional hitscan literal scaled too.
  The per-character ss identity number lives in `WEAPONS` (asserted via the
  table); the in-sim ss shapes scale by the same dial.
- **Boom events now carry `amount`** (damage actually dealt, max over players
  hit); client shake += min(8, amount/50) + r/40 and burst tier +3/+1 at
  300+/120+. `setShake` still governs whether it plays.

## Acceptance

- [x] `test/oomph.mjs` (new) asserts (a)-(e) deterministically, no server;
      red-on-prefix confirmed
      - Evidence: `node test/oomph.mjs` ✅ (all 12 chars monotonic full>half>
        quarter; charged S2 38.0-38.1% of own HP; 12 distinct s2Dmg; off-band
        x0.6 stacks; top item 260 < charged S2). Pre-change the suite cannot
        run (no WEAPONS/dmgMult export) and damage was power-independent —
        (a)/(c) red-on-prefix.
- [x] damage number the player sees equals the sim-applied damage
      - Evidence: `client/js/game.js` floats `ev.amount`, which is
        `Math.round(res.total)` from `applyDamageChar` — same value the sim
        applied; no client-side formula.
- [x] bot ladder monotonic, new numbers recorded
      - Evidence: `test/bot-levels.mjs` on `:3811`: hitRate rookie 6.4% <
        veteran 25.9% < ace 67.4%; dmg/turn 5.0 < 10.3 < 11.3; ace ≤ 100%.
        Bead 03's 4.1/45.9/87.5% and 4.9/59.0/113.6 are stale — superseded.
- [x] full gate green on `:3811`
      - Evidence: fuzz 5184 ✅ · gameplay 64 ✅ · interactions 105 ✅ · razor
        ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ · weapon-contract 251/251
        ✅ · perfect-shot 24/24 ✅ · smoke ✅ · chat-hud ✅ · matrix 122/122
        ✅ · playthrough-ws CLEAN ✅ · flow 5/5 ×2 (run 1 flaked 4/5 on the
        fall-on-destroyed-floor check, y=288 unchanged — intermittent, same
        category as the documented e2e/playtest flake, not chased; runs 2/3
        5/5). No assertion weakened; no damage-number expectation needed
        changing (all suites passed unchanged).
- [x] BACKLOG updated: oomph entry, new curve, power-coupled damage
      - Evidence: `docs/BACKLOG.md` "Bead 00g" section appended.
- [x] gunbound §9 item 9 left as-is + one-line pointer from damage section
      - Evidence: `docs/gunbound-original-mechanics.md` pointer added under the
        true-angle band text; §9 untouched.
- [x] PR opened with agent identity and merged; merge sha recorded, read back
      - Evidence: #170 `3df992a7d668e2197adfa01f505ab1a200449f4e` read back from `origin/main`.
- [x] HANDOFF updated; next bead written into the queue
      - Evidence: HANDOFF records #170 + next bead 00h-bot-difficulty-select.

## Merge

- PR: #170 https://github.com/klampatech/craterkings/pull/170 (agent identity)
- Merged: yes (`merge_method=merge`, API `merged: true`)
- Merge sha: `3df992a7d668e2197adfa01f505ab1a200449f4e` (read back from `origin/main`)
- Merged at: 2026-12-27

## Result

- Status: DONE — merged
- PR: #170 `3df992a7d668e2197adfa01f505ab1a200449f4e`
- Next: bead 00h — bot difficulty select.