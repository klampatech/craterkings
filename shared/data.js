// Crater Kings — shared static data: characters, items, worlds.
// ES module, used by both server and client.

export const DMG_TYPES = ['explosive', 'electric', 'arcane', 'impact', 'fire', 'poison', 'frost'];

export const ARMOR_MOD = {
  // armor class -> { dmgType: multiplier }
  Mech:   { electric: 1.25, explosive: 0.9 },
  Bio:    { }, // healing x1.5 handled in code
  Shield: { },
};

// ---------------------------------------------------------------- CHARACTERS
export const CHARACTERS = {
  colonel: {
    id: 'colonel', name: 'Colonel Brickhaus', archetype: 'Armor', hp: 1150, shield: 0,
    armor: 'Mech', baseDelay: 720, stamina: 4, aimDir: 1,
    tagline: 'Heavy hands, heavy hitters. Slow and steady wins.',
    passive: 'Heavy Hands: items add +40 delay; explosions x0.9 (Mech).',
    ss: { id: 'hammerfall', name: 'Hammerfall Salvo', delay: 600, desc: 'Three giant shells in a spread, wide craters.' },
    shape: 'walker', palette: { a: '#8A5A2B', b: '#3B3F45', c: '#C8372D', d: '#F2E2B3', o: '#1E1E24' },
    // Bead 08 — mount: seat anchor (offset + facing) for the avatar rider.
    // `front` lists parts drawn IN FRONT of the rider (layer order is data).
    mount: { x: 6, y: -40, face: 1, front: ['rim', 'plate'] },
    pool: ['siegeRocket', 'lobber', 'hailburst', 'fuseStick', 'proxMine', 'emberRun', 'bunkerCracker', 'glideCloth', 'hallowedCharge', 'monolithDrop'],
  },
  mirelle: {
    id: 'mirelle', name: 'Mirelle Vance', archetype: 'Mage', hp: 760, shield: 220,
    armor: 'Shield', baseDelay: 700, stamina: 5, aimDir: 1, regenShield: 20,
    tagline: 'Safe starter. Survives mistakes and cracks other shields.',
    passive: 'Prism Ward: 220 shield, regenerates 20 per round.',
    ss: { id: 'prismBeam', name: 'Prism Beam', delay: 600, desc: 'Precise laser; x2 vs Shield class.' },
    shape: 'witch', palette: { a: '#6B3FA0', b: '#2EC4B6', c: '#F4C95D', d: '#F7F3FF', o: '#221A33' },
    mount: { x: 0, y: -26, face: 1, front: ['cradle'] },
    pool: ['siegeRocket', 'seekerRocket', 'lobber', 'buckshot', 'proxMine', 'bridgePlank', 'glideCloth', 'blink', 'idolOfFavor', 'toxinRun'],
  },
  skitter: {
    id: 'skitter', name: 'Skitter Vex', archetype: 'Nak', hp: 900, shield: 0,
    armor: 'Bio', baseDelay: 710, stamina: 5, aimDir: -1,
    tagline: 'Strikes from below. Nothing stays buried.',
    passive: 'Tunnel Sense: sees buried mines/walkers nearby.',
    ss: { id: 'undermine', name: 'Undermine', delay: 600, desc: 'Shell burrows along the surface, erupts at the power point.' },
    shape: 'arachnid', palette: { a: '#5A3E2B', b: '#D98E04', c: '#B8B8B8', d: '#D98E04', o: '#2C2C2C' },
    mount: { x: -2, y: -30, face: 1, front: ['plate'] },
    pool: ['tunnelDrill', 'torch', 'burrowFerrets', 'fuseStick', 'proxMine', 'woolWalker', 'siegeRocket', 'grappleLine', 'glideCloth', 'bunkerCracker'],
  },
  trix: {
    id: 'trix', name: 'Trixabelle "Trix" Hornsby', archetype: 'Trico', hp: 1300, shield: 0,
    armor: 'Bio', baseDelay: 690, stamina: 3, aimDir: 1, knockbackResist: 50,
    tagline: 'Thick hide. Hard to put down, harder to ignore.',
    passive: 'Thick Hide: immune to knockback below 50 force.',
    ss: { id: 'tripleHorn', name: 'Triple Horn Volley', delay: 600, desc: 'Three shells; brutal on a clean triple hit.' },
    shape: 'dino', palette: { a: '#2F8F83', b: '#F28C28', c: '#F4EBD0', d: '#9AA5AE', o: '#14302C' },
    mount: { x: -6, y: -38, face: 1, front: ['rim'] },
    pool: ['hailburst', 'lobber', 'siegeRocket', 'buckshot', 'swatBat', 'fuseStick', 'woolWalker', 'blazeFlask', 'glideCloth', 'stampedeBeast'],
  },
  timber: {
    id: 'timber', name: 'Timber Tallulah', archetype: 'Bigfoot', hp: 1100, shield: 0,
    armor: 'Mech', baseDelay: 720, stamina: 4, aimDir: 1,
    tagline: 'Wide spread. Long-range firepower.',
    passive: 'Wide Spread: rockets/siege split into bonus bursts at long range.',
    ss: { id: 'podSalvo', name: 'Pod Salvo', delay: 600, desc: 'Nine missiles in a fan.' },
    shape: 'sasquatch', palette: { a: '#B5442C', b: '#6D4C3D', c: '#3E7C59', d: '#EBD9A7', o: '#2A1810' },
    mount: { x: 0, y: -34, face: 1, front: ['strap'] },
    pool: ['siegeRocket', 'seekerRocket', 'hailburst', 'lobber', 'emberRun', 'grappleLine', 'boostPack', 'skyWool', 'fuseStick', 'barrageRun'],
  },
  kestrel: {
    id: 'kestrel', name: 'Kestrel Dune', archetype: 'Boomer', hp: 810, shield: 0, // 900 -10% Light Frame
    armor: 'Bio', baseDelay: 680, stamina: 6, aimDir: 1,
    tagline: 'Light frame. Fast, elusive, hard to pin down.',
    passive: 'Light Frame: +2 Stamina, -10% max HP baked in.',
    ss: { id: 'razorReturn', name: 'Razor Return', delay: 600, desc: 'Boomerang grows blades mid-flight for a far bigger hit.' },
    shape: 'aviator', palette: { a: '#E3A82B', b: '#E8D3A0', c: '#4CA3DD', d: '#C0392B', o: '#2B2113' },
    mount: { x: 0, y: -30, face: 1, front: ['cowl'] },
    pool: ['hailburst', 'blazeFlask', 'seekerRocket', 'grappleLine', 'boostPack', 'glideCloth', 'buckshot', 'skyWool', 'peelOutBomb', 'emberRun'],
  },
  marlo: {
    id: 'marlo', name: 'Marlo Tick', archetype: 'Raon Launcher', hp: 1000, shield: 0,
    armor: 'Mech', baseDelay: 700, stamina: 4, aimDir: 1,
    tagline: "Tinker's magnet. Mine-bots hunt Mech targets.",
    passive: "Tinker's Magnet: placed mine-bots prefer Mech targets.",
    ss: { id: 'swarmPop', name: 'Swarm Pop', delay: 600, desc: 'Shell bursts into three homing mine-bots.' },
    shape: 'tinbot', palette: { a: '#E85D75', b: '#F6C945', c: '#3DA5D9', d: '#F5F0E1', o: '#2B2233' },
    mount: { x: 0, y: -42, face: 1, front: ['plate'] },
    pool: ['proxMine', 'burrowFerrets', 'seekerRocket', 'woolWalker', 'skyWool', 'fuseStick', 'bridgePlank', 'lobber', 'toxinRun', 'sentryTurret'],
  },
  voltaire: {
    id: 'voltaire', name: 'Voltaire Okoro', archetype: 'Lightning', hp: 800, shield: 300,
    armor: 'Shield', baseDelay: 700, stamina: 4, aimDir: 1,
    tagline: 'Capacitor. Electric hits fuel his shield.',
    passive: 'Capacitor: 300 shield, no regen, but Electric hits restore it.',
    ss: { id: 'stormcall', name: 'Stormcall', delay: 600, desc: 'Radial lightning; more damage at the outer edge.' },
    shape: 'coil', palette: { a: '#FFD93D', b: '#2D3A8C', c: '#C77B30', d: '#FFFFFF', o: '#10133A' },
    mount: { x: 0, y: -28, face: 1, front: ['insulator'] },
    pool: ['pulseMagnet', 'shockProd', 'blink', 'bridgePlank', 'seekerRocket', 'glideCloth', 'buckshot', 'proxMine', 'boostPack', 'siegeRocket'],
  },
  juno: {
    id: 'juno', name: 'Magna Juno', archetype: 'JD', hp: 1000, shield: 0,
    armor: 'Mech', baseDelay: 690, stamina: 5, aimDir: 1,
    tagline: 'Polarity. Shots near edges gain knockback.',
    passive: 'Polarity: shots near platform edges add +20% knockback.',
    ss: { id: 'repulsor', name: 'Repulsor Blast', delay: 600, desc: 'Large radial that shoves everything away.' },
    shape: 'junkyard', palette: { a: '#A44A1F', b: '#D62828', c: '#8D99AE', d: '#FFC300', o: '#1B1B1B' },
    mount: { x: 0, y: -28, face: 1, front: ['arc'] },
    pool: ['swatBat', 'pulseMagnet', 'shockProd', 'grappleLine', 'boostPack', 'bridgePlank', 'skyWool', 'lobber', 'siegeRocket', 'blink'],
  },
  ori: {
    id: 'ori', name: 'Orbit-7 "Ori"', archetype: 'A.Sate', hp: 900, shield: 0,
    armor: 'Mech', baseDelay: 680, stamina: 5, aimDir: 1,
    tagline: 'Uplink. The satellite marks your targets.',
    passive: 'Uplink: after your turn, the satellite pings the last enemy you hit for 25.',
    ss: { id: 'killSatBeam', name: 'Kill-Sat Beam', delay: 600, desc: 'A sustained beam from orbit.' },
    shape: 'gunship', palette: { a: '#F5F7FA', b: '#1D2B53', c: '#00E5FF', d: '#FF2E93', o: '#0B1020' },
    mount: { x: 8, y: -28, face: 1, front: ['canopy'] },
    pool: ['siegeRocket', 'seekerRocket', 'emberRun', 'toxinRun', 'blink', 'glideCloth', 'buckshot', 'boostPack', 'bridgePlank', 'cataclysm'],
  },
  mo: {
    id: 'mo', name: 'Mammoth Mo Rumbleton', archetype: 'Ice', hp: 1250, shield: 0,
    armor: 'Bio', baseDelay: 690, stamina: 3, aimDir: 1,
    tagline: 'Frostbite. Every hit makes them colder.',
    passive: 'Frostbite: each Ice hit adds a Frost stack; each stack = +5% damage taken (max 5).',
    ss: { id: 'glacierBurst', name: 'Glacier Burst', delay: 600, desc: 'Radial blast; everything in range gains 2 Frost stacks.' },
    shape: 'mammoth', palette: { a: '#BEE3F8', b: '#2B6CB0', c: '#F7FAFC', d: '#F0E6D2', o: '#16324F' },
    mount: { x: -4, y: -42, face: 1, front: ['strap'] },
    pool: ['chillCloud', 'hailburst', 'lobber', 'bridgePlank', 'proxMine', 'siegeRocket', 'fuseStick', 'glideCloth', 'woolWalker', 'toxinRun'],
  },
  arachne: {
    id: 'arachne', name: 'Dame Arachne Thorne', archetype: 'Aduka', hp: 950, shield: 0,
    armor: 'Mech', baseDelay: 710, stamina: 5, aimDir: -1,
    tagline: 'Thor Charge. Each hit empowers the beam.',
    passive: 'Thor Charge: each Thor Lance hit permanently adds +10% beam power.',
    ss: { id: 'thorsReckoning', name: "Thor's Reckoning", delay: 600, desc: 'Sky beam on the impact point; scales with Thor Charge.' },
    shape: 'duchess', palette: { a: '#4A1942', b: '#1A1A1D', c: '#C9CED6', d: '#5CE1FF', o: '#0D0710' },
    mount: { x: 0, y: -36, face: 1, front: ['rim'] },
    pool: ['spiderlings', 'proxMine', 'seekerRocket', 'grappleLine', 'bridgePlank', 'buckshot', 'toxinRun', 'glideCloth', 'fuseStick', 'emberRun'],
  },
};

