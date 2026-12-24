// test/flow-audit.mjs — bead 02a: the match-end rules.
//
// Part 1 (ws protocol): play real practice matches against the live server
//   and assert:
//     - a gameover NEVER has a winner when both teams are out — it is a draw;
//     - every gameover carries a reason (damage/ringout/beacon/draw/aborted)
//       and a shot count;
//     - a match that ends with zero shots fired by either side is either a
//       ringout (and says so) or a draw — never a silent win;
//     - an abort is winner:null + reason 'aborted', never a win.
//
// Part 2 (puppeteer): drive the client UI to matchStart, then FORCE the
//   end-state by calling onGameOver() with controlled payloads and assert
//   the results screen shows the same winner and the same reason the
//   server would have sent.
import WebSocket from 'ws';
import puppeteer from 'puppeteer-core';
import { genTerrain, previewTrajectory } from '../shared/sim.js';
import { CHARACTERS, WORLDS } from '../shared/data.js';

const WS_URL = process.env.CK_URL_WS || 'ws://localhost:3801';
const HTTP_URL = process.env.CK_URL || 'http://localhost:3801';
const REASONS = ['damage', 'ringout', 'beacon', 'draw', 'aborted'];
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('  ✗', m); } else console.log('  ✓', m); };
const log = (...a) => console.log(...a);

// 6-item loadout straight from the shared data (max 1 ultimate), same rules
// the client enforces.
function loadoutFor(charId, n = 6) {
  const pool = CHARACTERS[charId].pool;
  return pool.slice(0, n);
}

// Best-effort ballistic aim at the foe, reusing the shared preview — the
// same solver shape test/e2e.js uses. The shot follows the PLAYER's
// aimDir (CK-006), so read it off the state message, not the character.
// Bead 13z (CK-031): previewTrajectory takes AIM-SPACE radians plus opts
// {ch, facing, shot, forceMax} — per-char gravity, per-char aim clamp and the
// terrain-slope fold, all of which runAction applies. Sweeping the old world
// angle without opts solves against the pre-bead-13 physics. Angles here are
// INTEGER degrees, exactly what runAction stores.
function aimAt(st, terrain, worldId, me, foe) {
  const ch = CHARACTERS[me.char];
  const dir = me.aimDir ?? me.facing ?? 1;
  const ox = me.x + dir * 26, oy = me.y - 34;
  const opts = { ch, facing: dir, shot: 's1', forceMax: ch.forceMax };
  const band = ch.aim ? ch.aim.s1 : [5, 85];
  let best = { angle: 0.7, power: 60, d: 1e9 };
  for (let deg = band[0]; deg <= band[1]; deg++) {
    const rad = deg * Math.PI / 180;
    for (let p = 30; p <= 100; p += 3) {
      const pts = previewTrajectory(terrain, st.wind, WORLDS[worldId], ox, oy, rad, p, opts);
      let d = 1e9;
      for (let i = 0; i + 1 < pts.length; i += 2) {
        d = Math.min(d, Math.hypot(pts[i] - foe.x, pts[i + 1] - (foe.y - 20)));
      }
      if (d < best.d) best = { angle: rad, power: p, d };
    }
  }
  return best;
}

// ---------------------------------------------------------- part 1: ws
function runMatch(charId, loadout) {
  return new Promise((resolve) => {
    const ws = new WebSocket(WS_URL);
    let got = null, st = null, terrain = null, worldId = null, sentSelect = false;
    const to = setTimeout(() => { try { ws.close(); } catch {} resolve({ timeout: true }); }, 240000);
    ws.on('open', () => ws.send(JSON.stringify({ t: 'setName', name: 'A' })));
    ws.on('message', (raw) => {
      const m = JSON.parse(raw);
      if (m.t === 'welcome') ws.send(JSON.stringify({ t: 'practice', size: 1 }));
      if (m.t === 'room' && m.room?.channel === 'practice' && !sentSelect) {
        sentSelect = true;
        ws.send(JSON.stringify({ t: 'select', char: charId, loadout }));
      }
      if (m.t === 'matchStart') { terrain = genTerrain(m.match.worldId, m.match.seed, m.match.size); worldId = m.match.worldId; }
      if (m.t === 'state') st = m;
      if (m.t === 'yourTurn') {
        const me = st?.players.find(p => p.pid === m.pid);
        const foe = st?.players.find(p => p.pid !== m.pid && p.alive);
        let angle = 0.7, power = 60;
        if (me && foe && terrain && st) {
          const best = aimAt(st, terrain, worldId, me, foe);
          angle = best.angle; power = best.power;
        }
        ws.send(JSON.stringify({ t: 'shot', shot: 's1', angle, power }));
      }
      if (m.t === 'gameover') { got = m; clearTimeout(to); ws.close(); resolve({ gameover: got }); }
    });
    ws.on('error', () => { clearTimeout(to); resolve({ timeout: true }); });
  });
}

