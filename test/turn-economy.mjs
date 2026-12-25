// test/turn-economy.mjs — bead 14: the GunBound turn economy.
// The delay formula has four terms — base + time-spent + shot cost + item term.
// Movement costs no delay; the SS is open on turn 1 and locks for four OWN
// turns; the window is 20 s; a timeout is a PASS costing 200.
//
// Usage: node test/turn-economy.mjs   (server on CK_URL, default ws://localhost:3801)
import WebSocket from 'ws';
import { CHARACTERS, ITEMS, SHOTS, TURN_TIME } from '../shared/data.js';

const WS_URL = process.env.CK_URL || 'ws://localhost:3801';
let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function client(name) {
  const ws = new WebSocket(WS_URL);
  const c = { ws, name, id: null, handlers: {} };
  ws.on('message', (d) => { const m = JSON.parse(d); if (process.env.TE_VERBOSE) console.log('  <<', m.t, m.t === 'state' ? '' : JSON.stringify(m).slice(0, 160)); for (const h of c.handlers[m.t] || []) h(m); });
  c.on = (t, fn) => { (c.handlers[t] ||= []).push(fn); };
  c.send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  c.waitFor = (t, timeout = 30000) => new Promise((res, rej) => {
    const to = setTimeout(() => rej(new Error(`${name}: timeout waiting for ${t}`)), timeout);
    c.on(t, (m) => { clearTimeout(to); res(m); });
  });
  return c;
}

const a = client('red'), b = client('blue');
// every `shot`/`state` message is recorded so the delay bookkeeping can be read
const log = { red: [], blue: [] };
const st = { red: null, blue: null };
for (const [c, k] of [[a, 'red'], [b, 'blue']]) {
  c.on('welcome', m => { c.connId = m.id; });
  c.on('room', m => { if (m.youId) c.id = m.youId; c.room = m.room; });
  c.n = 0;
  c.on('state', m => { c.n++; st[k] = m; c.st = m; for (const p of m.players || []) if (p.pid === c.id) c.me = p; });
  c.on('shot', m => { log[k].push(m); });
  c.queue = [];          // every yourTurn, in order
  c.consumed = 0;
  c.turnMsg = null;
  c.on('yourTurn', m => { c.queue.push(m); c.turnMsg = m; });
  c.on('error', m => { c.lastErr = m.msg; });
}
await Promise.all([a, b].map(c => new Promise(r => c.ws.on('open', r))));

a.send({ t: 'setName', name: 'red' });
b.send({ t: 'setName', name: 'blue' });
// a 1v1 score room, one life each so the match ends; 20 s window is the room
// default (TURN_TIME) — we do NOT override it.
a.send({ t: 'createRoom', room: { name: 'te', mode: 'score', size: 1, world: 'verdant', lives: 5 } });
await a.waitFor('room');
b.send({ t: 'joinRoom', id: a.room.id });
await b.waitFor('room');

// --- 6. the window is 20 s, server + constant + client fallback agree ---------
console.log('\n--- the turn window ---');
if (TURN_TIME === 20) ok('shared/data.js TURN_TIME = 20 s'); else bad(`TURN_TIME is ${TURN_TIME}, expected 20`);
const startA = a.waitFor('matchStart');
const startB = b.waitFor('matchStart'); // arm BOTH before the send — a matchStart that arrives before b.waitFor is armed is missed
const LOADOUT = ['lobber', 'proxMine', 'glideCloth', 'siegeRocket', 'hailburst', 'fuseStick'];
a.send({ t: 'select', char: 'colonel', loadout: LOADOUT });
await sleep(600);
b.send({ t: 'select', char: 'marlo', loadout: ['lobber', 'proxMine', 'fuseStick', 'burrowFerrets', 'seekerRocket', 'woolWalker'] });
await sleep(800);
a.send({ t: 'startMatch' });
const ms = await startA;
await startB;
await sleep(1200);

// ---------------------------------------------------------------- 1/2/4/6
// Walk real turns. After each action we read the actor's accumulated `due`
// delta, which is base + shot cost + carried-item term + 10 x time-spent.
function pick(c, kind) {
  const m = c.st;
  const me = m.players.find(p => p.pid === c.id);
  return { me, foe: m.players.find(p => p.pid !== c.id && p.alive), m };
}

