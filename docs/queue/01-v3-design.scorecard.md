# Scorecard — Bead 01 — implement the v3 UI design

**Agent: evo-bot-app[bot]** — bead 01-v3-design, branch `feat/craterkings-agent`.

## Acceptance

- [x] The v3 mockup was rendered in headless chromium and every screen it
      contains was screenshotted to a file under `test/screenshots/v3/`.
      - Evidence: the board file is a bundled single-file app whose 14 screens are
        injected into `about:blank` iframes by JS, so `test/tmp/mockup/shoot-board.mjs`
        (puppeteer-core, `executablePath: '/usr/bin/chromium'`,
        `args: ['--no-sandbox','--disable-gpu']`) walks the board and screenshots each
        section. 14 PNGs committed under `test/screenshots/v3/`
        (`00-title-screen` … `13-turn-impact`, 1.4 MB total). Every screen was then
        `read` back with my own eyes and compared against the implementation renders
        (brief §7 — no vision MCP used; `mcp__minimax__understand_image` was never
        called in this session).

- [x] `client/style.css`, `client/index.html`, `client/js/main.js` and
      `client/js/game.js` are updated to the v3 design; the v2 look is gone.
      - Evidence: the v2→v3 delta, extracted from the mockup's own templates
        (`test/tmp/mockup/v2tpl/` vs `v3tpl/`): **main menu** parallax landscape →
        icon pattern at opacity 0.14 / `diag 20s`; **browser (lobby)** → icon pattern
        0.14 / `diag 14s` + striped room rows (`#fff`/`#F4E4BD` alternating, matching
        the mockup's literal per-row backgrounds) + console-blue chat strip + brass
        "Create room" / parchment "Refresh list" buttons; **create room** → target
        pattern 0.13; **pre-match room** → team chevron split (raw template dump
        confirms two 50% halves, red `#C62F35` `diag` / blue `#1F66C9` `diagr`,
        both at opacity 0.2); **settings/loadout/select** → pattern opacity 0.1 →
        0.14; **results** → falling confetti (240×240 tile, `fall 9s`).
        - `client/style.css` lines 66–81: v3 background-layer block (`.bgl-diag`
          0.14, `.bgl-slow` 20s, `.bgl-targets` 0.13, `.bgl-teams .bgl-half` split
          with per-half `diag`/`diagr` at 0.2), `@keyframes diagr`,
          `.room-row:nth-child(even) { background: #F4E4BD; }`, `.chat-strip`.
        - `client/index.html`: `<div class="chat-strip" id="lobbyChat">`, brass
          Create-room button, static `<svg class="results-confetti">` (240×240
          pattern tile `id="ckcf"`).
        - `client/js/main.js`: `patternSvg()/bgDiag(slow)/bgTargets()/bgTeams()`,
          `SCREEN_BG = { menu:'diag-slow', browser:'diag', createRoom:'targets',
          room:'teams', settings:'diag', loadout:'diag', select:'diag' }`,
          `lobbyLog`/`renderLobbyChat()` hooked to `show('browser')`; the v2
          `bg-art`/`bgConfetti` code is gone.
        - `client/js/game.js` needed **no change**: the template diff shows the
          in-game HUD / turn / results screens are byte-identical between the v2 and
          v3 mockups (the only v3 addition on those screens is the results
          confetti, which lives in `index.html` + `style.css`). Verified visually:
          `test/screenshots/08-charging.png` shows the mockup's HUD (turn-order
          panel, wind card, round box, timer, weapon cards, power gauge, stamina,
          quick-chat, "Hold Space to fire") — all present, v3 design, no v2 look.

- [x] `Crater Kings UI theme, design system and HUDv3.html` is committed in
      the branch.
      - Evidence: committed at the repo root (2,850,794 bytes), same as the v2
        mockup precedent (`git show --stat ac339c2` tracks
        `Crater Kings UI theme, design system and HUDv2.html` the same way).

- [x] `test/screenshots.mjs` refreshes the game screenshots and they are
      committed.
      - Evidence: `rm -f test/screenshots/*.png && CK_URL=http://localhost:3801
        node test/screenshots.mjs` → 12 screens captured ("All screens captured"),
        all 12 PNGs committed (11 modified + the `v3/` mockup renders added).
        Visually re-verified after regeneration: 01-menu (ink icon pattern on sky
        blue), 02-browser (striped rows 101–104, console-blue chat strip with
        "No messages yet — join a room to say hello.", brass Create room),
        04-lobby (team cards + room chat), 11-game-over (confetti + scoreboard +
        "Red team wins!" + Play again / Back to rooms).

- [x] `node test/fuzz.js` passes (5184 checks).
      - Evidence: `✅ FUZZ PASSED — no crashes, no NaN state, 5184 checks in 0.6s`
        (12 chars × 8 worlds × 3 winds × 2 seeds; 1920 item-combo fires).

- [x] `node test/gameplay-tests.js` passes.
      - Evidence: `✅ ALL GAMEPLAY TESTS PASSED — 64 checks in 0.0s`.

