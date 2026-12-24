// test/audio-layer.mjs — bead 06: the procedural audio event layer exists and
// is wired; fails if the layer is removed (import error / missing hooks).
import { readFileSync } from 'fs';
const mod = await import('../client/js/audio.js');
const a = mod.audio;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('  ✗', m); } else console.log('  ✓', m); };
for (const fn of ['unlock', 'fire', 'impact', 'boom', 'turn', 'death', 'crate']) {
  ok(typeof a[fn] === 'function', `audio.${fn} exists`);
  try { a[fn](); ok(true, `audio.${fn}() does not throw without a WebAudio context`); }
  catch (e) { ok(false, `audio.${fn}() threw: ${e.message}`); }
}
const game = readFileSync(new URL('../client/js/game.js', import.meta.url), 'utf8');
for (const hook of ['audio.turn()', 'audio.fire()', 'audio.boom()', 'audio.death()', 'audio.crate()', 'audio.unlock()']) {
  ok(game.includes(hook), `game.js wires ${hook}`);
}
ok(game.includes("from './audio.js'"), 'game.js imports the audio layer');
console.log(fails === 0 ? '✅ AUDIO LAYER OK' : `❌ ${fails} failed`);
process.exit(fails === 0 ? 0 : 1);