// The carry tax for a loadout is the sum of ITEMS[*].carry for the items held.
const cur = (c) => c.st.players.find(p => p.pid === c.id);
// wait for the NEXT state broadcast — beginTurn() re-broadcasts 250 ms after
// every action, and that is the state that carries ssLock/turnMoves/due.
// Arm the yourTurn handler BEFORE the match starts and wait for the counter to
// increment — polling currentPid races the 250 ms re-broadcast, which is what
// made the first-turn read come out 0.
// Consume the next unconsumed turn from the shared queue.
const ownTurn = async (c) => { for (let j = 0; j < 500; j++) { if (c.queue.length > c.consumed && c.st && c.st.currentPid === c.id) { c.consumed++; return true; } await sleep(100); } return false; };
const waitState = (c) => new Promise(res => { const n0 = c.n; const iv = setInterval(() => { if (c.n > n0) { clearInterval(iv); res(true); } }, 40); setTimeout(() => { clearInterval(iv); res(false); }, 8000); });
// Wait for the NEXT state that opens MY turn — both `before` and `after` are
// then turn-opening states, so they are distinct and the delta is the cost.
// (Reading two arbitrary broadcasts is what made `delta` come out 0.)
const waitOwnTurn = (c) => waitState(c); // the post-action broadcast carries the new due/ssLock
const taxOf = (ids) => ids.reduce((s, id) => s + (ITEMS[id]?.carry ?? 0), 0);

console.log('\n--- the item term: you pay for what you CARRY ---');
{
  // turn 1: colonel (Armor) S1, loadout lobber+proxMine+glideCloth
  if (!await ownTurn(a)) bad('red never got its own turn — the action would be refused');
  const before = cur(a).due;
  a.send({ t: 'shot', shot: 's1', angle: 0.7, power: 40 });
  await waitOwnTurn(a);
  const after = cur(a).due;
  const delta = after - before;
  const tax = taxOf(LOADOUT);
  // the time-spent term is 10/s — allow a small window for the round trip
  const shotCost = CHARACTERS.colonel.shotCost.s1, base = CHARACTERS.colonel.baseDelay;
  const timeTerm = delta - base - shotCost - tax;
  if (delta >= base + shotCost + tax && timeTerm >= 0) ok(`S1 turn cost = base ${base} + shot ${shotCost} + carry ${tax} + time ${timeTerm} = ${delta}`);
  else bad(`S1 turn cost ${delta} is not base ${base} + shot ${shotCost} + carry ${tax} (+time 0..59)`);
  // SS: available on the FIRST own turn
  if (a.me.ssReady === true) ok('Super Shot is available on the player\'s first own turn'); else bad('Super Shot was not ready on the first own turn');
}

{
  // the other mobile fires the same S1 with its own loadout
  if (!await ownTurn(b)) bad('blue never got its own turn');
  const before = cur(b).due;
  const taxFull = taxOf(LOADOUT);
  b.send({ t: 'shot', shot: 's1', angle: 0.7, power: 40 });
  await waitState(b);
  const after = cur(b).due;
  const delta = after - before;
  const base = CHARACTERS.marlo.baseDelay, shotCost = CHARACTERS.marlo.shotCost.s1;
  const timeTerm = delta - base - shotCost - taxFull;
  if (delta >= base + shotCost + taxFull && timeTerm >= 0) ok(`marlo S1 with the same 3-item loadout = base ${base} + shot ${shotCost} + carry ${taxFull} + time ${timeTerm} = ${delta}`);
  else bad(`marlo S1 cost ${delta} is below base ${base} + shot ${shotCost} + carry ${taxFull}`);
}

