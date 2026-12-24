# AGENTS.md — Contract for AI agents working in Crater Kings

You are an agent (Claude Code, Codex, Hermes, a subagent — whatever you are)
working on **Crater Kings**. This file is auto-loaded as system-prompt-level
context. Read it before you touch anything, and follow it exactly.

Crater Kings is a browser multiplayer artillery game (GunBound × Worms
fusion). The client is no-build vanilla JS + canvas; the server is Node + `ws`
and is fully self-contained — there is no database.

---

## The protocol — every work session, in order

### 1. Start every task in a fresh worktree off remote `main`

```bash
cd ~/Development/craterkings
git fetch origin
git worktree add ../craterkings-<slug> -b <type>/<slug> origin/main
cd ../craterkings-<slug>
npm install
```

**Why a worktree and not a branch in place:** the live game server runs on
`:3702` and serves the **main checkout's working tree**, file by file, on
every request. Switching branches in `~/Development/craterkings` changes the
game under the player mid-match. A worktree leaves the live checkout exactly
as it was.

Rules:

- Branch off **`origin/main`**, never the local `main` (it can be stale) and
  never an open PR's branch. `git fetch origin` first, every time.
- One worktree per task, named after the task slug, as a **sibling** of the
  repo (`../craterkings-<slug>`) — never inside it.
- The worktree path must be outside the repo, or git will refuse.
- Clean up when the PR merges:
  `git worktree remove ../craterkings-<slug>` (from the main checkout).

### 2. Read the board before you start

`docs/BACKLOG.md` is the triaged board — tickets `CK-001` … `CK-014`, with
acceptance criteria and file pointers. It is on `main`; if your branch does not
have it, `git fetch origin && git rebase origin/main` first.

If a ticket covers the request, work **that** ticket and tick its acceptance
criteria. If the request is bigger than a ticket, say so and ask before
widening scope.

### 3. Test and verify before you claim anything

**The gates are the local suites. There is no hosted CI** — this repo has no
`.github/workflows`, so nothing will catch a broken branch but you.

```bash
npm start                                  # :3702 — but use another port in a worktree
node test/fuzz.js                          # in-process sim fuzz (no server needed)
node test/e2e.js                           # protocol: 2-client match + practice vs bots
node test/playtest.js                      # real browser match
node test/playthrough-ws.js                # every character × every item vs the live server
node test/smoke.js                         # Chromium drives the UI through a practice match
node test/screenshots.mjs                  # refresh test/screenshots/
```

In a worktree, run the server on a **different port** and point the tests at
it — `PORT=3802 npm start`, then `CK_URL=… node test/playtest.js`.
`test/e2e.js` hardcodes `ws://localhost:3702`; copy it **next to the
original** (`test/e2e-local.mjs`), patch the URL, run it, and delete the copy.
Copying it into `test/tmp/` breaks it — the relative `../shared/sim.js` import
no longer resolves.

A PR that touches the renderer, the lobby or the match flow must have run the
browser suites (`playtest.js`, `smoke.js`) — not just the in-process ones.

#### Known-broken suites — do not chase these as your own regression