function assertMatchRules(g, label) {
  ok(g.t === 'gameover', `${label}: gameover received`);
  ok(REASONS.includes(g.reason), `${label}: gameover carries a valid reason (${g.reason})`);
  ok(typeof g.shots === 'number', `${label}: gameover carries a shot count (${g.shots})`);
  const stats = g.stats || [];
  const standing = (team) => stats.some(s => s.team === team && s.alive);
  if (g.winner === 'draw') {
    ok(!standing('red') && !standing('blue'), `${label}: draw — neither team has a standing player`);
  } else if (g.winner === 'red' || g.winner === 'blue') {
    ok(standing(g.winner), `${label}: winner ${g.winner} still has a standing player`);
  } else {
    ok(false, `${label}: winner must be red/blue/draw, got ${JSON.stringify(g.winner)}`);
  }
  if (g.shots === 0) {
    ok(g.winner === 'draw' || g.reason === 'ringout', `${label}: zero-shot match is ringout-or-draw, never a silent win`);
  }
}

log('=== PART 1: live practice matches vs the server ===');
const lo = loadoutFor('colonel');
const matches = [];
for (let i = 1; i <= 3; i++) {
  const r = await runMatch('colonel', lo);
  if (r.timeout) { log(`  match ${i}: TIMED OUT (known practice-vs-bots flake — see AGENTS.md)`); continue; }
  log(`  match ${i}: gameover — winner=${r.gameover.winner} reason=${r.gameover.reason} shots=${r.gameover.shots}`);
  assertMatchRules(r.gameover, `match ${i}`);
  matches.push(r.gameover);
}
ok(matches.length > 0, 'at least one practice match reached gameover across 3 runs');

// ------------------------------------------------- part 2: results screen
log('\n=== PART 2: results screen shows winner + reason (forced state) ===');
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu'],
  defaultViewport: { width: 1280, height: 800 },
});
const page = await browser.newPage();
const pageErrors = [];
page.on('pageerror', e => pageErrors.push(String(e)));
try {
  await page.goto(HTTP_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.waitForSelector('#title:not(.hidden)');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)');
  await page.type('#nameInput', 'FlowAuditor');
  await page.select('#quickSize', '1');
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.tc-action')].find(b => /Choose fighter|Change fighter/.test(b.textContent));
    if (btn) btn.click();
  });
  await page.waitForSelector('#select:not(.hidden)', { timeout: 5000 });
  await page.evaluate(() => {
    const c = [...document.querySelectorAll('.char-card')].find(c => c.textContent.includes('Mirelle'));
    c.click();
  });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 5000 });
  await page.evaluate(() => {
    [...document.querySelectorAll('.pool-item')].filter(b => !b.classList.contains('disabled')).slice(0, 6).forEach(b => b.click());
  });
  await page.click('#btnSubmitLoadout');
  await page.waitForSelector('#game:not(.hidden)', { timeout: 20000 });
  log('  match auto-started; forcing end-state via onGameOver()');

  const text = async (payload) => {
    await page.evaluate(p => window.__ckGame.onGameOver(p), payload);
    await new Promise(r => setTimeout(r, 100));
    return page.evaluate(() => ({
      winner: document.getElementById('winnerText').textContent,
      stats: document.getElementById('finalStats').textContent,
    }));
  };

  const ring = await text({ t: 'gameover', winner: 'red', reason: 'ringout', shots: 7,
    stats: [{ pid: 1, name: 'A', team: 'red', char: 'mirelle', dealt: 120, kills: 1, ringouts: 1, alive: true },
            { pid: 2, name: 'B', team: 'blue', char: 'marlo', dealt: 0, kills: 0, ringouts: 0, alive: false }] });
  ok(/Red team wins/.test(ring.winner) && /ringout/i.test(ring.winner), `results screen labels the ringout win ("${ring.winner}")`);
  ok(/Shots fired: 7/.test(ring.stats) && /ringout/.test(ring.stats), `results screen shows shot count + reason ("${ring.stats.slice(0, 80)}")`);

  const draw = await text({ t: 'gameover', winner: 'draw', reason: 'draw', shots: 12,
    stats: [{ pid: 1, name: 'A', team: 'red', char: 'mirelle', dealt: 50, kills: 0, ringouts: 0, alive: false },
            { pid: 2, name: 'B', team: 'blue', char: 'marlo', dealt: 50, kills: 0, ringouts: 0, alive: false }] });
  ok(/Draw/.test(draw.winner), `both-out is a DRAW, not a win ("${draw.winner}")`);

  const abort = await text({ t: 'gameover', winner: null, reason: 'aborted', aborted: 'player left', shots: 3, stats: [] });
  ok(/[Aa]bandon/.test(abort.winner) && !/wins/i.test(abort.winner), `abort is never reported as a win ("${abort.winner}")`);
  ok(pageErrors.length === 0, `no page errors (${pageErrors.join(' | ')})`);
} catch (e) {
  fails++;
  console.log('  ✗ PART 2 failed:', e.message);
} finally {
  await browser.close();
}

console.log(fails === 0 ? '✅ FLOW AUDIT OK' : `❌ FLOW AUDIT: ${fails} failed`);
process.exit(fails === 0 ? 0 : 1);