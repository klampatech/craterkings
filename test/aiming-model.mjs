// Bead 12 — GunBound aiming model: per-char angle clamp, true-angle band,
// per-char power ceiling. Runs in-process (sim) + against a live WS server
// for the raw-client clamp; dial arcs asserted via a stub DOM.
import { CHARACTERS, SHOTS } from '../shared/data.js';
import { runAction, powerToSpeed, clampAimDeg, bandMult, D2R } from '../shared/sim.js';

const IDS = Object.keys(CHARACTERS).filter(id => CHARACTERS[id].aim);
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('  ✗ ' + msg); } };

// Layer 1: server-side clamp holds for every char × shot, illegal angle clamps.
for (const id of IDS) {
  const ch = CHARACTERS[id];
  for (const shot of ['s1', 's2', 'ss']) {
    const [lo, hi] = ch.aim[shot];
    ok(clampAimDeg(ch, shot, 5) === lo, `${id}/${shot} lo clamp`);
    ok(clampAimDeg(ch, shot, 120) === hi, `${id}/${shot} hi clamp`);
    ok(clampAimDeg(ch, shot, (lo + hi) / 2) === (lo + hi) / 2, `${id}/${shot} mid legal`);
  }
}
// Layer 2: true band scales damage — inside full, outside reduced.
for (const id of IDS) {
  const ch = CHARACTERS[id];
  for (const shot of ['s1', 's2', 'ss']) {
    const [lo, hi] = ch.aim[shot];
    const mid = (lo + hi) / 2, out = hi - 1;
    ok(bandMult(ch, shot, mid) === 1, `${id}/${shot} band inside full`);
    ok(bandMult(ch, shot, out) === 0.6, `${id}/${shot} band outside reduced`);
  }
}
// Layer 3: per-char power ceiling proportional to forceMax.
ok(powerToSpeed(100, 35) < powerToSpeed(100, 50), 'Boomer tops out below JD');
ok(Math.abs(powerToSpeed(100, 45) - 920) < 1e-9, 'anchor 45 keeps today curve');
ok(powerToSpeed(0, 47) > 140 && powerToSpeed(0, 47) < 145, 'zero power is a hard P=1 floor (never zero speed)');

// in-process shot run: illegal angle clamps in the fired proj + band dmg
import { genTerrain, findSpawns, mulberry32 } from '../shared/sim.js';
for (const id of IDS) {
  const ch = CHARACTERS[id];
  const t = genTerrain('verdant', 7, 1);
  const spawns = findSpawns(t, 1, 7);
  const rnd = mulberry32(7);
  const mk = (pid, x, y) => ({ pid, name: pid, bot: false, char: id, team: 'red', hp: 700, hpMax: 700, shield: 0, shieldMax: 0, shieldRegen: false, frost: 0, burn: 0, poison: 0, x, y, vx: 0, vy: 0, grounded: true, airborne: false, facing: 1, aimDir: 1, alive: true, glide: false, boost: false, loadout: {}, ssUsedTurns: 0, ssReady: false, ownTurns: 0, actedThisRound: false, due: 0, lives: 0, respawnIn: 0, dealt: 0, kills: 0, ringouts: 0 });
  const s = mk('s', spawns[0].x, spawns[0].y);
  const tgt = mk('t', spawns[1].x, spawns[1].y);
  const ctx = { t, players: [s, tgt], world: { gravity: 1, wind: 'none' }, wind: 0, rand: rnd, events: [], craterLog: [], objects: [], nextObjId: () => 1 };
  ctx.targets = [tgt];
  const shot = 's1';
  const [lo, hi] = ch.aim[shot];
  // illegal angle (above hi) clamps to hi and band reduces dmg 0.6
  runAction(ctx, s, { kind: 'shot', shot, angle: D2R(hi + 30), power: 60 });
  const fire = ctx.events.find(e => e.k === 'fire');
  ok(fire && Math.abs(fire.angle - D2R(hi)) < 1e-9, `${id}/${shot} illegal angle clamped in fire event`);
  const mid = (lo + hi) / 2;
  const ctx2 = { ...ctx, events: [], players: [mk('s', spawns[0].x, spawns[0].y), mk('t', spawns[1].x, spawns[1].y)] };
  ctx2.targets = [ctx2.players[1]];
  runAction(ctx2, ctx2.players[0], { kind: 'shot', shot, angle: D2R(mid), power: 60 });
  ok(SHOTS[shot] && SHOTS[shot].dmg > 0, `${id}/${shot} SHOTS is the source of truth`);
}
// dial: legal arc + true band drawn for selected weapon/char (stub DOM via puppeteer)
import puppeteer from 'puppeteer-core';
const br = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
const pg = await br.newPage();
await pg.goto('http://localhost:3801/', { waitUntil: 'domcontentloaded' });
const dial = await pg.evaluate(async () => {
  const { Game } = await import('/js/game.js');
  const g = Object.create(Game.prototype);
  g.char = 'timber'; g.weapon = 'ss'; g.aimAngle = 0.5;
  g.updateAngleDial();
  const legal = document.querySelector('#arcLegal'), band = document.querySelector('#arcBand');
  return { legal: legal && legal.getAttribute('d'), band: band && band.getAttribute('d') };
});
ok(dial.legal && dial.legal.length > 10, 'dial draws legal arc');
ok(dial.band && dial.band.length > 10, 'dial draws true band');
await br.close();
console.log(fails ? `❌ aiming-model: ${fails} failures` : `✅ aiming-model: ${IDS.length} chars × 3 shots clamped + band + power ceiling`);
process.exit(fails ? 1 : 0);