export const STARTERS = ['mirelle', 'colonel', 'timber', 'marlo']; // free picks

// Crate Rush (Powerball-style): generic items that can fall from sky crates.
export const CRATE_POOL = [
  'siegeRocket', 'seekerRocket', 'lobber', 'buckshot', 'hailburst',
  'fuseStick', 'proxMine', 'woolWalker', 'burrowFerrets',
  'grappleLine', 'blink', 'torch', 'glideCloth', 'boostPack', 'tunnelDrill',
];

// ---------------------------------------------------------------- ITEMS
// kind: projectile | placed | walker | strike | utility
// aim: angle-power | point (click target) | self
export const ITEMS = {
  // --- projectiles
  siegeRocket:   { id:'siegeRocket',   name:'Siege Rocket',   kind:'projectile', aim:'ap', dmg:140, type:'explosive', radius:70,  delay:150, ammo:4, icon:'🚀' },
  lobber:        { id:'lobber',        name:'Llobber',        kind:'projectile', aim:'ap', dmg:130, type:'explosive', radius:75,  delay:150, ammo:4, icon:'💣', bounce:true },
  hailburst:     { id:'hailburst',     name:'Hailburst',      kind:'projectile', aim:'ap', dmg:50,  type:'explosive', radius:55,  delay:250, ammo:3, icon:'🌧️', splits:5 },
  peelOutBomb:   { id:'peelOutBomb',   name:'Peel-Out Bomb',  kind:'projectile', aim:'ap', dmg:90,  type:'explosive', radius:70,  delay:350, ammo:2, icon:'🍌', splits:5, signature:true },
  blazeFlask:    { id:'blazeFlask',    name:'Blaze Flask',    kind:'projectile', aim:'ap', dmg:60,  type:'fire',    radius:55,  delay:200, ammo:3, icon:'🧪', firePatch:true },
  seekerRocket:  { id:'seekerRocket',  name:'Seeker Rocket',  kind:'projectile', aim:'point', dmg:120, type:'explosive', radius:65, delay:250, ammo:3, icon:'🎯', homing:true },
  hallowedCharge:{ id:'hallowedCharge',name:'Hallowed Charge',kind:'projectile', aim:'ap', dmg:260, type:'arcane',    radius:120, delay:450, ammo:1, icon:'✨', ultimate:true, signature:true },
  buckshot:      { id:'buckshot',      name:'Buckshot Pair',  kind:'projectile', aim:'ap', dmg:60,  type:'impact',    radius:25,  delay:120, ammo:4, icon:'🔫', hitscan:true, shots:2 },
  chillCloud:    { id:'chillCloud',    name:'Chill Cloud',    kind:'projectile', aim:'ap', dmg:20,  type:'frost',     radius:60,  delay:250, ammo:2, icon:'❄️', signature:true, frost:true, gas:true },
  // --- placed
  fuseStick:     { id:'fuseStick',     name:'Fuse Stick',     kind:'placed', aim:'self', dmg:220, type:'explosive', radius:85,  delay:250, ammo:2, icon:'🧨', fuse:2.5 },
  proxMine:      { id:'proxMine',      name:'Proximity Mine', kind:'placed', aim:'self', dmg:150, type:'explosive', radius:75,  delay:200, ammo:3, icon:'⚙️', proximity:true },
  sentryTurret:  { id:'sentryTurret',  name:'Sentry Turret',  kind:'placed', aim:'self', dmg:30,  type:'electric',  radius:20,  delay:300, ammo:1, icon:'🗼', ultimate:true, signature:true, turret:true },
  idolOfFavor:   { id:'idolOfFavor',   name:'Idol of Favor',  kind:'placed', aim:'self', dmg:0,   type:'arcane',    radius:0,   delay:250, ammo:1, icon:'🗿', signature:true, idol:true },
  pulseMagnet:   { id:'pulseMagnet',   name:'Pulse Magnet',   kind:'placed', aim:'self', dmg:0,   type:'electric',  radius:0,   delay:250, ammo:2, icon:'🧲', signature:true, magnet:true },
  // --- walkers
  woolWalker:    { id:'woolWalker',    name:'Wool Walker',    kind:'walker', aim:'point', dmg:150, type:'explosive', radius:70, delay:300, ammo:2, icon:'🐑', walkSpeed:60 },
  skyWool:       { id:'skyWool',       name:'Sky Wool',        kind:'walker', aim:'point', dmg:140, type:'explosive', radius:65, delay:350, ammo:2, icon:'🎈', fly:true, walkSpeed:90 },
  burrowFerrets: { id:'burrowFerrets', name:'Burrow Ferrets', kind:'walker', aim:'point', dmg:60,  type:'electric',  radius:45, delay:300, ammo:2, icon:'🦡', count:3, walkSpeed:80 },
  spiderlings:   { id:'spiderlings',   name:'Spiderlings',    kind:'walker', aim:'point', dmg:50,  type:'poison',    radius:40, delay:300, ammo:2, icon:'🕷️', count:3, walkSpeed:70, signature:true, poison:true },
  stampedeBeast: { id:'stampedeBeast', name:'Stampede Beast', kind:'walker', aim:'point', dmg:100, type:'explosive', radius:80, delay:400, ammo:1, icon:'🦬', ultimate:true, signature:true, chain:true },
  // --- strikes (aim: point on map)
  barrageRun:    { id:'barrageRun',    name:'Barrage Run',    kind:'strike', aim:'point', dmg:60, type:'explosive', radius:55, delay:400, ammo:1, icon:'✈️', ultimate:true, signature:true, missiles:5 },
  emberRun:      { id:'emberRun',      name:'Ember Run',      kind:'strike', aim:'point', dmg:40, type:'fire',      radius:50, delay:400, ammo:1, icon:'🔥', ultimate:true, firePatch:true },
  toxinRun:      { id:'toxinRun',      name:'Toxin Run',      kind:'strike', aim:'point', dmg:20, type:'poison',    radius:55, delay:400, ammo:1, icon:'☠️', ultimate:true, poisonCloud:true },
  bunkerCracker: { id:'bunkerCracker', name:'Bunker Cracker', kind:'strike', aim:'point', dmg:180, type:'explosive', radius:90, delay:450, ammo:1, icon:'🛡️', ultimate:true, penetrate:true },
  monolithDrop:  { id:'monolithDrop',  name:'Monolith Drop',  kind:'strike', aim:'point', dmg:200, type:'impact',    radius:95, delay:500, ammo:1, icon:'🗿', ultimate:true, column:true },
  cataclysm:     { id:'cataclysm',     name:'Cataclysm',      kind:'strike', aim:'none',  dmg:70, type:'explosive', radius:70, delay:500, ammo:1, icon:'🌋', ultimate:true, signature:true, meteors:8 },
  // --- utilities
  grappleLine:   { id:'grappleLine',   name:'Grapple Line',   kind:'utility', aim:'point', util:'grapple', delay:50,  ammo:3, icon:'🪝' },
  boostPack:     { id:'boostPack',     name:'Boost Pack',     kind:'utility', aim:'none',  util:'boost',   delay:150, ammo:2, icon:'🎒' },
  blink:         { id:'blink',         name:'Blink',          kind:'utility', aim:'point', util:'blink',   delay:150, ammo:2, icon:'💫' },
  bridgePlank:   { id:'bridgePlank',   name:'Bridge Plank',   kind:'utility', aim:'point', util:'plank',   delay:100, ammo:3, icon:'🌉' },
  tunnelDrill:   { id:'tunnelDrill',   name:'Tunnel Drill',   kind:'utility', aim:'none',  util:'drill',   delay:150, ammo:3, icon:'🕳️', signature:true },
  torch:         { id:'torch',         name:'Torch',          kind:'utility', aim:'none',  util:'torch',   delay:150, ammo:3, icon:'🔦' },
  glideCloth:    { id:'glideCloth',    name:'Glide Cloth',    kind:'utility', aim:'none',  util:'glide',   delay:50,  ammo:3, icon:'🪂' },
  swatBat:       { id:'swatBat',       name:'Swat Bat',       kind:'utility', aim:'none',  util:'bat',     delay:200, ammo:2, icon:'🏏', signature:true, dmg:20, type:'impact', kb:500 },
  shockProd:     { id:'shockProd',     name:'Shock Prod',     kind:'utility', aim:'none',  util:'prod',    delay:100, ammo:3, icon:'⚡', dmg:25, type:'electric', kb:250 },
};

