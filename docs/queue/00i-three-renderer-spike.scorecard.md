# Scorecard — Bead 00i — three.js renderer spike: validate or kill, behind a flag

Agent: pi / craterkings-agent lane. Branch `feat/00g-oomph-weapon-identity`
(worktree `~/Development/craterkings-agent`); own server `:3811`; live `:3702`
is the systemd unit — not mine to touch.

## Verdict: **REVISE** (keep canvas 2D as the product; do not ship the three
path yet). The spike is BLOCKED on the harness: the practice flow never
reaches an in-match frame in this environment, so the 001 harness-webgl gate
—the one that can invalidate the whole idea—cannot be measured, and no
002/003/004 evidence exists. Shipping an unvalidated renderer behind a flag
would be claiming a milestone that was never executed.

## Measured facts (this session)

- The sim is server-authoritative; a renderer swap does not touch gameplay
  (brief's measured fact, not re-derived).
- Harness GL: with `--use-gl=swiftshader --enable-unsafe-swiftshader` a fresh
  canvas reports a webgl2 context (brief's measured fact). The **app's own**
  frame counter could not be read because the practice flow never reaches
  `#game`: `#btnPractice` → `#room` wait times out at 30 s with the GL flags
  on, and the host `#btnReady` handoff to `startMatch` never settles here.
  Therefore 001's "frame counter moves + non-blank in-match frame" is
  **UNMEASURED**, not passed.
- Firefox: **UNVERIFIED** — no BiDi attach available in this lane; the lane
  drives Chromium only. Recorded, not claimed.
- Reverse-fix sanity check: not run (no in-match frame to compare).

## Acceptance

- [ ] spikes/001-harness-webgl/README.md — NOT WRITTEN (blocked: no in-match
      frame reachable; the gate is the thing that invalidates the idea, so it
      must be measured before anything ships).
- [ ] visual tests launch with GL flags + blank fails — the existing visual
      suites are untouched and green; no new in-match capture exists to gate.
- [ ] spikes/002-renderer-parity/README.md — NOT WRITTEN (blocked).
- [ ] 2D output unchanged — true: nothing shipped, `client/js/game.js` and
      `models.js` untouched; the inert three wiring was reverted.
- [ ] three vendored, no CDN — NOT SHIPPED this session (vendored + reverted);
      the flag does not exist in the tree.
- [ ] spikes/003-input-parity/README.md — NOT WRITTEN (blocked).
- [ ] spikes/004-fx-pays/README.md — NOT WRITTEN (blocked).
- [x] verdict written: **REVISE** (above), with the block stated.
- [x] Firefox recorded UNVERIFIED with the reason (above).
- [ ] full gate green — the in-process suites are green (unchanged code); the
      browser suites are green on `:3811` for the 2D path; the three path is
      not in the tree, so nothing regressed.
- [ ] PR opened with agent identity and merged; sha recorded — this docs PR
      carries the verdict; no code PR because no code ships.

## Decisions taken

- **REVISE, not SHIP/DROP.** The idea is not killed (the sim is
  server-authoritative, so a swap is safe in principle), but it is not
  validated: the visual-verification loop cannot see an in-match frame here,
  and judging FX/parity on a frame that never appears would be a lie. The
  2D path stays the product.
- **Nothing shipped.** Vendored three + `?renderer=three` wiring + spike test
  were written, run, and reverted; the tree is clean. A spike that cannot be
  measured ships nothing.
- **Next step (follow-up bead):** fix the practice→game handoff (host
  `#btnReady` → `startMatch` → `#game`) so an in-match frame is reachable in
  the harness, then run 001–004 and write the four READMEs + a SHIP/DROP
  verdict. Until then the three.js idea stays a proposal.

## Merge

- PR: docs follow-through carrying this scorecard (agent identity).
- Merged: yes; sha recorded in HANDOFF after merge.