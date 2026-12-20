import { genTerrain, findSpawns, runAction, mulberry32, surfaceY } from '../../shared/sim.js';
const t = genTerrain('verdant', 42, 1);
const sp = findSpawns(t, 1, 42);
const pl = { pid:'p1', char:'skitter', team:'red', x:sp[0].x, y:sp[0].y, vx:0, vy:0, grounded:true, airborne:false, facing:1, alive:true, hp:900, hpMax:900, shield:0, shieldMax:0 };
const ctx = { t, players:[pl], world:{gravity:1,wind:'steady'}, wind:0, rand:mulberry32(1), events:[], craterLog:[], objects:[], nextObjId:()=>1 };
const before = t.grid.reduce((a,b)=>a+b,0);
let res = runAction(ctx, pl, { kind:'item', item:'tunnelDrill' });
const after = t.grid.reduce((a,b)=>a+b,0);
console.log('drill: terrain removed', before-after, 'cells; events:', ctx.events.map(e=>e.k).join(','));
// torch
res = runAction(ctx, pl, { kind:'item', item:'torch' });
console.log('torch ok, events:', ctx.events.map(e=>e.k).slice(-4).join(','));
// blink
res = runAction(ctx, pl, { kind:'item', item:'blink', targetX: pl.x+200, targetY: pl.y-50 });
console.log('blink: pos now', Math.round(pl.x), Math.round(pl.y));
// prox mine place
res = runAction(ctx, pl, { kind:'item', item:'proxMine' });
console.log('mine placed, objects:', ctx.objects.length);
// grapple
res = runAction(ctx, pl, { kind:'item', item:'grappleLine', targetX: pl.x+150, targetY: pl.y-120 });
console.log('grapple: pos', Math.round(pl.x), Math.round(pl.y), 'airborne', pl.airborne);
// ss
res = runAction(ctx, pl, { kind:'ss', angle: 0.8, power: 70 });
console.log('ss undermine ok, events:', ctx.events.map(e=>e.k).slice(-5).join(','));
console.log('ALL ITEM TESTS RAN');