// Standard shots (always available)

// Bead 12 — GunBound aiming model: per-mobile, per-shot angle limits (deg,
// above horizontal) + per-mobile native power ceiling (forceMax).
// Source: docs/gunbound-original-mechanics.md §2.2/§3.2 (archetype mapping).

// Bead 13 — GunBound ballistics: per-mobile gravity in px/s^2 (doc §6).
export const GRAVITY_TABLE = {
  mirelle: 359.4, timber: 390.6, skitter: 390.6, colonel: 390.6, trix: 390.6,
  kestrel: 390.6, marlo: 390.6, voltaire: 359.4, juno: 390.6, ori: 390.6,
  mo: 390.6, arachne: 375.0,
};
for (const [id, g] of Object.entries(GRAVITY_TABLE)) { const c = CHARACTERS[id]; if (c) c.gravity = g; }

export const AIM_TABLE = {
  mirelle:  { fm: 45, s1: [15, 50], s2: [15, 50], ss: [15, 50] },
  timber:   { fm: 42, s1: [18, 40], s2: [18, 40], ss: [23, 35] },
  skitter:  { fm: 41, s1: [10, 50], s2: [10, 50], ss: [10, 50] },
  colonel:  { fm: 46, s1: [10, 55], s2: [10, 50], ss: [10, 50] },
  trix:     { fm: 43, s1: [10, 50], s2: [10, 50], ss: [20, 40] },
  kestrel:  { fm: 35, s1: [10, 90], s2: [10, 90], ss: [10, 90] },
  marlo:    { fm: 44, s1: [10, 50], s2: [10, 50], ss: [10, 50] },
  voltaire: { fm: 47, s1: [18, 40], s2: [18, 40], ss: [23, 35] },
  juno:     { fm: 50, s1: [15, 55], s2: [15, 55], ss: [15, 55] },
  ori:      { fm: 45, s1: [20, 60], s2: [20, 60], ss: [25, 55] },
  mo:       { fm: 50, s1: [20, 70], s2: [20, 70], ss: [30, 60] },
  arachne:  { fm: 48, s1: [10, 50], s2: [10, 50], ss: [10, 50] },
};
for (const [id, a] of Object.entries(AIM_TABLE)) {
  const c = CHARACTERS[id];
  if (c) { c.aim = { s1: a.s1, s2: a.s2, ss: a.ss }; c.forceMax = a.fm; }
}
// Bead 14 — the delay economy, split the way the original splits it (§5.3):
// a per-mobile BASE plus a per-SHOT cost, instead of one folded number.
// The displayed totals barely move (CK's S1 turn was baseDelay 680-720 + 50 =
// 730-770; the original's is base 480-550 + 250 = 730-800) — what changes is
// that the shot cost is a cost, and there is an item term at all.
// CAVEAT (§5.3): the per-mobile bases are DERIVED, not read out of the binary.
// The doc confirms only the Grub row from raw data and Boomer S1 = 730 from the
// period FAQ; the rest follows the same derivation.
// `perSecond` is 10 for every mobile (the Turtle's 12 is a trait CK has no
// archetype for — deliberately not invented here).
export const BASE_DELAY_TABLE = {
  mirelle: 500, timber: 520, skitter: 520, colonel: 520, trix: 490,
  kestrel: 480, marlo: 500, voltaire: 500, juno: 490, ori: 480,
  mo: 490, arachne: 510,
};
// per-shot cost: S1 is a flat 250 for every mobile, SS a flat 800; only S2
// varies by archetype (300-440).
export const SHOT_COST_TABLE = {
  mirelle: [250, 400, 800], timber: [250, 400, 800], skitter: [250, 400, 800],
  colonel: [250, 440, 800], trix: [250, 400, 800], kestrel: [250, 400, 800],
  marlo: [250, 400, 800], voltaire: [250, 300, 800], juno: [250, 340, 800],
  ori: [250, 400, 800], mo: [250, 400, 800], arachne: [250, 400, 800],
};
for (const [id, c] of Object.entries(BASE_DELAY_TABLE)) { const ch = CHARACTERS[id]; if (ch) ch.baseDelay = c; }
for (const [id, c] of Object.entries(SHOT_COST_TABLE)) { const ch = CHARACTERS[id]; if (ch) ch.shotCost = { s1: c[0], s2: c[1], ss: c[2] }; }

