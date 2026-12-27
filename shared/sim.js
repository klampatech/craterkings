// Crater Kings — shared deterministic simulation.
// Server is authoritative; client uses terrain gen + trajectory preview from this module.
import { CHARACTERS, ITEMS, SHOTS, WEAPONS, WORLDS, WIND_PROFILES, MAP_SIZES, CELL } from './data.js';

export const GRAV = 300;            // px/s^2 base gravity
export const WIND_ACCEL = 2.7;      // px/s^2 per FORCE unit — bead 15: the original's
                                   // 0-25 integer force scale. 25 x 2.7 = 67.5 == the
                                   // old 9 x 7.5, so the maximum push is unchanged.
// Bead 15 (sections 5.5/6): wind is a VECTOR. 0 deg blows right, 90 deg blows
// straight up on screen (y is down, so the vertical component is subtracted from
// the launch and ADDED to gravity as a lift). A bare number is still accepted —
// it is a horizontal wind of that force — so every existing call site and test
// keeps working while the server sends { force, angle }.
export function windVec(wind) {
  if (!wind) return { ax: 0, ay: 0 };
  if (typeof wind === 'number') return { ax: wind * WIND_ACCEL, ay: 0 };
  const m = (wind.force || 0) * WIND_ACCEL;
  const a = (wind.angle || 0) * Math.PI / 180;
  return { ax: m * Math.cos(a), ay: -m * Math.sin(a) };
}
export const POWER_MIN = 140, POWER_MAX = 920;
export const DT = 1 / 60;
export const MAX_STEPS = 1200;      // 20s cap
// The razor super shot's blast radius is capped: it grows mid-flight, but a
// radius that grows without bound turns the terrain carve into an effectively
// infinite loop and hangs the server.
export const RAZOR_MAX_RADIUS = 480;
// Hard ceiling on a single terrain carve, in cells (CELL = 4px → 320px).
export const MAX_CARVE_CELLS = 80;

// ---------------------------------------------------------------- RNG
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// ---------------------------------------------------------------- TERRAIN
export function genTerrain(worldId, seed, teamSize) {
  const [W, H] = MAP_SIZES[teamSize] || MAP_SIZES[1];
  const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL);
  const grid = new Uint8Array(cols * rows); // 1 = solid
  const w = WORLDS[worldId] || WORLDS.verdant;
  const rnd = mulberry32(seed);

  // layered noise heightmap (deterministic)
  const oct = [];
  for (let i = 0; i < 4; i++) oct.push({ f: 0.004 * (1 << i) * (0.7 + rnd() * 0.6), p: rnd() * Math.PI * 2, a: 60 / (1 << i) });
  const base = rows * (w.voidBelow ? 0.55 : 0.58);
  const heights = [];
  for (let x = 0; x < cols; x++) {
    let h = base;
    for (const o of oct) h += Math.sin(x * o.f * CELL + o.p) * o.a / CELL;
    heights.push(h);
  }
  // plateaus (prefab ledges) — flatten random ranges
  const plateaus = 2 + Math.floor(rnd() * 3);
  for (let i = 0; i < plateaus; i++) {
    const px = Math.floor(cols * (0.15 + rnd() * 0.7)), pw = 8 + Math.floor(rnd() * 14);
    const lvl = Math.max(6, Math.floor(heights[px] + (rnd() - 0.5) * 10));
    for (let x = px; x < Math.min(cols, px + pw); x++) heights[x] = lvl;
  }
  // gentle bowl on edges so ring-outs are possible on non-void maps
  for (let x = 0; x < cols; x++) {
    const edge = Math.min(x, cols - 1 - x);
    if (edge < 10 && !w.voidBelow) heights[x] += (10 - edge) * 1.2; // side slopes
  }

  const voidRow = w.voidBelow ? Math.floor(rows * w.voidBelow) : rows;
  for (let x = 0; x < cols; x++) {
    const top = Math.max(2, Math.min(rows - 3, Math.floor(heights[x])));
    for (let y = top; y < rows; y++) {
      if (y >= voidRow) continue;
      grid[y * cols + x] = 1;
    }
    if (!w.voidBelow) grid[(rows - 1) * cols + x] = 1, grid[(rows - 2) * cols + x] = 1; // bedrock
  }

  // floating debris platforms for space
  if (w.stars) {
    const n = 3 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const px = 4 + Math.floor(rnd() * (cols - 16)), py = 3 + Math.floor(rnd() * (rows * 0.4)), pw = 6 + Math.floor(rnd() * 8);
      for (let x = px; x < px + pw && x < cols; x++) grid[py * cols + x] = 2; // 2 = floating (no bedrock gen)
    }
  }
  // metro: hard bedrock
  if (w.city) { for (let x = 0; x < cols; x++) { grid[(rows - 1) * cols + x] = 3; grid[(rows - 2) * cols + x] = 3; grid[(rows - 3) * cols + x] = 3; } }
  // foundry girders: horizontal indestructible bands
  const girders = [];
  if (w.girders) {
    for (let i = 0; i < 2; i++) {
      const gy = Math.floor(rows * (0.3 + i * 0.25));
      const gx = 4 + Math.floor(rnd() * (cols * 0.5)), gw = cols * 0.3 + Math.floor(rnd() * cols * 0.2);
      for (let x = gx; x < gx + gw && x < cols; x++) { grid[gy * cols + x] = 3; girders.push({ x: x * CELL, y: gy * CELL }); }
    }
  }
  return { W, H, cols, rows, grid, heights, girders, world: w };
}

export function solidAt(t, px, py) {
  if (px < 0 || py < 0 || px >= t.W || py >= t.H) return false;
  return t.grid[Math.floor(py / CELL) * t.cols + Math.floor(px / CELL)] > 0;
}
export function solidCell(t, cx, cy) {
  if (cx < 0 || cy < 0 || cx >= t.cols || cy >= t.rows) return false;
  return t.grid[cy * t.cols + cx] > 0;
}
function setCell(t, cx, cy, v) {
  if (cx < 0 || cy < 0 || cx >= t.cols || cy >= t.rows) return;
  t.grid[cy * t.cols + cx] = v;
}
// carve a circle; returns affected cell list; hard cells (3) resist unless force
export function carveCircle(t, px, py, r, opts = {}) {
  const { force = false, ellipse = 0 } = opts;
  const cx = Math.floor(px / CELL), cy = Math.floor(py / CELL);
  // The carve is a nested cell loop over the radius, so a radius that is huge
  // or non-finite turns into an effectively infinite loop and hangs the
  // server. Clamp it: no blast is allowed to be bigger than the world anyway.
  const cr = Math.max(0, Math.min(Math.ceil(r / CELL), MAX_CARVE_CELLS));
  const ops = [];
  for (let y = cy - cr; y <= cy + cr; y++) {
    for (let x = cx - cr; x <= cx + cr; x++) {
      if (!solidCell(t, x, y)) continue;
      const dx = (x - cx), dy = (y - cy) * (1 + ellipse);
      if (dx * dx + dy * dy <= cr * cr) {
        if (t.grid[y * t.cols + x] === 3 && !force) continue;
        setCell(t, x, y, 0);
        ops.push({ x: x * CELL, y: y * CELL });
      }
    }
  }
  return ops;
}
export function carveRect(t, x0, y0, x1, y1) {
  const ops = [];
  for (let y = Math.floor(y0 / CELL); y <= Math.floor(y1 / CELL); y++)
    for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++) {
      if (solidCell(t, x, y)) { t.grid[y * t.cols + x] = 0; ops.push({ x: x * CELL, y: y * CELL }); }
    }
  return ops;
}
export function fillRect(t, x0, y0, x1, y1) {
  for (let y = Math.floor(y0 / CELL); y <= Math.floor(y1 / CELL); y++)
    for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++)
      if (x >= 0 && y >= 0 && x < t.cols && y < t.rows) t.grid[y * t.cols + x] = 1;
}
// Bead 13 — terrain slope at the muzzle: uphill-positive rad over one cell.
export function slopeRad(t, px, facing) {
  const y1 = surfaceY(t, px);
  const y2 = surfaceY(t, px + CELL * (facing === -1 ? -1 : 1));
  return Math.atan((y1 - y2) / CELL);
}
export function surfaceY(t, px) {
  const cx = Math.floor(px / CELL);
  for (let y = 0; y < t.rows; y++) if (solidCell(t, cx, y)) return y * CELL;
  return t.H + 40;
}

