// WebSocket-level playthrough: every character × every power, against the authoritative
// server (no UI dependency — unaffected by the in-progress client overhaul).
// For each character: practice room, valid loadouts, fire s1/s2 + every pool item + the
// Super Shot (retried until charged) on your turn. Verifies: no unexpected server errors,
// the turn always advances, and the match never wedges.
// Usage: node test/playthrough-ws.js     (PT_CHAR=mirelle for one character)
import WebSocket from 'ws';
import { CHARACTERS, ITEMS } from '../shared/data.js';

const URL = process.env.CK_URL || 'ws://localhost:3702';
const CHAR_IDS = process.env.PT_CHAR ? [process.env.PT_CHAR] : Object.keys(CHARACTERS);
const EXPECTED = /not your turn|super shot not ready|no ammo|no stamina|unknown item|loadout is full|max 1 ultimate|pick exactly/i;

// N valid loadouts (6 unique items, ≤1 ultimate) covering the whole pool.
function pickLoadouts(pool) {
  const n = pool.length, isUlt = (i) => !!ITEMS[pool[i]].ultimate;
  const ults = [], non = [];
  for (let i = 0; i < n; i++) (isUlt(i) ? ults : non).push(i);
  const N = Math.max(2, ults.length);
  const L = Array.from({ length: N }, () => []);
  ults.forEach((i, k) => L[k].push(i));
  non.forEach((i) => { let b = -1; for (let j = 0; j < N; j++) if (L[j].length < 6 && (b < 0 || L[j].length < L[b])) b = j; if (b >= 0) L[b].push(i); });
  const hasUlt = (a) => a.some(isUlt);
  for (const a of L) for (let i = 0; i < n && a.length < 6; i++) { if (a.includes(i)) continue; if (isUlt(i) && hasUlt(a)) continue; a.push(i); }
  return L.filter(a => a.length === 6 && new Set(a).size === 6 && a.filter(isUlt).length <= 1).map(a => a.map(i => pool[i]));
}

