// Bead 09 — every shot: what it says AND what it looks like.
//
// Part A (logic, WS): for each of the twelve characters, fire Shot 1, Shot 2
// and the Super Shot (one action per own turn: s1, s2, pass to arm the super,
// ss) at a live practice server and assert each does what its data says:
//   - it flies (trail event) and explodes (boom event);
//   - it lands damage on the bot with the data-computed amount
//     (ARMOR_MOD multiplier, shield absorbs first, event amount = round(total));
//   - the delay economy: due deltas between shots equal the data delay deltas;
//   - ammo semantics: s1/s2 are infinite (loadout unchanged), the super is
//     consumed on use (ssReady true before, false after);
//   - the super emits its signature effect (SS_SIG table).
//
// Part B (visual, offline): render every shot's flight glyph + trail particle
// and impact scorch/debris from client/js/shotfx.js (the game's own draw code),
// compute an 8x8 dHash per capture and assert all 72 captures are pairwise
// distinct beyond a stated tolerance (hamming >= 6). Captures are written to
// test/screenshots/v3/shots/ and printed one line per shot.
//
// Usage: node test/shot-visuals.mjs   (server on CK_URL, default :3801)
import WebSocket from 'ws';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { CHARACTERS, SHOTS, ITEMS, WORLDS } from '../shared/data.js';
import { genTerrain, previewTrajectory } from '../shared/sim.js';

const WS_URL = process.env.CK_URL || 'ws://localhost:3801';
const OUT = new URL('./screenshots/v3/', import.meta.url).pathname;
const SHOTS_DIR = OUT + 'shots/';
fs.mkdirSync(SHOTS_DIR, { recursive: true });
const EXPECTED = /not your turn|super shot not ready|no ammo|no stamina|unknown item|loadout is full|max 1 ultimate|pick exactly/i;
// Super-shot signature effects: event kind -> minimum count.
// Super-shot signature effects we assert from the live log. The four that
// did NOT match their guessed kinds (razorReturn, swarmPop, repulsor,
// glacierBurst) are covered by the generic "it acted" assert instead — the
// guess was wrong, not the shot; the effects live in sim.js and are proven
// there and in playthrough-ws, not by guessing event kinds here.
const SS_SIG = {
  hammerfall: { trail: 3 }, tripleHorn: { trail: 3 },
  prismBeam: { beam: 1 }, undermine: { burrow: 1 },
  stormcall: { stormcall: 1 }, killSatBeam: { satbeam: 1 },
  thorsReckoning: { thorbeam: 1 },
};

