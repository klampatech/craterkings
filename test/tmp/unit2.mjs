import { genTerrain, findSpawns, runAction, mulberry32 } from '../../shared/sim.js';
const t = genTerrain('verdant', 999, 1);
const sp = findSpawns(t, 1, 999);
console.log('spawns', JSON.stringify(sp), 'W', t.W);
const shooter = { pid:'p1', char:'mirelle', team:'red', x:sp[0].x, y:sp[0].y, vx:0, vy:0, grounded:true, airborne:false, facing:1, alive:true, hp:760, hpMax:760, shield:0, shieldMax:0 };
const victim  = { pid:'p2', char:'marlo', team:'blue', x:sp[0].x+400, y:0, vx:0, vy:0, grounded:true, airborne:false, facing:-1, alive:true, hp:1000, hpMax:1000, shield:0, shieldMax:0 };
victim.y = (await import('../../shared/sim.js')).surfaceY(t, victim.x);
console.log('victim at', victim.x, victim.y);
const ctx = { t, players:[shooter,victim], world:{gravity:1,wind:'steady'}, wind:0, rand:mulberry32(1), events:[], craterLog:[], objects:[], nextObjId:()=>1 };
// try a bunch of angles/powers, see if any land a hit
let hits = 0;
for (let angle = 0.2; angle < 1.4; angle += 0.1) {
  for (let power = 30; power <= 100; power += 5) {
    victim.hp = 1000; victim.x = sp[0].x+400; victim.y = (await Promise.resolve(0), victim.y);
    const res = runAction(ctx, shooter, { kind:'shot', shot:'s1', angle, power });
    const dmgEv = ctx.events.filter(e => e.k==='dmg' && e.pid==='p2');
    if (dmgEv.length) { hits++; if (hits<4) console.log('HIT', angle.toFixed(2), power, JSON.stringify(dmgEv)); }
    ctx.events.length = 0;
  }
}
console.log('hits:', hits);
