import WebSocket from 'ws';
const ws = new WebSocket('ws://localhost:3702');
const counts = {};
ws.on('open', () => {
  ws.send(JSON.stringify({t:'setName',name:'Probe'}));
  ws.send(JSON.stringify({t:'practice',size:1}));
});
ws.on('message', d => {
  const m = JSON.parse(d);
  counts[m.t] = (counts[m.t]||0)+1;
  if (['state','shot','yourTurn','gameover','error','events'].includes(m.t)) {
    console.log(m.t, JSON.stringify(m).slice(0, 400));
  }
});
setTimeout(async () => {
  const {CHARACTERS} = await import('../shared/data.js');
  ws.send(JSON.stringify({t:'select',char:'mirelle',loadout:CHARACTERS.mirelle.pool.slice(0,6)}));
}, 800);
setTimeout(() => { console.log('COUNTS', counts); process.exit(0); }, 75000);
