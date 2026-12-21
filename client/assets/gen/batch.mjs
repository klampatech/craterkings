#!/usr/bin/env node
// Batch-generate all Crater Kings assets via mmx CLI with bounded concurrency.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';

const GEN = new URL('.', import.meta.url).pathname; // client/assets/gen/
const CONCURRENCY = 5;

const STYLE = 'chunky 2D cartoon game art style, thick dark outlines, flat colors with one soft shading step, slightly exaggerated proportions, comic-tone, no text, no watermark';

const CHARS = {
  mirelle: 'Mirelle Vance, a cheerful prism witch hovering on a crystal-studded staff-broom, slim silhouette, palette: violet robe #6B3FA0, teal accents #2EC4B6, gold trim #F4C95D, white #F7F3FF, faceted glowing crystal at the staff tip',
  skitter: 'Skitter Vex, a sly armored arachnid-miner with six legs, a drill-bit tail and a cannon on its back, low long body, palette: dirt brown #5A3E2B carapace, amber #D98E04 markings, steel #B8B8B8 drill and cannon, dark #2C2C2C joints',
  trix: 'Trixabelle, a cheerful armored triceratops with three small cannons nestled between her horns, palette: teal-green hide #2F8F83, orange frill #F28C28, cream horns #F4EBD0, steel rivets #9AA5AE',
  timber: 'Timber Tallulah, a big friendly lumberjack sasquatch mech with flannel plating and a missile-pod backpack, palette: flannel red #B5442C, brown fur #6D4C3D, pine green #3E7C59 accents, tan #EBD9A7',
  kestrel: 'Kestrel Dune, a swaggering desert aviator character on a sleek glider-hover rig holding a giant golden boomerang, red scarf flowing, palette: gold #E3A82B, sand #E8D3A0, sky blue #4CA3DD, red scarf #C0392B',
  marlo: 'Marlo Tick, a round clockwork toymaker robot with a visible winding key on its back and googly eyes, palette: painted tin pink #E85D75, yellow #F6C945, blue #3DA5D9, off-white #F5F0E1',
  voltaire: 'Voltaire Okoro, a tall thin coil-tower robot caster on spindly legs crackling with static electricity arcs, palette: electric yellow #FFD93D, indigo #2D3A8C, copper #C77B30, white highlights',
  juno: 'Magna Juno, a magnet-powered scrapyard mechanic in a hovering junk-built rig with big horseshoe-magnet arms, palette: rust #A44A1F, magnet red #D62828, steel #8D99AE, hazard yellow #FFC300',
  ori: 'Orbit-7 Ori, a small sleek salvage gunship robot accompanied by a tiny companion satellite with solar panels, palette: space-clean white #F5F7FA, navy #1D2B53, neon cyan #00E5FF, magenta #FF2E93 accents',
  mo: 'Mammoth Mo Rumbleton, a gentle giant woolly mammoth wearing a frost-tech harness with a trunk cannon, breath fog visible, palette: pale blue #BEE3F8, deep blue #2B6CB0 harness, white fur #F7FAFC, ivory tusks #F0E6D2',
  arachne: 'Dame Arachne Thorne, a stately Victorian-gothic spider-mech duchess with eight elegant legs, black lace details and a rear-facing cannon, palette: plum #4A1942, black lace #1A1A1D, silver #C9CED6, electric blue #5CE1FF',
};

const PORTRAIT_TAIL = 'warm dusk sky background with soft clouds and distant rocky shapes, game character select portrait, centered composition';
const SPRITE_TAIL = 'FULL BODY complete battle sprite, side view facing right, entire body and feet fully visible with generous margin, NO ground, NO shadow, flat solid uniform hot pink background color filling the entire frame edge to edge, video game sprite asset, centered';

const ITEMS = {
  siegeRocket: 'a stubby brass siege rocket with red fins',
  lobber: 'a round iron cannonball grenade with a lit fuse',
  hailburst: 'a cluster of five small spiked bombs bundled together',
  peelOutBomb: 'a huge banana-shaped bomb with a peel strip and a lit fuse',
  blazeFlask: 'a glass flask of glowing orange fire liquid',
  seekerRocket: 'a slim homing missile with a target reticle on its nose cone',
  hallowedCharge: 'a golden ornate hand grenade radiating holy light',
  buckshot: 'a double-barreled shotgun crossed with two shells',
  chillCloud: 'a frosty blue cloud with snowflakes',
  fuseStick: 'a bundle of red dynamite sticks with a sparking fuse',
  proxMine: 'a round steel land mine with a blinking red light',
  sentryTurret: 'a small blue turret gun on a tripod',
  idolOfFavor: 'a small stone tiki idol with a golden halo',
  pulseMagnet: 'a red horseshoe magnet with crackling energy',
  woolWalker: 'a small white sheep robot with metal legs',
  skyWool: 'a white sheep robot with a tiny propeller hat and goggles',
  burrowFerrets: 'three angry ferrets in diving goggles',
  spiderlings: 'three small purple spider robots with glowing eyes',
  stampedeBeast: 'a fierce armored bison with a cannon horn',
  barrageRun: 'a small propeller plane dropping five missiles',
  emberRun: 'a flaming napalm bomb trailing fire',
  toxinRun: 'a bubbling green poison flask with a skull',
  bunkerCracker: 'a heavy steel drill-nosed bomb',
  monolithDrop: 'a grey concrete monolith block with a face',
  cataclysm: 'a volcano erupting with eight meteors',
  grappleLine: 'a grappling hook with a rope',
  boostPack: 'a jetpack with blue flame nozzles',
  blink: 'a purple teleport swirl with stars',
  bridgePlank: 'a wooden girder plank with rivets',
  tunnelDrill: 'a pneumatic rock drill bit',
  torch: 'a blowtorch with a blue flame',
  glideCloth: 'a folded parachute cloth with wings',
  swatBat: 'a wooden baseball bat with a star',
  shockProd: 'a cattle prod crackling with yellow electricity',
};