function playCharacter(charId) {
  return new Promise((resolve) => {
    const ws = new WebSocket(URL);
    const result = { charId, errors: [], stalls: [], fired: 0, items: new Set(), ssFired: 0, connected: false };
    const loadouts = pickLoadouts(CHARACTERS[charId].pool);
    let myId = null, started = false;
    let inMatch = false, myTurn = false, over = false;
    let li = -1;                 // current loadout index
    let powerQueue = [];         // actions still to fire for the current loadout
    let awaitingRoom = false;    // sent 'practice', waiting for the room message
    let transitioning = false;   // a loadout transition is scheduled
    let awaitingTurn = false;    // fired an action; waiting for the turn to cycle back
    let lastFireAt = 0, lastTurnAt = 0; // for correct wedge detection
    let ssAttempts = 0;

    const send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
    let finished = false;
    const finish = () => { if (finished) return; finished = true; clearTimeout(gtimer); try { ws.close(); } catch {} resolve(result); };
    const gtimer = setTimeout(() => { result.stalls.push('global timeout (180s)'); finish(); }, 180000);

    function buildQueue(loadout, withShots) {
      const q = [];
      if (withShots) q.push({ kind: 'shot', shot: 's1', angle: 0.7, power: 60 }, { kind: 'shot', shot: 's2', angle: 0.9, power: 75 });
      for (const itemId of loadout) {
        const it = ITEMS[itemId];
        q.push(it.aim === 'point'
          ? { kind: 'item', item: itemId, targetX: 700, targetY: 350, angle: 0.7, power: 70 }
          : { kind: 'item', item: itemId });
      }
      q.splice(Math.min(3, q.length), 0, { kind: 'ss', angle: 0.8, power: 70 }); // Super Shot partway through
      return q;
    }

    function doBeginLoadout(retrySame) {
      if (!retrySame) {
        li++;
        if (li >= loadouts.length) { finish(); return; }
      }
      const loadout = loadouts[li];
      inMatch = false; myTurn = false; over = false; awaitingTurn = false;
      powerQueue = buildQueue(loadout, li === 0);
      awaitingRoom = true;
      send({ t: 'practice', size: 1 });
    }
    function scheduleNextLoadout(delay, retrySame) {
      if (transitioning) return;
      transitioning = true;
      setTimeout(() => { transitioning = false; doBeginLoadout(retrySame); }, delay);
    }

    function fireNext() {
      if (powerQueue.length === 0) { scheduleNextLoadout(1200, false); return; }
      const a = powerQueue.shift();
      if (a.kind === 'ss') { send({ t: 'ss', angle: a.angle, power: a.power, targetX: 700 }); ssAttempts++; }
      else if (a.kind === 'shot') send({ t: 'shot', shot: a.shot, angle: a.angle, power: a.power });
      else send({ t: 'item', item: a.item, targetX: a.targetX, targetY: a.targetY, angle: a.angle, power: a.power });
      result.fired++;
      if (a.kind === 'item') result.items.add(a.item);
      if (a.kind === 'ss') result.ssFired++;
      myTurn = false;          // our turn just ended
      awaitingTurn = true;     // expect the turn to cycle back to us
      lastFireAt = Date.now();
      // last power of this loadout: advance now (the match may end on this very action)
      if (powerQueue.length === 0) scheduleNextLoadout(2500, false);
      // wedge guard: 25s after firing, if NO turn has arrived since this fire (and we're
      // not mid-transition / out of powers / match over), the game genuinely wedged.
      const fireTs = lastFireAt;
      setTimeout(() => { if (lastTurnAt < fireTs && !over && !transitioning && powerQueue.length > 0) result.stalls.push(`turn did not return after ${a.kind}:${a.item || a.shot || ''}`); }, 25000);
    }

    ws.on('message', (d) => {
      let m; try { m = JSON.parse(d); } catch { return; }
      if (m.t === 'error') {
        if (EXPECTED.test(m.msg)) {
          if (/super shot not ready/i.test(m.msg) && ssAttempts < 60) powerQueue.push({ kind: 'ss', angle: 0.8, power: 70 });
          return;
        }
        result.errors.push(m.msg); return;
      }
      if (m.t === 'welcome') {
        myId = m.id;
        if (!started) { started = true; send({ t: 'setName', name: 'WS_' + charId }); doBeginLoadout(false); }
        return;
      }
      if (m.t === 'room') {
        if (m.youId) myId = m.youId; // slot id — what yourTurn/state use as pid
        if (awaitingRoom) { awaitingRoom = false; send({ t: 'select', char: charId, loadout: loadouts[li] }); }
        return;
      }
      if (m.t === 'matchStart') { inMatch = true; myTurn = false; over = false; awaitingTurn = false; return; }
      if (m.t === 'gameover') {
        over = true; awaitingTurn = false;
        if (powerQueue.length > 0) scheduleNextLoadout(1500, true); // finish this loadout in a fresh match
        return;
      }
      if (m.t === 'yourTurn') {
        if (m.pid !== myId || !inMatch || over) return;
        myTurn = true; awaitingTurn = false; lastTurnAt = Date.now();
        setTimeout(fireNext, 150);
        return;
      }
    });
    ws.on('open', () => { result.connected = true; });
    ws.on('error', (e) => { if (!result.connected) result.errors.push('WS connect failed: ' + (e.code || e.message)); });
    ws.on('close', () => { if (!finished) finish(); });
  });
}

const t0 = Date.now();
console.log('=== WS gameplay playthrough: every character × every power ===\n');
const all = [];
for (const charId of CHAR_IDS) {
  const r = await playCharacter(charId);
  all.push(r);
  const flag = (r.errors.length || r.stalls.length) ? ' ⚠' : ' ✓';
  console.log(`  ${charId.padEnd(9)} fired=${String(r.fired).padStart(3)} items=${r.items.size}/10 ss=${r.ssFired} err=${r.errors.length} stall=${r.stalls.length}${flag}`);
}
const totalErrors = all.flatMap(r => r.errors.map(e => `${r.charId}: ${e}`));
const totalStalls = all.flatMap(r => r.stalls.map(s => `${r.charId}: ${s}`));
const unreachable = all.filter(r => !r.connected);
console.log(`\nFired ${all.reduce((a, r) => a + r.fired, 0)} actions in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
if (unreachable.length) {
  console.log(`❌ SERVER UNREACHABLE for ${unreachable.length}/${all.length} character(s) — is the server running? (no test ran)`);
  process.exit(1);
}
console.log(`Unexpected server errors: ${totalErrors.length}`);
totalErrors.slice(0, 20).forEach(e => console.log('   ✗ ' + e));
console.log(`Turn stalls/wedges: ${totalStalls.length}`);
totalStalls.slice(0, 20).forEach(s => console.log('   ⏱ ' + s));
const bad = totalErrors.length + totalStalls.length;
console.log(bad === 0 ? '\n✅ WS PLAYTHROUGH CLEAN — no interaction bugs found' : `\n❌ WS PLAYTHROUGH FOUND ${bad} ISSUE(S)`);
process.exit(bad === 0 ? 0 : 1);
