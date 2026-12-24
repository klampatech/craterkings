# Scorecard — Bead 06 — improvement cycle 1 (audio + feedback layer)

## Improvements (five, each traceable to a GunBound/Worms quality)

- [x] Procedural audio event layer (`client/js/audio.js`) — WebAudio synthesis, master 0.12, unlocked on first gesture (autoplay policy). Brings **Worms' per-event audible feedback**.
      - Evidence: `test/audio-layer.mjs` ✅ (7 exports + no-throw + game.js wiring; fails without the layer); smoke ✅ 0 page errors.
- [x] Turn-change feedback sound (`yourTurn` blip) — **GunBound turn-combat readability**.
      - Evidence: audio-layer hook check (`audio.turn()` wired); smoke green.
- [x] Impact/explosion sound (`boom`) alongside the existing screen shake — **Worms' physical impact read**.
      - Evidence: audio-layer hook check; smoke green.
- [x] Crate pickup burst + sound (`audio.crate()` + `spawnBurst` on the 📦 floater) — **Worms crate-mechanic readability**.
      - Evidence: audio-layer hook check; code (`game.js` 📦 case).
- [x] Death/knockback sound (`audio.death()` on `die`) — **Worms KO feedback**.
      - Evidence: audio-layer hook check; smoke green.

## Suite

- [x] fuzz / gameplay-tests / interactions / razor-blast / facing / perfect-shot all pass.
      - Evidence: fuzz ✅ 5184 · gameplay 64 ✅ · interactions 105 ✅ · razor 4 ✅ · facing ✅ · perfect-shot 24/24 ✅.
- [x] smoke / playtest / playthrough-ws pass.
      - Evidence: smoke ✅ 0 page errors · playtest ✅ (siegeRocket ammo flake rerun) · playthrough-ws ✅ 222 actions / 0 errors / 0 stalls (own :3801).

## Result

- Status: DONE
- PR: https://github.com/klampatech/craterkings/pull/27
- What changed: audio event layer + hooks; BACKLOG CK-018 filed; HANDOFF updated; next cycle's bead (11) written into the queue so the lane continues.
- What still needs work: audio can't be screenshotted headless — the layer is proven by the audio-layer test + smoke; a human should confirm it sounds coherent at low volume.