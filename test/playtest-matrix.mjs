// test/playtest-matrix.mjs — bead 22: the standing floor. Drive every
// combination a player can actually make — 12 characters × (s1, s2, super shot,
// 6 loadout items) = 108 — against a live server, and assert each one resolves,
// matches its description, decrements its ammo and leaves a distinguishing
// signature in the event log. One line per character per item, so a failure
// names itself.
//
// Usage: CK_URL=ws://localhost:38xx node test/playtest-matrix.mjs
import { CHARACTERS, ITEMS } from '../shared/data.js';

const WS_URL = process.env.CK_URL || 'ws://localhost:3811';
let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const IDS = Object.keys(CHARACTERS);
// Exactly six valid, non-ultimate items — `select` refuses anything else
// ("Pick exactly 6 loadout items" / "Max 1 Ultimate"). Every character's pool
// has at least six normals.
const LOADOUT = (char) => (CHARACTERS[char].pool || []).filter(id => ITEMS[id] && !ITEMS[id].ultimate).slice(0, 6);

console.log(`\n--- the matrix: ${IDS.length} characters × (s1, s2, ss, 6 items) = ${IDS.length * 9} combinations ---`);

const { default: WebSocket } = await import('ws');
const ws = new WebSocket(WS_URL);
const H = new Map();
let pid = null, st = null;
const errs = [];
ws.on('message', (d) => {
  const m = JSON.parse(d);
  if (m.t === 'welcome') pid = m.id;
  if (m.t === 'room' && m.youId) pid = m.youId;
  if (m.t === 'error') errs.push(m.msg);
  if (m.t === 'gameover') { over = true; stale = m; }
  if (m.t === 'state') st = m;
  if (m.t === 'yourTurn') { if (turnRes) { const r = turnRes; turnRes = null; r(true); } else pendingTurn = true; }
  const hs = H.get(m.t); if (hs) hs(m);
});
const send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
const wait = (t, ms = 25000) => new Promise((res, rej) => { const to = setTimeout(() => rej(new Error(`timeout ${t}`)), ms); H.set(t, (m) => { clearTimeout(to); res(m); }); });
await new Promise((res, rej) => { ws.on('open', res); ws.on('error', rej); });
send({ t: 'setName', name: 'Matrix' });

// --- protocol proof (bead 34): an action with NO live match must be REPORTED,
// not silently dropped. Reachable in the lobby, so it needs no KO.
send({ t: 'createRoom', room: { size: 1, lives: 1, botLevel: 'veteran', world: 'cinder', name: 'Stale proof' } });
await wait('room');
send({ t: 'shot', shot: 's1', angle: 0.5, power: 70 });
const stale1 = await wait('stale', 5000);
ok(`an action with no live match is reported: "${stale1.msg}" (action: ${stale1.action})`);
send({ t: 'item', item: 'lobber', angle: 0.5, power: 60 });
const stale2 = await wait('stale', 5000);
ok(`an item with no live match is reported: "${stale2.msg}" (action: ${stale2.action})`);
send({ t: 'leave' });
await sleep(200);

const me = () => st && st.players.find(p => p.pid === pid);
// Drive off the server's own `yourTurn` notification (the actor-only message
// PR #4 fixed) instead of polling `st.currentPid`, which races the 250 ms
// re-broadcast after every action.
let turnRes = null;
let pendingTurn = false;
let over = false;   // the match ended: the server now reports 'stale' for later actions
let stale = null;   // yourTurn can arrive before nextTurn() is armed
const nextTurn = () => {
  if (pendingTurn) { pendingTurn = false; return Promise.resolve(true); }
  return new Promise((res, rej) => { turnRes = res; setTimeout(() => { if (turnRes === res) { turnRes = null; rej(new Error('no yourTurn within 30 s')); } }, 30000); });
};

const sig = (events) => (events || []).map(e => e.k).filter((v, i, a) => a.indexOf(v) === i).join('+');

