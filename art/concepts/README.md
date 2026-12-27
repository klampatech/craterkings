# Crater Kings — character concept art

One concept image per character, as the image model produced it. **Nothing here was
stripped, keyed, cropped or otherwise post-processed** — these are the raw renders, kept
as the reference for building the actual in-game assets (avatar, full picture, battle
sprite).

- `<id>.jpg` — the selected concept for each character (1024x1024).
- `contact-sheet.png` — all twelve side by side.
- `alternates/` — the second candidate generated for each character.
- `README.md` — this file: the design brief for each character.

**These are reference art, not runtime assets.** The game loads its character art from
`client/assets/gen/{portraits,cards,sprites}/`; nothing in `art/` is loaded by the client.

## The roster

| concept | character | archetype | game shape | palette (from `shared/data.js`) |
|---|---|---|---|---|
| `colonel.jpg` | Colonel Brickhaus | Armor | `walker` | #8A5A2B brass, #3B3F45 iron, #C8372D red, #F2E2B3 cream, outline #1E1E24 |
| `mirelle.jpg` | Mirelle Vance | Mage | `witch` | #6B3FA0 violet, #2EC4B6 teal, #F4C95D gold, #F7F3FF white, outline #221A33 |
| `skitter.jpg` | Skitter Vex | Nak | `arachnid` | #5A3E2B brown, #D98E04 orange, #B8B8B8 steel, #D98E04 orange, outline #2C2C2C |
| `trix.jpg` | Trixabelle "Trix" Hornsby | Trico | `dino` | #2F8F83 teal, #F28C28 orange, #F4EBD0 cream, #9AA5AE steel, outline #14302C |
| `timber.jpg` | Timber Tallulah | Bigfoot | `sasquatch` | #B5442C red, #6D4C3D brown, #3E7C59 pine, #EBD9A7 tan, outline #2A1810 |
| `kestrel.jpg` | Kestrel Dune | Boomer | `aviator` | #E3A82B amber, #E8D3A0 cream, #4CA3DD sky, #C0392B red, outline #2B2113 |
| `marlo.jpg` | Marlo Tick | Raon Launcher | `tinbot` | #E85D75 pink, #F6C945 yellow, #3DA5D9 blue, #F5F0E1 cream, outline #2B2233 |
| `voltaire.jpg` | Voltaire Okoro | Lightning | `coil` | #FFD93D yellow, #2D3A8C deep blue, #C77B30 copper, #FFFFFF white, outline #10133A |
| `juno.jpg` | Magna Juno | JD | `junkyard` | #A44A1F rust, #D62828 red, #8D99AE steel, #FFC300 yellow, outline #1B1B1B |
| `ori.jpg` | Orbit-7 "Ori" | A.Sate | `gunship` | #F5F7FA white, #1D2B53 navy, #00E5FF cyan, #FF2E93 magenta, outline #0B1020 |
| `mo.jpg` | Mammoth Mo Rumbleton | Ice | `mammoth` | #BEE3F8 ice, #2B6CB0 blue, #F7FAFC white, #F0E6D2 cream, outline #16324F |
| `arachne.jpg` | Dame Arachne Thorne | Aduka | `duchess` | #4A1942 plum, #1A1A1D black, #C9CED6 steel, #5CE1FF cyan, outline #0D0710 |

The **game shape** column is the procedural body the game already draws in
`client/js/game.js` `drawCharacterBody()` — that is the character design these
concepts have to match.

## Identity lines used to generate each concept

- **colonel** — a boxy four-legged steam-walker tank with a riveted brass hull, an open cream cockpit dome showing a stout square-jawed general with a huge white moustache and a peaked cap with a red band, and a big cannon barrel.
- **mirelle** — a floating hooded witch in a long violet robe and a tall pointed hat, holding a teal crystal prism staff with a gold tip, pale mist swirling under her hem.
- **skitter** — a low wide six-legged mechanical spider, brown chitin armour plates over steel joints, orange drill claws and a cannon mounted on its back.
- **trix** — a stubby teal triceratops with a huge bony frill, three orange horns and small cannons mounted between them.
- **timber** — a tall shaggy brown-furred ape giant in a red flannel vest with pine-green straps, a missile pod on her back.
- **kestrel** — a lean human aviator with big round goggles, a cream leather flight coat and a blue scarf streaming in the wind, a boomerang strapped to her back.
- **marlo** — a small round tin robot with a cream tin body, a glass dome head with one big eye, a yellow wind-up key on its back and stubby little legs.
- **voltaire** — a tall spindly tower of copper rings and dark blue rods around a glowing yellow coil core, electricity arcing between the prongs, a small head on top.
- **juno** — a hulking hovering junkyard rig of rusted scrap and tyres with a red hazard stripe, two heavy magnet arms and a goggled head.
- **ori** — a white and navy armed gunship drone with a bubble cockpit, neon cyan trim and a small magenta satellite companion orbiting beside it.
- **mo** — a huge shaggy pale-blue woolly mammoth with long curved ivory tusks, a frost-crystal harness and a cannon built into its trunk.
- **arachne** — a regal black spider-mech duchess with long blade legs, a deep plum velvet cape, silver armour and a glowing cyan core in her chest.