// Bead 14 — the ITEM TERM: you pay for what you CARRY, every turn, whether you
// use it or not (§5.4, [BINARY]). The original's per-item carry values assume
// GunBound's cheap loadout; CK's catalogue has items that cost 450-500 to USE,
// so transplanted verbatim a six-item loadout would tax 1500+ delay per turn
// (~150 s of turn) and the game would be unplayable. Design call (recorded in
// the bead 14 scorecard): scale the carry tax to the item's own use cost —
// carry = clamp(round(delay / 4), 10, 60). The combination rule is a
// simplification: the audit saw `quantity - 3 x attribute` and never isolated
// it (§5.4, §9.2).
for (const it of Object.values(ITEMS)) {
  if (it.carry === undefined) it.carry = Math.max(10, Math.min(60, Math.round((it.delay || 0) / 4)));
}

// Bead 00g — per-character weapon identity. Damage derived from the
// character's own HP so the roster stays self-balancing: s2 = 38% of own
// HP (a +index tie-break so no two characters share s2Dmg), s1 = 42% of s2,
// ss = 170% of s2. SHOTS stays the fallback for anything not in the table.
export const WEAPONS = Object.fromEntries(
  Object.entries(CHARACTERS).map(([id, ch], i) => {
    const s2 = Math.round(0.38 * (ch.hp + i));
    return [id, { s1: Math.round(0.42 * s2), s2, ss: Math.round(1.7 * s2) }];
  })
);

