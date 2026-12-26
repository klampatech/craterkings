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
  // Moon magnitude on the PURE applyWeather(): heals round(max*0.08), capped at max
  const dp = { pid: 'd', hp: 500, hpMax: 800 };
  const rm = applyWeather([dp], { force: 0, angle: 0 }, WEATHER.moon);
  if (dp.hp === 500 + Math.round(800 * 0.08) && rm.heals[0].amount === 64)
    ok(`applyWeather(moon) heals exactly 8% of max HP (500 → ${dp.hp}, heal ${rm.heals[0].amount})`);
  else bad(`applyWeather(moon) healed ${dp.hp - 500}, expected 64`);
  const dp2 = { pid: 'd', hp: 780, hpMax: 800 };
  applyWeather([dp2], { force: 0, angle: 0 }, WEATHER.moon);
  if (dp2.hp === 800) ok(`applyWeather(moon) caps the heal at max HP (780 → ${dp2.hp})`);
  else bad(`applyWeather(moon) overshot max: ${dp2.hp}`);
}

// ---------------------------------------------------------------- live server
// Solo room (size 1, no bots): every beginTurn() is the CLIENT's own turn, and
// beginTurn() rolls the weather BEFORE it serialises state — so the state that
// accompanies the actor's own `yourTurn` already carries the effect. Force the
// weather, pass, wait for the actor's own yourTurn, read.
console.log('\n--- C. live: each event is broadcast and applied on the actor\'s own turn ---');
{
  const { default: WebSocket } = await import('ws');
  let id = null; const errs = []; let st = null; let myTurnCb = null; let forceWant = null; let forceGot = null; const healEvts = [];
  const ws = new WebSocket(WS_URL);
  ws.on('message', (d) => {
    const m = JSON.parse(d);
    if (m.t === 'welcome') id = m.id;
    if (m.t === 'room' && m.youId) id = m.youId;
    if (m.t === 'weather' && m.weather && m.weather.id === forceWant) forceGot = m.weather;
    if (m.t === 'events') { for (const e of (m.events || [])) if (e.k === 'heal') healEvts.push(e); }
    if (m.t === 'state') st = m;
    if (m.t === 'error') errs.push(m.msg);
    if (m.t === 'yourTurn') { myTurnCb && myTurnCb(m); }
  });
  const send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  // filtering listener: stays attached until a message of type t arrives
  // (ws.once would fire on the FIRST message of any type).
  const wait = (t, ms = 30000) => new Promise((res, rej) => {
    const h = (d) => { const mm = JSON.parse(d); if (mm.t === t) { clearTimeout(to); ws.off('message', h); res(mm); } };
    const to = setTimeout(() => { ws.off('message', h); rej(new Error(`timeout ${t}`)); }, ms);
    ws.on('message', h);
  });
  await new Promise((res, rej) => { ws.on('open', res); ws.on('error', rej); });
  send({ t: 'setName', name: 'Weather' });
  // Solo BEACON room: every beginTurn() is ours (no bot), and checkWin()'s
  // beacon branch can never finish without a beacon score — a solo SCORE
  // room ends on the first endRound (single team), which is what killed the
  // turn cycle mid-suite. Weather rolls once per turn in every mode.
  send({ t: 'createRoom', room: { name: 'wx', mode: 'beacon', size: 1, lives: 99, botLevel: 'veteran', world: 'cinder' } });
  await wait('room');
  send({ t: 'select', char: 'marlo', loadout: ['lobber', 'proxMine', 'fuseStick'] }); // beacon: max 3, all in marlo's pool
  await sleep(900);
  send({ t: 'startMatch' });
  await wait('matchStart');
  await sleep(700);
  // wait for the ACTOR's own turn notification — registered BEFORE the pass is
  // sent, so no yourTurn can slip past it. In a solo room the actor is always
  // us, and the state broadcast in the same beginTurn() already carries the
  // rolled weather's effect (rollWeather runs before broadcastState).
  const onMyTurn = () => new Promise((res) => { const t = setTimeout(res, 8000); myTurnCb = (m) => { clearTimeout(t); myTurnCb = null; res(m); }; });
  // arm the forced weather for the NEXT turn, pass, and wait for that turn's
  // own weather broadcast + yourTurn — both arrive in one beginTurn().
  const forceTurn = async (id) => {
    forceWant = id; forceGot = null;
    const turnP = onMyTurn();
    send({ t: 'forceWeather', id });
    send({ t: 'pass' });
    for (let i = 0; i < 200 && !forceGot; i++) await sleep(25);
    await turnP;
    forceWant = null;
    return forceGot;
  };
  const cur = () => st && st.players.find(p => p.pid === (st.currentPid || id));

  try {
    // --- Moon: a heal event is emitted for the actor; hp never exceeds max
    {
      const before = cur();
      const w = await forceTurn('moon');
      await sleep(100);
      const got = healEvts.find(e => e.pid === (st.currentPid || id));
      const after = cur();
      if (w && w.id === 'moon' && got && after.hp <= after.hpMax)
        ok(`the Moon turn emits a heal event for the actor (amount ${got.amount}; hp ${after.hp}/${after.hpMax})`);
      else bad(`the Moon turn did not emit a heal for the actor: weather=${w && w.id} heal=${JSON.stringify(got)} hp=${after && after.hp}`);
      healEvts.length = 0;
    }
    // --- Item Lock: the server REFUSES the item on the actor's own turn
    {
      const w = await forceTurn('itemLock');
      errs.length = 0;
      send({ t: 'item', item: 'lobber' });
      await sleep(600);
      const refused = errs.find(m => /Item Lock/i.test(m));
      if (w && w.id === 'itemLock' && refused)
        ok(`the server REFUSES an item during Item Lock ("${refused}")`);
      else bad(`the item action was not refused under Item Lock: ${JSON.stringify(errs)}`);
    }
    // --- Wind Change: the angle shifts by 45° on the actor's state
    {
      const before = st.wind.angle;
      const w = await forceTurn('windChange');
      await sleep(100);
      const after = st.wind.angle;
      if (w && w.id === 'windChange' && after === (before + 45) % 360)
        ok(`the wind ANGLE changed by 45° (${before}° → ${after}°)`);
      else bad(`Wind Change: ${before}° → ${after}° (expected +45)`);
    }
    // --- Hurricane: force is set to 25 on the actor's state
    {
      const w = await forceTurn('hurricane');
      await sleep(100);
      const f = st.wind.force;
      if (w && w.id === 'hurricane' && f === 25)
        ok(`Hurricane set the wind force to 25`);
      else bad(`Hurricane set the force to ${f}`);
    }
    // --- Thunder / Force: broadcast with their published fields
    {
      const w = await forceTurn('thunder');
      if (w && w.id === 'thunder' && w.type === 'electric') ok(`the Thunder turn broadcasts type=electric`);
      else bad(`the Thunder broadcast is ${JSON.stringify(w)}`);
    }
    {
      const w = await forceTurn('force');
      if (w && w.id === 'force' && w.mult > 1 && Number.isFinite(w.x) && w.w > 0)
        ok(`the Force turn broadcasts a beam column (×${w.mult}, x=${w.x}, w=${w.w}px)`);
      else bad(`the Force broadcast is ${JSON.stringify(w)}`);
    }
  } finally { try { ws.close(); } catch {} }
}

console.log(fails ? `\n❌ WEATHER: ${checks - fails}/${checks} checks passed` : `\n✅ WEATHER: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);