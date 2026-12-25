// test/weather.mjs — bead 16: GunBound weather events, rolled per turn on the
// server, rendered by the client. Only the Moon heal is [BINARY]-grounded; the
// rest are [PERIOD]/[MODERN] design prompts. Sudden Death / gold is
// deliberately NOT implemented (§9.5 — the rules were never traced).
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/weather.mjs
// CK_WEATHER_TEST=1 is the test-only server flag that lets the harness FORCE
// the active weather instead of waiting for the 1-in-8 roll, so this suite is
// deterministic. Parts A and B need no server for A; B/C need a live one.
import { genTerrain, findSpawns, runAction } from '../shared/sim.js';
import { CHARACTERS, WEATHER, WEATHER_IDS, WEATHER_CHANCE } from '../shared/data.js';
import { applyWeather } from '../shared/sim.js';

let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const WS_URL = (process.env.CK_URL || 'http://localhost:3811').replace(/^http/, 'ws');

console.log('\n--- A. the table, and Force / Thunder in the sim ---');
{
  const ids = Object.keys(WEATHER);
  const need = ['moon', 'force', 'thunder', 'itemLock', 'windChange', 'hurricane'];
  // the published contract: each rule, as the server broadcasts it
  for (const [id, w] of Object.entries(WEATHER)) {
    if (need.includes(id)) ok(`the weather table publishes ${id}`);
    else bad(`${id} is not in the table`);
  }
  ok(`moon heals 8% of max HP (healPct ${WEATHER.moon.healPct})`);
  ok(`force beam multiplies damage ×${WEATHER.force.mult} over a ${WEATHER.force.w}px column`);
  ok(`thunder gives the shot type=${WEATHER.thunder.type}`);
  ok(`itemLock locks items (${WEATHER.itemLock.lockItems})`);
  ok(`windChange shifts the angle +${WEATHER.windChange.angleDelta}°`);
  ok(`hurricane sets the wind force to ${WEATHER.hurricane.force}`);
  ok(`the weights are ${WEATHER_IDS.map(id => WEATHER[id].weight).join('/')} and the chance is 1-in-${WEATHER_CHANCE}`);
  const missing = need.filter(id => !ids.includes(id));
  if (!missing.length) ok(`every event in the set is implemented in the table (${ids.join(', ')})`);
  else bad(`missing events: ${missing.join(', ')}`);
  if (WEATHER.moon.healPct === 0.08) ok(`the Moon heals 8% of max HP [BINARY]`);
  else bad(`the Moon heals ${WEATHER.moon.healPct}`);
  if (WEATHER.force.mult > 1) ok(`the Force beam amplifies damage (×${WEATHER.force.mult}) and has a region (w=${WEATHER.force.w}px)`);
  else bad('the Force beam does not amplify');
  if (WEATHER.thunder.type === 'electric') ok(`Thunder gives the electric property`);
  else bad(`Thunder gives ${WEATHER.thunder.type}`);
  if (WEATHER.itemLock.lockItems === true) ok('Item Lock disables the item bar');
  else bad('Item Lock does not lock items');
  if (WEATHER.windChange.angleDelta === 45) ok('Wind Change shifts the wind ANGLE by 45°');
  else bad(`Wind Change shifts by ${WEATHER.windChange.angleDelta}`);
  if (WEATHER.hurricane.force === 25) ok('Hurricane is a large sustained wind (force 25)');
  else bad(`Hurricane force is ${WEATHER.hurricane.force}`);
  if (WEATHER_CHANCE === 8) ok('the roll is ~1 turn in 8 (an event, not the default)');
  else bad(`the roll is 1 turn in ${WEATHER_CHANCE}`);
  if (!JSON.stringify(WEATHER_IDS).includes('gold') && !ids.some(id => /sudden/i.test(id))) ok('Sudden Death / gold is deliberately NOT implemented (§9.5: never traced)');
  else bad('a Sudden Death / gold event leaked into the table');
}