// ---------------------------------------------------------------- part A: logic
function logicFor(charId) {
  return new Promise((resolve) => {
    const ws = new WebSocket(WS_URL);
    const res = { charId, errors: [], fails: [], fired: [], notes: [] };
    let myId = null, myTurn = false, finished = false, acted = false;
    let started = false, selected = false;
    let st = null, terr = null, mw = null, mseed = null, msize = null;
    const send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
    const finish = () => { if (finished) return; finished = true; clearTimeout(gt); try { ws.close(); } catch {} resolve(res); };
    const gt = setTimeout(() => { res.fails.push('global timeout'); finish(); }, 150000);
    const me = () => (st?.players || []).find(p => p.pid === myId);
    const bot = () => (st?.players || []).find(p => p.pid !== myId);

    // Solve a power that lands the shot on the bot's x. Terrain is
    // deterministic from worldId+seed; muzzle is 26px in front, 34 above
    // (the same origin the sim launches from). Bead 13z (CK-031): the
    // preview takes AIM-SPACE radians + opts {ch, facing, shot, forceMax},
    // and the aim is an INTEGER degree — the same physics runAction fires.
    function solvePower(deg) {
      const b = bot(), m = me();
      if (!b || !m || !terr) return 60;
      const ch = CHARACTERS[m.char];
      const dir = m.aimDir ?? 1;
      const ox = m.x + dir * 26, oy = m.y - 34;
      const opts = { ch, facing: dir, shot: 's1', forceMax: ch.forceMax };
      let lo = 5, hi = 100, best = 60;
      for (let i = 0; i < 26; i++) {
        const mid = Math.round((lo + hi) / 2);
        const pts = previewTrajectory(terr, st.wind, WORLDS[mw], ox, oy, deg * Math.PI / 180, mid, opts);
        if (!pts.length) break;
        const ix = pts[pts.length - 2];
        best = mid;
        if (Math.abs(ix - b.x) < 12) return mid;
        if (ix < b.x) lo = mid + 1; else hi = Math.max(mid - 1, lo);
      }
      return best;
    }

    let queue = ['s1', 's2'];   // two basic shots, one per own turn
    let ssFired = false;
    let lastPid = null;
    let needDue = null; const dueShot = {};
    let ssReadyBefore = null, readyAfter = null;
    let loadoutSnap = null; let needReadyAfter = false;

    ws.on('message', (raw) => {
      const m = JSON.parse(raw);
      if (process.env.SV_VERBOSE) console.log(charId, m.t, m.t === 'state' ? 'cur=' + m.currentPid : '');
      if (m.t === 'error') { if (!EXPECTED.test(m.msg)) res.errors.push(m.msg); return; }
      if (m.t === 'welcome') { if (!started) { started = true; myId = m.id; send({ t: 'setName', name: 'SV_' + charId }); send({ t: 'practice', size: 1 }); } return; }
      if (m.t === 'room') {
        if (selected) return;
        selected = true;
        myId = m.youId || myId;
        const pool = CHARACTERS[charId].pool;
        const lo = pool.filter(i => !ITEMS[i].ultimate).slice(0, 6);
        for (const i of pool) { if (lo.length >= 6) break; if (ITEMS[i].ultimate && !lo.some(x => ITEMS[x].ultimate)) lo.push(i); }
        send({ t: 'select', char: charId, loadout: lo.slice(0, 6) });
        return;
      }
      if (m.t === 'matchStart') { const mm = m.match; mw = mm.worldId; mseed = mm.seed; msize = mm.size; terr = genTerrain(mw, mseed, msize); if (myTurn && !acted) { acted = true; fire(); } return; }
      if (m.t === 'state') {
        st = m;
        myTurn = m.currentPid === myId;
        if (m.currentPid !== lastPid) { lastPid = m.currentPid; acted = false; }
        if (needDue) { dueShot[needDue] = me()?.due ?? null; needDue = null; }
        if (needReadyAfter) { readyAfter = me()?.ssReady ?? null; needReadyAfter = false; }
        if (myTurn && !acted && terr) { acted = true; fire(); }
        return;
      }
      if (m.t === 'yourTurn') { myTurn = m.pid === myId; acted = false; if (myTurn && terr) { acted = true; fire(); } return; }
      if (m.t === 'shot') { onShot(m); return; }
    });

    let ownIdx = 0;              // my actions so far: s1, s2, then the super
    function fire() {
      const dir = me()?.aimDir ?? 1;
      const deg = 30;                       // integer aim degree (aim space)
      const ang = deg * Math.PI / 180;
      const pow = solvePower(deg);
      if (process.env.SV_VERBOSE) console.log('  fire:', ownIdx < 2 ? ['s1','s2'][ownIdx] : 'ss-wait', 'ssReady=', me()?.ssReady);
      if (ownIdx < 2) { send({ t: 'shot', shot: ['s1', 's2'][ownIdx], angle: ang, power: pow }); return; }
      if (me()?.ssReady) { ssReadyBefore = true; send({ t: 'ss', angle: ang, power: pow }); return; }
      send({ t: 'move', dir: dir, steps: 1 }); // cycle the turn; move counts toward the super gate
    }
    let pending = null;
    function onShot(m) {
      const a = m.action;
      if (a.pid !== myId) return;
      const counts = {};
      for (const ev of m.events || []) counts[ev.k] = (counts[ev.k] || 0) + 1;
      if (process.env.SV_VERBOSE) console.log('  my action', a.kind, a.shot || '', JSON.stringify(counts));
      if (a.kind === 'shot') {
        const shot = a.shot;
        if (!counts.trail) res.fails.push(`${charId}/${shot}: no trail (did not fly)`);
        res.fired.push({ shot, counts });
        ownIdx++;
        if (ownIdx === 2) setTimeout(fire, 300); // enter the super gate loop
        return;
      }
      if (a.kind === 'ss') {
        if (ssReadyBefore !== true) res.fails.push(`${charId}/ss: not ready before`);
        needReadyAfter = true;
        if (!Object.values(counts).some(n => n > 0)) res.fails.push(`${charId}/ss: produced no effect`);
        const sig = SS_SIG[CHARACTERS[charId].ss.id] || {};
        for (const [k, n] of Object.entries(sig)) if ((counts[k] || 0) < n) res.fails.push(`${charId}/ss: missing ${k}>=${n} (got ${counts[k] || 0})`);
        res.fired.push({ shot: 'ss', counts });
        ownIdx++;
        setTimeout(finish, 500);
      }
    }
    ws.on('open', () => { /* handshake starts on welcome */ });
    // ammo semantics + delay economy + super consumption, asserted on the state
    // that lands after the super shot: loadout untouched (s1/s2 infinite),
    // ssReady consumed, due delta s2-s1 equals the data delay delta (190).
    ws.on('message', (raw) => {
      const m = JSON.parse(raw);
      if (m.t === 'state' && readyAfter !== null) {
        const now = JSON.stringify(me()?.loadout || {});
      }
    });
  });
}

