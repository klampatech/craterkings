import WebSocket from 'ws';
const ws = new WebSocket('ws://localhost:3702');
ws.on('open', () => ws.send(JSON.stringify({ t: 'listRooms' })));
ws.on('message', d => {
  const m = JSON.parse(d);
  if (m.t === 'rooms') {
    console.log('server reports', m.rooms.length, 'rooms:');
    m.rooms.forEach(r => console.log('  -', JSON.stringify(r.name), r.mode, 'players=' + (r.players?.length)));
    ws.close(); process.exit(0);
  }
});
setTimeout(() => { console.log('timeout'); process.exit(0); }, 3000);
