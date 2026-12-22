# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done

**Placeholder-art mode: the generated sprite images are disabled and every character is
drawn by the procedural renderer** (branch `chore/placeholder-art`, one flag in
`client/js/game.js`).

### Why

Kyle is replacing the generated character art, and in the meantime the current sprite set
is actively wrong: the renderer assumes every sprite "faces right" and only mirrors when
the player faces left, but the generated batch doesn't honor that — Trix, Marlo, Mo,
Kestrel and Voltaire came back facing **left**, and the rest came back front-on. The
result: when a left-facing-facing sprite is shown facing right, the character art and
the facing arrow disagree.

### The change

`USE_GENERATED_SPRITES = false` (a clearly-commented constant at the top of
`client/js/game.js`):

- the sprite URLs are no longer added to the preload list, and
- the draw path skips `loadedImage(ASSET.sprite(...))` and falls through to the existing
  `drawCharacterBody()` procedural renderer, which draws each character from its `shape`
  + palette and **honours facing** (it draws in the `face` direction rather than
  assuming a fixed orientation).

The files on disk (`client/assets/gen/sprites/*.png`) are untouched — nothing was
deleted. Flipping the flag back to `true` restores the generated sprites the moment the
replacement art lands (the manifest-driven fallback does the rest).

### Scope

In-match renderer only. The character-select and loadout screens use the `portraits/`
and `cards/` assets, which are a separate set and were not touched. The turn-order
panel, nameplates, HP bars, facing arrows and the weapon bar are unchanged.

## Verification

```
node --check client/js/game.js   ✅
node test/fuzz.js                ✅ 5184 checks
node test/interactions.js        ✅ 105 checks
node test/gameplay-tests.js      ✅ 64 checks
node test/smoke.js               ✅ passed, zero page errors
node test/playtest.js            ✅ ALL PLAYTEST CHECKS PASSED
node test/screenshots.mjs       ✅ regenerated; visually confirmed both fighters render
                                  as procedural stand-ins with correct facing
```

## Next task

- **Replace the generated character art.** When the new sprite set lands, flip
  `USE_GENERATED_SPRITES` back to `true` and re-run `test/screenshots.mjs` to confirm
  every character's facing matches the facing arrow. If the new art has per-character
  orientation quirks, a `baseFacing` field in `shared/data.js` (and mirror logic of
  `if (face !== ch.baseFacing)`) is the permanent fix — the art should honor the
  "faces right" convention, but the renderer shouldn't have to assume it blindly.