// find safe spawn points on both sides (pure: does not mutate terrain)
export function findSpawns(t, teamSize, seed = 12345) {
  const spawns = [];
  const perSide = Math.ceil(teamSize / 2);
  const rnd = mulberry32(seed);
  const tryX = (x0, x1) => {
    for (let i = 0; i < 24; i++) {
      const x = Math.floor(x0 + (x1 - x0) * (0.15 + 0.7 * (i / 24)) + (rnd() - 0.5) * 30);
      const y = surfaceY(t, x);
      if (y < t.H * 0.9 && y < t.H - 80) return { x, y };
    }
    return { x: (x0 + x1) / 2, y: surfaceY(t, (x0 + x1) / 2) };
  };
  for (let i = 0; i < perSide; i++) spawns.push(tryX(t.W * 0.04, t.W * 0.22));
  for (let i = 0; i < perSide; i++) spawns.push(tryX(t.W * 0.78, t.W * 0.96));
  return spawns;
}

// ---------------------------------------------------------------- PHYSICS HELPERS
export function windAccel(wind, world) {
  if (wind === undefined) return 0;
  return wind * WIND_ACCEL;
}
export function powerToSpeed(power, forceMax = 45) {
  const P = Math.max(1, Math.min(forceMax * 10, Math.round((Math.max(0, Math.min(100, power)) / 100) * forceMax * 10)));
  const maxSpeed = POWER_MAX * forceMax / 45;
  return POWER_MIN + (maxSpeed - POWER_MIN) * P / (forceMax * 10);
}
// Bead 12 — layer 1: per-mobile, per-shot legal angle (deg above horizontal).
export function clampAimDeg(ch, shot, deg) { const b = ch && ch.aim ? ch.aim[shot] : null; if (!b) return deg; return Math.max(b[0], Math.min(b[1], deg)); }
export const D2R = (d) => d * Math.PI / 180;
// Bead 12 — layer 2: true-angle band = inner 60% of the legal range, centred.
// Inside → full damage, outside → 60% (design choice, doc §9.3: not binary-proven).
export function bandMult(ch, shot, deg) { const b = ch && ch.aim ? ch.aim[shot] : null; if (!b) return 1; const lo = b[0] + 0.2 * (b[1] - b[0]), hi = b[1] - 0.2 * (b[1] - b[0]); return (deg >= lo && deg <= hi) ? 1 : 0.6; }
// Bead 00g — the power bar is a damage dial: p = native power / (10 * forceMax)
// (which equals action.power/100), dmgMult = 0.25 + 0.75*p^2. Full power x1.00,
// half x0.44, quarter x0.30. Stacks with the true-angle band.
export function dmgMult(power) { const p = Math.max(0, Math.min(1, (power ?? 0) / 100)); return 0.25 + 0.75 * p * p; }

