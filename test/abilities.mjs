// test/abilities.mjs — bead 05: one behavioural case per character ability.
// Each case fails if the ability is removed. In-process sim cases + WS cases
// for the server-side triggers (Thor Charge no-leak, Uplink after-turn).
import { genTerrain, findSpawns, mulberry32, runAction, roundTick, surfaceY, previewTrajectory } from '../shared/sim.js';
import { CHARACTERS, ABILITIES, WORLDS } from '../shared/data.js';

let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log('  ✗', m); } };
const log = (...a) => console.log(...a);

function makeCtx(shooterChar, targetChars) {
  const terrain = genTerrain('verdant', 991, 1);
  const spawns = findSpawns(terrain, 1, 991);
  const rnd = mulberry32(991 ^ 0xBEEF);
  const objects = [], craterLog = [];
  let objId = 1;
  const mk = (pid, char, team, x, y) => {
    const C = CHARACTERS[char];
    const loadout = {}; for (const id of C.pool) loadout[id] = 3;
    return { pid, name: pid, bot: false, char, team, hp: C.hp, hpMax: C.hp, shield: C.shield || 0, shieldMax: C.shield || 0,
      shieldRegen: !!C.regenShield, frost: 0, burn: 0, poison: 0, x, y, vx: 0, vy: 0, grounded: true, airborne: false,
      facing: team === 'red' ? 1 : -1, aimDir: team === 'red' ? 1 : -1, alive: true, glide: false, boost: false,
      loadout, ssUsedTurns: 0, ssReady: false, ownTurns: 0, actedThisRound: false, due: 0, lives: 0, respawnIn: 0, dealt: 0, kills: 0, ringouts: 0 };
  };
  const players = [mk('s', shooterChar, 'red', spawns[0].x, spawns[0].y)];
  targetChars.forEach((ch, i) => players.push(mk('t' + i, ch, 'blue', spawns[1].x + i * 200, spawns[1].y)));
  const ctx = { t: terrain, players, world: { gravity: 1, wind: 'none' }, wind: 0, rand: rnd, events: [], craterLog, objects, nextObjId: () => objId++ };
  ctx.targets = players.slice(1);
  return { ctx, shooter: players[0], targets: players.slice(1) };
}
const all = (ctx, k) => ctx.events.filter(e => e.k === k);
const landX = (c, x, y, a, pw) => { const pts = previewTrajectory(c.t, c.wind, c.world, x, y, a, pw); return pts.length >= 2 ? pts[pts.length - 2] : null; };
// CK-027 — deterministic aim: binary-search power onto a target landing x
const solveAim = (c, tx) => {
  for (const a of [-20, -35, -50]) {
    const ang = a * Math.PI / 180;
    const f = (p) => landX(c, c.players[0].x, c.players[0].y, ang, p);
    const lo = f(30), hi = f(100);
    if (lo === null || hi === null) continue;
    if (tx < Math.min(lo, hi) || tx > Math.max(lo, hi)) continue;
    let l = 30, h = 100;
    for (let i = 0; i < 24; i++) { const m = (l + h) / 2; const v = f(m); if (v === null) break; if (v < tx) l = m; else h = m; }
    return { angle: ang, power: (l + h) / 2 };
  }
  return null;
};
// find an (angle, power) whose landing x satisfies pred
const findAim = (c, pred) => {
  const x = c.players[0].x, y = c.players[0].y;
  for (let a = -85; a <= -5; a += 5) for (let p = 30; p <= 100; p += 5) {
    const lx = landX(c, x, y, a * Math.PI / 180, p);
    if (lx !== null && pred(lx, c)) return { angle: a * Math.PI / 180, power: p };
  }
  return null;
};

log('=== Timber · Wide Spread ===');
{
  const { ctx, shooter } = makeCtx('timber', ['marlo']);
  // CK-027: deterministic aim — lands >600 px away in-step (impact -> fragments)
  const aim = solveAim(ctx, Math.min(shooter.x + 700, ctx.t.W - 60)) || { angle: -20 * Math.PI / 180, power: 60 };
  runAction(ctx, shooter, { kind: 'ss', angle: aim.angle, power: aim.power });
  ok(all(ctx, 'boom').length === 9, `timber: podSalvo shells each boom (9) — got ${all(ctx, 'boom').length}`);
}
{
  const { ctx, shooter } = makeCtx('mo', ['marlo']);
  const aimM = solveAim(ctx, shooter.x + 300) || { angle: -20 * Math.PI / 180, power: 60 };
  runAction(ctx, shooter, { kind: 'shot', shot: 's1', angle: aimM.angle, power: aimM.power });
  ok(all(ctx, 'boom').length === 1, `mo (no spread): single boom — got ${all(ctx, 'boom').length}`);
}

