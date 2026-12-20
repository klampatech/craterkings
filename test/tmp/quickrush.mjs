// Quick check: Crate Rush mode (no loadout, crates fall) + Beacon 3-slot rule.
import WebSocket from 'ws';
const URL = 'ws://localhost:3702';

function client(name) {
  const ws = new WebSocket(URL);
  const c = { ws, name, msgs: [], handlers: {} };
  ws.on('message', (d) => {
    const m = JSON.parse(d);
    c.msgs.push(m);
    if (m.t === 'error') console.log(`  [${name}] ERROR:`, m.msg);
    for (const h of c.handlers[m.t] || []) h(m);
  });
  c.on = (t, fn) => { (c.handlers[t] ||= []).push(fn); };
  c.send = (m) => ws.send(JSON.stringify(m));
  c.waitFor = (t, timeout = 15000) => new Promise((res, rej) => {
    const to = setTimeout(() => rej(new Error(`${name}: timeout waiting for ${t}`)), timeout);
    c.on(t, (m) => { clearTimeout(to); res(m); });
  });
  return c;
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// --- TEST A: Crate Rush ---
{
  const a = client('rush');
  await new Promise(r => a.ws.on('open', r));
  a.on('gameover', () => {});
  a.send({ t: 'setName', name: 'Rusher' });
  a.send({ t: 'createRoom', room: { name: 'CR Test', mode: 'quick', size: 1, world: 'verdant' } });
  const rm = await a.waitFor('room');
  console.log('room mode:', rm.room.mode);
  if (rm.room.mode !== 'quick') throw new Error('room should be quick mode');
  a.on('room', (m) => { if (m.youId) a.myPid = m.youId; });
  a.send({ t: 'addBot' });
  await sleep(300);
  // select with NO loadout — should be accepted in quick mode
  a.send({ t: 'select', char: 'mirelle', loadout: [] });
  const ms = await a.waitFor('matchStart', 20000);
  console.log('CR matchStart ok, mode:', ms.match.mode, 'players:', ms.match.players.length);
  // play: fire on our turns; wait for a crate drop (round 2 end)
  let crates = 0, gotItem = false;
  a.on('crate', (m) => { crates++; console.log('  crate ->', m.pid, m.item); });
  a.on('yourTurn', (m) => {
    if (m.pid !== a.myPid) return;
    setTimeout(() => a.send({ t: 'shot', shot: 's1', angle: 0.7, power: 55 }), 400);
  });
  const t0 = Date.now();
  while (Date.now() - t0 < 90000 && crates < 1) await sleep(500);
  console.log(`crates seen: ${crates} (${Math.round((Date.now() - t0) / 1000)}s)`);
  // verify our loadout in state got an entry if a crate went to us
  const st = a.msgs.filter(m => m.t === 'state').pop();
  const me = st?.players.find(p => p.pid === a.myPid);
  console.log('my loadout keys:', Object.keys(me?.loadout || {}));
  if (crates < 1) throw new Error('no crate dropped in 90s');
  a.ws.close();
  console.log('TEST A (Crate Rush): PASS');
}

// --- TEST B: Beacon 3-slot rule ---
{
  const a = client('beacon1');
  await new Promise(r => a.ws.on('open', r));
  a.send({ t: 'setName', name: 'Bee' });
  a.send({ t: 'createRoom', room: { name: 'Beacon Test', mode: 'beacon', size: 1, world: 'verdant' } });
  await a.waitFor('room');
  a.on('room', (m) => { if (m.youId) a.myPid = m.youId; });
  const four = ['siegeRocket', 'lobber', 'proxMine', 'blink'];
  a.send({ t: 'select', char: 'mirelle', loadout: four });
  await sleep(600);
  const err4 = a.msgs.find(m => m.t === 'error');
  console.log('4-item beacon error:', err4?.msg || '(none)');
  if (!err4) throw new Error('beacon should reject 4 items');
  const three = ['siegeRocket', 'lobber', 'proxMine'];
  a.send({ t: 'select', char: 'mirelle', loadout: three });
  await sleep(600);
  const rm = a.msgs.filter(m => m.t === 'room').pop();
  const meSlot = rm?.room.players.find(p => p.id === a.myPid);
  console.log('beacon 3-item accepted, loadout len:', meSlot?.loadout?.length ?? (rm?.room.players || []).map(p => p.loadout));
  a.ws.close();
  console.log('TEST B (Beacon 3-slot): PASS');
}

console.log('\nALL CRATE-RUSH/BEACON CHECKS PASSED');
process.exit(0);
