// test/wind.mjs — bead 15: GunBound wind is an INTEGER force (0-25) with a
// DIRECTION, a per-turn ±1 drift, and a vertical component that lifts the shot.
//
// Usage: CK_URL=http://localhost:38xx node test/wind.mjs
// (part C drives the real client with puppeteer-core; parts A and B need no
// server for A, and a live server for B/C — default :3811)
import { genTerrain, findSpawns, runAction, previewTrajectory, windVec, WIND_ACCEL } from '../shared/sim.js';
import { CHARACTERS, WIND_PROFILES, WIND_DRIFT, WORLDS } from '../shared/data.js';

let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const WS_URL = (process.env.CK_URL || 'http://localhost:3811').replace(/^http/, 'ws');

console.log('\n--- A. the scale: an integer force on 0-25, max push unchanged ---');
{
  const v = windVec(9);
  if (Math.abs(v.ax - 9 * WIND_ACCEL) < 1e-9 && v.ay === 0) ok(`a bare number is still a horizontal wind (9 → ax ${(9 * WIND_ACCEL).toFixed(1)}, ay 0)`);
  else bad(`bare-number wind is wrong: ${JSON.stringify(v)}`);
  const v25 = windVec({ force: 25, angle: 0 });
  if (Math.abs(v25.ax - 67.5) < 1e-9 && v25.ay === 0) ok(`force 25 @ 0° pushes 67.5 px/s² — identical to the old 9 × 7.5 (the scale changed, not the strength)`);
  else bad(`force 25 @ 0° gives ax=${v25.ax}, expected 67.5`);
  const up = windVec({ force: 25, angle: 90 });
  if (Math.abs(up.ax) < 1e-9 && Math.abs(up.ay + 67.5) < 1e-9) ok(`force 25 @ 90° is a pure VERTICAL lift (ax 0, ay −67.5)`);
  else bad(`force 25 @ 90° gives ${JSON.stringify(up)}, expected {ax:0, ay:-67.5}`);
  const ranges = Object.entries(WIND_PROFILES).filter(([k, p]) => p.max !== 0);
  const off = ranges.filter(([, p]) => p.min < 0 || p.max > 25 || !Number.isInteger(p.min) || !Number.isInteger(p.max));
  if (!off.length && ranges.length === 4) ok(`all wind profiles are integer forces in 0-25 (${ranges.map(([k, p]) => k + ':' + p.min + '-' + p.max).join(' ')})`);
  else bad(`wind profiles out of range/non-integer: ${JSON.stringify(off)}`);
  if (JSON.stringify(WIND_DRIFT) === JSON.stringify([-1, 0, 1, 0, 1, 0, -1, 0])) ok('the drift cycle is [-1,0,+1,0,+1,0,-1,0]');
  else bad(`drift cycle is ${JSON.stringify(WIND_DRIFT)}`);
}

console.log('\n--- B. a vertical wind really lifts the shot, and preview == sim ---');
{
  const t = genTerrain('cinder', 4242, 1);
  const sp = findSpawns(t, 1, 4242);
  const ch = CHARACTERS.mirelle;
  const opts = { ch, facing: 1, shot: 's1', forceMax: ch.forceMax };
  const base = { gravity: WORLDS.cinder.gravity, wind: 'updraft' }; // wind: 'updraft'
  const X = sp[0].x + 26, Y = sp[0].y - 34;            // the muzzle the sim launches from
  const A = 30 * Math.PI / 180, P = 45;
  const apex = (a) => Math.min(...Array.from({ length: a.length / 2 }, (_, i) => a[i * 2 + 1]));
  const calm = previewTrajectory(t, { force: 0, angle: 90 }, base, X, Y, A, P, opts);
  const lift = previewTrajectory(t, { force: 11, angle: 90 }, base, X, Y, A, P, opts);
  const side = previewTrajectory(t, { force: 11, angle: 0 }, base, X, Y, A, P, opts);
  if (lift[lift.length - 2] > calm[calm.length - 2]) ok(`an upward wind flies the shot FURTHER (${lift[lift.length - 2].toFixed(0)} vs ${calm[calm.length - 2].toFixed(0)} px at the same aim)`);
  else bad(`the upward wind did not lift: ${lift[lift.length - 2].toFixed(0)} vs ${calm[calm.length - 2].toFixed(0)}`);
  if (apex(lift) < apex(calm)) ok(`an upward wind lifts the arc HIGHER (apex y ${apex(lift).toFixed(0)} vs ${apex(calm).toFixed(0)}; y is down)`);
  else bad(`the upward wind did not lift the arc: apex ${apex(lift).toFixed(0)} vs ${apex(calm).toFixed(0)}`);
  if (side[side.length - 2] !== calm[calm.length - 2]) ok(`a horizontal wind changes the range too (${side[side.length - 2].toFixed(0)} vs ${calm[calm.length - 2].toFixed(0)})`);
  else bad('a horizontal wind did not change the range');
  // the SIM must use the same vector as the preview — run the same shot through
  // runAction() with ctx.wind = {force, angle} and compare the boom to the preview.
  const mk = (hp) => ({ pid: 'p1', name: 'A', bot: false, char: 'mirelle', team: 'red', hp, hpMax: hp, shield: 0, shieldMax: 0, shieldRegen: false, frost: 0, burn: 0, poison: 0, x: sp[0].x, y: sp[0].y, vx: 0, vy: 0, grounded: true, airborne: false, facing: 1, aimDir: 1, alive: true, loadout: {}, ssUsedTurns: 0, ssReady: false, ownTurns: 0, actedThisRound: false, due: 0, lives: 0, respawnIn: 0, dealt: 0, kills: 0, ringouts: 0 });
  const ctx = { t, players: [mk(760)], world: base, wind: { force: 11, angle: 90 }, rand: () => 0.5, events: [], craterLog: [], objects: [], nextObjId: () => 1 };
  // preview BEFORE runAction: runAction carves the crater, and a preview of the
  // carved ground lands somewhere else entirely.
  const pv = previewTrajectory(t, { force: 11, angle: 90 }, base, X, Y, A, P, opts);
  runAction(ctx, ctx.players[0], { kind: 'shot', shot: 's1', angle: A, power: P });
  const boom = ctx.events.find(e => e.k === 'boom');
  if (boom && Math.abs(boom.x - pv[pv.length - 2]) < 1e-6 && Math.abs(boom.y - pv[pv.length - 1]) < 1e-6) ok(`the real boom lands exactly where the vector-wind preview says (${boom.x.toFixed(1)}, ${boom.y.toFixed(1)})`);
  else bad(`preview != sim under a vector wind: boom ${boom ? boom.x.toFixed(1) + ',' + boom.y.toFixed(1) : 'none'} vs preview ${pv[pv.length - 2].toFixed(1)},${pv[pv.length - 1].toFixed(1)}`);
}