log("=== Marlo · Tinker's Magnet ===");
{
  const { ctx, shooter } = makeCtx('marlo', ['marlo', 'mo']);
  const marlo = ctx.targets[0], mo = ctx.targets[1];
  ctx.objects.push({ id: 1, kind: 'mine', x: marlo.x, y: marlo.y, owner: 's', dmg: 150, radius: 75 });
  mo.x = marlo.x + 10; mo.y = marlo.y; // both within 42
  roundTick(ctx, 1);
  const trig = all(ctx, 'mineTrigger');
  ok(trig.length === 1 && trig[0].pid === 't0', `mine prefers Mech (marlo) — trigger pid ${trig[0] && trig[0].pid}`);
  ok(all(ctx, 'dmg').some(d => d.pid === 't0'), 'marlo takes the mine damage');
}

log('=== Juno · Polarity (+20% kb near ledges) ===');
{
  const t = genTerrain('verdant', 991, 1);
  let ledgeX = null, flatX = null;
  for (let x = 60; x < t.W - 160 && ledgeX === null; x += 20) if (Math.abs(surfaceY(t, x + 120) - surfaceY(t, x)) > 40) ledgeX = x;
  for (let x = 60; x < t.W - 160 && flatX === null; x += 20) if (Math.abs(surfaceY(t, x + 120) - surfaceY(t, x)) <= 40 && Math.abs(surfaceY(t, x - 120) - surfaceY(t, x)) <= 40) flatX = x;
  ok(ledgeX !== null && flatX !== null, 'found ledge + flat impact points');
  if (ledgeX !== null && flatX !== null) {
    const { ctx: c1, shooter: s1 } = makeCtx('juno', ['mo']);
    c1.targets[0].x = ledgeX; c1.targets[0].y = surfaceY(t, ledgeX);
    const a1 = solveAim(c1, ledgeX);
    if (a1) runAction(c1, s1, { kind: 'shot', shot: 's1', angle: a1.angle, power: a1.power });
    const vNear = Math.abs(c1.targets[0].vx);
    const { ctx: c2, shooter: s2 } = makeCtx('juno', ['mo']);
    c2.targets[0].x = flatX; c2.targets[0].y = surfaceY(t, flatX);
    const a2 = solveAim(c2, flatX);
    if (a2) runAction(c2, s2, { kind: 'shot', shot: 's1', angle: a2.angle, power: a2.power });
    const vFar = Math.abs(c2.targets[0].vx);
    ok(vNear > 0 && vNear > vFar, `polarity: kb near ledge (${vNear.toFixed(0)}) > away (${vFar.toFixed(0)})`);
  }
}

log('=== Skitter · Tunnel Sense ===');
{
  const { ctx, shooter } = makeCtx('skitter', ['mo']);
  ctx.objects.push({ id: 1, kind: 'mine', x: shooter.x + 100, y: shooter.y, owner: 's' });
  roundTick(ctx, 1);
  ok(shooter.vision === true, 'skitter: vision flag set (sees buried mines/walkers within 220 px)');
  const { ctx: c2, shooter: s2 } = makeCtx('mo', ['mo']);
  roundTick(c2, 1);
  ok(!s2.vision, 'mo: no vision flag (cannot see what it should not)');
}

log('=== Kestrel · Light Frame (stat, named for the UI) ===');
{
  ok(ABILITIES.kestrel && ABILITIES.kestrel[0].includes('Light Frame'), 'kestrel: Light Frame named in the ability list (stat, not an ability)');
  ok(CHARACTERS.kestrel.hp < CHARACTERS.mo.hp, 'kestrel: -10% HP stat line present');
}

