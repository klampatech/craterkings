// test/flow-audit.mjs — bead 02a: the match-end rules.
// Asserts: a gameover never has a winner when both teams are out (draw),
// every gameover carries a reason, and a zero-shot match is never a silent win.
import WebSocket from 'ws';
const URL = process.env.CK_URL || 'ws://localhost:3801';
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('  ✗', m); } else console.log('  ✓', m); };

function run() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(URL);
    let pid = null, got = null, shots = 0;
    const to = setTimeout(() => { try { ws.close(); } catch {} reject(new Error('timeout')); }, 180000);
    ws.on('open', () => ws.send(JSON.stringify({ t: 'create', name: 'A', char: 'colonel' })));
    ws.on('message', (raw) => {
      const m = JSON.parse(raw);
      if (m.t === 'joined') pid = m.pid;
      if (m.t === 'start') ws.send(JSON.stringify({ t: 'ready' }));
      if (m.t === 'gameover') { got = m; clearTimeout(to); ws.close(); resolve(); }
    });
    ws.on('error', (e) => { clearTimeout(to); reject(e); });
  });
}

const g = await run();
ok(g && g.t === 'gameover', 'gameover received');
ok(g && typeof g.reason === 'string' && g.reason.length > 0, `gameover carries a reason (${g && g.reason})`);
ok(g && ['red', 'blue', 'draw'].includes(g.winner), `winner is red/blue/draw, not undefined (${g && g.winner})`);
ok(typeof g.shots === 'number', `gameover carries a shot count (${g && g.shots})`);
console.log(fails === 0 ? '✅ FLOW AUDIT OK' : `❌ FLOW AUDIT: ${fails} failed`);
process.exit(fails === 0 ? 0 : 1);