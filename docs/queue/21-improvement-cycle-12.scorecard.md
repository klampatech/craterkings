# Scorecard — Bead 21 — close the improvement-cycle chain (no new tells)

Agent: pi / craterkings-agent lane. Branch `feat/ck-21-cycle-close` off
`origin/main` @ `54aeafe`. Own servers `:3801`/`:3811`; the live `:3702` and
preview `:3703` were never touched.

## The chain is CLOSED as of this bead. Documentation-only PR; no new code.

Cycles 6–11 each appended a **byte-identical copy** of the same five HUD tells
instead of implementing a new one: `client/js/game.js` accumulated six copies of
the ssburst assignment and of the yourturn / ssburst / chargeflash /
shield-shimmer draw blocks, and `client/style.css` six copies of `.low` and its
`@keyframes ckLow`. Every suite stayed green, so it shipped — and the game drew
each of those tells six times per frame. **PR #57 removed the duplicates and
added `test/tells-dedupe.mjs`**, a static check that every tell exists exactly
once.

- Evidence for PR #57: number 57, title *"fix: dedupe the HUD tells — the
  improvement cycle appended six identical copies"*, `state=MERGED`,
  `merged_at=2026-12-24T16:58:28Z`, sha
  `321d054b2c7b7cc8d2fe41d26a5ef122f9a26166`.
- This tree carries it: `test/tells-dedupe.mjs` exists and passes —
  `✅ TELL DEDUPE PASSED — 13 tell kinds, 5 keyframes, each exactly once (34
  checks)`.

## Decisions taken

1. **No new tell in this bead.** A "cycle-12" that appended a seventh copy of the
   cycle-11 tells would repeat exactly the failure this bead closes. The correct
   outcome here is a no-op on code.
2. **Do not start another improvement-cycle bead.** The chain only restarts when
   the queue is empty; open beads (`12-gunbound-aiming-model`, the GunBound beads
   after it, and the still-open 14/16) come first.
3. **Take the first incomplete bead in the supervisor's order** after this one —
   the supervisor's pointer is the queue's source of truth, not a chain built by
   the agent.

## Suites (this tree, servers on `:3801`/`:3811`)

| suite | result |
|---|---|
| fuzz | ✅ 5184 checks |
| gameplay-tests | ✅ 64 |
| interactions | ✅ 105 |
| razor-blast | ✅ bounded |
| **tells-dedupe** | ✅ 34 — 13 tell kinds, 5 keyframes, each exactly once |
| weapon-contract | ✅ 251 |
| perfect-shot | ✅ 24/24 |
| abilities | ✅ 19/19 |
| smoke | ✅ no page errors |
| playthrough-ws | ✅ CLEAN — 0 errors, 0 stalls |
| playtest | ⚠️ flake, bounded: `PASS / 2 FAILED / 2 FAILED` over 3 runs (`AGENTS.md` known flake) |
| facing | ⚠️ 0/3 — the CK-033 random-terrain coin flip, reproduced on `main` |

No new code, so there is no new block to deduplicate: `git diff` for this PR is
documentation only (`docs/BACKLOG.md`, `docs/queue/`, `HANDOFF.md`) and touches
no tell marker.

## Open beads the lane should pick up next

- **bead 14** — PR #63, turn economy, `test/turn-economy.mjs` 9/17 (harness races).
- **bead 16** — PR #65, weather, `test/weather.mjs` 14/18 (harness defects).
- **CK-033** — `facing.mjs` and `e2e.js` TEST 2 are random-terrain coin flips.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/67
- Merged: yes — `merged=true`, `merged_at=2026-12-25T02:12:22Z`
- Merge sha: `1b25d2ee17ec2b6fa8f955ca957c2c182dc0d89b`
- Commit author: `evo-bot-app[bot]`

## Result

- Status: DONE — the improvement chain is CLOSED; no code changed.
- Next: the first incomplete bead in the supervisor's order (not another cycle).
