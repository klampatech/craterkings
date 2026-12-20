#!/bin/bash
cd /home/kyle/Development/craterkings
STYLE="2D game character portrait, chunky cartoon style with thick dark outline, flat colors with one soft shading step, comic tone, side view facing right, transparent-style dark neutral backdrop, no text"
gen() { mmx image generate --quiet --aspect-ratio 1:1 --out-dir client/assets/ports --out-prefix "$1" --prompt "$2, $STYLE" >/dev/null 2>&1 && echo "done $1" || echo "FAIL $1"; }
gen colonel "Colonel Brickhaus, mustachioed retired general pilot inside a brass-and-iron steam siege walker, palette brass 8A5A2B, iron 3B3F45, red trim C8372D, cream F2E2B3, cockpit dome with the colonel visible, steam puffs"
gen mirelle "Mirelle Vance, cheerful prism witch hovering on a crystal-studded staff-broom, palette violet 6B3FA0, teal 2EC4B6, gold F4C95D, white F7F3FF, faceted crystal staff"
gen skitter "Skitter Vex, sly armored arachnid-miner creature with drill-bit tail and cannon on its back, palette dirt brown 5A3E2B, amber D98E04, steel B8B8B8, six legs, low long body"
gen trix "Trixabelle Hornsby, cheerful armored triceratops dinosaur with three small cannons nestled between her horns, palette teal-green hide 2F8F83, orange frill F28C28, cream horns F4EBD0, steel rivets"
gen timber "Timber Tallulah, lumberjack-built sasquatch mech with flannel-red plating and a missile-pod backpack, palette flannel B5442C, fur 6D4C3D, pine green 3E7C59"
gen kestrel "Kestrel Dune, swaggering desert aviator on a glider-hover rig with red scarf, palette gold E3A82B, sand E8D3A0, sky blue 4CA3DD, red C0392B, giant golden boomerang"
gen marlo "Marlo Tick, clockwork toymaker robot, rounded painted tin body with visible winding key on its back, palette pink E85D75, yellow F6C945, blue 3DA5D9, off-white F5F0E1"
gen voltaire "Voltaire Okoro, tall thin coil-tower caster robot on spindly legs crackling with static electricity, palette electric yellow FFD93D, indigo 2D3A8C, copper C77B30, arcs of light between prongs"
gen juno "Magna Juno, magnet-powered scrapyard mechanic in a hovering junk-built rig with horseshoe magnet arms, palette rust A44A1F, magnet red D62828, steel 8D99AE, hazard yellow FFC300"
gen ori "Orbit-7 Ori, small sleek white salvage gunship with neon cyan and magenta accents, navy 1D2B53 details, tiny companion satellite hovering nearby, palette white F5F7FA, cyan 00E5FF, magenta FF2E93"
gen mo "Mammoth Mo Rumbleton, gentle woolly mammoth in a frost-tech harness with a trunk cannon, palette pale blue BEE3F8, deep blue 2B6CB0, white fur F7FAFC, ivory tusks F0E6D2, frost crystals"
gen arachne "Dame Arachne Thorne, stately spider-mech duchess in Victorian gothic style, plum 4A1942, black lace 1A1A1D, silver C9CED6, electric blue 5CE1FF glowing cannon, eight legs, regal posture"
