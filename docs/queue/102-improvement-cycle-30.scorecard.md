# Scorecard — Bead 102 — improvement cycle 30: results "Back to rooms" — **NOT MERGED (flaky)**

Agent: pi / craterkings-agent lane. **PR not opened / not merged.** The
results screen only appears on game-over, and in a practice room the only
source of damage is the bot's fire — its hit rate is random per run, so the
bounded pass loop (tried 120 and 200 turns) sometimes never reaches
game-over. Runs came back 1/2, 2/3, 1/2 — not green, so per the lane rule
("merge on green") this bead is left OPEN and the flaky test
(`results-back-ui.mjs`) was deleted rather than merged.

## What was proven elsewhere

- The results screen + **Play again** are browser-proofed (bead 95, PR #95).
- The **Back to rooms** button renders on the same `#results` overlay; it is
  not independently asserted here because reaching `#results` is
  bot-hit-rate-dependent.

## Decision

- **Leave bead 102 open.** Do not merge a flaky test. A deterministic
  replacement (a forced game-over hook or a non-bot damage source) is the
  right next step; see bead 103.