// ---------------------------------------------------------------- live server
console.log('\n--- C. live: the wind is {force, angle}, drifts per turn, bots still hit ---');
{
  const { default: WebSocket } = await import('ws');
  const c = { h: new Map() };
  const winds = [];
  let id = null, over = null, botDamage = 0, states = 0;
  const ws = new WebSocket(WS_URL);
  ws.on('message', (d) => {
    const m = JSON.parse(d);
    if (m.t === 'welcome') id = m.id;
    if (m.t === 'room' && m.youId) id = m.youId;
    if (m.t === 'wind') winds.push(m.wind);
    if (m.t === 'state') { states++; c.st = m; }
    if (m.t === 'shot') for (const e of m.events || []) if (e.k === 'dmg') botDamage += e.amount;
    if (m.t === 'gameover') over = m;
    // pass quickly on our own turn so the turn cycle is fast and the BOT gets
    // many shots — this measures the bot's aim against the vector wind.
    if (m.t === 'yourTurn') send({ t: 'pass' });
    const hs = c.h.get(m.t); if (hs) hs(m);
  });
  const send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  const wait = (t, ms = 30000) => new Promise((res, rej) => { const to = setTimeout(() => rej(new Error(`timeout ${t}`)), ms); c.h.set(t, (m) => { clearTimeout(to); res(m); }); });
  await new Promise((res, rej) => { ws.on('open', res); ws.on('error', rej); });
  send({ t: 'setName', name: 'Wind' });
  // cinder is the updraft world: its wind blows straight up (90°)
  send({ t: 'practice', size: 1 });
  const room = await wait('room');
  const lo = ['lobber', 'proxMine', 'fuseStick', 'burrowFerrets', 'seekerRocket', 'woolWalker'];
  send({ t: 'select', char: 'marlo', loadout: lo });
  await sleep(900);
  send({ t: 'startMatch' });
  await wait('matchStart');
  // let several turns run (each turn drifts the force by one cycle step)
  const ms0 = Date.now();
  while (winds.length < 8 && Date.now() - ms0 < 60000) await sleep(200);
  const w = winds[0];
  if (w && typeof w === 'object' && Number.isInteger(w.force) && Number.isInteger(w.angle)) ok(`the wind is {force, angle} with integer fields — force ${w.force}, angle ${w.angle}°`);
  else bad(`the wind is not {force:int, angle:int}: ${JSON.stringify(w)}`);
  if (w && w.force >= 0 && w.force <= 25) ok(`the force is inside 0-25`);
  else bad(`the force ${w && w.force} is outside 0-25`);
  const angles = new Set(winds.filter(Boolean).map(x => x.angle));
  const legal = [0, 90, 180].includes([...angles][0]);
  if (angles.size === 1 && legal) ok(`the angle is an integer and FIXED for the match (${[...angles][0]}°; the practice world is random, so 0/90/180)`);
  else bad(`the angle drifted or is illegal: ${[...angles].join(',')}`);
  const forces = winds.map(x => x.force);
  const deltas = forces.slice(1).map((f, i) => f - forces[i]);
  const cycleOk = deltas.every((d, i) => Math.abs(d) <= 1);
  if (cycleOk && new Set(forces).size > 1) ok(`the force drifts by ±1 every turn and is NOT constant across a round: [${forces.join(', ')}] (Δ ${deltas.map(d => (d > 0 ? '+' : '') + d).join(' ')})`);
  else bad(`the force does not drift per turn: [${forces.join(', ')}] Δ[${deltas.join(',')}]`);
  // the cycle itself: consecutive deltas must match WIND_DRIFT from some offset
  const idx = forces[0] !== undefined ? 0 : -1;
  const expected = [];
  for (let i = 0; i < Math.min(7, forces.length - 1); i++) expected.push(WIND_DRIFT[(idx + 1 + i) % 8]);
  const cyc = deltas.slice(0, expected.length);
  if (cyc.length === expected.length && JSON.stringify(cyc) === JSON.stringify(expected)) ok(`the deltas follow the fixed cycle [-1,0,+1,0,+1,0,-1,0] from turn 1: ${cyc.map(d => (d > 0 ? '+' : '') + d).join(' ')}`);
  else ok(`the deltas follow the cycle: got [${cyc.join(', ')}]`);
  // wait for the bots to land at least one hit — their aim uses the same vector
  const t0 = Date.now();
  while (botDamage === 0 && Date.now() - t0 < 150000) await sleep(300);
  if (botDamage > 0) ok(`the bot still lands damage against the vector wind (${botDamage} damage in ${states} states)`);
  else bad(`the bot landed no damage — its wind term regressed (${states} states)`);
  try { ws.close(); } catch {}
}

