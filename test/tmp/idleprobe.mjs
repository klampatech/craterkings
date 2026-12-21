// Idle client in a score match vs bot; monitor server CPU/health for a hang.
import WebSocket from 'ws';
import { execSync } from 'node:child_process';
const ws = new WebSocket('ws://localhost:3702');
let myPid = null;
ws.on('message', (d) => {
  const m = JSON.parse(d);
  if (m.t === 'room' && m.youId) myPid = m.youId;
  if (m.t === 'error') console.log('ERR:', m.msg);
});
const send = (m) => ws.send(JSON.stringify(m));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
await new Promise(r => ws.on('open', r));
send({ t: 'setName', name: 'Idler' });
send({ t: 'createRoom', room: { name: 'Idle Hang Test', mode: 'score', size: 1, world: 'verdant', lives: 9 } });
await sleep(400);
send({ t: 'addBot' });
await sleep(300);
send({ t: 'select', char: 'mirelle', loadout: ['siegeRocket', 'seekerRocket', 'lobber', 'buckshot', 'proxMine', 'bridgePlank'] });
console.log('match starting; idling for 8 minutes, monitoring server...');
const t0 = Date.now();
let lastLog = 0;
while (Date.now() - t0 < 8 * 60000) {
  await sleep(5000);
  const cpu = execSync(`ps -o %cpu= -p $(ss -ltnp 2>/dev/null | grep 3702 | grep -oP 'pid=\\K[0-9]+') 2>/dev/null || echo dead`).toString().trim();
  const healthy = execSync(`curl -s -m 3 -o /dev/null -w '%{http_code}' http://localhost:3702/ || echo 000`).toString().trim();
  const el = Math.round((Date.now() - t0) / 1000);
  if (el - lastLog >= 30) { console.log(`t=${el}s cpu=${cpu}% http=${healthy}`); lastLog = el; }
  if (healthy !== '200') { console.log(`SERVER UNHEALTHY at t=${el}s (cpu=${cpu}%) — hang reproduced`); break; }
}
console.log('idle probe done');
process.exit(0);
