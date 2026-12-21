import WebSocket from 'ws';
const url = 'ws://localhost:3702';
function listRooms() {
  return new Promise((res) => {
    const ws = new WebSocket(url);
    ws.on('open', () => ws.send(JSON.stringify({ t: 'listRooms' })));
    ws.on('message', d => { const m = JSON.parse(d); if (m.t === 'rooms') { ws.close(); res(m.rooms); } });
    setTimeout(() => { try{ws.close();}catch{} res(null); }, 2500);
  });
}
const before = await listRooms();
console.log('rooms before:', before?.length);
// create a room, confirm it appears, then disconnect
const ws = new WebSocket(url);
await new Promise(r => ws.on('open', r));
ws.send(JSON.stringify({ t: 'setName', name: 'Cleaner' }));
ws.send(JSON.stringify({ t: 'createRoom', room: { name: 'ZZZ Cleanup Test', mode: 'score', size: 1 } }));
await new Promise(r => setTimeout(r, 500));
let mid = await listRooms();
console.log('room present after create:', mid?.some(r => r.name === 'ZZZ Cleanup Test'));
ws.close(); // abrupt disconnect
await new Promise(r => setTimeout(r, 800));
const after = await listRooms();
console.log('rooms after disconnect:', after?.length);
console.log('room removed after disconnect:', !after?.some(r => r.name === 'ZZZ Cleanup Test'));
process.exit(0);