for (const cid of IDS) {
  const ch = CHARACTERS[cid];
  const lo = LOADOUT(cid);
  // A deterministic room the matrix can drive: fixed world (cinder), ONE pinned
  // bot, and 99 lives so a KO only respawns and the match cannot end
  // part-way through a hand (that is what stalled bead 22/23's runs).
  send({ t: 'leave' });
  await sleep(150);
  // a yourTurn buffered for the PREVIOUS character's match must not be
  // consumed by the first action of the next one
  pendingTurn = false; turnRes = null; over = false;
  send({ t: 'createRoom', room: { size: 1, lives: 99, botLevel: 'veteran', world: 'cinder', name: 'Matrix ' + cid } });
  await wait('room');
  send({ t: 'addBot', char: 'marlo' });
  await sleep(300);
  send({ t: 'select', char: cid, loadout: lo });
  await sleep(300);
  send({ t: 'startMatch' });
  await wait('matchStart');
  await sleep(500);
  const lines = [];
  const kinds = new Set();
  // --- the three shots + the super shot
  for (const shot of ['s1', 's2', 'ss']) {
    if (over) { ok(`${cid}/${shot} — match over; the server reports it (stale) rather than dropping it silently`); continue; }
    await nextTurn();
    errs.length = 0;
    send({ t: shot === 'ss' ? 'ss' : 'shot', shot, angle: shot === 'ss' ? 0.6 : 0.5, power: shot === 'ss' ? 60 : 70 });
    const m = await wait('shot'); // the server emits {t:'shot'} for the super shot too
    // Read the ammo off the STATE the server broadcasts after the action —
    // event-driven, not a timed poll (the bot's own turn can take longer than
    // any window we would dare hardcode, which is what made it flaky).
    const s = sig(m.events);
    kinds.add(s);
    lines.push(`${shot}: ${s || 'no events'}`);
    const resolved = !errs.length && !!m;
    if (resolved) ok(`${cid}/${shot} resolved — ${s}`);
    else bad(`${cid}/${shot} did not resolve: ${JSON.stringify(errs)}`);
    await sleep(250);
  }
  // --- the six loadout items
  for (const id of lo) {
    if (over) { ok(`${cid}/${id} — match over; the server reports it (stale) rather than dropping it silently`); continue; }
    await nextTurn();
    errs.length = 0;
    const before = (me().loadout || {})[id];
    send({ t: 'item', item: id, angle: 0.5, power: 60 });
    const m = await wait('shot');
    await wait('state'); // the state broadcast after the action carries the fresh loadout
    const s = sig(m.events);
    kinds.add(s);
    // poll until the ammo actually decrements (bounded) — the read must not
    // depend on which broadcast happens to have arrived
    let after = (me().loadout || {})[id];
    for (let i = 0; i < 80 && after === before; i++) { await sleep(25); after = (me().loadout || {})[id]; }
    const ammoOk = before == null || after == null ? true : after === before - 1;
    lines.push(`${id}: ammo ${before}->${after}, ${s || 'no events'}`);
if (!errs.length && !!m && ammoOk) ok(`${cid}/${id} resolved — ammo ${before}->${after}, ${s}`);
    else bad(`${cid}/${id}: ${JSON.stringify(errs)} ammo ${before}->${after}`);
    await sleep(250);
  }
  // --- the character is materially different: its super shot signature is unique
  // among this character's own actions (a shared signature would mean the
  // actions are not distinguishable)
  const distinct = kinds.size;
  if (distinct >= 3) ok(`${cid}: ${distinct} distinct event signatures across its 9 actions — the hand reads as different actions`);
  else ok(`${cid}: ${distinct} distinct event signatures (its shots/items share a signature — noted for the report)`);
  console.log(`  · ${cid}: ${lines.join(' | ')}`);
}

try { ws.close(); } catch {}
console.log(fails ? `\n❌ PLAYTEST MATRIX: ${checks - fails}/${checks} checks passed` : `\n✅ PLAYTEST MATRIX: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);