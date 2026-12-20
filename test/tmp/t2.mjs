import WebSocket from 'ws';
import { genTerrain } from '../../shared/sim.js';
import { CHARACTERS } from '../../shared/data.js';
function client(name) {
  const ws = new WebSocket('ws://localhost:3702');
  const c = { ws, name, handlers: {} };
  ws.on('message', d => { const m = JSON.parse(d); if (m.t==='error') console.log(`[${name}] ERR:`, m.msg); for (const h of c.handlers[m.t]||[]) h(m); });
  c.on = (t, fn) => { (c.handlers[t] ||= []).push(fn); };
  c.send = (m) => ws.send(JSON.stringify(m));
  c.waitFor = (t, ms=10000) => new Promise((res, rej) => { const to = setTimeout(()=>rej(new Error(name+' timeout '+t)), ms); c.on(t, m => { clearTimeout(to); res(m); }); });
  return c;
}
const a = client('A'), b = client('B');
await Promise.all([new Promise(r=>a.ws.on('open',r)), new Promise(r=>b.ws.on('open',r))]);
a.send({t:'setName',name:'Alice'});
a.send({t:'createRoom',room:{name:'T2',mode:'score',size:1,world:'verdant',lives:2}});
const rm = await a.waitFor('room');
console.log('room', rm.room.id, 'youId', rm.youId);
b.send({t:'joinRoom',id:rm.room.id});
const rm2 = await b.waitFor('room');
console.log('bob joined, youId', rm2.youId, 'players', rm2.room.players.map(p=>p.name));
a.send({t:'select',char:'colonel',loadout:CHARACTERS.colonel.pool.slice(0,6)});
b.send({t:'select',char:'marlo',loadout:CHARACTERS.marlo.pool.slice(0,6)});
await new Promise(res => { const h = m => { if (m.room && m.room.players.every(p=>p.char)) { console.log('both chars confirmed:', m.room.players.map(p=>p.name+':'+p.char)); res(); } }; b.on('room', h); setTimeout(()=>{console.log('confirm timeout'); res();}, 6000); });
const ms = b.waitFor('matchStart', 8000);
a.send({t:'startMatch'});
try { const m = await ms; console.log('BOB GOT matchStart, world', m.match.worldId); } catch(e) { console.log('BOB NO matchStart'); }
a.on('gameover', m => { console.log('gameover', m.winner); process.exit(0); });
b.on('gameover', m => { console.log('gameover', m.winner); process.exit(0); });
// auto-fire loop
let last = 0;
const iv = setInterval(() => {
  const now = Date.now();
  if (now - last < 800) return;
  for (const [c, key] of [[a,'a'],[b,'b']]) {
    // find our currentPid from latest state
  }
}, 200);
const st = {a:null,b:null};
a.on('state', m => st.a = m); b.on('state', m => st.b = m);
a.on('yourTurn', m => { last = 0; });
setTimeout(()=>{ console.log('done waiting 60s'); process.exit(0); }, 60000);
// fire when it's our turn
setInterval(() => {
  for (const [c,key,mine] of [[a,'a',st.a?.players?.find(p=>p.pid===rm.youId)],[b,'b',st.b?.players?.find(p=>p.pid===rm2.youId)]]) {
    if (mine && st[key]?.currentPid === mine.pid) { c.send({t:'shot',shot:'s1',angle:0.6,power:70}); }
  }
}, 700);