const WORLDS = {
  verdant: 'Verdant Ruins: lush green ancient stone ruins overgrown with vines, crumbling columns, bright day, cartoon game background',
  foundry: 'Brass Foundry: warm industrial foundry interior with brass gears, molten metal glow, conveyor belts, cartoon game background',
  frostbite: 'Frostbite Reach: frozen tundra with icy blue glaciers, snowfields, pale winter sky, cartoon game background',
  dust: 'Dust Gulch: desert canyon with orange sandstone mesas, cacti, hot hazy sky, tumbleweeds, cartoon game background',
  orbit: 'Orbit Yard: outer space scene with stars, a ringed planet, floating debris platforms, deep navy sky, cartoon game background',
  cinder: 'Cinder Pit: volcanic pit with rising lava flows, dark basalt rocks, ember-filled red sky, cartoon game background',
  bone: 'Bone Basin: grey badlands with huge fossilized bones half-buried, tar pits, overcast sky, cartoon game background',
  metro: 'Midnight Metropolis: night city skyline with glowing skyscraper windows, deep indigo sky, moon, cartoon game background',
};

const TERRAINS = {
  verdant: 'seamless side-view cross-section texture of grassy earth with green grass top layer and brown soil with embedded stones and roots below',
  foundry: 'seamless side-view cross-section texture of brass and copper metal plating with rivets and worn steel below',
  frostbite: 'seamless side-view cross-section texture of snow-covered ice with blue frozen earth and icy rock below',
  dust: 'seamless side-view cross-section texture of sandy desert earth with packed orange sand and sedimentary rock layers below',
  orbit: 'seamless side-view cross-section texture of grey metallic asteroid rock with glowing cyan crystal veins',
  cinder: 'seamless side-view cross-section texture of dark volcanic rock with glowing orange lava cracks',
  bone: 'seamless side-view cross-section texture of grey-brown dry earth with chalky bone-white rock strata below',
  metro: 'seamless side-view cross-section texture of dark asphalt and concrete with urban rubble below',
};

function mmxPrompt(dir, prefix, prompt, { ratio = '1:1', ref = null } = {}) {
  const args = ['image', 'generate', '--quiet', '--output', 'json', '--aspect-ratio', ratio, '--out-dir', dir, '--out-prefix', prefix, '--prompt', prompt];
  if (ref) args.push('--subject-ref', `type=character,image=${ref}`);
  return { dir, prefix, args };
}

function run(job) {
  return new Promise((resolve) => {
    const p = spawn('mmx', job.args, { cwd: GEN });
    let out = '', err = '';
    p.stdout.on('data', d => out += d);
    p.stderr.on('data', d => err += d);
    p.on('close', code => {
      let saved = [];
      try { saved = JSON.parse(out).saved || []; } catch {}
      if (code !== 0 || !saved.length) {
        console.log(`FAIL ${job.dir}/${job.prefix}: ${err.slice(0, 200) || code}`);
        resolve(false);
      } else {
        console.log(`OK   ${job.dir}/${job.prefix} -> ${saved[0]}`);
        resolve(true);
      }
    });
  });
}

async function pool(jobs, n) {
  const results = new Array(jobs.length);
  let i = 0;
  async function worker() {
    while (i < jobs.length) {
      const k = i++;
      results[k] = await run(jobs[k]);
    }
  }
  await Promise.all(Array.from({ length: n }, worker));
  return results;
}

const jobs = [];
const mode = process.argv[2] || 'all';