export const SHOTS = {
  s1: { id:'s1', name:'Shot 1', delay:50,  dmg:100, type:'explosive', radius:60, ammo:Infinity },
  s2: { id:'s2', name:'Shot 2', delay:240, dmg:170, type:'explosive', radius:75, ammo:Infinity },
};

// Short flavor line per item (loadout screen).
export const ITEM_BLURBS = {
  siegeRocket: 'Flies with the wind',
  lobber: 'Timed bounce',
  hailburst: 'Splits into five',
  peelOutBomb: 'Splits into five, big',
  blazeFlask: 'Leaves a fire patch',
  seekerRocket: 'Steers to your mark',
  hallowedCharge: 'Huge blast',
  buckshot: 'Fires two pellets',
  chillCloud: 'Frost on impact',
  fuseStick: 'Timed charge',
  proxMine: 'Waits for a victim',
  sentryTurret: 'Auto-fires at foes',
  idolOfFavor: 'Blesses nearby allies',
  pulseMagnet: 'Pulls foes and loot',
  woolWalker: 'Sheep that explodes',
  skyWool: 'Steerable flying sheep',
  burrowFerrets: 'Three surface huggers',
  spiderlings: 'Climb ceilings, poison',
  stampedeBeast: 'Chain-explodes on death',
  barrageRun: 'Five missiles from the sky',
  emberRun: 'Fire from the sky',
  toxinRun: 'Poison cloud for 4 rounds',
  bunkerCracker: 'Digs deep',
  monolithDrop: 'Smashes columns',
  cataclysm: 'Meteors rain everywhere',
  grappleLine: 'Swing to high ground',
  boostPack: 'Jetpack fuel burst',
  blink: 'Teleport, ends turn',
  bridgePlank: 'Place a steel plank',
  tunnelDrill: 'Dig straight down',
  torch: 'Cut sideways',
  glideCloth: 'Cancels fall damage',
  swatBat: 'Huge knockback, up close',
  shockProd: 'Zap a neighbor',
};

