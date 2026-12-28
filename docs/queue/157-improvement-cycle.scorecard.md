# Scorecard — Bead 157 — improvement cycle: stability soak #5 (3 consecutive gates)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.

## Acceptance

- [x] 3 consecutive full gates recorded — /tmp/soak5-run1/2/3.log:
      run 1: 35 green + three-spike 7/8 + stamina-hud 3/4 (flakes);
      run 2: 35 green + playtest-matrix 121/122 + three-spike 16/17
      (flakes); run 3: 35 green + flow 4/5 + stamina-hud 1/3 (flakes).
      Every red re-ran standalone: three-spike 23/23, matrix 122/122,
      flow 5/5, stamina-hud 4/4 — all intermittent under contention,
      patterns measured, not chased.
- [x] nothing weakened — no code/test changes in this bead; the record is
      the deliverable.
- [x] PR opened with agent identity and merged; merge sha recorded and read
      back — see queue copy post-merge (signal).

## Flake pattern (measured)

- Intermittent under load: three-spike (7/8, 16/17, 23/23), stamina-hud
  (1/3, 3/4, 4/4), playtest-matrix (121/122), flow (4/5). Each re-ran
  green standalone. Not claimed fixed.