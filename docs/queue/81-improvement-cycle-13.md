# Bead 81 — improvement cycle 13: gate main, find the weakest area, improve it

**Goal:** the floor is green (`test/playtest-matrix.mjs` 122/122, PR #75
`c03710a`). **Run the full gate on `main`, pick the weakest area the gate shows,
improve it, keep the floor green, and merge.** Do not invent a feature; do not
weaken a test.

**The parked items, so they are not lost:** PR #65 (bead 16, weather) is open at
15–16/18 — its per-turn effects are not observable through the harness as written
(`applyWeather()` broadcasts `weather` before the state is serialised, and the
effect lands on the alternating actor); CK-033 (the `playtest` random-terrain
coin flip) and CK-035 (Ori's Uplink has no one to mark in a 1v1) are open.

## How

1. `git fetch origin && git checkout main && git pull` — work off the merged tip.
2. Run the whole gate: `fuzz`, `gameplay-tests`, `interactions`, `razor-blast`,
   `tells-dedupe`, `weapon-contract`, `perfect-shot`, `abilities`, `smoke`,
   `playthrough-ws`, `playtest` ×3, and the floor (`playtest-matrix`).
3. Pick the weakest area the output shows — a red, a flake, or a check that
   measures nothing — and improve **that**, in a worktree off `origin/main`.
4. Keep the floor green; merge only when everything has passed.

## Acceptance criteria

- [ ] The full gate is run on the merged tip and its output recorded.
- [ ] The weakest area is named and improved; the floor stays at 122/122.
- [ ] No test weakened, no feature invented, no server hook added.
- [ ] PR merged; the sha written in the scorecard **after** the merge.
- [ ] `HANDOFF.md` updated; the next bead written into the queue.

## Decisions taken

- **The gate chooses.** Improve what it shows, not what is convenient.
- **Green before merged.**