The **body shape leads the identity line**, then the details. Adjectives after a generic
shape never change the shape.

## The shared style block

Every concept was generated from this block plus the character's identity line. The
shading and linework clauses are the load-bearing ones — without "no gradients, no rim
light, no highlights, no brush texture" the model returns painterly art.

> A flat 2D vector game character illustration in a chunky wargame style. One character
> alone, whole body from head to toe, standing, three-quarter view, centred and large in
> the frame, nothing cropped, nothing else in the picture. Few large simple shapes only -
> no small details, no clutter, no hatching, no speckle, no filigree, no busy marks.
> Flat SOLID colour, two tones per shape - one base fill and one hard-edged shadow with
> a crisp terminator - no gradients, no rim light, no highlights, no brush texture, no
> soft shadows, no airbrush, no glow, every shape is a flat fill plus one flat shadow,
> and no gradient anywhere, not even inside a single shape. Bold hand-inked animation
> linework - a heavy black ink contour of even weight around every shape, smooth clean
> curves. Chunky and toy-like: stubby proportions, a big round head, a short stocky torso,
> short thick limbs, oversized hands and feet, like a wargame miniature on a board.
> Background: one single flat pale sky blue field, perfectly even all over, no pattern,
> no gradient, no vignette, no horizon, no scenery. Palette: ink navy #14182B, console
> blue #2F4C7C, brass #FFC53D, blast red #C9371A, turf green #6DBB3C, bone cream #FFF3D6,
> steel grey #C9D0DC. Readable at 100 pixels wide, no text.

Two candidates were generated per character and the stronger one was kept.

## Building the in-game assets from these

Design system (`client/style.css`): ink `#14182B`, console blue `#2F4C7C`, sky `#8AD4F4`,
brass `#FFC53D`, blast `#C9371A`, turf `#6DBB3C`, parchment `#FFF3D6`, red `#C62F35`,
blue `#1F66C9`, ultraviolet `#6A2E6E`, steel `#C9D0DC`. `3px` ink outline, `5px` hard
drop, no soft shadows — the chunky arcade-board look.

| in-game asset | canvas | used at |
|---|---|---|
| avatar / icon | square | 48x48 lobby face, 160x108 select grid, 220x170 loadout |
| full picture (card) | landscape | 420x250 detail panel |
| battle sprite | transparent | drawn at 92px tall, bottom-anchored, mirrored for left-facing |

The character art must match `drawCharacterBody()`: flat filled polygons, one uniform dark
outline, one darker shade tone, a round ink-outlined head and two visible eyes.

## Known gaps in these concepts

- **Voltaire** reads as a mad-scientist robot more than a coil tower; **Ori** reads as a
  walking drone more than a gunship. Both are strong characters but not exactly the
  procedural shapes.
- The **backgrounds vary** between renders (mint, teal, sand) because the generator was
  left to render its own field.

## Bead 00c — v2 concept pass (2026-12-27)

Two candidates per character regenerated with the image model (style block
verbatim, prompts <= 1500 chars asserted), reviewed in ONE vision pass on
`contact-sheet.png`; the selected candidate replaces `<id>.jpg`, the loser is
kept at `alternates/<id>_v2.jpg`. Selected: colonel 1, mirelle 1, skitter 1,
trix 1, timber 1, kestrel 1, marlo 2, voltaire 1, juno 2, ori 1, mo 2,
arachne 2. The selected designs were translated into `client/js/models.js`
(rounded joints via `soft()`, one uniform outline weight, and the
description-promised details: mirelle witch hat, timber shoulder bulk, mo
frost spikes, voltaire coil toroids, ori gunship sled + wing stubs).
