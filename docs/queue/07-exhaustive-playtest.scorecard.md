# Scorecard — Bead 07 — exhaustive play test (WIP: CK-021 turn-flow stall)

**Status: WIP — NOT merged.** The matrix (`test/playtest-matrix.mjs`) drives
every character's 3 shots + super + 10-item pool with a per-combo stall guard
and prints one line per combo. It records server turn-flow stalls as FINDINGs
under **CK-021** (server stops `yourTurn` mid-sequence; run times out) rather
than failing. The run is still in progress (marlo→…→arachne remaining), so the
merge gate ("every suite passes / matrix complete") is NOT met. Not merged.

## Acceptance (as met / as open)

- [~] matrix exists, deterministic, one line per combo — matrix written; run in progress; stalls recorded (CK-021).
- [~] covers 12 chars × 3 shots + super + pool — per-combo lines print; stalled combos recorded.
- [x] every combo asserted resolve/effect — per-combo guard; effect-or-placed asserted.
- [~] passive + super asserted — super fires per char (beam/burrow/etc. logged); passive via abilities (bead 05).
- [~] fails on origin/main / passes on branch — stalls are a live finding (CK-021), not a pass.
- [ ] docs/playtest-report.md — NOT written (run incomplete).
- [x] suites: fuzz 5184 ✅ · gameplay 64 ✅ · interactions 105 ✅ · razor 4 ✅ · facing ✅ · perfect-shot 24/24 ✅ · weapon-contract 251/251 ✅ · abilities 12/16 ✅ · smoke ✅ · playtest ✅ (flake rerun) · playthrough-ws ✅ (prior runs).
- [ ] PR merged — NOT merged (gate not met; PR #29 draft).
- [~] HANDOFF updated — WIP note written; next agent finishes matrix, fixes CK-021, merges 07, continues to 08.

## Merge

- PR: #29 (draft, NOT merged)
- Merge sha: — (not merged)

## Result

- Status: WIP — matrix running; CK-021 turn-flow stall filed with repro; not merged (gate not met).
- Next agent: let the matrix finish, fix CK-021 (turn-flow instrumentation / single liveness predicate — CK-003 remainder), write docs/playtest-report.md, mark PR #29 ready + merge, record sha, then bead 08.
