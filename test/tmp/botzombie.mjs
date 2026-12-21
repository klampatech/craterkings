import WebSocket from 'ws';
const url = 'ws://localhost:3702';
const list = () => new Promise(res => { const w = new WebSocket(url); w.on('open',()=>w.send(JSON.stringify({t:'listRooms'}))); w.on('message',d=>{const m=JSON.parse(d); if(m.t==='rooms'){w.close();res(m.rooms);}}); setTimeout(()=>{try{w.close()}catch{};res(null);},2000); });
const ws = new WebSocket(url);
await new Promise(r => ws.on('open', r));
ws.send(JSON.stringify({ t:'setName', name:'ZombieTest' }));
ws.send(JSON.stringify({ t:'createRoom', room:{ name:'ZZZ Bot Zombie', mode:'solo', size:1 } }));
await new Promise(r=>setTimeout(r,400));
ws.send(JSON.stringify({ t:'joinRoom', roomId: null })); // no-op guard
// need roomId: fetch from list
const rooms = await list();
const myRoom = rooms.find(r=>r.name==='ZZZ Bot Zombie');
ws.send(JSON.stringify({ t:'joinRoom', roomId: myRoom.id }));
await new Promise(r=>setTimeout(r,300));
ws.send(JSON.stringify({ t:'addBot' }));
await new Promise(r=>setTimeout(r,400));
let r2 = await list();
console.log('room has bot:', r2.find(r=>r.id===myRoom.id)?.players.some(p=>p.bot));
ws.close(); // human disconnects, bot remains
await new Promise(r=>setTimeout(r,700));
let r3 = await list();
console.log('room removed after human left (bot-only):', !r3.some(r=>r.id===myRoom.id));
console.log('total rooms now:', r3.length);
process.exit(0);
