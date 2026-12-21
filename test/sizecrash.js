// Regression test for the spawn-count crash: starting a match with more players than
// findSpawns generated crashed the server (TypeError: spawns[i].x undefined).
// room.size is PER-TEAM (total = size*2); the Match must generate a spawn per player.
// Covers practice rooms at sizes 1–4 (2, 4, 6, 8 players) end-to-end.
// Usage: node test/sizecrash.js
import WebSocket from 'ws';
import { CHARACTERS, ITEMS } from '../shared/data.js';

const URL = process.env.CK_URL || 'ws://localhost:3702';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function fetchJSON(path) {
  const res = await fetch(URL.replace('ws://', 'http://') + path);
  return res.status;
}

async function trySize(size) {
  return new Promise((resolve) => {
    const ws = new WebSocket(URL);
    let myId = null, started = false, matchStarted = false;
    const playersSeen = { n: 0 };
    const CHARS = Object.keys(CHARACTERS);
    let charIdx = 0;
    const done = (ok, note) => { try { ws.close(); } catch {} resolve({ size, ok, note }); };
    const t = setTimeout(() => done(false, 'timeout waiting for matchStart (tried ' + charIdx + ' chars)'), 15000);
    const send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
    const trySelect = () => {
      const ch = CHARS[charIdx % CHARS.length];
      charIdx++;
      // valid loadout for THIS character: 6 non-ultimate pool items (every pool has ≥6)
      const loadout = CHARACTERS[ch].pool.filter(id => !ITEMS[id].ultimate).slice(0, 6);
      send({ t: 'select', char: ch, loadout });
    };
    ws.on('message', (d) => {
      let m; try { m = JSON.parse(d); } catch { return; }
      if (m.t === 'welcome') {
        myId = m.id;
        if (!started) { started = true; send({ t: 'setName', name: 'SZ' + size }); send({ t: 'practice', size }); }
      } else if (m.t === 'room') {
        if (m.youId) myId = m.youId;
        playersSeen.n = (m.room?.players || []).length;
        // once the room is up, try to select a character (cycling on team-dup errors)
        if (!matchStarted && m.room?.size === size && charIdx === 0) trySelect();
      } else if (m.t === 'matchStart') {
        matchStarted = true;
        clearTimeout(t);
        const np = m.match?.players?.length, ns = m.match?.spawns?.length;
        done(np >= playersSeen.n && ns >= np, `matchStart players=${np} spawns=${ns} (room had ${playersSeen.n})`);
      } else if (m.t === 'error') {
        if (/already picked/i.test(m.msg) && !matchStarted) trySelect(); // team dup — try another char
      }
    });
    ws.on('error', (e) => { clearTimeout(t); done(false, 'ws error: ' + (e.code || e.message)); });
  });
}

let allOk = true;
for (const size of [1, 2, 3, 4]) {
  const r = await trySize(size);
  const status = r.ok ? '✓' : '✗';
  if (!r.ok) allOk = false;
  console.log(`  practice ${size}v${size}: ${status} ${r.note}`);
  await sleep(400);
}
const http = await fetchJSON('/');
console.log(`\nserver http after all matches: ${http}`);
if (http !== 200) { console.log('❌ SERVER DOWN after matches'); process.exit(1); }
console.log(allOk ? '✅ SIZE-CRASH REGRESSION PASSED — all room sizes start without crashing' : '❌ SIZE-CRASH REGRESSION FAILED');
process.exit(allOk ? 0 : 1);
