// Regression test: a `yourTurn` message must only ever be sent to the player whose
// turn it actually is.
//
// Before this test existed, `Match.beginTurn()` looped over every human player and
// sent each one a `yourTurn` carrying the ACTOR's pid:
//
//     for (const p of this.players) {
//       if (p.bot) continue;
//       const ws = this.findWs(p.pid);
//       if (ws) send(ws, { t: 'yourTurn', pid: actor.pid, turnTime: this.timer });
//     }
//
// The non-acting player therefore received a message saying "it is your turn", acted
// on it, and was rejected by `handleAction()` with "Not your turn". In a two-human
// match both players fire at each other on every turn; the real actor's shot lands,
// the spoofer's is refused, and the match never settles.
//
// Run:  node test/turn-notify.mjs
// Exits non-zero if a client is ever told it is somebody else's turn.
import WebSocket from 'ws';

const URL = process.env.CK_URL || 'ws://localhost:3702';
const failures = [];
const ok = (m) => console.log('  ✓ ' + m);
const bad = (m) => { failures.push(m); console.log('  ✗ ' + m); };

function client(name) {
  const ws = new WebSocket(URL);
  const c = { ws, name, id: null, handlers: {} };
  ws.on('message', (d) => {
    const m = JSON.parse(d);
    for (const h of c.handlers[m.t] || []) h(m);
  });
  c.on = (t, fn) => { (c.handlers[t] ||= []).push(fn); };
  c.send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  c.waitFor = (t, timeout = 15000) => new Promise((res, rej) => {
    const to = setTimeout(() => rej(new Error(`${name}: timeout waiting for ${t}`)), timeout);
    c.on(t, (m) => { clearTimeout(to); res(m); });
  });
  return c;
}

const a = client('alice');
const b = client('bob');
await Promise.all([a, b].map(c => new Promise(r => c.ws.on('open', r))));

// ---- record every yourTurn each client receives, and whose pid it carried ----
const notifications = { alice: [], bob: [] };
const shots = { alice: 0, bob: 0 };
for (const c of [a, b]) {
  c.on('welcome', m => { c.connId = m.id; });
  c.on('room', m => { if (m.youId) c.id = m.youId; c.room = m.room; });
  c.on('yourTurn', m => {
    notifications[c.name].push(m.pid);
    // Act like a real player so the turn keeps cycling.
    if (m.pid === c.id) {
      shots[c.name]++;
      c.send({ t: 'shot', shot: 's1', angle: 0.7, power: 60 });
    }
  });
}

// ---- set up a two-human score match ----
a.send({ t: 'setName', name: 'alice' });
b.send({ t: 'setName', name: 'bob' });
a.send({ t: 'createRoom', room: { name: 'turn-notify', mode: 'score', size: 1, world: 'verdant', lives: 3 } });
await a.waitFor('room');
b.send({ t: 'joinRoom', id: a.room.id });
await b.waitFor('room');

// Loadouts must come from each character's own pool (shared/data.js).
a.send({ t: 'select', char: 'mirelle', loadout: ['siegeRocket', 'seekerRocket', 'lobber', 'buckshot', 'proxMine', 'glideCloth'] });
await new Promise(r => setTimeout(r, 600));
b.send({ t: 'select', char: 'colonel', loadout: ['siegeRocket', 'lobber', 'hailburst', 'fuseStick', 'proxMine', 'glideCloth'] });

await Promise.all([a.waitFor('matchStart'), b.waitFor('matchStart')]).catch(() => {});
ok('match started');

// ---- wait until BOTH players have had at least two of their own turns ----
const deadline = Date.now() + 45000;
const ownTurns = (c) => notifications[c.name].filter(p => p === c.id).length;
while (Date.now() < deadline && !(ownTurns(a) >= 2 && ownTurns(b) >= 2)) {
  await new Promise(r => setTimeout(r, 250));
}

console.log('\nturn notifications received:');
for (const c of [a, b]) {
  console.log(`  ${c.name} (id ${c.id}): ${notifications[c.name].length} total → [${notifications[c.name].join(', ')}]  own-turns=${ownTurns(c)} shots=${shots[c.name]}`);
}

console.log('\ninvariants:');
for (const c of [a, b]) {
  const foreign = notifications[c.name].filter(pid => pid !== c.id);
  if (foreign.length) {
    bad(`${c.name} was told it was ${foreign.length} time(s) somebody else's turn (pids: ${foreign.join(', ')})`);
  } else {
    ok(`${c.name} was never told it was somebody else's turn`);
  }
}

// ---- and the server must not announce the same turn to both players ----
const announced = new Map();
let doubleAnnounced = null;
for (const c of [a, b]) {
  for (const pid of notifications[c.name]) {
    if (announced.has(pid) && announced.get(pid) !== c.name) { doubleAnnounced = pid; break; }
    announced.set(pid, c.name);
  }
}
if (doubleAnnounced) {
  bad(`turn ${doubleAnnounced} was announced to both players — the notification is not addressed`);
} else {
  ok('no turn was announced to both players');
}

// ---- and both players must actually have been given turns ----
for (const c of [a, b]) {
  if (ownTurns(c) < 2) bad(`${c.name} only received ${ownTurns(c)} of its own turn notifications in 45s`);
  else ok(`${c.name} received ${ownTurns(c)} of its own turn notifications`);
}

a.ws.close(); b.ws.close();

console.log('');
if (failures.length) {
  console.log(`❌ ${failures.length} FAILURE(S)`);
  for (const f of failures) console.log('  • ' + f);
  process.exit(1);
}
console.log('✅ turn notification is addressed to the acting player only');
