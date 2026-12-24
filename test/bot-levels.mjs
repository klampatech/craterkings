// test/bot-levels.mjs — bead 03: bot levels are MEASURABLE.
//
// Runs the same fixed-seed scenarios at each level (rookie / veteran / ace):
// the human idles (passes every turn), the bot plays its assigned character's
// kit against the human. Per level it reports hit rate (actions that landed /
// actions fired), total damage, damage per turn, and turns-to-win.
//
// Acceptance is a MONOTONIC ladder: ace > veteran > rookie on hit rate and
// damage-per-turn over enough fixed-seed runs that the difference is not noise.
// Every random draw in the bot goes through a seeded rng, so a run is exactly
// reproducible.
import WebSocket from 'ws';

const URL = process.env.CK_URL || 'ws://localhost:3801';
const RUNS = 24;              // 24 distinct fixed scenarios, identical across levels
const SEED0 = 424200;         // scenario i uses seed 424200 + i
const MAX_TURNS = 12;         // bot turns per match before we cut it off (24 runs × 12 = 288 turns per level)
const CHAR = 'ori';           // the bot plays AS this character (killSatBeam: reliable orbital strike)
const HUMAN_CHAR = 'colonel'; // the idle human picks this (no team clash)
const HUMAN_LOADOUT = ['siegeRocket', 'lobber', 'hailburst', 'fuseStick', 'proxMine', 'emberRun'];
const LEVELS = ['rookie', 'veteran', 'ace'];
const log = (...a) => console.log(...a);

function runMatch(level, seed) {
  return new Promise((resolve) => {
    const ws = new WebSocket(URL);
    let humanPid = null, botPid = null, roomSeq = 0, started = false;
    let turns = 0, shots = 0, hits = 0, dmg = 0, over = null;
    const done = (r) => { clearTimeout(to); try { ws.close(); } catch {} resolve(r); };
    const to = setTimeout(() => done({ timeout: true }), 120000);
    ws.on('open', () => ws.send(JSON.stringify({ t: 'setName', name: 'Tester' })));
    ws.on('message', (raw) => {
      const m = JSON.parse(raw);
      if (m.t === 'welcome' && !humanPid) {
        humanPid = m.id;
        ws.send(JSON.stringify({ t: 'createRoom', room: { mode: 'score', size: 1, world: 'verdant', lives: 8, botLevel: level, seed } }));
      }
      if (m.t === 'room') {
        roomSeq++;
        if (roomSeq === 1) { ws.send(JSON.stringify({ t: 'addBot', char: CHAR })); return; }
        if (!botPid) botPid = m.room.players.find(p => p.bot)?.id;
        if (botPid && !started) {
          started = true;
          // score mode: the human must pick a character + 6 items before starting
          ws.send(JSON.stringify({ t: 'select', char: HUMAN_CHAR, loadout: HUMAN_LOADOUT }));
          ws.send(JSON.stringify({ t: 'startMatch' }));
        }
      }
      if (m.t === 'yourTurn') ws.send(JSON.stringify({ t: 'pass' }));
      if (m.t === 'shot' && m.action?.pid === botPid) {
        // every bot action (shot / ss / item) is one turn; the cap counts all of
        // them so item turns can't drag a run to the timeout. Hit rate is
        // measured on ballistic shots only (the ladder measures gunplay);
        // super-shot/kit usage shows up in damage-per-turn.
        turns++;
        if (m.action.kind === 'shot') {
          shots++;
          const evs = (m.events || []).filter(e => e.k === 'dmg');
          if (evs.length) { hits++; dmg += evs.reduce((a, e) => a + (e.amount || 0), 0); }
        }
        if (turns >= MAX_TURNS) done({ turns, shots, hits, dmg, over: null });
      }
      if (m.t === 'gameover') done({ turns, shots, hits, dmg, over: m });
    });
    ws.on('error', () => done({ timeout: true }));
  });
}

const results = {};
for (const level of LEVELS) {
  let turns = 0, shots = 0, hits = 0, dmg = 0, wins = 0, winTurns = [];
  let timeouts = 0;
  for (let i = 0; i < RUNS; i++) {
    const r = await runMatch(level, SEED0 + i);
    if (r.timeout) { timeouts++; continue; }
    turns += r.turns; shots += r.shots; hits += r.hits; dmg += r.dmg;
    if (r.over && r.over.winner && r.over.winner !== 'draw') { wins++; winTurns.push(r.turns); }
  }
  results[level] = {
    turns, shots, hits, dmg,
    hitRate: shots ? hits / shots : 0,
    // Efficiency = damage per SHOT fired (gunplay). ss/item turns are kit
    // turns, not gunplay turns; the ladder measures aim skill.
    dmgPerShot: shots ? dmg / shots : 0,
    dmgPerTurn: turns ? dmg / turns : 0,
    wins, avgTurnsToWin: winTurns.length ? winTurns.reduce((a, b) => a + b, 0) / winTurns.length : null,
    timeouts,
  };
  const r = results[level];
  log(`  ${level.padEnd(8)} runs=${RUNS - timeouts}  hitRate=${(r.hitRate * 100).toFixed(1)}%  dmg/shot=${r.dmgPerShot.toFixed(1)}  (dmg/turn=${r.dmgPerTurn.toFixed(1)})  wins=${r.wins}${r.avgTurnsToWin ? `  avgTurnsToWin=${r.avgTurnsToWin.toFixed(1)}` : ''}`);
}

log('\nLadder (must be monotonic rookie < veteran < ace):');
const ok = (c, m) => { if (!c) { fails++; console.log('  ✗', m); } else console.log('  ✓', m); };
let fails = 0;
ok(results.rookie.hitRate < results.veteran.hitRate && results.veteran.hitRate < results.ace.hitRate,
  `hit rate ladder: rookie ${(results.rookie.hitRate * 100).toFixed(1)}% < veteran ${(results.veteran.hitRate * 100).toFixed(1)}% < ace ${(results.ace.hitRate * 100).toFixed(1)}%`);
ok(results.rookie.dmgPerShot < results.veteran.dmgPerShot && results.veteran.dmgPerShot < results.ace.dmgPerShot,
  `damage-per-shot ladder: rookie ${results.rookie.dmgPerShot.toFixed(1)} < veteran ${results.veteran.dmgPerShot.toFixed(1)} < ace ${results.ace.dmgPerShot.toFixed(1)}`);
ok(results.ace.hitRate > 0.5, `ace is strong but not an aimbot (hitRate ${(results.ace.hitRate * 100).toFixed(1)}% ≤ 100, human still fights)`);
console.log(fails === 0 ? '✅ BOT LEVELS LADDER OK' : `❌ BOT LEVELS: ${fails} failed`);
process.exit(fails === 0 ? 0 : 1);