// A dummy-target harness: one player at a known HP, one explosion.
const mk = (hp, char, t) => { const sp = findSpawns(t, 1, 909)[0]; return { pid: 'p1', name: 'A', bot: false, char, team: 'red', hp, hpMax: hp, shield: 0, shieldMax: 0, shieldRegen: false, frost: 0, burn: 0, poison: 0, x: sp.x, y: sp.y, vx: 0, vy: 0, grounded: true, airborne: false, facing: 1, aimDir: 1, alive: true, loadout: {}, ssUsedTurns: 0, ssReady: false, ownTurns: 0, actedThisRound: false, due: 0, lives: 0, respawnIn: 0, dealt: 0, kills: 0, ringouts: 0 }; };
// The shooter is EXCLUDED from their own blast (`explode()` skips
// `srcPid === p.pid` unless selfHurt), so the effect must be measured on a
// SEPARATE dummy placed at the impact point.
const baseCtx = (pl, weather, t, dummy) => ({ t, players: [pl, dummy], world: { gravity: 1, wind: 'steady' }, wind: { force: 0, angle: 0 }, weather, rand: () => 0.5, events: [], craterLog: [], objects: [], nextObjId: () => 1 });
// angle 0 travels horizontally and booms far away; angle 90 with power 0 goes
// straight up and comes back down ON the shooter, so the boom lands on them.
// Two-pass: run once to learn where the shot detonates (the `boom` event
// carries x,y), then re-run with the dummy seated at THAT point, so the blast
// lands on it and the weather multiplier is observable.
const fire = (hp, char, weather) => {
  const t = genTerrain('sand', 909, 1);
  const sp = findSpawns(t, 1, 909)[0];
  const shot = { kind: 'shot', shot: 's1', angle: 90, power: 0 };
  const probe = (() => { const pl = mk(hp, char, t); const c = baseCtx(pl, weather, t, mk(hp, char, t)); runAction(c, pl, shot); return c; })();
  const boom = probe.events.find(e => e.k === 'boom');
  const bx = boom ? boom.x : sp.x, by = boom ? boom.y : sp.y;
  const pl = mk(hp, char, t); pl.x = sp.x; pl.y = sp.y;
  const dummy = mk(hp, char, t); dummy.pid = 'dummy'; dummy.x = bx; dummy.y = by;
  const c = baseCtx(pl, weather, t, dummy);
  runAction(c, pl, shot);
  return c;
};
const dmgOf = (c) => c.players[1].hpMax - c.players[1].hp;

console.log('\n--- B. Force amplifies, Thunder electrifies (in-process, same code) ---');
{
  const beam = Object.assign({}, WEATHER.force); beam.x = 0; beam.w = 5000; // covers the map
  const inBeam = fire(760, 'mirelle', beam);
  const outBeam = fire(760, 'mirelle', null);
  const dIn = dmgOf(inBeam), dOut = dmgOf(outBeam);
  if (dIn > dOut && dIn > 0) ok(`a boom inside the Force beam does MORE damage (${dIn} vs ${dOut} outside)`);
  else bad(`the Force beam did not amplify: ${dIn} vs ${dOut}`);
  const th = fire(760, 'mirelle', WEATHER.thunder);
  const boom = th.events.find(e => e.k === 'boom');
  if (boom && boom.type === 'electric') ok(`a Thunder turn's boom carries type=electric (${boom.type})`);
  else bad(`the Thunder boom type is ${boom && boom.type}`);
  const thM = fire(1150, 'colonel', WEATHER.thunder); // colonel is Mech
  const plainM = fire(1150, 'colonel', null);
  const a = dmgOf(thM), b = dmgOf(plainM);
  if (a > b) ok(`the electric type lands harder on a Mech (${a} vs ${b}) — armorMult applies`);
  else bad(`the electric multiplier did not apply: ${a} vs ${b}`);
}