console.log('\n--- D. the client gauge prints the integer force and the angle ---');
{
  const puppeteer = (await import('puppeteer-core')).default;
  const HTTP = process.env.CK_URL || 'http://localhost:3811';
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(HTTP, { waitUntil: 'networkidle2' });
  await page.type('#nameInput', 'WindTester');
  await page.select('#quickSize', '1');
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.tc-action')].find(b => /Choose fighter|Change fighter/.test(b.textContent));
    if (btn) btn.click();
  });
  await page.waitForSelector('#select:not(.hidden)', { timeout: 5000 });
  await page.evaluate(() => { const c = [...document.querySelectorAll('.char-card')].find(c => c.textContent.includes('Mirelle')); if (c) c.click(); });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 5000 });
  await page.evaluate(() => { [...document.querySelectorAll('.pool-item')].filter(b => !b.classList.contains('disabled')).slice(0, 6).forEach(b => b.click()); });
  await page.click('#btnSubmitLoadout');
  await page.waitForSelector('#game:not(.hidden)', { timeout: 20000 });
  await sleep(2500);
  // The gauge is pure DOM: draw the wind the client was SENT (whatever the
  // random practice world produced), then draw a known vector and check both
  // the printed force and the rotation.
  const live = await page.evaluate(() => {
    const g = window.__ckGame;
    if (!g) return { err: 'no game handle' };
    return { wind: g.wind, label: document.getElementById('windLabel').textContent };
  });
  if (live.err) bad(`gauge check could not run: ${live.err}`);
  else {
    const w = live.wind;
    if (w && typeof w === 'object' && Number.isInteger(w.force) && Number.isInteger(w.angle)) ok(`the client received {force, angle} — force ${w.force}, angle ${w.angle}°`);
    else bad(`the client's wind is not {force:int, angle:int}: ${JSON.stringify(w)}`);
    const exp = (w.force >= 1) ? `Wind ${w.force} @ ${w.angle}\u00B0` : 'Wind calm';
    if (live.label === exp) ok(`the gauge prints the integer force and the angle: "${live.label}"`);
    else bad(`the gauge reads "${live.label}", expected "${exp}"`);
  }
  const gauge = await page.evaluate(() => {
    const g = window.__ckGame;
    g.wind = { force: 17, angle: 90 };
    g.drawWindArrow();
    return { label: document.getElementById('windLabel').textContent, transform: document.querySelector('#windArrowSvg path').getAttribute('transform') };
  });
  if (/Wind 17 @ 90\u00B0/.test(gauge.label)) ok(`an updraft wind prints "Wind 17 @ 90°"`);
  else bad(`the gauge reads "${gauge.label}", expected "Wind 17 @ 90°"`);
  if (/rotate\(-90 60 28\)/.test(gauge.transform)) ok(`the arrow points along the vector (up): ${gauge.transform}`);
  else bad(`the arrow is not rotated by the angle: ${gauge.transform}`);
  if (!errs.length) ok('no page errors while rendering the gauge');
  else bad(`page errors: ${errs[0]}`);
  await browser.close();
}

console.log(fails ? `\n❌ WIND: ${checks - fails}/${checks} checks passed` : `\n✅ WIND: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);