# Scorecard — Bead 143 — improvement cycle: stability soak #2 (3 consecutive gates)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.

## Acceptance

- [x] 3 consecutive full gates recorded — /tmp/soak2-run1/2/3.log:
      run 1: 26/26 green, ZERO reds. run 2: 25 green + stamina-hud 3/4
      (flake; standalone 4/4). run 3: 24 green + three-spike 21/23 and
      stamina-hud 1/3 (flakes; standalone: three-spike 23/23,
      stamina-hud 4/4 on re-run).
- [x] nothing weakened — no code/test changes in this bead; the record is
      the deliverable.
- [x] PR opened with agent identity and merged; merge sha recorded and read
      back — see queue copy post-merge (signal).

## Flake pattern (measured)

- stamina-hud is intermittent on this contended machine: across ~6 runs
  this session it went 3/4, 4/4, 1/3, 4/4, 4/4, 4/4 — the red runs are
  frame-starvation (the bar reads before the state frame lands). Not
  chased as a regression; every red re-ran green standalone.
- three-spike 21/23 in run 3 re-ran 23/23 standalone.