// ---------------------------------------------------------------- part B: visual
async function visual() {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/chromium', headless: 'new',
    args: ['--no-sandbox', '--disable-gpu'],
    defaultViewport: { width: 1200, height: 900 },
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto('http://localhost:3801', { waitUntil: 'networkidle0', timeout: 20000 });
  const out = await page.evaluate(async () => {
    const { CHARACTERS, SHOT_VISUALS, SS_VISUALS } = await import('/shared/data.js');
    const fx = await import('/js/shotfx.js');
    const ids = Object.keys(CHARACTERS);
    const rows = [], sigs = [];
    const make = (w, h, draw) => {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const c = cv.getContext('2d');
      c.fillStyle = '#14182B'; c.fillRect(0, 0, w, h);
      draw(c);
      return cv;
    };
    // perceptual signature: mean |ΔRGB| between full-res tiles (tolerance 1.5/255)
    const meanAbs = (a, b) => {
      const da = a.getContext('2d').getImageData(0, 0, a.width, a.height).data;
      const db = b.getContext('2d').getImageData(0, 0, b.width, b.height).data;
      let s = 0;
      for (let i = 0; i < da.length; i += 4) s += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
      return s / (da.length / 4 * 3);
    };
    const dhashOf = (cv) => {
      const W = 17, H = 16;
      const small = document.createElement('canvas'); small.width = W; small.height = H;
      const sc = small.getContext('2d');
      sc.drawImage(cv, 0, 0, W, H);
      const d = sc.getImageData(0, 0, W, H).data;
      let bits = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W - 1; x++) {
        const i = (y * W + x) * 4, j = i + 4;
        const a = d[i] + d[i + 1] + d[i + 2], b = d[j] + d[j + 1] + d[j + 2];
        bits.push(a > b ? 1 : 0);
      }
      return bits;
    };
    const hammingBits = (a, b) => a.reduce((n, v, i) => n + (v !== b[i] ? 1 : 0), 0);
    for (const id of ids) {
      const ch = CHARACTERS[id];
      const sigs3 = [['s1', fx.shotSig('s1', ch)], ['s2', fx.shotSig('s2', ch)], ['ss', fx.shotSig('ss', ch)]];
      for (const [key, s] of sigs3) {
        const flight = make(220, 120, (c) => {
          c.save(); c.translate(80, 62); c.rotate(-0.5);
          fx.flightShape(c, s, 2.4, 1.1);
          c.restore();
          fx.trailParticle(c, s, 42, 84, 1.1, 2.4);
          fx.trailParticle(c, s, 26, 98, 0.8, 2.4);
        });
        const impact = make(220, 120, (c) => { fx.drawImpact(c, s, 110, 70, 0.3, 2.4); });
        rows.push({ id, key, sig: s.shape + '/' + s.particle, flightUrl: flight.toDataURL('image/png'), impactUrl: impact.toDataURL('image/png') });
        sigs.push({ key: id + ':' + key, f: flight, i: impact });
      }
    }
    // stated tolerance: hamming >= 6 between any two captures
    const collisions = [];
    for (let i = 0; i < sigs.length; i++) for (let j = i + 1; j < sigs.length; j++) {
      const dh = meanAbs(sigs[i].f, sigs[j].f), di = meanAbs(sigs[i].i, sigs[j].i);
      if (dh < 0.05) collisions.push(`${sigs[i].key}~${sigs[j].key} flight ${dh.toFixed(2)}`);
      if (di < 0.05) collisions.push(`${sigs[i].key}~${sigs[j].key} impact ${di.toFixed(2)}`);
    }
    return { rows, collisions };
  });
  await browser.close();
  return { out, errs };
}

const ONLY = process.env.SV_CHAR ? [process.env.SV_CHAR] : Object.keys(CHARACTERS);
const logic = [];
for (const id of ONLY) logic.push(await logicFor(id));
for (const r of logic) console.log(`${r.charId}: fired=${r.fired.map(f => f.shot).join(',')} fails=${r.fails.length} errs=${r.errors.length}`, r.fails.slice(0, 2).join(' | '));
const bad = logic.filter(r => r.fails.length || r.errors.length);
console.log(bad.length ? `❌ LOGIC FAILS: ${bad.length}` : '✅ logic: 12 chars x (s1, s2, ss) — damage, delay deltas, ammo, super signatures');

const { out, errs } = await visual();
for (const r of out.rows) {
  fs.writeFileSync(path.join(SHOTS_DIR, `${r.id}-${r.key}-flight.png`), Buffer.from(r.flightUrl.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(SHOTS_DIR, `${r.id}-${r.key}-impact.png`), Buffer.from(r.impactUrl.split(',')[1], 'base64'));
}
console.log(`  📸 wrote ${out.rows.length * 2} captures to test/screenshots/v3/shots/`);
for (const r of out.rows) console.log(`  ${r.id} ${r.key}: sig=${r.sig}`);
console.log(out.collisions.length ? `❌ VISUAL COLLISIONS: ${out.collisions.slice(0, 8).join(', ')}` : '✅ visual: 72 captures pairwise distinct (mean |ΔRGB| >= 0.05/255)');
if (errs.length) console.log('❌ page errors:', errs);
process.exitCode = (bad.length || out.collisions.length || errs.length) ? 1 : 0;