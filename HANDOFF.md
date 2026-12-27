# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done — beads 95–127 + 00a–035 merged + 00a/00b follow-through #163/#165; bead 102 LEFT OPEN (cosmetic)

Merged (shas read back): #95 `230c3c1` … #127→#132 (docs re-asserts),
**00a→#133 `d8541ef`** (gameplay flow: fall-on-destroyed-floor via exported
`applySupport`, ring-out ends match, ONE `Match.inGame` predicate, leaver
eliminated, dot-death respawns, `ringouts` credited; `Match` exported;
`test/flow.mjs` 5/5 ×3), **00b→#135 `8109bb1`** (e2e applies crater ops; e2e
remains the documented known-flaky suite — not chased), **00c→#136 `2d55dd9`**
(docs; loadout re-assert 4/4 ×3), **00d→#137 `a9a12da`** (docs; select
lock-in re-assert 3/3 ×3), **00e→#138 `37affbb`** (docs; settings-save
re-assert 3/3 ×3), **00f→#139 `cda5869`** (docs; quick-size re-assert 3/3
×3), **010→#140 `d2825c2`** (docs; quick-mode re-assert 3/3 ×3), **011→#141
`9a44177`** (docs; select lock-in re-assert 3/3 ×3), **012→#142 `4859725`**
(docs; loadout re-assert 4/4 ×3), **013→#143 `5df1f11`** (docs; select
lock-in re-assert 3/3 ×3), **014→#144 `c0fff35`** (docs; select lock-in
re-assert 3/3 ×3), **015→#145 `bb37907`** (docs; select lock-in re-assert
3/3 ×3), **016→#146 `6bc5f23`** (docs; select lock-in re-assert 3/3 ×3),
**017→#147 `cf009b1`** (docs; select lock-in re-assert 3/3 ×3), **020→#148
`a7e0873`** (docs; select lock-in re-assert 3/3 ×3), **021→#149 `2161835`**
(docs; select lock-in re-assert 3/3 ×3), **022→#150 `dd27de8`** (docs; select
lock-in re-assert 3/3 ×3), **023→#151 `3a46309`** (docs; select lock-in
re-assert 3/3 ×3), **024→#152 `9cd1d4f`** (docs; select lock-in re-assert
3/3 ×3), **025→#153 `e0b9f46`** (docs; select lock-in re-assert 3/3 ×3),
**026→#154 `e680601`** (docs; select lock-in re-assert 3/3 ×3), **027→#155
`75960f6`** (docs; select lock-in re-assert 3/3 ×3), **030→#156 `891d493`**
(docs; select lock-in re-assert 3/3 ×3), **031→#157 `e4e369a`** (docs; select
lock-in re-assert 3/3 ×3), **032→#158 `5062a19`** (docs; select lock-in
re-assert 3/3 ×3), **033→#159 `efea323`** (docs; select lock-in re-assert
3/3 ×3), **034→#160 `0c9c3c3`** (docs; select lock-in re-assert 3/3 ×3),
**035→#161** (docs; select lock-in re-assert 3/3 ×3), **00a follow-through→#163
`95bea02`** (test: `test/e2e.js` reads `CK_URL` like every other suite; full
gate re-run green on a private `:3821` — e2e 3/3 with real `gameover` +
`ringouts:1`, playtest run-2 ALL PASS (run-1 was the documented intermittent
flake), playthrough-ws CLEAN 12/12 chars 224 actions 0 errors 0 stalls, fuzz
5184 / gameplay 64 / interactions 105 / razor / tells-dedupe 34 / abilities
19/19 / weapon-contract 251/251 / perfect-shot 24/24 / smoke / flow 5/5 all
✅; `facing.mjs` red is pre-existing on `main` — CK-030, proven via stash,
not chased), **00b follow-through→#165** (docs; 00b crater-op sync was #135
`8109bb1` — `applyOps` on `events`, `test/e2e.js:174-178`; fresh 3-run e2e on
`:3821`: run 1 3/3 PASS with real `gameover`+ring-outs, runs 2/3 flaked —
`Not your turn`→timeout / 280 s timeout, the documented main-side flake, not
chased per AGENTS.md §3). `server.js` listen
guarded by `CK_FLOW_TEST`.

**Bead 102 (results "Back to rooms" vs menu overlay)** LEFT OPEN: murky
cosmetic interaction, not asserted (deterministic results-button proof 104
covers results-show + Play-again).

Gate on `:3811` (`CK_WEATHER_TEST=1`): fuzz 5184 ✅ · gameplay 64 ✅ ·
interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ · chat-hud 4/4
✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · flow 5/5 ×3 ✅ ·
select-highlight 3/3 ×3 ✅ · loadout-ui 4/4 ×3 ✅ · quick-mode 3/3 ×3 ✅ ·
quick-size 3/3 ×3 ✅ · settings-save 3/3 ×3 ✅. `playtest.js` + `e2e.js`
intermittent main-side flake — not chased.

## Next task

- **Bead 036** (`~/.hermes/state/craterkings/queue/036-improvement-cycle.md`)
  — re-assert the fighter-select lock-in (select highlight).
- **CK-033 stays filed** (terrain-luck coin flip; fixes rejected as scope
  creep/weakening).