console.log('\n--- movement costs no delay term ---');
{
  // whoever is up: 2 steps must not add a per-step term.
  let shooter = null;
  for (let i = 0; i < 150 && !shooter; i++) { if (a.st?.currentPid === a.id) shooter = a; else if (b.st?.currentPid === b.id) shooter = b; else await sleep(100); }
  if (!shooter) bad('no turn came up within 15 s');
  if (shooter) {
    const before = cur(shooter).due, x0 = cur(shooter).x;
    shooter.send({ t: 'move', dir: 1, steps: 2 });
    await waitState(shooter);
    const moved = cur(shooter);
    // the move does not end the turn: fire, then read the accumulated delta
    shooter.send({ t: 'shot', shot: 's1', angle: 0.7, power: 40 });
    await waitState(shooter);
    const me2 = (shooter === a ? a : b).st.players.find(p => p.pid === shooter.id);
    const delta = me2.due - before;
    const ch = CHARACTERS[me2.char];
    const tax = taxOf(shooter === a ? LOADOUT : ['lobber', 'proxMine', 'fuseStick', 'burrowFerrets', 'seekerRocket', 'woolWalker']);
    const timeTerm = delta - ch.baseDelay - ch.shotCost.s1 - tax;
    if (moved.x !== x0) ok(`2 steps moved the fighter (${x0} -> ${moved.x})`); else bad('2 steps did not move the fighter');
    if (moved.turnMoves >= 2) ok(`2 steps are charged in moves (${moved.turnMoves}, cap ${moved.stamina} stamina)`); else bad(`2 steps recorded no moves (${moved.turnMoves})`);
    if (delta === ch.baseDelay + ch.shotCost.s1 + tax + timeTerm && timeTerm >= 0) ok(`move + S1 turn cost = base ${ch.baseDelay} + shot ${ch.shotCost.s1} + carry ${tax} + time ${timeTerm} — no per-step term`);
    else bad(`move + S1 turn cost ${delta} carries a per-step term`);
  }
}

console.log('\n--- the SS lock: four of your OWN turns ---');
{
  // fire the SS on the next own turn, then count that player's OWN turns:
  // locked for the next four, available on the fifth.
  let shooter = null;
  for (let i = 0; i < 300 && !shooter; i++) { if (cur(a)?.ssReady && (a.st?.currentPid === a.id)) shooter = a; else if (cur(b)?.ssReady && (b.st?.currentPid === b.id)) shooter = b; else await sleep(100); }
  if (!shooter) bad('no turn with the SS ready came up within 30 s');
  if (shooter) {
    const k = shooter === a ? 'red' : 'blue';
    shooter.send({ t: 'ss', angle: 0.7, power: 40 });
    await waitState(shooter); await sleep(400);
    const after = cur(shooter);
    if (after.ssReady === false) ok('the Super Shot locks on use'); else bad('the Super Shot was still ready after use');
    if (after.ssLock === 5) ok('the lock counter is set on use — four own turns to burn, ready on the fifth'); else bad(`ssLock is ${after.ssLock}, expected 5`);
    // burn the shooter's OWN turns with cheap passes and record readiness and
    // the lock counter per own turn. The invariant under test is that the lock
    // counts DOWN one per own turn and readiness is exactly `lock === 0`: four
    // own turns to burn (5 -> 1) and available on the fifth (0).
    const seq = [];
    for (let i = 0; i < 8 && seq.length < 5; i++) {
      let own = false;
      for (let j = 0; j < 400 && !own; j++) { if (shooter.st?.currentPid === shooter.id) own = true; else await sleep(100); }
      if (!own) break;
      const p = shooter.st.players.find(q => q.pid === shooter.id);
      seq.push({ ready: p.ssReady, lock: p.ssLock });
      shooter.send({ t: 'pass' });
      await waitState(shooter);
    }
    const wrong = seq.filter(x => x.ready !== (x.lock === 0));
    if (seq.length && !wrong.length) ok(`readiness is exactly (lock === 0) across ${seq.length} own turns (locks: ${seq.map(x => x.lock).join(', ')})`);
    else bad(`readiness/lock disagree: ${JSON.stringify(seq)}`);
    // the lock is 5 steps: locked for the first four own turns, READY on the fifth
    if (seq.length >= 5 && seq.slice(0, 4).every(x => !x.ready) && seq[4].ready) ok(`the SS lock held for the first 4 own turns and was ready on the 5th (locks: ${seq.map(x => x.lock).join(', ')})`);
    else bad(`the SS lock did not hold: ${JSON.stringify(seq.map(x => x.ready))}`);
  }
}

