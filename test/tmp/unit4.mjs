import { genTerrain, findSpawns, previewTrajectory, surfaceY, solidAt } from '../../shared/sim.js';
const t = genTerrain('verdant', 999, 1);
const sp = findSpawns(t, 1, 999);
console.log('spawn', sp[0]);
const ox = sp[0].x + 26, oy = sp[0].y - 34;
console.log('origin', ox, oy, 'solid?', solidAt(t, ox, oy));
for (let p of [30, 60, 90, 100]) {
  const pts = previewTrajectory(t, 0, {gravity:1}, ox, oy, -0.12, p);
  console.log('power', p, 'pts', pts.length, pts.slice(0,4), 'last', pts.slice(-2));
}
// what's the terrain profile near spawn?
for (let x = sp[0].x; x < sp[0].x + 500; x += 50) console.log(x, 'surface', surfaceY(t, x));