// ---------------------------------------------------------------- WORLDS
export const WORLDS = {
  verdant:  { id:'verdant',  name:'Verdant Ruins',        gravity:1.0, wind:'steady',
              sky:['#7EC8A9','#B7E4C7'], ground:'#5A7D4A', rock:'#6B5B3E', accent:'#3E5C34',
              voidBelow:0, desc:'Soft ruins and drifting vines.' },
  foundry:  { id:'foundry',  name:'Brass Foundry',        gravity:1.0, wind:'none',
              sky:['#4A3B2A','#8A6A3F'], ground:'#7A5C33', rock:'#8D99AE', accent:'#C77B30',
              voidBelow:0, girders:true, desc:'No wind. Indestructible girder bands.' },
  frostbite:{ id:'frostbite',name:'Frostbite Reach',      gravity:1.0, wind:'gusty',
              sky:['#A9D6E5','#E8F4F8'], ground:'#9BB8C9', rock:'#6B8AA0', accent:'#DFF3FB',
              voidBelow:0, slippery:true, desc:'Slippery ground, thin ice, gusty winds.' },
  dust:     { id:'dust',     name:'Dust Gulch',           gravity:1.0, wind:'strong',
              sky:['#E8B87C','#F5DEB3'], ground:'#C9A066', rock:'#8A5A2B', accent:'#A44A1F',
              voidBelow:0, desc:'Strong gusts rattle every shot.' },
  orbit:    { id:'orbit',    name:'Orbit Yard',           gravity:0.5, wind:'none',
              sky:['#0B1020','#1D2B53'], ground:'#4A5568', rock:'#8D99AE', accent:'#00E5FF',
              voidBelow:0.88, stars:true, desc:'Low gravity. The void waits below.' },
  cinder:   { id:'cinder',   name:'Cinder Pit',           gravity:1.0, wind:'updraft',
              sky:['#3D1E1E','#7A2E1E'], ground:'#4A3232', rock:'#5C4033', accent:'#FF6B35',
              voidBelow:0, lava:true, desc:'Rising heat and updrafts.' },
  bone:     { id:'bone',     name:'Bone Basin',           gravity:1.0, wind:'steady',
              sky:['#4A4E5A','#8D99AE'], ground:'#6B6B5E', rock:'#9AA5AE', accent:'#D9D2B8',
              voidBelow:0, desc:'Tar pits and bone-white ridges.' },
  metro:    { id:'metro',    name:'Midnight Metropolis',  gravity:1.1, wind:'gusty',
              sky:['#10133A','#2D3A8C'], ground:'#3B3F45', rock:'#8D99AE', accent:'#FFD93D',
              voidBelow:0, city:true, desc:'Destructible towers. Hard bedrock. Gusty.' },
};
export const WORLD_IDS = Object.keys(WORLDS);