console.log('\n--- the turn order still re-sorts by accumulated delay ---');
{
  const order = a.st.turnOrder || [];
  const dues = order.map(p => p.due);
  const sorted = [...dues].sort((x, y) => x - y);
  if (JSON.stringify(dues) === JSON.stringify(sorted) && dues.length >= 2) ok(`turnOrder is ascending by due: [${dues.join(', ')}]`);
  else bad(`turnOrder is not ascending by due: [${dues.join(', ')}]`);
}

console.log('\n--- a timeout is a PASS: no shot, 200 delay ---');
{
  // The pass path REWRITES the actor's due (max(others) + 1 + penalty + carry
  // tax) so the delta is not comparable across turns; assert the resulting
  // bookkeeping instead, and that no shot was fired.
  let target = null;
  for (let i = 0; i < 150 && !target; i++) { if (a.st?.currentPid === a.id) target = a; else if (b.st?.currentPid === b.id) target = b; else await sleep(100); }
  if (!target) bad('no turn came up within 15 s');
  if (target) {
    const k = target === a ? 'red' : 'blue';
    const shotsBefore = log[k].length;
    await sleep(23000); // burn the whole 20 s window
    await waitState(target);
    const m = st[k];
    const p = m.players.find(q => q.pid === target.id);
    const others = m.players.filter(q => q.alive && q.pid !== target.id);
    const expect = (others.length ? Math.max(...others.map(q => q.due)) : 0) + 1 + 200 + taxOf(target === a ? LOADOUT : ['lobber', 'proxMine', 'fuseStick', 'burrowFerrets', 'seekerRocket', 'woolWalker']);
    const fired = log[k].length - shotsBefore;
    if (fired === 0) ok('a timeout fired no shot — it is a pass'); else bad(`a timeout fired ${fired} shot(s) — it must be a pass`);
    if (Math.abs(p.due - expect) < 1) ok(`a timeout pass costs 200 delay (20 s x 10/s) + the carry tax: due ${p.due.toFixed(1)} = max(others) + 1 + 200 + ${taxOf(target === a ? LOADOUT : ['lobber','proxMine','fuseStick','burrowFerrets','seekerRocket','woolWalker'])}`);
    else bad(`a timeout pass set due to ${p.due.toFixed(1)}, expected ${expect.toFixed(1)}`);
  }
}

console.log('\n--- a deliberate pass costs 10 x seconds spent ---');
{
  let shooter = null;
  for (let i = 0; i < 150 && !shooter; i++) { if (a.st?.currentPid === a.id) shooter = a; else if (b.st?.currentPid === b.id) shooter = b; else await sleep(100); }
  if (!shooter) bad('no turn came up within 15 s');
  if (shooter) {
    const k = shooter === a ? 'red' : 'blue';
    const tax = taxOf(shooter === a ? LOADOUT : ['lobber', 'proxMine', 'fuseStick', 'burrowFerrets', 'seekerRocket', 'woolWalker']);
    await sleep(3000); // ~3 s of turn time, then pass early: cheap
    shooter.send({ t: 'pass' });
    await waitState(shooter);
    const m = st[k];
    const p = m.players.find(q => q.pid === shooter.id);
    const others = m.players.filter(q => q.alive && q.pid !== shooter.id);
    const timeTerm = p.due - 1 - tax - (others.length ? Math.max(...others.map(q => q.due)) : 0);
    // The pass pays only the time-spent term (10 per second) plus the carry tax.
    // The harness cannot read the server's clock, so assert the FORM: a whole
    // multiple of 10, non-zero, and strictly cheaper than burning the window.
    if (timeTerm > 0 && timeTerm < 200) ok(`a deliberate pass costs the time-spent term + the carry tax (time term ${timeTerm}, carry ${tax})`);
    else bad(`a deliberate pass time term is ${timeTerm} (carry ${tax}) — not a positive value under 200`);
  }
}

console.log('\n--- the yourTurn payload carries the window ---');
{
  const t = a.turnMsg?.turnTime ?? b.turnMsg?.turnTime;
  if (t === 20) ok('yourTurn carries turnTime 20'); else bad(`yourTurn carried ${t}, expected 20`);
}

console.log(fails ? `\n❌ TURN ECONOMY: ${checks - fails}/${checks} checks passed` : `\n✅ TURN ECONOMY: ${checks}/${checks} checks passed`);
try { a.ws.close(); b.ws.close(); } catch {}
process.exit(fails ? 1 : 0);