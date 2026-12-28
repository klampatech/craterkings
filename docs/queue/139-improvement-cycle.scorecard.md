# Scorecard — Bead 139 — improvement cycle: stability soak (3 consecutive gates)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.

## Acceptance

- [x] 3 consecutive full gates recorded — /tmp/soak-run1/2/3.log:
      run 1: 21/22 green, skip-turn 2/4 (flake); standalone: red then green
      (pattern measured). run 2: 19/22 green, three-spike 19/23 +
      turn-timer 4/6 + skip-turn 2/4 (contention); standalone: all three
      green. run 3: 21/22 green, skip-turn 2/4 (flake); standalone: red →
      instrumented root-cause found → fixed → 3× green.
- [x] nothing weakened — the skip-turn fix is a READINESS wait
      (`myTurn && !playing && !over`), the same condition every other
      in-match suite uses; the handler guard is untouched.
- [x] PR opened with agent identity and merged; merge sha recorded and read
      back — see queue copy post-merge (signal).

## Root cause (found by instrumenting, not guessed)

The skip click landed while the intro REPLAY was playing: `playing: true`
at click time (instrumented dump), and the handler refuses while playing.
`waitForFunction(myTurn)` alone resolved during the replay. The readiness
wait now includes `!playing && !over`; the suite is 3× green post-fix.
The intermittent "no pass sent / turn did not advance" pair was this, not
a product regression.