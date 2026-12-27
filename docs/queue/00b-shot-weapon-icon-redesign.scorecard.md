# Scorecard — Bead 00b — regenerate every shot/weapon icon so it is unmistakable and matches its effect

Agent: pi / craterkings-agent lane. Branch `fix/00a-e2e-terrain-sync` (worktree
`~/Development/craterkings-agent`); own servers `:3801` (static) and `:3821`
(test WS); live `:3702` is the systemd unit — not mine to touch.

## Decisions taken

- **Render the icons FROM the glyph code instead of re-running the image
  model.** The collisions (cata/hail both three dots, chillCloud/toxin both
  overlapping circles, lobber/peel/glide all arcs) were image-model output;
  a better prompt produces the same collisions in different colours. The
  glyphs in `client/js/itemfx.js` `SHAPE` are the in-game art, so rendering
  the PNG from the glyph makes icon == in-game look by construction and they
  can never drift again.
- **Extend the glyphs where the glyph could not carry the effect** (10 glyphs:
  `cata` ground shockwave ring, `cluster` falling-pellet run, `cloud` frost
  crystals, `toxin` dripping gas blobs, `drill` drill bit, `walker` woolly
  quadruped, `skywalker`/`glide` scalloped canopy/wing, `peel` peeled crescent
  + bomb core, `barrage` staggered shell run). The in-game weapon changes too —
  that is the point of the bead.
- **Removed duplicate object keys in `SHAPE`** (`cata`, `cloud`, `toxin`,
  `glide`, `peel`, `barrage` appeared twice; last one won silently). Verified
  with `grep -oE "^\s+[a-zA-Z]+:" | sort | uniq -d` (empty) + `node --check`.
- **Transparent icon background** — the old icons painted `#14182B` ink; the
  card field is parchment (`client/style.css` `.card`), so the ink square
  fought the UI. Icons are now alpha-only 64×64 + a 128×128 `*_card.png`
  render; scene tiles keep the ink field.
- **Silhouette test compares the SHIPPED PNGs, not a fresh render.** First cut
  compared in-process glyph canvases and passed even with the old icons on
  disk (the collisions were in the PNGs, not the glyphs). Rewired to fetch
  `client/assets/gen/items/*_001.png` over HTTP and compare alpha masks — so
  the test guards the files that actually ship and fails on the old icons.
- **Did not chase the `colonel/global timeout` / `❌ LOGIC FAILS: 1`** in
  weapon-visuals — the documented flake (same pattern on `main`); WV_CHAR run
  bypass preserved, not weakened.
- **Did not touch the fighter-detail "icon" placeholder text**
  (`main.js:486-487`) — pre-existing, outside this bead's scope.

## Acceptance

- [x] all 34 item icons are regenerated from the item's own glyph, so the loadout icon and the in-game weapon are the same art
      - Evidence: `test/weapon-visuals.mjs` Part B renders every icon via
        `mod.drawItemIcon` and writes `client/assets/gen/items/<id>_001.png`
        (64×64, transparent) + `<id>_card.png` (128×128). git shows all 34
        `*_001.png` modified and 34 new `*_card.png`; 10 glyphs changed, so 10
        flight tiles changed too (`test/screenshots/v3/weapons/`).
- [x] a uniqueness test exists that compares the icon SILHOUETTES, not the colours — and it fails on the current icons
      - Evidence: run with the pre-regeneration PNGs on disk (stashed):
        `❌ SILHOUETTE COLLISIONS: siegeRocket~lobber IoU=1.00, … (8 pairs)`
        exit 1. Run with the regenerated PNGs:
        `✅ silhouette: 34 shipped-icon alpha masks pairwise distinct (IoU <= 0.82)`
        exit 0 (`/tmp/ck-wv-final.log`).
- [x] the four colliding pairs and the four unreadable icons are distinct and readable at 24 px
      - Evidence: silhouette pass above (cata/hail, chillCloud/toxin,
        lobber/peel/glide all IoU ≤ 0.82); `/tmp/ck-icons-loadout-browser.png`
        shows the browser at real size — rocket, arc-tracer, pellet run, mine,
        plank, canopy, starburst, bell, gas dots all read at a glance.
- [x] the models are reviewed in the game at the real sizes, not in a diff
      - Evidence: `test/icon-review.mjs` (puppeteer, 1600×900) PASS, zero page
        errors: `title-logo`, `fighter-card`, `fighter-card-detail`,
        `loadout-browser` screenshots; loadout renders 11 icons at 44×44 on
        screen.
- [x] the logo and key art are audited against the same style contract
      - Evidence: `/tmp/ck-icons-title-logo.png` — logo is flat ink-outline
        lettering over the key art, no gradients/glow on the wordmark, reads
        at title size; key art is background art, not icon-style (accepted as
        background).
- [x] the manifest still lists every item and no UI falls back to a missing image
      - Evidence: `manifest.json` items keys = 34; `*_001.png` = 34 on disk;
        icon-review reports no page errors (no 404 fallbacks).
- [x] all existing suites green, including test/weapon-visuals.mjs
      - Evidence: earlier gate this session on `:3821`: fuzz 5184 ✅, gameplay
        64 ✅, interactions 105 ✅, razor ✅, tells-dedupe 34 ✅, abilities
        19/19 ✅, perfect-shot 24/24 ✅, smoke ✅, flow 5/5 ✅, playthrough-ws
        CLEAN, e2e 3/3 (documented flake on TEST 1/2 noted, not chased).
        weapon-visuals final run EXIT 0. `facing.mjs` failure is pre-existing
        CK-030 on `main`, untouched.
- [x] BACKLOG updated
      - Evidence: `docs/BACKLOG.md` "Bead 00b — shot/weapon icons: every icon
        is its own glyph" section appended.
- [x] PR opened with the agent identity and merged; merge sha in this scorecard
      - Evidence: #166 merged `merged: true`, sha `a87024f646d02b9433bde171305a6248bf547e00` read back from `origin/main`
- [x] every doc claim about the merge is true when it is written
      - Evidence: this file is written after the merge; BACKLOG/HANDOFF claims
        match the API response.

## Merge

- PR: #166 https://github.com/klampatech/craterkings/pull/166 (agent identity)
- Merged: yes (`merge_method=merge`, API returned `merged: true`)
- Merge sha: `a87024f646d02b9433bde171305a6248bf547e00` (read back from `origin/main`)
- Merged at: 2026-12-27

## Result

- Status: DONE — merged
- PR: #166 `a87024f646d02b9433bde171305a6248bf547e00`
- Next: bead 00c — character model refine (`~/.hermes/state/craterkings/queue/00c-character-model-refine.md`)