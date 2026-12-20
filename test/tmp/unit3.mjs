import { genTerrain, findSpawns, runAction, mulberry32, previewTrajectory, surfaceY } from '../../shared/sim.js';
const t = genTerrain('verdant', 999, 1);
const sp = findSpawns(t, 1, 999);
const shooter = { pid:'p1', char:'marlo', team:'red', x:sp[0].x, y:sp[0].y, vx:0, vy:0, grounded:true, airborne:false, facing:1, alive:true, hp:1000, hpMax:1000, shield:0, shieldMax:0 };
const victim  = { pid:'p2', char:'mirelle', team:'blue', x:sp[0].x+420, y:0, vx:0, vy:0, grounded:true, airborne:false, facing:-1, alive:true, hp:1000, hpMax:1000, shield:0, shieldMax:0 };
victim.y = surfaceY(t, victim.x);
const world = { gravity: 1, wind: 'steady' };
const wind = 0;
const ctx = { t, players:[shooter,victim], world, wind, rand:mulberry32(1), events:[], craterLog:[], objects:[], nextObjId:()=>1 };
const ox = shooter.x + 26, oy = shooter.y - 34;
const aimAngle = Math.max(0.12, Math.min(1.45, Math.atan2(Math.max(25, oy - (victim.y - 20)), Math.abs(victim.x - ox))));
let best = 60, bd = 1e9;
for (let p = 30; p <= 100; p += 4) {
  const pts = previewTrajectory(t, wind, world, ox, oy, -aimAngle, p); // world angle, up = negative
  let d = 1e9;
  for (let i = 0; i < pts.length; i += 2) {
    const dd = Math.hypot(pts[i] - victim.x, pts[i+1] - (victim.y - 20));
    if (dd < d) d = dd;
  }
  if (d < bd) { bd = d; best = p; }
}
console.log('aimAngle', aimAngle.toFixed(3), 'bestPower', best, 'minDist', bd.toFixed(1));
const res = runAction(ctx, shooter, { kind:'shot', shot:'s1', angle:aimAngle, power:best });
console.log('events:', ctx.events.filter(e=>['dmg','boom'].includes(e.k)).map(e=>e.k+(e.k==='dmg'?':'+e.amount:'')).join(','));
console.log('victim hp', victim.hp);