// ray march a point; returns true if it hit terrain
function stepProj(p, t, wind, grav, dt) {
  // Bead 15: the wind acts on BOTH axes — a vertical wind really lifts the shot.
  const w = windVec(wind);
  p.vx += w.ax * dt;
  p.vy += (grav + w.ay) * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

// ---------------------------------------------------------------- DAMAGE
export function armorMult(armorClass, dmgType, opts = {}) {
  let m = 1;
  if (armorClass === 'Mech') {
    if (dmgType === 'electric') m *= 1.25;
    if (dmgType === 'explosive') m *= 0.9;
  }
  if (opts.frostStacks) m *= 1 + 0.05 * Math.min(5, opts.frostStacks);
  return m;
}
// applies damage through shield; returns {hpLost, shieldLost}
export function applyDamageChar(p, amount, dmgType, opts = {}) {
  const ch = CHARACTERS[p.char];
  
  // Apply base damage multiplier from armor class and frost stacks
  let amt = amount * armorMult(ch.armor, dmgType, { frostStacks: p.frost || 0 });
  
  let hpLost = 0, shieldLost = 0;
  
  if (ch.armor === 'Shield' && p.shield > 0) {
    // For Shield armor, arcane damage gets a special multiplier against the shield
    const arcaneMultiplier = dmgType === 'arcane' ? (opts.isSS ? 2 : 1.5) : 1;
    
    // The multiplier increases the damage the shield must absorb
    const effectiveShieldDmg = amt * arcaneMultiplier;
    
    // The shield absorbs damage up to its capacity
    const actualShieldDmg = Math.min(p.shield, effectiveShieldDmg);
    shieldLost = actualShieldDmg;
    p.shield -= actualShieldDmg;
    
    // Reduce the remaining damage by what the shield actually absorbed
    // But don't let it go negative
    amt = Math.max(0, amt - actualShieldDmg);
  }
  
  // Voltaire capacitor: electric restores shield
  if (dmgType === 'electric' && p.shieldMax > 0 && !p.shieldRegen && amt > 0) {
    p.shield = Math.min(p.shieldMax, p.shield + shieldLost + amt * 0.3);
  }
  
  hpLost = Math.min(p.hp, amt);
  p.hp -= hpLost;
  
  // Return total damage actually dealt (shield + HP)
  return { hpLost, shieldLost, total: hpLost + shieldLost };
}

// ---------------------------------------------------------------- SHOT SIMULATION
// ctx: { t: terrain, players: [{pid,char,x,y,hp,vx,vy,grounded,...}], wind, world,
//        rand, events, objects, craterLog }
// Executes one action fully, mutating players/terrain, filling events.

function emit(ctx, ev) { ctx.events.push(ev); }

function explode(ctx, x, y, o) {
  // o: {dmg, type, radius, kb, force, isSS, srcPid, noTerrain}
  const { t, players, events, craterLog } = ctx;
  const r = o.radius || 60;
  // Bead 16 (§5.5): weather applies to EVERY projectile fired on its turn —
  // Thunder gives it the electric property (so armorMult() and Voltaire's
  // Capacitor see it), and a Force beam amplifies a shot passing through it.
  // Both are multipliers ON TOP of armorMult(), never a replacement for it.
  const w = ctx.weather || null;
  const type = (w && w.id === 'thunder') ? 'electric' : (o.type || 'explosive');
  const beam = (w && w.id === 'force' && x >= w.x && x <= w.x + w.w) ? w.mult : 1;
  // Bead 13z (CK-031): the ledge test must read the ground the shot LANDED on.
  // It used to be evaluated after carveCircle, so the boom's own column was
  // always a step (>40 px) — Polarity was permanently on for EVERY boom, and
  // the test could not tell a ledge shot from a flat-ground one.
  const edge = Math.abs(surfaceY(t, x + 120) - surfaceY(t, x)) > 40 || Math.abs(surfaceY(t, x - 120) - surfaceY(t, x)) > 40;
  if (!o.noTerrain) {
    const ops = carveCircle(t, x, y, r * 0.62, { force: o.penetrate || type === 'impact', ellipse: o.column ? 1.2 : 0 });
    for (const c of ops) craterLog.push(c);
    if (ops.length) events.push({ k: 'terr', ops, x, y, r });
  }
  // Bead 00g — the boom event carries the damage actually dealt so the
  // client can scale shake and VFX tier with it (was: radius only).
  let maxDmg = 0;
  for (const p of players) {
    if (!p.alive) continue;
    if (o.srcPid === p.pid && !o.selfHurt) continue;
    const dx = (p.x) - x, dy = (p.y - 24) - y;
    const d = Math.hypot(dx, dy);
    if (d > r) continue;
    const falloff = 1 - 0.7 * (d / r);
    let dmg = (o.dmg || 0) * falloff;
    if (o.outerHeavy) dmg *= d > r * 0.6 ? 1.3 : 0.7;
    if (dmg > 0.5) {
      const res = applyDamageChar(p, dmg * beam, type, { isSS: o.isSS });
      if (res.total > 0) {
        maxDmg = Math.max(maxDmg, res.total);
        events.push({ k: 'dmg', pid: p.pid, amount: Math.round(res.total), shield: res.shieldLost > 0 });
        if (o.frost) { p.frost = (p.frost || 0) + o.frost; events.push({ k: 'status', pid: p.pid, status: 'frost', v: p.frost }); }
        if (o.burn) p.burn = Math.max(p.burn || 0, 2);
        if (o.poison) p.poison = Math.max(p.poison || 0, 4);
      }
      // knockback
      let kb = (o.kb !== undefined ? o.kb : dmg * 2.2) * falloff;
      // Juno · Polarity: shots landing within 120 px of a ledge edge deal +20% knockback.
      const shooter = players.find(q => q.pid === o.srcPid);
      if (shooter && shooter.char === 'juno' && edge) kb *= 1.2;
      const ch = CHARACTERS[p.char];
      if (ch.knockbackResist && kb < ch.knockbackResist) kb = 0;
      if (kb > 5) {
        const ang = Math.atan2(dy + 14, dx);
        p.vx += Math.cos(ang) * kb * 1.6;
        p.vy += Math.sin(ang) * kb * 1.6 - kb * 0.8;
        p.grounded = false;
        events.push({ k: 'kb', pid: p.pid, vx: p.vx, vy: p.vy });
      }
    }
  }
  events.push({ k: 'boom', x, y, r, type, amount: Math.round(maxDmg) });
}

function checkDeaths(ctx) {
  const { t, players, events } = ctx;
  for (const p of players) {
    if (!p.alive) continue;
    let died = null;
    if (p.hp <= 0) died = 'hp';
    else if (p.y > t.H + 60 || p.x < -80 || p.x > t.W + 80) died = 'ringout';
    else {
      const w = ctx.world;
      if (w.lava) { // lava pockets fill low areas near bottom
        const sy = surfaceY(t, p.x);
        if (p.y > t.H * 0.97) died = 'lava';
      }
      if (w.voidBelow && p.y > t.H * (w.voidBelow + 0.02)) died = 'void';
    }
    if (died) { p.alive = false; p.deathCause = died; events.push({ k: 'die', pid: p.pid, cause: died }); }
  }
}

// integrate free-flying players (knockback flight, walking falls)
// Bead 00a: after any terrain change, a standing player whose ground no
// longer exists must start falling. Called by the server before each tick /
// action settle so the fall is resolved on the next integration step.
export function applySupport(ctx) {
  const { t, players } = ctx;
  for (const p of players) {
    if (!p.alive || p.airborne) continue;
    if (!solidAt(t, p.x, p.y + 2)) { p.airborne = true; p.grounded = false; p.vx = 0; }
  }
}

// integrate free-flying players (knockback flight, walking falls)
function integratePlayers(ctx, dt, steps) {
  const { t, players, events } = ctx;
  for (const p of players) {
    if (!p.alive || !p.airborne) continue;
    p.vy += ((CHARACTERS[p.char] && CHARACTERS[p.char].gravity ? CHARACTERS[p.char].gravity : GRAV) * ctx.world.gravity) * dt;
    if (p.glide) { p.vy = Math.min(p.vy, 90); }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    // terrain collision: land when solid just below feet
    if (p.vy >= 0 && (solidAt(t, p.x, p.y + 2) || solidAt(t, p.x - 6, p.y + 2) || solidAt(t, p.x + 6, p.y + 2)) && p.y + 2 > 4) {
      const sy = surfaceY(t, p.x);
      if (p.y >= sy - 4) {
        const fallV = p.vy;
        p.y = sy; p.vx = 0; p.vy = 0; p.airborne = false; p.grounded = true;
        if (fallV > 380) {
          let fd = (fallV - 380) * 0.28;
          if (p.glide) fd *= 0.2;
          if (fd > 3) {
            applyDamageChar(p, fd, 'impact', {});
            events.push({ k: 'dmg', pid: p.pid, amount: Math.round(fd) });
          }
        }
        events.push({ k: 'land', pid: p.pid, x: p.x, y: p.y });
      }
    }
    // plank collision (simple): land on planks
    for (const o of ctx.objects) {
      if (o.kind !== 'plank') continue;
      if (p.x > o.x - 4 && p.x < o.x + o.w + 4 && p.vy > 0 && p.y + 2 >= o.y && p.y + 2 <= o.y + 14) {
        const fallV = p.vy; p.y = o.y; p.vx = 0; p.vy = 0; p.airborne = false; p.grounded = true;
        if (fallV > 380 && !p.glide) { const fd = (fallV - 380) * 0.28; applyDamageChar(p, fd, 'impact', {}); events.push({ k: 'dmg', pid: p.pid, amount: Math.round(fd) }); }
        events.push({ k: 'land', pid: p.pid, x: p.x, y: p.y });
      }
    }
  }
}

// march projectiles; on terrain hit → callback impact(x,y,proj)
function flyProjectiles(ctx, projs, wind, dt, steps) {
  const { t, players, events } = ctx;
  const grav = GRAV * ctx.world.gravity * (ctx.world.wind === 'updraft' ? 0.9 : 1);
  let alive = projs.length > 0;
  for (let s = 0; s < steps && alive; s++) {
    alive = false;
    for (const p of projs) {
      if (p.done) continue;
      p.age += dt;
      // homing
      if (p.homing && p.target && p.age < 4) {
        const dx = p.target.x - p.x, dy = p.target.y - p.y, d = Math.hypot(dx, dy);
        if (d > 24) {
          const sp = Math.hypot(p.vx, p.vy) || 300;
          p.vx += (dx / d * sp - p.vx) * 0.08;
          p.vy += (dy / d * sp - p.vy) * 0.08;
        }
      }
      // The razor grows its blast radius mid-flight, but it must stay BOUNDED.
      // It used to double every single simulation step after age > 4 — by the
      // time the projectile flew its full 1200-step budget the radius had
      // reached ~1e25, and the carve that follows is a nested cell loop over
      // that radius. The server pinned its event loop at 100% CPU and could not
      // even answer a signal: the whole match hung (see test/razor-blast.mjs).
      if (p.razor && p.age > 4) p.boomR = Math.min((p.boomR || p.radius) * 2, RAZOR_MAX_RADIUS);
      stepProj(p, t, wind, p.g != null ? p.g : grav, dt);
      p.frames.push(p.x, p.y);
      // split
      if (p.splitAt && p.age >= p.splitAt && !p.split) {
        p.split = true; p.done = true;
        for (let i = 0; i < p.splits; i++) {
          const ang = Math.atan2(p.vy, p.vx) + (i - (p.splits - 1) / 2) * 0.28;
          const sp = Math.hypot(p.vx, p.vy) * 0.85;
          projs.push(makeProj({ x: p.x, y: p.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, dmg: p.dmg, type: p.type, radius: p.radius, boomR: p.boomR || p.radius, srcPid: p.srcPid, frost: p.frost, firePatch: p.firePatch, color: p.color }));
        }
        continue;
      }
      // player proximity (mines/walkers handled separately); projectiles hit players directly
      for (const pl of players) {
        if (!pl.alive || pl.pid === p.srcPid) continue;
        if (Math.abs(pl.x - p.x) < 26 && Math.abs(pl.y - 24 - p.y) < 34) {
          p.hitPlayer = pl; p.done = true; break;
        }
      }
      if (p.done) { alive = alive || projs.some(q => !q.done); continue; }
      // out of bounds
      if (p.x < -100 || p.x > t.W + 100 || p.y > t.H + 100) { p.done = true; p.oob = true; continue; }
      // terrain
      if (solidAt(t, p.x, p.y)) {
        if (p.bounce && p.bounces < 2 && Math.hypot(p.vx, p.vy) > 140) {
          // reflect roughly
          p.bounces++;
          if (solidAt(t, p.x, p.y - 8)) p.vy = -Math.abs(p.vy) * 0.5;
          else p.vx = -p.vx * 0.5;
          p.y -= 4;
        } else {
          p.done = true; p.impact = true;
        }
        continue;
      }
      alive = true;
    }
  }
  // resolve impacts
  for (const p of projs) {
    if (p.frames && p.frames.length > 4) events.push({ k: 'trail', frames: p.frames, color: p.color || '#FFB347', size: p.boomR ? Math.min(10, (p.boomR || 40) / 8) : 4 });
    if (p.done && (p.impact || p.hitPlayer || p.fuseTimer !== undefined)) {
      // CK-005: Thor Charge — each Thor Lance (basic shot) hit permanently empowers
      // Arachne's beam. Per-player charge, capped; no write to the shared CHARACTERS const.
      if (p.hitPlayer) {
        const shooter = players.find(q => q.pid === p.srcPid);
        if (shooter && shooter.char === 'arachne') shooter.thorCharge = Math.min((shooter.thorCharge || 0) + 1, 5);
      }
      const x = p.hitPlayer ? p.hitPlayer.x : p.x;
      const y = p.hitPlayer ? p.hitPlayer.y - 20 : p.y;
      events.push({ k: 'impact', x, y, color: p.color });
      if (p.firePatch) { explode(ctx, x, y, { dmg: p.dmg * 0.4, type: 'fire', radius: p.radius * 0.7, kb: p.dmg * 1.2 }); }
      explode(ctx, x, y, {
        dmg: p.hitPlayer ? p.dmg : p.dmg, type: p.type, radius: p.boomR || p.radius,
        kb: (p.kb || p.dmg * 2.4), srcPid: p.srcPid, isSS: p.isSS,
        frost: p.frost ? 1 : 0, burn: p.firePatch ? 1 : 0, outerHeavy: p.outerHeavy,
        penetrate: p.penetrate, column: p.column, noTerrain: p.noTerrain,
      });
      if (p.chain) { // stampede: delayed chain explosions
        for (let i = 0; i < 2; i++) {
          explode(ctx, x + (i ? 60 : -60), y - 10, { dmg: i ? 50 : 70, type: 'explosive', radius: 70, kb: 200 });
        }
      }
      // Timber · Wide Spread: shots fired at range over 600 px split into 2
      // extra fragments on impact.
      const shooter = players.find(q => q.pid === p.srcPid);
      if (shooter && shooter.char === 'timber' && Math.hypot(x - shooter.x, y - shooter.y) > 600) {
        for (const off of [-30, 30]) {
          explode(ctx, x + off, y, { dmg: p.dmg * 0.35, type: p.type, radius: p.radius * 0.6, kb: p.dmg * 0.8, srcPid: p.srcPid });
        }
      }
    }
  }
  return projs;
}

export function makeProj(o) {
  return Object.assign({ x: 0, y: 0, vx: 0, vy: 0, done: false, bounces: 0, frames: [], age: 0 }, o);
}

// trajectory preview for client aiming (no collisions with players/objects)
export function previewTrajectory(t, wind, world, x, y, aim, power, opts = {}) {
  const facing = opts.facing === -1 ? -1 : 1;
  const slope = opts.ch ? slopeRad(t, x, facing) : 0;
  // Bead 12/13: the preview must apply the SAME per-char clamp as runAction,
  // or the marker lies on every character whose legal max is below the aim.
  const deg = opts.ch && opts.shot ? clampAimDeg(opts.ch, opts.shot, aim * 180 / Math.PI) : aim * 180 / Math.PI;
  const wa = facing === 1 ? -(deg * Math.PI / 180 + slope) : Math.PI + (deg * Math.PI / 180 + slope);
  const grav = (opts.ch && opts.ch.gravity ? opts.ch.gravity : GRAV) * world.gravity * (world.wind === 'updraft' ? 0.9 : 1);
  const sp = powerToSpeed(power, opts.forceMax);
  let vx = Math.cos(wa) * sp, vy = Math.sin(wa) * sp;
  const pts = [];
  let px = x, py = y;
  const dt = DT;
  for (let i = 0; i < 400; i++) {
    const wv = windVec(wind);
    vx += wv.ax * dt; vy += (grav + wv.ay) * dt;
    px += vx * dt; py += vy * dt;
    if (i % 2 === 0) pts.push(px, py);
    if (solidAt(t, px, py) || px < -50 || px > t.W + 50 || py > t.H + 50) {
      // Bead 13: record the EXACT impact point — the server's stepProj uses the
      // same DT integrator, so this is where the real shot lands.
      if (pts[pts.length - 2] !== px || pts[pts.length - 1] !== py) pts.push(px, py);
      break;
    }
  }
  return pts;
}

// ---------------------------------------------------------------- ACTIONS
// runAction(ctx, player, action) — action: {kind:'move'|'shot'|'ss'|'item', ...}
// returns { delay, timeSpent }

export function runAction(ctx, pl, action) {
  const ch = CHARACTERS[pl.char];
  const { t, events, players } = ctx;
  const wind = ctx.wind;
  let delay = 0;

  if (action.kind === 'move') {
    const dir = action.dir; // -1 left, +1 right
    const steps = Math.min(action.steps || 1, ch.stamina);
    const dist = 16;
    for (let i = 0; i < steps; i++) {
      const nx = pl.x + dir * dist;
      if (nx < 8 || nx > t.W - 8) break;
      // wall check: solid column 2+ cells above current ground
      const curY = pl.y;
      if (solidAt(t, nx + dir * 8, curY - 10) && solidAt(t, nx + dir * 8, curY - 22)) break;
      pl.x = nx;
      // step down / up small ledges
      const sy = surfaceY(t, pl.x);
      if (sy < curY && curY - sy < 20) pl.y = sy; // step up
      else if (sy > curY + 4) { pl.y = curY; pl.airborne = true; pl.grounded = false; } // walk off ledge → fall
      else pl.y = sy;
    }
    events.push({ k: 'move', pid: pl.pid, x: pl.x, y: pl.y });
    // Bead 14 (§4.5, [BINARY]): movement has NO per-step delay term. You move
    // AND fire inside one turn; the only channels are stamina and the
    // time-spent term (standing around costs 10 delay/second).
    delay = ch.baseDelay;
    return { delay, timeSpent: 1 };
  }

  // all offensive actions: settle player first
  if (!pl.airborne) { pl.y = surfaceY(t, pl.x); }
  // The shot leaves the PLAYER's aim direction, not the character's constant.
  // `ch.aimDir` is a per-character constant: 10 of the 12 fighters carry +1, so
  // they fire right forever. In a 1v1 the blue-side player was then physically
  // unable to damage the red-side player — the shot launched the wrong way.
  // The server seeds `aimDir` from the player's team and the `face` action lets
  // the player change it mid-turn (see CK-006).
  const facing = pl.aimDir ?? ch.aimDir;
  const originX = pl.x + facing * 26, originY = pl.y - 34;

  const launch = (opts) => {
    const sp = powerToSpeed(opts.power ?? 60, opts.forceMax);
    // aim space: 0 = horizontal in facing dir, positive = UP. World: y down.
    const aim = opts.angle ?? 0.6;
    const slope = slopeRad(ctx.t, originX, facing);
    const wa = facing === 1 ? -(aim + slope) : Math.PI + (aim + slope);
    return makeProj(Object.assign({
      x: originX, y: originY,
      vx: Math.cos(wa) * sp, vy: Math.sin(wa) * sp,
      g: (CHARACTERS[pl.char] && CHARACTERS[pl.char].gravity ? CHARACTERS[pl.char].gravity : GRAV) * ctx.world.gravity * (ctx.world.wind === 'updraft' ? 0.9 : 1),
    }, opts));
  };

  const doShot = (spec, extra = {}) => {
    return launch(Object.assign({
      dmg: spec.dmg, type: spec.type || 'explosive', radius: spec.radius,
      srcPid: pl.pid, color: spec.color || '#FFB347', isSS: !!spec.isSS,
    }, extra));
  };

  let projs = [];
  let timeSpent = 2;

  switch (action.kind) {
    case 'shot': {
      const shotKey = action.shot || 's1';
      const spec = SHOTS[shotKey];
      if (!spec) break;
      const deg = clampAimDeg(ch, shotKey, action.angle * 180 / Math.PI);
      // Bead 00g — per-character weapon base (WEAPONS) x true-angle band x power dial.
      const w = WEAPONS[ch.id];
      const base = w ? w[shotKey] : spec.dmg;
      const mult = bandMult(ch, shotKey, deg) * dmgMult(action.power);
      action.angle = D2R(deg);
      const p = doShot({ ...spec, dmg: Math.round(base * mult) }, { power: action.power, angle: action.angle, forceMax: ch.forceMax });
      projs.push(p);
      // Bead 14: per-mobile shot cost (SHOT_COST_TABLE) instead of the shared
      // spec delay — base + shot cost are the original's four terms.
      delay = (ch.shotCost ? ch.shotCost[shotKey] : spec.delay) + ch.baseDelay;
      break;
    }
    case 'ss': {
      delay = (ch.shotCost ? ch.shotCost.ss : 600) + ch.baseDelay;
      runSS(ctx, pl, action, { launch, doShot, originX, originY });
      break;
    }
    case 'item': {
      const it = ITEMS[action.item];
      if (!it) break;
      delay = it.delay + ch.baseDelay + (ch.id === 'colonel' ? 40 : 0); // Heavy Hands
      runItem(ctx, pl, it, action, { launch, doShot, originX, originY, players, t, events });
      break;
    }
  }

  if (projs.length) {
    emit(ctx, { k: 'fire', pid: pl.pid, x: originX, y: originY, angle: action.angle, kind: action.kind });
    // simulate frames in chunks so events have timings
    flyProjectiles(ctx, projs, wind, DT, MAX_STEPS);
    // settle flying players after knockback
    for (let s = 0; s < 180; s++) { integratePlayers(ctx, DT, 1); }
    checkDeaths(ctx);
  } else {
    for (let s = 0; s < 60; s++) { integratePlayers(ctx, DT, 1); }
    checkDeaths(ctx);
  }
  return { delay, timeSpent };
}

// ---------------------------------------------------------------- SUPER SHOTS
function runSS(ctx, pl, action, K) {
  const { t, events, players, world } = ctx;
  const ch = CHARACTERS[pl.char];
  const { launch, doShot, originX, originY } = K;
  const aim = action.angle ?? 0.6;
  const power = action.power ?? 60;
  const facing = pl.aimDir ?? ch.aimDir;
  const wa = facing === 1 ? -aim : Math.PI + aim; // world angle
  const ssId = ch.ss.id;
  const pm = dmgMult(action.power);
  const mk = (o) => projsOut(ctx, [Object.assign(makeProj({ x: originX, y: originY, srcPid: pl.pid }), o)]);

  function projsOut(ctx, list) { outProjs.push(...list); }
  // NOTE: must be a fresh array per Super Shot. It used to be parked on ctx._ssProjs
  // (which survives across actions because ctx() only resets events), so every later SS
  // re-flew AND re-resolved the impacts of all previous SS projectiles — re-exploding
  // them every turn (runaway explode/craterLog growth => server hang).
  const outProjs = [];

  switch (ssId) {
    case 'hammerfall': {
      for (const off of [-0.16, 0, 0.16]) {
        outProjs.push(launch({ dmg: Math.round(150 * pm), type: 'explosive', radius: 95, angle: aim + off, power: 70, color: '#FF6B35', isSS: true, boomR: 95 }));
      }
      break;
    }
    case 'prismBeam': {
      hitscan(ctx, pl, wa, Math.round(130 * pm), 'arcane', true);
      break;
    }
    case 'undermine': {
      // burrow: carve along surface toward aim, explode at distance
      const dist = 60 + power * 4.5;
      let bx = pl.x, by = pl.y;
      // The burrow follows the PLAYER's aim direction, like every other shot.
      const dir = pl.aimDir ?? ch.aimDir;
      const frames = [];
      for (let d = 0; d < dist; d += 14) {
        bx += dir * 14;
        by = Math.min(t.H - 20, surfaceY(t, bx) - 6);
        frames.push(bx, by);
        carveCircle(t, bx, by, 14);
      }
      events.push({ k: 'burrow', frames });
      const lastOps = carveCircle(t, bx, by, 80, { force: true });
      if (lastOps.length) { events.push({ k: 'terr', ops: lastOps, x: bx, y: by, r: 80 }); ctx.craterLog.push(...lastOps); }
      // damage at both ends
      explode(ctx, bx, by, { dmg: Math.round(170 * pm), type: 'explosive', radius: 100, kb: 350, srcPid: pl.pid, isSS: true });
      break;
    }
    case 'tripleHorn': {
      for (const off of [-0.05, 0, 0.05]) outProjs.push(launch({ dmg: Math.round(130 * pm), type: 'impact', radius: 70, angle: aim + off, power: 75, color: '#F4EBD0', isSS: true }));
      break;
    }
    case 'podSalvo': {
      for (let i = 0; i < 9; i++) outProjs.push(launch({ dmg: Math.round(45 * pm), type: 'explosive', radius: 45, angle: aim + (i - 4) * 0.09, power: 55 + (i % 3) * 8, color: '#B5442C', isSS: true, homing: false }));
      break;
    }
    case 'razorReturn': {
      outProjs.push(launch({ dmg: Math.round(190 * pm), type: 'impact', radius: 60, boomR: 120, angle: aim, power: 80, color: '#E3A82B', isSS: true, razor: true }));
      break;
    }
    case 'swarmPop': {
      // shell bursts into homing mine-bots near impact
      outProjs.push(launch({ dmg: Math.round(60 * pm), type: 'explosive', radius: 50, angle: aim, power: 60, color: '#E85D75', isSS: true, swarm: true }));
      break;
    }
    case 'stormcall': {
      explode(ctx, pl.x, pl.y - 20, { dmg: Math.round(170 * pm), type: 'electric', radius: 220, kb: 300, outerHeavy: true, srcPid: pl.pid, isSS: true });
      events.push({ k: 'stormcall', x: pl.x, y: pl.y - 20 });
      break;
    }
    case 'repulsor': {
      explode(ctx, pl.x, pl.y - 20, { dmg: Math.round(110 * pm), type: 'impact', radius: 200, kb: 650, srcPid: pl.pid, isSS: true });
      break;
    }
    case 'killSatBeam': {
      const tx = action.targetX !== undefined ? action.targetX : pl.x + (pl.aimDir ?? ch.aimDir) * 400;
      events.push({ k: 'satbeam', x: tx });
      strikeAt(ctx, tx, { dmg: Math.round(200 * pm), type: 'arcane', radius: 80, kb: 350, srcPid: pl.pid, isSS: true });
      break;
    }
    case 'glacierBurst': {
      explode(ctx, pl.x, pl.y - 20, { dmg: Math.round(90 * pm), type: 'frost', radius: 150, kb: 250, frost: 2, srcPid: pl.pid, isSS: true });
      break;
    }
    case 'thorsReckoning': {
      const tx = action.targetX !== undefined ? action.targetX : pl.x + (pl.aimDir ?? ch.aimDir) * 400;
      const boost = 1 + (pl.thorCharge || 0) * 0.1;
      events.push({ k: 'thorbeam', x: tx });
      strikeAt(ctx, tx, { dmg: Math.round(150 * pm) * boost, type: 'electric', radius: 85, kb: 380, srcPid: pl.pid, isSS: true });
      break;
    }
    default: break;
  }
  // handle swarm shell: if it "explodes", spawn homing bots
  const swarmShells = outProjs.filter(p => p.swarm);
  flyProjectiles(ctx, outProjs, ctx.wind, DT, MAX_STEPS);
  const bots = [];
  for (const s of swarmShells) {
    bots.push(makeProj({ x: s.x, y: s.y, vx: (ctx.rand() - 0.5) * 200, vy: -150, dmg: Math.round(90 * pm), type: 'explosive', radius: 55, srcPid: pl.pid, homing: true, color: '#E85D75', isSS: true, target: nearestEnemy(ctx, pl, s.x, s.y) }));
  }
  if (bots.length) flyProjectiles(ctx, bots, ctx.wind, DT, 300);
  for (let s = 0; s < 180; s++) integratePlayers(ctx, DT, 1);
  checkDeaths(ctx);
}

function nearestEnemy(ctx, pl, x, y) {
  let best = null, bd = 1e9;
  for (const q of ctx.players) {
    if (!q.alive || q.pid === pl.pid) continue;
    const d = Math.hypot(q.x - x, q.y - y);
    if (d < bd) { bd = d; best = { x: q.x, y: q.y - 20 }; }
  }
  return best;
}

function hitscan(ctx, pl, ang, dmg, type, isSS) {
  const { t, players, events } = ctx;
  // The beam leaves the PLAYER's aim direction, exactly like every other shot.
  // Using the character's constant here meant the ray started 26px on the wrong
  // side of the player while travelling the correct way (CK-006).
  const x0 = pl.x + (pl.aimDir ?? CHARACTERS[pl.char].aimDir) * 26, y0 = pl.y - 34;
  const dx = Math.cos(ang), dy = Math.sin(ang);
  let x = x0, y = y0;
  const pts = [x0, y0];
  for (let i = 0; i < 600; i++) {
    x += dx * 4; y += dy * 4;
    if (i % 4 === 0) pts.push(x, y);
    if (x < -50 || x > t.W + 50 || y < -100 || y > t.H + 50) break;
    if (solidAt(t, x, y)) break;
    for (const p of players) {
      if (!p.alive || p.pid === pl.pid) continue;
      if (Math.abs(p.x - x) < 24 && Math.abs(p.y - 24 - y) < 32) {
        const res = applyDamageChar(p, dmg, type, { isSS });
        events.push({ k: 'dmg', pid: p.pid, amount: Math.round(res.total), shield: res.shieldLost > 0 });
        p.vx += dx * 300; p.vy += dy * 300 - 150; p.airborne = true; p.grounded = false;
        events.push({ k: 'kb', pid: p.pid, vx: p.vx, vy: p.vy });
        events.push({ k: 'beam', pts });
        return;
      }
    }
  }
  events.push({ k: 'beam', pts });
  carveCircle(t, x, y, 16);
}

function strikeAt(ctx, x, o) {
  const { t, events } = ctx;
  const y = surfaceY(t, x) - 10;
  events.push({ k: 'strikeImpact', x, y });
  explode(ctx, x, y, o);
  for (let s = 0; s < 120; s++) integratePlayers(ctx, DT, 1);
  checkDeaths(ctx);
}

// ---------------------------------------------------------------- ITEMS
function runItem(ctx, pl, itIn, action, K) {
  const { t, events, players, world } = ctx;
  const { doShot, launch, originX, originY } = K;
  const outProjs = [];
  const rand = ctx.rand;

  // Bead 00g — items obey the power dial too: one scaled copy, one call site.
  const it = { ...itIn, dmg: Math.round(itIn.dmg * dmgMult(action.power)) };

  switch (it.kind) {
    case 'projectile': {
      const opts = {
        dmg: it.dmg, type: it.type, radius: it.radius, srcPid: pl.pid,
        color: it.color || '#FFB347', kb: it.kb,
      };
      if (it.hitscan) {
        const facing = pl.aimDir ?? CHARACTERS[pl.char].aimDir;
        const wa = facing === 1 ? -(action.angle ?? 0.4) : Math.PI + (action.angle ?? 0.4);
        for (let s = 0; s < (it.shots || 1); s++) {
          hitscan(ctx, pl, wa + (s - 0.5) * 0.1, it.dmg, it.type, false);
        }
        for (let s = 0; s < 120; s++) integratePlayers(ctx, DT, 1);
        checkDeaths(ctx);
        break;
      }
      if (it.aim === 'point') {
        // homing to target point
        const p = launch(Object.assign(opts, { angle: action.angle ?? 0.5, power: action.power ?? 70, homing: it.homing, target: { x: action.targetX, y: action.targetY } }));
        flyProjectiles(ctx, [p], ctx.wind, DT, MAX_STEPS);
      } else {
        const p = launch(Object.assign(opts, { angle: action.angle ?? 0.7, power: action.power ?? 60, bounce: it.bounce, splits: it.splits, splitAt: it.splits ? 0.55 : 0, frost: it.frost ? 1 : 0, firePatch: it.firePatch, gas: it.gas }));
        flyProjectiles(ctx, [p], ctx.wind, DT, MAX_STEPS);
      }
      break;
    }
    case 'placed': {
      const px = pl.x + pl.facing * 10, py = pl.y;
      if (it.proximity) {
        ctx.objects.push({ id: ctx.nextObjId(), kind: 'mine', x: px, y: py, owner: pl.pid, dmg: it.dmg, radius: it.radius });
      } else if (it.turret) {
        ctx.objects.push({ id: ctx.nextObjId(), kind: 'turret', x: px, y: py, owner: pl.pid, dmg: it.dmg, cooldown: 0 });
      } else if (it.idol) {
        ctx.objects.push({ id: ctx.nextObjId(), kind: 'idol', x: px, y: py, owner: pl.pid });
      } else if (it.magnet) {
        events.push({ k: 'magnet', x: px, y: py });
        for (const q of players) {
          if (!q.alive || q.pid === pl.pid) continue;
          const d = Math.hypot(q.x - px, q.y - py);
          if (d < 220) {
            const dir = Math.sign(px - q.x) || 1;
            q.x += dir * Math.min(90, d * 0.4);
            q.airborne = true; q.grounded = false;
            events.push({ k: 'move', pid: q.pid, x: q.x, y: q.y });
          }
        }
        ctx.objects.push({ id: ctx.nextObjId(), kind: 'magnet', x: px, y: py, owner: pl.pid, ttl: 1 });
      } else if (it.fuse) {
        // fuse stick: explodes after fuse (simulated as delayed within this action)
        ctx.objects.push({ id: ctx.nextObjId(), kind: 'fuse', x: px, y: py, owner: pl.pid, dmg: it.dmg, radius: it.radius, timer: it.fuse });
        // resolve fuse now (server will also handle lingering fuses)
        resolveFuse(ctx, pl, it, px, py);
      }
      for (let s = 0; s < 120; s++) integratePlayers(ctx, DT, 1);
      checkDeaths(ctx);
      break;
    }
    case 'walker': {
      const target = { x: action.targetX ?? pl.x + 300, y: action.targetY ?? pl.y };
      const count = it.count || 1;
      const walkers = [];
      for (let i = 0; i < count; i++) {
        walkers.push({
          x: pl.x + (i - (count - 1) / 2) * 18, y: pl.y - 8, vy: 0,
          target, speed: it.walkSpeed, fly: it.fly, dmg: it.dmg, radius: it.radius,
          owner: pl.pid, frames: [],
        });
      }
      walkEntities(ctx, walkers, it);
      break;
    }
    case 'strike': {
      if (it.meteors) {
        for (let i = 0; i < it.meteors; i++) {
          const mx = 60 + rand() * (t.W - 120);
          events.push({ k: 'meteor', x: mx, delay: i * 20 });
          strikeAt(ctx, mx, { dmg: it.dmg, type: it.type, radius: it.radius, kb: 260, srcPid: pl.pid });
        }
      } else {
        const tx = action.targetX ?? pl.x + 200;
        if (it.missiles) {
          for (let i = 0; i < it.missiles; i++) {
            events.push({ k: 'meteor', x: tx + (i - 2) * 46, delay: i * 12 });
            strikeAt(ctx, tx + (i - 2) * 46, { dmg: it.dmg, type: it.type, radius: it.radius, kb: 200, srcPid: pl.pid });
          }
        } else if (it.column) {
          events.push({ k: 'monolith', x: tx });
          const sy = surfaceY(t, tx);
          carveCircle(t, tx, sy + 40, 90, { force: true, ellipse: 1.4 });
          ctx.craterLog.push({ x: tx, y: sy + 40, r: 90 });
          strikeAt(ctx, tx, { dmg: it.dmg, type: it.type, radius: it.radius, kb: 420, srcPid: pl.pid });
        } else {
          events.push({ k: 'meteor', x: tx, delay: 0 });
          strikeAt(ctx, tx, { dmg: it.dmg, type: it.type, radius: it.radius, kb: it.dmg * 1.6, srcPid: pl.pid, burn: it.firePatch ? 1 : 0, poison: it.poisonCloud ? 1 : 0, penetrate: it.penetrate });
        }
      }
      break;
    }
    case 'utility': {
      const util = it.util;
      if (util === 'blink') {
        let tx = Math.max(20, Math.min(t.W - 20, action.targetX ?? pl.x + 150));
        const ty = action.targetY ?? pl.y;
        // avoid inside terrain: lift to surface
        let fy = ty;
        const sy = surfaceY(t, tx);
        if (ty > sy - 10) fy = sy - 40;
        events.push({ k: 'blink', from: { x: pl.x, y: pl.y }, to: { x: tx, y: Math.max(10, fy) } });
        pl.x = tx; pl.y = Math.max(10, Math.min(t.H - 20, fy));
        pl.airborne = pl.y < surfaceY(t, pl.x) - 6; pl.grounded = !pl.airborne;
        if (pl.airborne) { pl.vy = 0; pl.vx = 0; }
      } else if (util === 'grapple') {
        let tx = Math.max(20, Math.min(t.W - 20, action.targetX ?? pl.x + 150));
        const sy = surfaceY(t, tx);
        const ty = Math.min(action.targetY ?? sy - 120, sy - 40);
        events.push({ k: 'grapple', from: { x: pl.x, y: pl.y }, to: { x: tx, y: ty } });
        pl.x = tx; pl.y = ty;
        pl.airborne = true; pl.grounded = false; pl.vy = 0; pl.vx = 0;
        pl.grappleHold = 3; // floats briefly
      } else if (util === 'boost') {
        pl.airborne = true; pl.grounded = false;
        pl.vy = -430; pl.vx = pl.facing * 140;
        pl.boost = true;
        events.push({ k: 'boost', pid: pl.pid });
      } else if (util === 'plank') {
        const px = Math.max(0, Math.min(t.W - 96, (action.targetX ?? pl.x + 80) - 48));
        const py = Math.max(20, Math.min(t.H - 20, (action.targetY ?? pl.y - 60)));
        ctx.objects.push({ id: ctx.nextObjId(), kind: 'plank', x: px, y: py, w: 96, owner: pl.pid });
        fillRect(t, px, py, px + 96, py + 12);
        ctx.craterLog.push({ x: px, y: py, w: 96, h: 12, fill: true });
        events.push({ k: 'place', kind: 'plank', x: px, y: py });
      } else if (util === 'drill') {
        const cx = Math.floor(pl.x / CELL);
        let cy = Math.floor(pl.y / CELL);
        const ops = [];
        for (let i = 0; i < 12 && cy < t.rows; i++) {
          if (solidCell(t, cx, cy)) { t.grid[cy * t.cols + cx] = 0; ops.push({ x: cx * CELL, y: cy * CELL }); cy++; }
          else cy++;
        }
        if (ops.length) { events.push({ k: 'terr', ops, x: pl.x, y: pl.y, r: 12 }); ctx.craterLog.push(...ops); }
        // small damage to anyone below
        strikeAt(ctx, pl.x, { dmg: 30, type: 'impact', radius: 30, kb: 100, srcPid: pl.pid, noTerrain: true });
      } else if (util === 'torch') {
        const dir = pl.facing || 1;
        const ops = [];
        for (let i = 2; i < 22; i++) {
          const tx = pl.x + dir * i * CELL;
          if (tx < 0 || tx > t.W) break;
          carveCircle(t, tx, pl.y - 10, 10);
          const oo = [];
          ops.push({ x: tx, y: pl.y - 10 });
        }
        if (ops.length) { events.push({ k: 'terr', ops, x: pl.x, y: pl.y, r: 12 }); ctx.craterLog.push(...ops); }
      } else if (util === 'glide') {
        pl.glide = true;
        events.push({ k: 'glide', pid: pl.pid });
      } else if (util === 'bat') {
        const dir = pl.facing || 1;
        for (const q of players) {
          if (!q.alive || q.pid === pl.pid) continue;
          if (Math.abs(q.y - pl.y) < 60 && (q.x - pl.x) * dir > -20 && Math.abs(q.x - pl.x) < 80) {
            const res = applyDamageChar(q, it.dmg, 'impact', {});
            events.push({ k: 'dmg', pid: q.pid, amount: Math.round(res.total) });
            q.vx += dir * it.kb; q.vy -= it.kb * 0.5; q.airborne = true; q.grounded = false;
            events.push({ k: 'kb', pid: q.pid, vx: q.vx, vy: q.vy });
          }
        }
        events.push({ k: 'melee', pid: pl.pid, kind: 'bat' });
      } else if (util === 'prod') {
        const dir = pl.facing || 1;
        for (const q of players) {
          if (!q.alive || q.pid === pl.pid) continue;
          if (Math.abs(q.y - pl.y) < 60 && Math.abs(q.x - pl.x) < 60) {
            const res = applyDamageChar(q, it.dmg, 'electric', {});
            events.push({ k: 'dmg', pid: q.pid, amount: Math.round(res.total), shield: res.shieldLost > 0 });
            q.vx += dir * it.kb; q.vy -= 100; q.airborne = true; q.grounded = false;
            events.push({ k: 'kb', pid: q.pid, vx: q.vx, vy: q.vy });
          }
        }
        events.push({ k: 'melee', pid: pl.pid, kind: 'prod' });
      }
      for (let s = 0; s < 180; s++) integratePlayers(ctx, DT, 1);
      checkDeaths(ctx);
      break;
    }
  }
}

function resolveFuse(ctx, pl, it, px, py) {
  const { events } = ctx;
  events.push({ k: 'fuseTick', x: px, y: py });
  explode(ctx, px, py, { dmg: it.dmg, type: it.type, radius: it.radius, kb: it.dmg * 2.2 });
}

function walkEntities(ctx, walkers, it) {
  const { t, events, players } = ctx;
  for (const w of walkers) {
    // Bead 13: the walker's gravity comes from its OWNER's character.
    const owner = players.find(q => q.pid === w.owner);
    const grav = ((owner && CHARACTERS[owner.char] && CHARACTERS[owner.char].gravity) ? CHARACTERS[owner.char].gravity : GRAV) * ctx.world.gravity;
    let steps = 0;
    const frames = [];
    while (steps < 600) {
      steps++;
      // move toward target x
      const dx = w.target.x - w.x;
      if (Math.abs(dx) < 14) break;
      const dir = Math.sign(dx);
      w.x += dir * w.speed * DT;
      if (w.fly) {
        w.y += ((w.target.y - 30) - w.y) * 0.06;
      } else {
        // follow ground
        const sy = surfaceY(t, w.x);
        w.y += ((sy - 8) - w.y) * 0.3;
      }
      frames.push(w.x, w.y);
      // contact with enemies — Marlo · Tinker's Magnet: walkers prefer the
      // Mech-class target (marlo) when it is in contact range.
      const nearQ = players.filter(q => q.alive && q.pid !== w.owner && Math.abs(q.x - w.x) < 24 && Math.abs(q.y - 24 - w.y) < 40);
      const target = nearQ.find(q => q.char === 'marlo') || nearQ[0];
      if (target) {
        impactWalker(ctx, w, target.x, target.y - 10, it);
        return;
      }
      // contact with terrain for non-flyers (wall too tall)
      if (!w.fly && solidAt(t, w.x + Math.sign(dx) * 12, w.y - 20) && syBelow(t, w) > 40) {
        impactWalker(ctx, w, w.x, w.y, it);
        return;
      }
      if (w.x < -40 || w.x > t.W + 40) break;
    }
    if (w.alive !== false) {
      // reached target or exhausted: explode
      events.push({ k: 'trail', frames, color: '#F7FAFC', size: 5 });
      events.push({ k: 'walkerArrive', x: w.x, y: w.y });
      impactWalker(ctx, w, w.x, w.y, it);
    }
  }
  for (let s = 0; s < 120; s++) integratePlayers(ctx, DT, 1);
  checkDeaths(ctx);
}
function world_grav(ctx) { return ctx.world.gravity; }
function syBelow(t, w) { return surfaceY(t, w.x) - w.y; }
function impactWalker(ctx, w, x, y, it) {
  w.alive = false;
  explode(ctx, x, y, { dmg: it.dmg, type: it.type, radius: it.radius, kb: it.dmg * 2.2, burn: it.firePatch ? 1 : 0, poison: it.poison ? 1 : 0 });
  if (it.chain) {
    explode(ctx, x - 70, y, { dmg: 70, type: 'explosive', radius: 70, kb: 220 });
    explode(ctx, x + 70, y, { dmg: 50, type: 'explosive', radius: 60, kb: 180 });
  }
}

// ---------------------------------------------------------------- ROUND TICK
// processes statuses (burn/poison), shield regen, idol auras, turret firing, mine proximity
export function roundTick(ctx, roundNum) {
  const { players, t, objects, events, world } = ctx;
  for (const p of players) {
    if (!p.alive) continue;
    const ch = CHARACTERS[p.char];
    // Skitter · Tunnel Sense: sees buried mines/walkers within 220 px — the
    // vision flag the client uses to draw outlines through the terrain.
    if (p.char === 'skitter') p.vision = true;
    if (ch.regenShield && p.shield < p.shieldMax) {
      p.shield = Math.min(p.shieldMax, p.shield + ch.regenShield);
    }
    if (p.burn > 0) {
      const d = world.lava ? 25 : 15;
      applyDamageChar(p, d, 'fire', {});
      p.burn--;
      events.push({ k: 'dmg', pid: p.pid, amount: d, dot: true });
    }
    if (p.poison > 0) {
      applyDamageChar(p, 20, 'poison', {});
      p.poison--;
      events.push({ k: 'dmg', pid: p.pid, amount: 20, dot: true });
    }
  }
  // idols
  for (const o of objects) {
    if (o.kind === 'idol') {
      for (const p of players) {
        if (!p.alive) continue;
        if (Math.hypot(p.x - o.x, p.y - o.y) > 160) continue;
        const ally = p.team === players.find(q => q.pid === o.owner)?.team;
        if (ally) { if (p.hp < p.hpMax) { p.hp = Math.min(p.hpMax, p.hp + 2); events.push({ k: 'heal', pid: p.pid, amount: 2 }); } }
        else { applyDamageChar(p, 2, 'arcane', {}); events.push({ k: 'dmg', pid: p.pid, amount: 2, dot: true }); }
      }
    }
    if (o.kind === 'fuse' && o.timer > 0) {
      o.timer -= 1;
      if (o.timer <= 0) { o.done = true; resolveFuse(ctx, null, { dmg: o.dmg, type: 'explosive', radius: o.radius }, o.x, o.y); }
    }
    if (o.kind === 'turret' && roundNum % 2 === 0) {
      // fire at nearest enemy within 500
      const owner = players.find(p => p.pid === o.owner);
      let best = null, bd = 520;
      for (const p of players) {
        if (!p.alive || p.pid === o.owner) continue;
        if (owner && p.team === owner.team) continue;
        const d = Math.hypot(p.x - o.x, p.y - o.y);
        if (d < bd) { bd = d; best = p; }
      }
      if (best) {
        const ang = Math.atan2(best.y - 20 - (o.y - 20), best.x - o.x);
        const sp = powerToSpeed(60);
        const proj = makeProj({ x: o.x, y: o.y - 24, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, dmg: o.dmg, type: 'impact', radius: 22, srcPid: o.owner, color: '#3DA5D9' });
        events.push({ k: 'turretFire', x: o.x, y: o.y - 24 });
        flyProjectiles(ctx, [proj], 0, DT, 400);
      }
    }
  }
  // mines: check proximity — Marlo · Tinker's Magnet: mines prefer the
  // Mech-class target (marlo) when it is in range.
  for (const o of objects) {
    if (o.kind !== 'mine') continue;
    const near = players.filter(p => p.alive && p.pid !== o.owner && Math.hypot(p.x - o.x, p.y - o.y) < 42);
    const target = near.find(p => p.char === 'marlo') || near[0];
    if (target) {
      o.done = true;
      events.push({ k: 'mineTrigger', x: o.x, y: o.y, pid: target.pid });
      explode(ctx, o.x, o.y, { dmg: o.dmg, type: 'explosive', radius: o.radius, kb: o.dmg * 2.4 });
    }
  }
  // in-place filter: ctx.objects must stay the same array reference the match holds
  const keep = ctx.objects.filter(o => !o.done && !(o.kind === 'magnet' && o.ttl !== undefined && (--o.ttl) <= 0));
  if (keep.length !== ctx.objects.length) {
    ctx.objects.length = 0;
    for (const o of keep) ctx.objects.push(o);
  }
  for (let s = 0; s < 60; s++) integratePlayers(ctx, DT, 1);
  checkDeaths(ctx);
}
// Bead 16 (§5.5) / bead 84: the weather rules, applied. Pure — the server's
// `applyWeather()` runs it and the suite tests it directly, so the rules are
// observable without racing a turn cycle (the effect lands on the alternating
// actor, which the client cannot see).
export function applyWeather(players, wind, w, opts = {}) {
  if (!w) return { weather: null, wind, heals: [] };
  const W = Object.assign({}, w);
  const heals = [];
  if (W.id === 'moon') {
    // [BINARY]: heals 8% of MAX HP to every player, living or not
    for (const p of players) {
      const max = p.hpMax;
      if (!max) continue;
      const heal = Math.round(max * (W.healPct || 0));
      const before = p.hp;
      p.hp = Math.min(max, p.hp + heal);
      heals.push({ pid: p.pid, amount: p.hp - before });
    }
  } else if (W.id === 'force') {
    // a beam column somewhere on the map — the client draws it
    W.x = Math.round((opts.terrainW || 1920) * (0.2 + (opts.rnd ? opts.rnd() : 0.5) * 0.6));
  } else if (W.id === 'windChange') {
    wind = { force: wind.force, angle: (wind.angle + (W.angleDelta || 0)) % 360 };
  } else if (W.id === 'hurricane') {
    wind = { force: W.force, angle: wind.angle };
  }
  return { weather: W, wind, heals };
}
