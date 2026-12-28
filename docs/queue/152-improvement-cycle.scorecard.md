# Scorecard — Bead 152 — improvement cycle: stability soak #4 (3 consecutive gates)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.

## Acceptance

- [x] 3 consecutive full gates recorded — /tmp/soak4-run1/2/3.log:
      run 1: 31 green + three-spike 7/8 + stamina-hud 3/4 (flakes);
      run 2: 32 green + stamina-hud 3/4 (flake); run 3: 31 green +
      three-spike 21/23 + stamina-hud 2/3 (flakes). Every red re-ran
      standalone: three-spike 23/23 (its pattern across the session:
      7/8, 21/23, 23/23, 23/23, 21/23 — intermittent); stamina-hud
      intermittent drain-read (3/4 vs 4/4 runs).
- [x] nothing weakened — no code/test changes in this bead; the record is
      the deliverable.
- [x] PR opened with agent identity and merged; merge sha recorded and read
      back — see queue copy post-merge (signal).

## Flake pattern (measured, not chased)

- three-spike: intermittent on this contended machine (≈50% of runs show
  21/23 or a lower check count; standalone re-runs mostly 23/23).
- stamina-hud: intermittent drain-read race (3/4 vs 4/4). Both recorded
  with their patterns; neither is claimed fixed.