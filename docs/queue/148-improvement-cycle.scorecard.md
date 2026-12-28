# Scorecard — Bead 148 — improvement cycle: rank/gold chip renders

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-3`;
own server `:3811` (CK_WEATHER_TEST=1); live `:3702` untouched.
Suite: `test/rank-chip.mjs` **2/2**.

## Acceptance

- [x] rank/gold chip asserted — 2/2: on the browser screen `#rankChip` is
      visible with "Recruit 0 Gold"; no page errors. Screenshot
      `test/screenshots/v148/00-rank-chip.png` verified with my own eyes
      (chip top-right: emblem + "Recruit 0 Gold").
      NOTE: the chip lives on the BROWSER screen, not `#menu` — the brief's
      "menu" premise corrected to the real placement; the flow opens the
      browser first.
- [x] full gate green on `:3811`; nothing weakened —
      fuzz 5184 · gameplay 64 · interactions 105 · razor 4 ·
      tells-dedupe 34 · abilities 19/19 · weapon-contract 251/251 ·
      perfect-shot 24/24 · smoke · chat-hud 7/7 · flow 5/5 ·
      matrix 122/122 · results-buttons 5/5 · controls-help 8/8 ·
      three-spike 23/23 · reload-live 6/6 · turn-timer 6/6 ·
      skip-turn 4/4 · quick-match 5/5 · loadout-rules 5/5 ·
      stamina-hud 4/4 (gate-run 1/3 was the recorded intermittent
      flake; standalone green) · loadout-submit 4/4 ·
      quick-loadout 3/3 · beacon-loadout 4/4 · custom-rule 3/3 ·
      title-art 3/3 · browser-flow 4/4 · browser-refresh 4/4 ·
      rank-chip 2/2 · playthrough-ws CLEAN.
- [ ] PR opened with agent identity and merged; merge sha recorded and read
      back — pending at commit time; sha recorded post-merge (queue copy is
      the signal).

## Decisions taken

- **Chip is on the browser screen** (index.html:87), not `#menu` — the
  flow opens `#btnBrowse` first; asserted where it actually renders.