// Bead 15 (sections 5.5/6): the wind is an INTEGER FORCE on the original's
// 0-25 scale, with a DIRECTION. `dir: 'up'` is the world whose wind blows
// straight up (90 deg) — a real updraft, not a misnomer for a horizontal nudge.
// The force ranges are the old 0-9 ranges rescaled by 25/9 (2-6 -> 6-17,
// 4-9 -> 11-25, 1-8 -> 3-22, 1-4 -> 3-11) so the maximum push is unchanged:
// 25 x WIND_ACCEL(2.7) = 67.5 == 9 x 7.5.
export const WIND_PROFILES = {
  steady:  { min: 6,  max: 17, dir: 'h' },
  strong:  { min: 11, max: 25, dir: 'h' },
  gusty:   { min: 3,  max: 22, dir: 'h' },
  updraft: { min: 3,  max: 11, dir: 'up' },
  none:    { min: 0,  max: 0,  dir: 'h' },
};
// Bead 16 (§5.5): weather events roll ONCE PER TURN on the server and are
// broadcast to the client, which renders them next to the wind gauge. Only the
// Moon heal is [BINARY]-grounded (8% of max HP, all players); the rest are
// [PERIOD]/[MODERN] design prompts with a citation. Sudden Death / gold is
// deliberately NOT implemented — §9.5: its rules were never traced.
export const WEATHER_CHANCE = 8;   // roll on ~1 turn in 8: punctuate, don't define
export const WEATHER = {
  moon:       { id: 'moon',       name: 'Moon',        icon: '\u{1F315}', weight: 3, healPct: 0.08 },
  force:      { id: 'force',      name: 'Force Beam',   icon: '\u{2600}',  weight: 2, mult: 1.5, w: 240 },
  thunder:    { id: 'thunder',    name: 'Thunder',      icon: '\u{26A1}',  weight: 2, type: 'electric' },
  itemLock:   { id: 'itemLock',   name: 'Item Lock',    icon: '\u{1F512}', weight: 2, lockItems: true },
  windChange: { id: 'windChange', name: 'Wind Change',  icon: '\u{1F300}', weight: 2, angleDelta: 45 },
  hurricane:  { id: 'hurricane',  name: 'Hurricane',    icon: '\u{1F32A}', weight: 1, force: 25 },
};
export const WEATHER_IDS = Object.keys(WEATHER);
// Bead 15 (section 5.5): the force oscillates by this fixed cycle, applied
// once per TURN. The angle does NOT drift — the original does not document the
// angle's behaviour across turns, so it is fixed for the match (design call).
export const WIND_DRIFT = [-1, 0, 1, 0, 1, 0, -1, 0];

export const MAP_SIZES = { 1: [1920, 960], 2: [2560, 1080], 3: [3200, 1200], 4: [3200, 1200] };
export const TURN_TIME = 20;      // seconds — bead 14, docs/gunbound-original-mechanics.md §4.2 (400 ticks @ 50ms)
export const PREP_TIME = 40;      // seconds
export const CELL = 6;            // terrain cell px
// --- fighter-select dossier -------------------------------------------------
// Per-character matchup lines rendered in the select detail panel. Data, not UI
// strings: every character renders a complete dossier and a new one gets them for
// free. `strong` = what this fighter beats; `watch` = what beats them.
export const MATCHUPS = {
  colonel:  { strong: 'Slow starters: Hammerfall punishes them', watch: 'Fast frames: they out-delay the salvo' },
  mirelle:  { strong: 'Shield fighters: x2 super shot', watch: 'Arcane hits: x1.5 to your shield' },
  skitter:  { strong: 'Buried targets: Undermine erupts beneath', watch: 'Flyers: nothing stays buried for them' },
  trix:     { strong: 'Knockback-light foes: Thick Hide holds', watch: 'Brute force: heavy hits ignore the hide' },
  timber:   { strong: 'Long-range duels: the wide fan lands', watch: 'Point-blank brawlers: the fan misses' },
  kestrel:  { strong: 'Slow bruisers: fast frames kite them', watch: 'Area weapons: light frame dies to splash' },
  marlo:    { strong: 'Mech targets: mine-bots hunt them', watch: 'Shield targets: magnets miss armoured plate' },
  voltaire: { strong: 'Shield fighters: capacitor feeds on hits', watch: 'Burst damage: no regen means a finite shield' },
  juno:     { strong: 'Edge targets: polarity shoves them off', watch: 'Mid-field brawls: no edge to shove toward' },
  ori:      { strong: 'Marked targets: uplink pings them for 25', watch: 'Fast retakers: the ping needs a clean hit' },
  mo:       { strong: 'Single-target trades: frost stacks pile on', watch: 'Swarm weapons: frost does not slow fans' },
  arachne:  { strong: 'Repeated hits: Thor Charge scales the beam', watch: 'One-shot kills: charge needs sustained hits' },
};

// Derived stat presentation (ranking against the roster; never hardcoded strings
// in the client). `ranked` is the roster array for the stat; the word is the
// tercile the value falls in. Bar fills are normalized fractions of the data.
export function statWord(value, ranked) {
  const s = [...ranked].sort((a, b) => a - b);
  const i = s.indexOf(value);
  const t = Math.floor(s.length / 3);
  return i < t ? 'Below average' : i < 2 * t ? 'Average' : 'High';
}

// Bead 01c — every item carries a one-line `desc` (its blurb) as data, so the
// loadout renders descriptions from data, not hardcoded UI strings.
for (const [k, v] of Object.entries(ITEM_BLURBS)) if (ITEMS[k]) ITEMS[k].desc = v;

// Bead 05 — each character's 1–3 abilities, listed where a player can see
// them (fighter select) and kept in sync with docs/specs/abilities.md.
export const ABILITIES = {
  colonel:  ['Heavy Hands'],
  mirelle:  ['Prism Ward'],
  skitter:  ['Tunnel Sense'],
  trix:     ['Thick Hide'],
  timber:   ['Wide Spread'],
  kestrel:  ['Light Frame (stat)'],
  marlo:    ["Tinker's Magnet"],
  voltaire: ['Capacitor'],
  juno:     ['Polarity'],
  ori:      ['Uplink'],
  mo:       ['Frostbite'],
  arachne:  ['Thor Charge'],
};