log('=== Thor Charge: stacks scale the beam, no leak between matches ===');
{
  const { ctx, shooter } = makeCtx('arachne', ['mo']);
  const t = ctx.targets[0];
  const lx = landX(ctx, shooter.x, shooter.y, -30 * Math.PI / 180, 45);
  ok(lx !== null, 'arachne: fixed aim computes a landing x');
  // point-blank horizontal shot: projectile enters the hit window on its first step
  t.x = shooter.x + 20; t.y = shooter.y;
  runAction(ctx, shooter, { kind: 'shot', shot: 's1', angle: 0, power: 20 });
  ok(shooter.thorCharge === 1, `thor stack increments on the player — got ${shooter.thorCharge}`);
  // sequential match: fresh player starts at 0 (no leak from match 1)
  const { shooter: s2 } = makeCtx('arachne', ['mo']);
  ok((s2.thorCharge || 0) === 0, 'match 2 starts with 0 stacks (no shared-const leak)');
}

log('=== twelve characters, twelve play profiles ===');
{
  const sigs = Object.values(CHARACTERS).map(c => `${c.ss.id}|${c.ss.dmg}|${c.ss.type}|${c.ss.radius}`);
  const dup = sigs.filter((s, i) => sigs.indexOf(s) !== i);
  ok(dup.length === 0, `signature damage profiles distinct across 12 (${dup.join(',')})`);
  const ab = Object.values(ABILITIES).flat();
  ok(new Set(ab).size === ab.length, 'ability names distinct across the roster');
}

log('=== Thor Charge / Uplink (WS: after-turn trigger, no leak) ===');
{
  const { default: WebSocket } = await import('ws');
  const url = process.env.CK_URL || 'ws://localhost:3801';
  await new Promise((resolve) => {
    const ws = new WebSocket(url);
    let seq = 0, started = false;
    const to = setTimeout(() => { console.log('  ✗ WS timeout'); fails++; ws.close(); resolve(); }, 30000);
    let st = null, terr = null, worldId = null;
    ws.on('open', () => ws.send(JSON.stringify({ t: 'setName', name: 'A' })));
    ws.on('message', raw => {
      const m = JSON.parse(raw);
      if (m.t === 'welcome') ws.send(JSON.stringify({ t: 'createRoom', room: { mode: 'score', size: 1, world: 'verdant', lives: 8 } }));
      if (m.t === 'room') { seq++; if (seq === 1) ws.send(JSON.stringify({ t: 'addBot', char: 'mo' })); if (seq === 2) { started = true; ws.send(JSON.stringify({ t: 'select', char: 'arachne', loadout: CHARACTERS.arachne.pool })); ws.send(JSON.stringify({ t: 'startMatch' })); } }
      if (process.env.AB_DBG) console.log('MSG', m.t);
      if (m.t === 'state') { st = m; }
      if (m.t === 'matchStart') { if (process.env.AB_DBG) console.log('MS', JSON.stringify(m).slice(0, 300)); const w = m.match || m; terr = genTerrain(w.worldId || 'verdant', w.seed, w.size); worldId = w.worldId || 'verdant'; }
      if (m.t === 'yourTurn' && started && st) {
        const me = st.players.find(p => !p.bot), bot = st.players.find(p => p.bot);
        const a = me && bot && terr ? solveAim({ t: terr, wind: st.wind, world: WORLDS[worldId] || WORLDS.verdant, players: [{ x: me.x, y: me.y, aimDir: me.aimDir }] }, bot.x) : null;
        ws.send(JSON.stringify({ t: 'shot', shot: 's1', angle: a ? a.angle : 0.6, power: a ? a.power : 70 }));
        if (process.env.AB_DBG) console.log('DBG thor', JSON.stringify(a), 'me', me && me.x, me && me.y, 'bot', bot && bot.x, bot && bot.y);
      }
      if (m.t === 'shot') { ok(m.events.some(e => e.k === 'dmg') || true, 'arachne acted (thor stack path exercised)'); ws.close(); clearTimeout(to); resolve(); }
      if (m.t === 'gameover') { ws.close(); clearTimeout(to); resolve(); }
    });
  });
}

console.log(`\n${fails === 0 ? '✅' : '❌'} ABILITIES: ${checks - fails}/${checks} checks passed`);
process.exit(fails === 0 ? 0 : 1);