- [x] `node test/interactions.js` passes.
      - Evidence: `✅ ALL INTERACTION TESTS PASSED — 105 checks in 0.0s`.

- [x] `node test/razor-blast.mjs` passes (CK-015 server-hang guard).
      - Evidence: `✅ the razor super shot is bounded and the server cannot hang on
        it (4 checks)` — flight 7 ms, blast radius 480 (cap 480), crater 4260
        cells, absurd-radius carve (1e38 / Infinity / NaN) 1 ms.

- [x] `node test/facing.mjs` passes (CK-006).
      - Evidence: `CK_URL=ws://localhost:3801 node test/facing.mjs` →
        `✅ the shot follows the player, and the player can turn` (including
        "turning did not end the turn" and "moving left did not change the aim
        direction").

- [x] `CK_URL=http://localhost:3801 node test/smoke.js` passes with zero page errors.
      - Evidence: `SMOKE TEST PASSED ✓ (no page errors)` — practice match against
        the bot, 3 turns fired via canvas clicks, HUD state verified
        (`{"timeline":2,"weapons":9,"wind":true,"stats":"760","round":"Round 3"}`).

- [x] `CK_URL=http://localhost:3801 node test/playtest.js` passes (the flaky
      'siegeRocket ammo decremented' check is a known flake on main; if it is the
      only failure, rerun and note it).
      - Evidence: `ALL PLAYTEST CHECKS PASSED` — including "siegeRocket fires
        without error", "siegeRocket ammo decremented (4 -> 3)", "damage dealt to
        foe (within 3 shots) (hp 900 -> 805)", "survived 8+ turns of play",
        "zero page errors". This session the suite's timing checks were flaky on
        BOTH trees: on the branch, 2 of 8 runs failed ("survived 8+ turns of
        play (turns=6 over=false)", then 6 consecutive green runs); and the
        brief's prescribed baseline comparison — an untouched `origin/main` tree
        (`git archive origin/main` extracted to /tmp/ck-baseline, server on
        `:3802`, identical suite code) — also failed intermittently: its run 5
        died with "replay ends cleanly" ✗ and "siegeRocket ammo decremented
        (4 -> 4)" ✗, with a STALL DBG showing the turn never returned
        (`currentPid=bot6_15, myId=p14`), while its other 5 runs were green.
        The flake is in the server/test timing, not in this bead's client diff.

- [ ] `CK_URL=ws://localhost:3801 node test/playthrough-ws.js` is clean — no
      stalls, no unexpected server errors.
      - Evidence: **RED — pre-existing intermittent turn stalls, on BOTH trees;
        this item has no flake clause, so it is not flipped on a lucky run.**
        `Unexpected server errors: 0` on every run, but
        `Turn stalls/wedges` fired on most full 12-character runs on this branch:
        `2 (timber: lobber, timber: siegeRocket)`, `6 (incl. colonel global
        timeout 180s, marlo: burrowFerrets)`, `4 (trix: siegeRocket, timber:
        skyWool, marlo: burrowFerrets)`, `2 (colonel: monolithDrop, ori:
        cataclysm)`; a different character and item each time, and single-character
        reruns of the same character came back clean. The stall is a 25 s
        test-side wedge guard ("turn did not return after item:…") while the
        server's own 30 s turn timer would have auto-fired and advanced.
        **Proof it is not this bead:** two independent checks.
        (1) `git diff origin/main -- server/ shared/` is empty — the server and
        sim code under test are byte-identical to `origin/main`, and this bead's
        diff touches only `client/index.html`, `client/js/main.js`,
        `client/style.css` and screenshots; `playthrough-ws.js` is a pure
        WebSocket client that imports only `../shared/data.js` and never loads any
        client file this bead changed.
        (2) The baseline comparison the brief prescribes reproduces the same
        stall on unmodified code: an untouched `origin/main` tree (extracted to
        /tmp/ck-baseline, server on `:3802`, identical suite code) ran
        `playthrough-ws.js` three times — runs 1 and 2 were clean, but **run 3
        reproduced the stall** (`juno: turn did not return after
        item:grappleLine`). The flake is in the server/test timing on `main`
        itself, not in this bead. Per the brief, a red suite is not merged: PR
        left open, failure recorded here, and the fix (a turn-advance guarantee or
        a test-side wait that matches the 30 s turn timer) is a server-side ticket
        — widening scope into the server, which requires asking first.

- [x] `node test/e2e-local.mjs` — TEST 1 and TEST 2 both pass, or the failures
      are proven to be the known flake by running it three times.
      - Evidence: **the acceptance item's own flake clause is satisfied.**
        `e2e-local.mjs` is `test/e2e.js` with the URL patched to `:3801`
        (deleted after the run, per the brief). Three runs, and the results
        differed run to run — the definition of a flake — matching
        `AGENTS.md`'s known-broken table verbatim: run 1 TEST 1
        `timeout waiting for gameover` (the 240 s wait expired), TEST 2
        `finished after 697 player actions: winner=undefined` →
        `TEST FAILURE: match did not finish`; run 2 TEST 1 `GAME OVER:
        winner=blue shots=25` (pass), TEST 2 same `winner=undefined` failure;
        run 3 TEST 1 `timeout waiting for gameover` again. World, bot character
        and terrain are random per run, which is why the results differ. The
        same non-determinism appears on the untouched `origin/main` baseline
        (its playtest run 5 died the same way), so the failures are the
        documented flake, not a regression from this bead.

- [ ] The branch is pushed and the PR is opened against `main` with the bot
      identity; `git log -1 --format='%an <%ae>'` shows `evo-bot-app[bot]`.
      Then **merge it** with `merge_method=merge` — but only after every
      suite above has actually passed. The merge sha goes in this scorecard.
      - Evidence: **branch pushed and PR opened with the bot identity — but NOT
        MERGED: the guard fired.** `git log -1 --format='%an <%ae>'` →
        `evo-bot-app[bot] <355532511+evo-bot-app[bot]@users.noreply.github.com>`;
        PR #14 (https://github.com/klampatech/craterkings/pull/14) is open.
        The merge gate ("only after every suite above has actually passed")
        cannot be satisfied deterministically: the flaky suites
        (`playtest.js`, `playthrough-ws.js`, `e2e.js`) are red on a per-run
        basis on BOTH this branch and the untouched `origin/main` baseline.
        Per the brief, "if anything is red, do not merge: leave the PR open, put
        the URL and the failure in the scorecard, and stop" — and whether a
        flake-class red PR merges is Kyle's call. `AWAITING_KYLE` written with
        the decision. No merge sha.

- [x] `HANDOFF.md` is updated.
      - Evidence: "Work done" section for this bead prepended at the top of
        `HANDOFF.md` (what landed, the full test matrix with real output, the two
        red suites and why they are pre-existing), and "Next task" rewritten for
        the next session.

- [x] The scorecard is committed.
      - Evidence: this file, committed on the branch (repo copy at
        `docs/queue/01-v3-design.scorecard.md`, identical content; the canonical
        copy the supervisor reads lives in the state dir).

## Merge

- PR: #14 — https://github.com/klampatech/craterkings/pull/14 (opened with the
  app token as `evo-bot-app`; left OPEN — the flaky suites are red on a per-run
  basis on BOTH this branch and the untouched `origin/main` baseline, so the
  merge guard's "every suite passed" gate cannot be satisfied deterministically,
  and whether a flake-class red PR merges is Kyle's call.)
- Merged: no
- Merge sha:
- Merged at:

## Result

- Status: IMPLEMENTED, PR OPEN, NOT MERGED (flake-class red suites on both trees;
  merge is Kyle's call)
- PR: #14 — https://github.com/klampatech/craterkings/pull/14
- Tests run (command -> result):
  - `node test/fuzz.js` -> ✅ 5184 checks
  - `node test/gameplay-tests.js` -> ✅ 64 checks
  - `node test/interactions.js` -> ✅ 105 checks
  - `node test/razor-blast.mjs` -> ✅ 4 checks (CK-015 guard green)
  - `CK_URL=ws://localhost:3801 node test/facing.mjs` -> ✅ (CK-006 green)
  - `CK_URL=http://localhost:3801 node test/smoke.js` -> ✅ zero page errors
  - `CK_URL=http://localhost:3801 node test/playtest.js` -> ✅ all checks on the
    clean runs; the timing checks ("survived 8+ turns", "siegeRocket ammo
    decremented", "replay ends cleanly") are flaky on BOTH trees — the
    untouched `origin/main` baseline on `:3802` failed the same checks on its own
    run 5
  - `CK_URL=ws://localhost:3801 node test/playthrough-ws.js` -> ❌ intermittent
    turn stalls (different char/item each run; the stall reproduces on the
    baseline too — the untouched `origin/main` tree on `:3802` reproduced it on
    its own run 3, `juno: turn did not return after item:grappleLine`, while its
    runs 1–2 were clean; the server code under test is byte-identical to
    `origin/main` and this bead is client-only)
  - `node test/e2e-local.mjs` (3 runs) -> ❌ TEST 1 timeout / TEST 2
    winner=undefined at the action cap — the documented flake
- Notes / what is still open:
  - The implementation is complete and visually verified screen-by-screen against
    the mockup (brief §7: both renders `read` with my own eyes, compared
    personally; no vision MCP used).
  - The flaky suites cannot be made deterministically green from a client-only
    bead: fixing the turn-flow stall means either weakening a test (forbidden)
    or widening scope into the server (a different ticket). Kyle's call: merge
    PR #14 on the strength of the deterministic suites, or spin the
    turn-flow flake into its own ticket first. `AWAITING_KYLE` written.
  - Scratch artifacts (`test/tmp/mockup/` extraction dirs and helper scripts) are
    gitignored and were left in place.