// Bead 04 — every weapon carries a VISUAL SIGNATURE in data (shape + hue +
// particle), so no two items look alike and the contract test can assert
// uniqueness mechanically. The contact sheet renders these signatures.
export const ITEM_VISUALS = {
  siegeRocket:   { shape: 'rocket',   hue: 18,  particle: 'smoke' },
  lobber:        { shape: 'arc',     hue: 32,  particle: 'dust' },
  hailburst:     { shape: 'cluster', hue: 200, particle: 'ice' },
  peelOutBomb:   { shape: 'peel',    hue: 95,  particle: 'leaf' },
  blazeFlask:    { shape: 'flask',   hue: 14,  particle: 'ember' },
  seekerRocket:  { shape: 'seeker',  hue: 268, particle: 'spark' },
  hallowedCharge:{ shape: 'charge',  hue: 48,  particle: 'holy' },
  buckshot:      { shape: 'spread',  hue: 210, particle: 'pellet' },
  chillCloud:    { shape: 'cloud',   hue: 190, particle: 'frost' },
  fuseStick:     { shape: 'fuse',    hue: 6,   particle: 'spark' },
  proxMine:      { shape: 'mine',    hue: 350, particle: 'blink' },
  sentryTurret:  { shape: 'turret',  hue: 174, particle: 'zap' },
  idolOfFavor:   { shape: 'idol',    hue: 44,  particle: 'glow' },
  pulseMagnet:   { shape: 'magnet',  hue: 262, particle: 'arc' },
  woolWalker:    { shape: 'walker',  hue: 320, particle: 'wool' },
  skyWool:       { shape: 'skywalker',hue: 205,particle: 'wool' },
  burrowFerrets: { shape: 'ferret',  hue: 90,  particle: 'dirt' },
  spiderlings:   { shape: 'spider',  hue: 120, particle: 'web' },
  stampedeBeast: { shape: 'beast',   hue: 28,  particle: 'dust' },
  barrageRun:    { shape: 'barrage', hue: 16,  particle: 'smoke' },
  emberRun:      { shape: 'ember',   hue: 10,  particle: 'ember' },
  toxinRun:      { shape: 'toxin',   hue: 100, particle: 'gas' },
  bunkerCracker: { shape: 'cracker', hue: 340, particle: 'debris' },
  monolithDrop:  { shape: 'monolith',hue: 250, particle: 'slab' },
  cataclysm:     { shape: 'cata',    hue: 0,   particle: 'ruin' },
  grappleLine:   { shape: 'grapple', hue: 210, particle: 'rope' },
  boostPack:     { shape: 'boost',   hue: 190, particle: 'jet' },
  blink:         { shape: 'blink',   hue: 280, particle: 'flash' },
  bridgePlank:   { shape: 'plank',   hue: 36,  particle: 'splinter' },
  tunnelDrill:   { shape: 'drill',   hue: 220, particle: 'chip' },
  torch:         { shape: 'torch',   hue: 26,  particle: 'flame' },
  glideCloth:    { shape: 'glide',   hue: 160, particle: 'silk' },
  swatBat:       { shape: 'bat',     hue: 300, particle: 'thwack' },
  shockProd:     { shape: 'prod',    hue: 52,  particle: 'zap' },
};

// Bead 04 — the twelve super shots each carry a distinct visual signature.
export const SS_VISUALS = {
  hammerfall:     { shape: 'triple-shell', hue: 20,  particle: 'shell' },
  prismBeam:      { shape: 'prism-ray',   hue: 190, particle: 'refract' },
  undermine:      { shape: 'burrow-erupt',hue: 88,  particle: 'dirt' },
  tripleHorn:     { shape: 'triple-horn', hue: 310, particle: 'horn' },
  podSalvo:       { shape: 'pod-fan',    hue: 140, particle: 'pod' },
  razorReturn:    { shape: 'boomerang',  hue: 0,   particle: 'blade' },
  swarmPop:       { shape: 'swarm-bots', hue: 174, particle: 'bot' },
  stormcall:      { shape: 'radial-bolt',hue: 205, particle: 'arc' },
  repulsor:       { shape: 'repulse-ring',hue: 262, particle: 'shove' },
  killSatBeam:    { shape: 'orbital-ray',hue: 158, particle: 'sat' },
  glacierBurst:   { shape: 'glacier-ring',hue: 196, particle: 'frost' },
  thorsReckoning: { shape: 'sky-beam',   hue: 46,  particle: 'thor' },
};

// Bead 09 — every shot (keys 1–3: Shot 1, Shot 2, Super Shot) carries its own
// VISUAL SIGNATURE: flight silhouette (shape), trail particle and hue. The
// flight glyph, muzzle flash and impact debris are all drawn from this data,
// so no two shots look alike in the air or on impact. Super shots reuse the
// SS_VISUALS signatures above (already unique per super shot).
export const SHOT_VISUALS = {
  s1: { shape: 'shell', hue: 45,  particle: 'smoke' },
  s2: { shape: 'ball',  hue: 15,  particle: 'spark' },
};