| Suite | State |
|---|---|
| `test/e2e.js` → **TEST 1** (practice room vs bots) | **Flaky, on `main` as well as on any branch** (bounded: 3-run pattern timeout / pass+cap / timeout recorded in the bead-02 scorecard, 2026-12-23). The practice match sometimes never reaches `gameover` and the test's own 240 s wait expires. Measured on `origin/main` @ `f885a24`: one run reached `GAME OVER: winner=red shots=27`, the next timed out — same commit, same test. The world, the bot's character and the terrain are all random, so the match sometimes does not settle inside the window. **Do not read a single red run as a regression** — run it three times, and compare against a baseline server on the same commit. The turn-notification bug that used to make this fail *every* time is fixed (PR #4); what is left is a genuinely flaky test, and the bot's difficulty curve is a separate problem. |
| `test/e2e.js` → **TEST 2** (two humans, 1v1 score match) | Also flaky: the scripted match can run ~341 player actions without a winner and hit the test's action cap with `winner=undefined`. |
| `test/playthrough-ws.js` → **wedge guard** | **Fixed** — the suite used to hardcode its wedge guard at 25 s, 5 s SHORTER than the server's own 30 s turn timer (`TURN_TIME` in `shared/data.js`), so every timer-driven turn cycle was a false positive ("turn did not return after item:…"). The guard is now derived from `TURN_TIME`/`PREP_TIME` with a margin (`WEDGE_GUARD_MS = (Math.max(TURN_TIME, PREP_TIME) + 15) * 1000`), so it trips only on a real wedge. Stall detection is unchanged in substance; no timeout was lengthened to hide a hang and the server's timer was not touched. If this ever reports a stall again, capture the exact character and item and treat it as a real turn-flow bug. |
| `test/ui-title.mjs`, `test/ui-ids.mjs` | On `main`. They are the acceptance tests for **CK-001** and are **expected to fail** until that ticket lands — the start button still jumps on hover and the right third of it dead-clicks. |

### 4. Commit, push the branch, open the PR

- Conventional commit messages (`feat:`, `fix:`, `docs:`, `refactor:`,
  `test:`, `chore:`).
- Push **the branch**. Never `main`.
- Open the PR with the **agent identity**, so Kyle's review counts as a human
  approval and the PR is not self-approving.
- Report the PR URL. **Do not merge it.** Kyle merges.

### 5. End every session by updating `HANDOFF.md`

Before you stop working, update **`HANDOFF.md`** in the repo root:

- **Work done** — what changed, what was tested and how, what is still open.
- **Next task** — the single next thing to do, so the next agent (or the next
  session) can pick up cold with no lost context.

Keep it current and factual: if the work is half-done, say so. Do not leave
`HANDOFF.md` describing a state the code no longer reflects.

---

## Hard rules

- **Never push to `main`.** Not for a one-liner, not for a docs typo, not for
  a hotfix. Branch → PR → Kyle merges. This is the rule the whole worktree
  protocol exists to support.
- **Never approve your own PR**, and never run `gh pr review --approve`. The
  approval gate is the entire point of the split between the agent identity
  and Kyle's.
- **Never merge.** Kyle merges, in Discord, after he has read the PR.
- **Every work session that changes anything ends with a PR** — or with an
  explicit statement that nothing changed and no PR was needed.
- **Do not disturb the live checkout.** `~/Development/craterkings` is the
  tree the running server serves. Read it if you like; change it only through
  a worktree.
- **Never mutate a shared const from match code.** `shared/data.js` exports
  module-level objects that every match shares; writing to them leaks state
  across matches. Per-match state belongs on the player.
- **Never reimplement the ballistics in the client.** `previewTrajectory()` in
  `shared/sim.js` is shared by client and server — it is the only thing that
  keeps the aiming preview predicting the real shot.
- **No secrets** in committed files. Env vars or gitignored local config.
- **Don't claim a milestone is done without having executed it.** "Compiles"
  is not "works". "Tests pass" is not "fun".
- **Don't skip a test suite because it's slow.** If one cannot run, say so
  explicitly in the PR — do not describe a thing as working that was never
  executed.
- **Don't fix a failing test by weakening it.** Some tests are *expected* to
  fail because they are the acceptance tests for an open ticket. Leave them
  red until the ticket lands.

---

## Conventions

- **Branch names:** `feat/<slug>`, `fix/<slug>`, `docs/<slug>`, `chore/<slug>`.
- **Commits:** conventional commits.
- **Docs:** `docs/` for reference documents, `docs/specs/` for design specs.
  The board is `docs/BACKLOG.md`.
- **Runtime art:** `client/assets/gen/` (generated, manifest-driven, with a
  procedural fallback when missing). **Reference art:** `art/concepts/` — never
  loaded by the game, so a concept can never be picked up by accident.
- **Character art work:** load the `craterkings-character-art` skill first.
  The deliverable is one raw concept per character, with no post-processing.
- **New game data** (characters, items, worlds) belongs in `shared/data.js` as
  data, not as code in the server or the client.

---

## Before you open the PR

- [ ] The branch was created from `origin/main` in its own worktree
- [ ] The diff contains only the files you meant to touch
- [ ] The relevant local test suites were run and their output is in the PR
      description — including any suite that could not run, and why
- [ ] `docs/BACKLOG.md` is updated if the work closed or changed a ticket
- [ ] The PR description says **what changed, what was verified and how**, and
      links to the ticket
- [ ] The PR is opened with the agent identity, and the URL is reported

---

## Where things live

| Path | What |
|---|---|
| `shared/data.js` | Static game data: characters, items, shots, worlds, wind profiles |
| `shared/sim.js` | The deterministic sim: terrain gen, ballistics, damage, items, Super Shots |
| `server/server.js` | HTTP static host + WebSocket rooms + the authoritative `Match` |
| `server/ai.js` | The practice / quick-match bot |
| `client/js/main.js` | Screens, lobby, fighter select, loadout, networking |
| `client/js/game.js` | The in-match renderer, input, and replay engine |
| `client/js/assets.js` | Asset paths + the manifest-driven fallback |
| `client/style.css` | The design system: 3 px ink outline, 5 px hard drop, no soft shadows |
| `test/` | e2e, fuzz, playtest, playthrough-ws, smoke, screenshots, and `tmp/` (gitignored scratch) |
| `art/concepts/` | Reference character concepts — never loaded by the game |
| `client/assets/gen/` | Runtime assets — generated, manifest-driven |

The server simulates a shot **once** and streams a compact event log; clients
replay it locally.

---

## Traps that have already cost a debugging session

- **`transform` vs `translate`.** The global
  `button:hover { transform: translateY(-2px) }` in `client/style.css`
  **clobbers any component that centres itself with
  `transform: translateX(-50%)`** — specificity 0-1-1 beats 0-1-0. The title
  screen's start button jumps right on hover and the right third of it
  dead-clicks: the button loses its centring translate, so a `mouseup` lands
  outside it and no `click` fires. Centre with the independent `translate`
  property, or add an explicit `:hover` / `:active` rule.
- **Duplicate element ids are fatal, not cosmetic.** `main` used to carry two
  `id="btnStart"` elements — the title screen's and the lobby's.
  `getElementById` resolved to the title button, so the lobby's handler
  overwrote the title's and the start button did nothing. The duplicate is
  gone, but the trap is not: check for duplicate ids before wiring any
  handler.
- **Address a turn notification to the actor alone.** `beginTurn()` used to
  loop over every human player and send each one a `yourTurn` carrying the
  *actor's* pid. The non-acting player was told "it is your turn", fired, and
  was refused with "Not your turn"; in a two-human match the match never
  settled. Fixed by PR #4 — `test/turn-notify.mjs` is the regression test.
- **Two different liveness definitions** decide the end of a match
  (`alive` vs `aliveRed` / `aliveBlue`), and they disagree about players with
  remaining `lives`. One predicate, used everywhere.
- **`client/js/game.js` `myTurn` is only ever set to `true`.** The server
  auto-fires on the turn timer and advances; the client does not notice until
  the next `yourTurn` message, so the player fires into "Not your turn".

---

## Quick reference — what to read when

| You're doing… | Read first | Update before commit |
|---|---|---|
| Any task | this file → `docs/BACKLOG.md` | the ticket's acceptance criteria |
| Bug fix | the `CK-0xx` ticket, then the code it points at | `docs/BACKLOG.md` |
| New feature | `docs/BACKLOG.md` + the matching `docs/specs/` file | the ticket + the spec |
| Character art | the `craterkings-character-art` skill | `art/concepts/README.md` |
| First time in the repo | `README.md` → `docs/BACKLOG.md` → this file | n/a |
