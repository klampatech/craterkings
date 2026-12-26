# Scorecard — Bead 86 — improvement cycle 14: CK-035 decision

Agent: pi / craterkings-agent lane. **PR #77 MERGED**: sha
`6468e3e50e1f7569f94f32aa4f5bb2bb8ced0325`, merged_at 2026-12-26T03:18:07Z
(read back; `origin/main` heads at it).

## Acceptance criteria

- [x] `docs/BACKLOG.md` CK-035 entry carries the decision + rationale: the
      Uplink is team-targeted by design (pings the last ENEMY hit); in a true
      solo room there is no one to mark — no-op **by design**, not a bug.
      Balance-altering variants (persist-across-turns; nearest-enemy +damage)
      rejected. No gameplay change; zero risk, fully reversible.
- [x] `node test/playtest-matrix.mjs` → **122/122** on `:3811`; full gate
      re-run on this tree (docs-only delta): fuzz 5184 ✅ · gameplay 64 ✅ ·
      interactions 105 ✅ · razor-blast ✅ · tells-dedupe 34 ✅ · abilities
      19/19 ✅ · weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
      playthrough-ws CLEAN ✅ · weather 33/33 ✅ · playtest: the documented
      main-side flake (2/3 passes in the batch run; same pattern recorded on
      bead 84 and on `origin/main` per AGENTS.md §5 — not chased as a
      regression).
- [x] PR #77 opened with the agent identity and merged on green; merge sha
      `6468e3e…` written after the merge and read back.
- [x] `HANDOFF.md` updated (follow-up docs commit); bead 87 written into the
      queue (browser proof of the weather HUD).

## Decisions taken

- **CK-035 resolves as "correct as designed."** The passive requires an enemy;
  solo has none; that is the design. No code change.
- **Bead 87 written**: browser proof of the weather HUD (`#weatherLabel`,
  Item Lock greyed bar) — closes the client-rendering loop with eyes on the
  render. CK-033 stays filed (terrain-luck coin flip; fixes were rejected as
  scope creep/weakening).