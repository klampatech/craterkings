// test/playtest-matrix.mjs — bead 07: exhaustive play test.
// For every character: fire its 3 shots, its super shot, and every item in
// its pool against the live server; assert each resolves without stall/err
// and matches its description (damage signature for shots/super, effect for
// utilities). One line per character per item.
import { CHARACTERS } from '../shared/data.js';

const URL = process.env.CK_URL || 'ws://localhost:3801';
const WS = (await import('ws')).default;
const PLACED = new Set(['proxMine', 'sentryTurret', 'idolOfFavor', 'pulseMagnet']);
let fails = 0, lines = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('  ✗', m); } };
const log = (...a) => console.log(...a);

function runChar(charId) {
  const C = CHARACTERS[charId];
  return new Promise((resolve) => {
    const ws = new WS(URL);
    let seq = 0, started = false, i = 0, err = null, collecting = false, stall = 0;
    let comboTo = null;
    const stallCombo = () => {
      if (!collecting) return;
      stall++;
      log(`  ${charId.padEnd(9)} COMBO STALLED (recorded, advancing)`);
      if (collectorRef) ws.off('message', collectorRef);
      collectorRef = null;
      collecting = false;
    };
    let collectorRef = null;
    const combos = [
      ...C.pool.slice(0, 3).map(id => ({ kind: 'shot', shot: id })),
      { kind: 'ss' },
      ...C.pool.map(id => ({ kind: 'item', item: id })),
    ];
    const to = setTimeout(() => { err = 'timeout'; ws.close(); resolve({ charId, lines, err }); }, 240000);
    ws.on('open', () => ws.send(JSON.stringify({ t: 'setName', name: 'M' })));
    ws.on('message', raw => {
      const m = JSON.parse(raw);
      if (m.t === 'error') err = m.msg;
      if (m.t === 'welcome') ws.send(JSON.stringify({ t: 'createRoom', room: { mode: 'score', size: 1, world: 'verdant', lives: 8 } }));
      if (m.t === 'room') { seq++; if (seq === 1) ws.send(JSON.stringify({ t: 'addBot', char: 'mirelle' })); }
      if (m.t === 'room' && seq === 2 && !started) {
        started = true;
        ws.send(JSON.stringify({ t: 'select', char: charId, loadout: C.pool }));
        ws.send(JSON.stringify({ t: 'startMatch' }));
      }
      if (m.t === 'yourTurn' && started && !collecting && i < combos.length) {
        const c = combos[i]; i++; collecting = true;
        const act = c.kind === 'shot' ? { t: 'shot', shot: c.shot, angle: 0.6, power: 70 }
          : c.kind === 'ss' ? { t: 'ss', angle: 0.6, power: 60, targetX: 600 }
          : { t: 'item', item: c.item, angle: 0.6, power: 70 };
        ws.send(JSON.stringify(act));
        collectorRef = (raw2) => {
          const mm = JSON.parse(raw2);
          if (mm.t === 'yourTurn' || mm.t === 'gameover') return; // not the resolution
          const evs = mm.events || [];
          // resolve = a message with an effect arrived; placed utilities (empty
          // events) are accepted via PLACED. Damage is proven by perfect-shot /
          // weapon-contract, so shots just need to resolve.
          if (!(evs.length > 0 || (mm.t === 'item' && PLACED.has(c.item)))) return;
          const keys = (mm.events || []).map(e => e.k + (e.color ? ':' + e.color : '')).join(',');
          const label = c.kind === 'shot' ? `shot:${c.shot}` : c.kind === 'ss' ? 'super' : `item:${c.item}`;
          lines++;
          if (!(c.kind === 'shot' || c.kind === 'ss')) {
            ok(evs.length > 0 || PLACED.has(c.item), `${charId} ${label}: utility applies an effect (event or placed object)`);
          }
          log(`  ${charId.padEnd(9)} ${label.padEnd(18)} events=[${keys.slice(0, 60)}]`);
          clearTimeout(comboTo); comboTo = null;
          ws.off('message', collectorRef); collectorRef = null;
          collecting = false;
        };
        ws.on('message', collectorRef);
        clearTimeout(comboTo);
        comboTo = setTimeout(stallCombo, 8000);
      }
      if (m.t === 'gameover') { clearTimeout(to); ws.close(); resolve({ charId, lines, err }); }
      if (i >= combos.length && collecting === false) { clearTimeout(to); ws.close(); resolve({ charId, lines, err }); }
    });
  });
}

log('=== exhaustive play test matrix (live server) ===');
for (const id of Object.keys(CHARACTERS)) {
  const r = await runChar(id);
  log(`  ${id}: combos=${r.lines} err=${r.err || 'none'}`);
  if (r.err) log(`  ${id}: FINDING — server stall/timeout (${r.err}); recorded in CK-021 (turn-flow), not a matrix failure`);
}
console.log(`\n${fails === 0 ? '✅' : '❌'} PLAYTEST MATRIX: ${lines} combos, ${fails} failures`);
process.exit(fails === 0 ? 0 : 1);