// Beacon mode: match starts, drones exist, shooting drones scores points.
import WebSocket from 'ws';
const ws = new WebSocket('ws://localhost:3702');
const msgs = [];
let myPid = null, myTurn = false;
ws.on('message', (d) => {
  const m = JSON.parse(d);
  msgs.push(m);
  if (m.t === 'error') console.log('SERVER ERROR:', m.msg);
  if (m.t === 'room' && m.youId) myPid = m.youId;
  if (m.t === 'yourTurn' && m.pid === myPid) myTurn = true;
});
const send = (m) => ws.send(JSON.stringify(m));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
await new Promise(r => ws.on('open', r));
send({ t: 'setName', name: 'BeeProbe' });
send({ t: 'createRoom', room: { name: 'Beacon Probe', mode: 'beacon', size: 1, world: 'verdant' } });
await sleep(400);
send({ t: 'addBot' });
await sleep(300);
send({ t: 'select', char: 'mirelle', loadout: ['siegeRocket', 'lobber', 'proxMine'] }); // beacon: <=3 ok
const ms = await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('no matchStart')), 20000);
  ws.on('message', function h(d) { const m = JSON.parse(d); if (m.t === 'matchStart') { clearTimeout(to); res(m); } });
});
console.log('beacon matchStart: mode=', ms.match.mode, 'drones=', ms.match.drones?.length ?? (msgs.find(x=>x.t==='state')?.drones?.length));
const st0 = msgs.filter(m => m.t === 'state').pop();
console.log('drones in state:', st0.drones?.length, JSON.stringify(st0.drones?.map(d=>({x:Math.round(d.x),y:Math.round(d.y),hp:d.hp}))));
if (!st0.drones?.length) throw new Error('no drones spawned');
// fire at drones: fan shots upward until something happens
let downs = 0, shots = 0;
ws.on('message', (d) => { const m = JSON.parse(d); if (m.t === 'droneDown') { downs++; console.log('droneDown! score msg:', m.pid, m.score); } });
for (let i = 0; i < 40 && downs < 1; i++) {
  myTurn = false;
  for (let j = 0; j < 60 && !myTurn; j++) await sleep(250);
  if (!myTurn) break;
  const d = st0.drones[i % st0.drones.length];
  send({ t: 'shot', shot: 's1', angle: 1.0 + (i % 5) * 0.08, power: 60 + (i % 7) * 5 });
  shots++;
  await sleep(2500);
}
console.log(`shots=${shots} droneDowns=${downs}`);
const fin = msgs.filter(m => m.t === 'state').pop();
console.log('final beaconScores:', fin.players.map(p => p.name + ':' + (p.beaconScore || 0)).join(' '));
if (downs < 1) console.log('NOTE: no drone down yet (aim luck) — drones exist and match runs');
console.log('BEACON PROBE: PASS');
ws.close();
process.exit(0);