if (mode === 'all' || mode === 'portraits') {
  for (const [id, desc] of Object.entries(CHARS)) {
    if (existsSync(join(GEN, 'portraits', `${id}_ref_001.jpg`))) continue;
    jobs.push(mmxPrompt('portraits', `${id}_ref`,
      `Match the exact same art style, linework, shading, palette warmth and rendering of the reference image: ${desc}. ${STYLE}. ${PORTRAIT_TAIL}`,
      { ref: 'portraits/colonel_ref_001.jpg' }));
  }
}
if (mode === 'all' || mode === 'sprites') {
  for (const [id, desc] of Object.entries(CHARS)) {
    if (existsSync(join(GEN, 'sprites', `${id}_ref_001.jpg`))) continue;
    jobs.push(mmxPrompt('sprites', `${id}_ref`,
      `Match the exact same character design and art style as the reference image: ${desc}, full body. ${STYLE}. ${SPRITE_TAIL}`,
      { ref: 'sprites/colonel_ref_001.jpg' }));
  }
}
if (mode === 'all' || mode === 'cards') {
  const all = ['colonel', ...Object.keys(CHARS)];
  for (const id of all) {
    if (existsSync(join(GEN, 'cards', `${id}_ref_001.jpg`))) continue;
    const desc = id === 'colonel'
      ? 'Colonel Brickhaus, a mustachioed retired general piloting a brass-and-iron steam siege walker on four stubby legs'
      : CHARS[id];
    jobs.push(mmxPrompt('cards', `${id}_ref`,
      `Match the exact same character and art style as the reference image: ${desc}, FULL BODY hero pose, dynamic victorious stance, slightly low camera angle. ${STYLE}. clean simple warm sunset gradient background, vertical game lobby card, full body visible with margin, no text`,
      { ref: `portraits/${id}_ref_001.jpg` }));
  }
}
if (mode === 'all' || mode === 'items') {
  for (const [id, desc] of Object.entries(ITEMS)) {
    if (existsSync(join(GEN, 'items', `${id}_001.jpg`))) continue;
    jobs.push(mmxPrompt('items', id,
      `Game inventory icon of ${desc}. Single object centered, filling most of the frame. ${STYLE}, vibrant readable colors, flat solid uniform hot pink background color #FF69B4 filling the entire frame edge to edge, no ground, no shadow, no text`,
      { ratio: '1:1' }));
  }
}
if (mode === 'all' || mode === 'worlds') {
  for (const [id, desc] of Object.entries(WORLDS)) {
    if (existsSync(join(GEN, 'worlds', `${id}_001.jpg`))) continue;
    jobs.push(mmxPrompt('worlds', id,
      `${desc}. Wide horizontal parallax game background, no characters, no UI, ${STYLE}`,
      { ratio: '16:9' }));
  }
}
if (mode === 'all' || mode === 'terrain') {
  for (const [id, desc] of Object.entries(TERRAINS)) {
    if (existsSync(join(GEN, 'terrain', `${id}_001.jpg`))) continue;
    jobs.push(mmxPrompt('terrain', id,
      `Tileable ${desc}. Flat 2D side-view game terrain texture, even lighting, fills the entire square frame, ${STYLE}`,
      { ratio: '1:1' }));
  }
}
if (mode === 'all' || mode === 'misc') {
  const misc = [
    ['.', 'logo', `Game logo wordmark reading "CRATER KINGS" in big bold playful condensed letterpress letters, brass gold and cream letters with thick dark navy outlines and a red crater star between the words, artillery shell and crown motif, flat solid uniform hot pink background color filling the entire frame edge to edge, ${STYLE}, no other text`, '16:9'],
    ['.', 'keyart', `Epic title screen key art: a crown-shaped volcanic crater battlefield at sunset with floating grass islands, two cute cartoon war machines trading cannon fire across the crater, radial sunburst rays, stylized clouds, castle silhouette, saturated purple-pink-orange sky, ${STYLE}, wide landscape, no text, no UI`, '16:9'],
    ['.', 'mascot', `Cute cartoon lobby mascot: a cheerful round brass robot cannon mascot with a propeller cap waving a flag, standing on a small crater with a crown, ${STYLE}, simple warm sky background, centered`, '1:1'],
    ['.', 'vfx', `Cartoon explosion effect sprite: big bright orange-yellow burst with white core, chunky smoke puffs and debris, comic style, flat solid uniform hot pink background color filling the entire frame edge to edge, ${STYLE}, centered, no text`, '1:1'],
    ['.', 'emblem', `Circular video game rank emblem badge: brass gold shield with crossed cannons and a crown, laurel wreath border, flat solid uniform hot pink background color filling the entire frame edge to edge, ${STYLE}, centered, no text`, '1:1'],
  ];
  for (const [dir, prefix, prompt, ratio] of misc) {
    const ext = '.jpg';
    if (existsSync(join(GEN, dir, `${prefix}_001${ext}`))) continue;
    jobs.push(mmxPrompt(dir, prefix, prompt, { ratio }));
  }
}

mkdirSync(join(GEN, 'cards'), { recursive: true });
console.log(`${jobs.length} jobs to run`);
const results = await pool(jobs, CONCURRENCY);
console.log(`done: ${results.filter(Boolean).length}/${jobs.length} ok`);
process.exit(results.every(Boolean) ? 0 : 1);