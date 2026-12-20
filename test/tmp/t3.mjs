import WebSocket from 'ws';
import { CHARACTERS } from '../../shared/data.js';
const ws = new WebSocket('ws://localhost:3702');
let myPid = null, acted = 0;
ws.on('open', () => { ws.send(JSON.stringify({t:'setName',name:'Carol'})); ws.send(JSON.stringify({t:'practice',size:1})); });
ws.on('message', d => {
  const m = JSON.parse(d);
  if (m.t === 'error') console.log('ERR:', m.msg);
  if (m.t === 'welcome') console.log('welcome', m.id);
  if (m.t === 'room') {
    if (m.youId) myPid = m.youId;
    if (!ws._sel) { ws._sel = 1; console.log('selecting skitter'); ws.send(JSON.stringify({t:'select',char:'skitter',loadout:CHARACTERS.skitter.pool.slice(0,6)})); }
  }
  if (m.t === 'state') {
    console.log('state cur=', m.currentPid, 'me=', myPid, 'round', m.roundNum);
    if (m.currentPid === myPid && acted < 4) {
      const now = Date.now();
      if (now - (ws._la || 0) < 1500) return;
      ws._la = now; acted++;
      if (acted === 1) { console.log('-> move'); ws.send(JSON.stringify({t:'move',dir:1,steps:2})); }
      else if (acted === 2) { console.log('-> move2'); ws.send(JSON.stringify({t:'move',dir:-1,steps:1})); }
      else if (acted === 3) { console.log('-> item tunnelDrill'); ws.send(JSON.stringify({t:'item',item:'tunnelDrill'})); }
      else { console.log('-> shot'); ws.send(JSON.stringify({t:'shot',shot:'s1',angle:0.7,power:60})); }
    }
  }
  if (m.t === 'shot') console.log('SHOT MSG', JSON.stringify(m.action));
});
setTimeout(() => process.exit(0), 40000);
