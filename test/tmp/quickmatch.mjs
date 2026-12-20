// Quick match flow: queue -> bot backfill (15s) -> pick -> auto-start -> play a bit.
import WebSocket from 'ws';
const URL = 'ws://localhost:3702';

const ws = new WebSocket(URL);
const msgs = [];
const handlers = {};
let myId = null, myPid = null;
ws.on('message', (d) => {
  const m = JSON.parse(d);
  msgs.push(m);
  if (m.t === 'error') console.log('  SERVER ERROR:', m.msg);
  if (m.t === 'welcome') myId = m.id;
  if (m.t === 'room' && m.youId) myPid = m.youId;
  for (const h of handlers[m.t] || []) h(m);
});
const on = (t, fn) => { (handlers[t] ||= []).push(fn); };
const send = (m) => ws.send(JSON.stringify(m));
const waitFor = (t, timeout = 30000) => new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error(`timeout waiting for ${t}`)), timeout);
  on(t, (m) => { clearTimeout(to); res(m); });
});
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

await new Promise(r => ws.on('open', r));
send({ t: 'setName', name: 'Quicker' });
console.log('queued for 1v1 score quick match...');
send({ t: 'quick', mode: 'score', size: 1 });
const q = await waitFor('queued');
console.log('  queued key:', q.key, 'count:', q.count);
const rm = await waitFor('room', 25000);
console.log('room:', rm.room.name, 'mode:', rm.room.mode, 'players:', rm.room.players.map(p => p.name + (p.bot ? '🤖' : '')).join(', '));
if (rm.room.players.length < 2) throw new Error('backfill should fill the room');
send({ t: 'select', char: 'mirelle', loadout: ['siegeRocket', 'seekerRocket', 'lobber', 'buckshot', 'proxMine', 'bridgePlank'] });
const ms = await waitFor('matchStart', 20000);
console.log('matchStart! world:', ms.match.worldId, 'players:', ms.match.players.length);
let myTurns = 0;
on('yourTurn', (m) => {
  if (m.pid !== myPid) return;
  myTurns++;
  setTimeout(() => send({ t: 'shot', shot: 's1', angle: 0.65, power: 60 }), 500);
});
await sleep(25000);
const st = msgs.filter(m => m.t === 'state').pop();
console.log(`played: myTurns=${myTurns}, round=${st?.roundNum}, hp:`, st?.players.map(p => `${p.name}:${p.hp}`).join(' '));
if (myTurns < 1) throw new Error('never got a turn');
console.log('QUICK MATCH FLOW: PASS');
ws.close();
process.exit(0);