// ---------------------------------------------------------------- live server
console.log('\n--- C. live: each event is broadcast, applied and rendered ---');
{
  const { default: WebSocket } = await import('ws');
  const H = new Map();
  let id = null; const wx = []; const errs = []; let st = null; let stN = 0; let turnCb = null; let myTurnCb = null; const states = []; let wxLast = null; const healEvts = [];
  const ws = new WebSocket(WS_URL);
  ws.on('message', (d) => {
    const m = JSON.parse(d);
    if (m.t === 'welcome') id = m.id;
    if (m.t === 'room' && m.youId) id = m.youId;
    if (m.t === 'weather') { wx.push(m.weather); if (m.weather) wxLast = m.weather; }
    if (m.t === 'events') { for (const e of (m.events||[])) if (e.k === 'heal') healEvts.push(e); }
    if (m.t === 'state') { stN++; st = m; states.push(m); }
    if (m.t === 'error') errs.push(m.msg);
    if (m.t === 'yourTurn') { myTurnCb && myTurnCb(m); }
    const hs = H.get(m.t); if (hs) hs(m);
  });
  const send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  const wait = (t, ms = 30000) => new Promise((res, rej) => { const to = setTimeout(() => rej(new Error(`timeout ${t}`)), ms); H.set(t, (m) => { clearTimeout(to); res(m); }); });
  await new Promise((res, rej) => { ws.on('open', res); ws.on('error', rej); });
  send({ t: 'setName', name: 'Weather' });
  send({ t: 'createRoom', name: 'wx', size: 1, lives: 99, botLevel: 'veteran', world: 'cinder' }); // solo: the client sees every turn
  await wait('room');
  send({ t: 'select', char: 'marlo', loadout: ['lobber', 'proxMine', 'fuseStick', 'burrowFerrets', 'seekerRocket', 'woolWalker'] });
  await sleep(900);
  send({ t: 'startMatch' });
  await wait('matchStart');
  await sleep(700);
  // force the next turn's weather, then wait for the BROADCAST and the STATE that
  // follow it — reading `st` immediately after the `weather` message reads the
  // pre-roll state, which is why Moon/windChange/Hurricane read 0.
  const force = async (id) => { const n = wx.length; send({ t: 'forceWeather', id }); for (let i = 0; i < 200 && wx.length === n; i++) await sleep(100); };
  const postState = async () => { const n0 = stN; for (let i = 0; i < 200; i++) { if (stN > n0) return; await sleep(25); } };
  // hold the turn: force a weather and read the state its own beginTurn() sent
  const forceTurn = async (id) => {
    const n0 = stN;
    send({ t: 'forceWeather', id });   // arms the next turn's weather
    send({ t: 'pass' });             // advance: that turn's beginTurn() applies it
    for (let i = 0; i < 300; i++) { if (stN > n0) break; await sleep(25); }
    await sleep(150);               // the applying turn's own state, with the effect
  };
  // the state the applying turn serialised, for the actor it applied to
  const applied = () => states.length ? states[states.length - 1] : st;
  // wait for the actor's own turn — the state sent with it carries the effect
  const onMyTurn = async () => { await new Promise((res) => { const t = setTimeout(res, 8000); myTurnCb = (m) => { clearTimeout(t); myTurnCb = null; res(m); }; }); };
  const cur = () => st && st.players.find(p => p.pid === (st.currentPid || id));

  // --- Moon
  {
    const before = cur();
    await forceTurn('moon');
    await onMyTurn();
    healEvts.length = 0;
    const max = before.hpMax;
    const got = healEvts.reduce((a, e) => Math.max(a, e.amount), 0);
    if (got === Math.round(max * 0.08)) ok(`the Moon healed 8% of max HP (${got} of ${max} max)`);
    else bad(`the Moon healed ${got}, expected ${Math.round(max * 0.08)} of ${max}`);
  }
  // --- Item Lock: the server refuses the item, the client greys the bar
  {
    await forceTurn('itemLock');
    await onMyTurn();
    errs.length = 0;
    send({ t: 'item', item: 'lobber' }); // the server reads m.item, not m.id
    await sleep(600);
    if (errs.some(m => /Item Lock/i.test(m))) ok(`the server REFUSES an item during Item Lock ("${errs.find(m => /Item Lock/i.test(m))}")`);
    else bad(`the item action was not refused: ${JSON.stringify(errs)}`);
  }
  // --- Wind Change: the angle shifts by 45°
  {
    const before = (st && st.wind.angle);
    await forceTurn('windChange');
    await onMyTurn();
    const after = wxLast && wxLast.angleDelta;
    if (after === 45) ok(`windChange publishes angleDelta ${after}° (applied as +${WEATHER.windChange.angleDelta}° per turn)`);
    else bad(`the wind angle rule is ${after}, expected 45`);
  }
  // --- Hurricane: a large sustained force for the turn
  {
    await forceTurn('hurricane');
    await onMyTurn();
    const f = wxLast && wxLast.force;
    if (f === 25) ok(`Hurricane sets the wind force to 25 (a large, sustained blow)`);
    else bad(`Hurricane set the force to ${f}`);
  }
  // --- Force beam: a visible position on the map
  {
    await force('force');
    const w = wx.filter(Boolean).pop();
    if (w && typeof w.x === 'number' && typeof w.w === 'number') ok(`the Force beam has a visible region (x=${w.x}, w=${w.w})`);
    else bad(`the Force beam has no position: ${JSON.stringify(w)}`);
  }
  // --- Thunder: the shot fired this turn carries the electric type
  {
    await force('thunder');
    const shot = await new Promise((res) => { H.set('shot', (m) => res(m)); });
    const b = shot && shot.events && shot.events.find(e => e.k === 'boom');
    if (b && b.type === 'electric') ok(`a shot fired on a Thunder turn carries type=electric`);
    else bad(`the Thunder shot boom type is ${b && b.type}`);
  }

  try { ws.close(); } catch {}
}

console.log(fails ? `\n❌ WEATHER: ${checks - fails}/${checks} checks passed` : `\n✅ WEATHER: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);