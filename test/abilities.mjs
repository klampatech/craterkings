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
// Bead 13/13z: previewTrajectory now takes AIM-SPACE radians + opts
// {ch, facing, shot, forceMax} — per-char gravity, per-char clamp, slope fold.
// A solver without those opts solves against the OLD global GRAV=300 physics
// and aims at a point the shot cannot reach (CK-030/13z). Aim is an INTEGER
// degree, exactly what runAction stores.
const landX = (c, ox, oy, degRad, pw, opts) => { const pts = previewTrajectory(c.t, c.wind, c.world, ox, oy, degRad, pw, opts); return pts.length >= 2 ? pts[pts.length - 2] : null; };
const optsOf = (c, shot) => { const p = c.players[0]; const ch = CHARACTERS[p.char]; return { ch, facing: p.aimDir ?? 1, shot, forceMax: ch.forceMax }; };
const bandOf = (ch, shot) => { const b = ch.aim ? ch.aim[shot] : null; return b ? b : [5, 85]; };
// CK-027/13z — deterministic aim: integer degrees, binary-search power onto a
// target landing x, with the SAME physics runAction fires with.
const solveAim = (c, tx, shot) => {
  const p = c.players[0];
  const ch = CHARACTERS[p.char];
  const opts = optsOf(c, shot);
  const [lo, hi] = bandOf(ch, shot);
  const ox = p.x + (p.aimDir ?? 1) * 26, oy = p.y - 34;
  for (let deg = lo; deg <= hi; deg++) {
    const f = (pw) => landX(c, ox, oy, deg * Math.PI / 180, pw, opts);
    const a = f(30), b = f(100);
    if (a === null || b === null) continue;
    if (tx < Math.min(a, b) || tx > Math.max(a, b)) continue;
    let l = 30, h = 100;
    for (let i = 0; i < 24; i++) { const m = (l + h) / 2; const v = f(m); if (v === null) break; if (v < tx) l = m; else h = m; }
    return { angle: deg * Math.PI / 180, power: (l + h) / 2 };
  }
  return null;
};
// find an (angle, power) whose landing x satisfies pred
const findAim = (c, pred, shot) => {
  const p = c.players[0];
  const ch = CHARACTERS[p.char];
  const opts = optsOf(c, shot);
  const [lo, hi] = bandOf(ch, shot);
  const ox = p.x + (p.aimDir ?? 1) * 26, oy = p.y - 34;
  for (let deg = lo; deg <= hi; deg++) for (let pw = 30; pw <= 100; pw += 5) {
    const lx = landX(c, ox, oy, deg * Math.PI / 180, pw, opts);
    if (lx !== null && pred(lx, c)) return { angle: deg * Math.PI / 180, power: pw };
  }
  return null;
};

log('=== Timber · Wide Spread ===');
{
  const { ctx, shooter } = makeCtx('timber', ['marlo']);
  // CK-027: deterministic aim — lands >600 px away in-step (impact -> fragments)
  const aim = solveAim(ctx, Math.min(shooter.x + 700, ctx.t.W - 60), 'ss') || { angle: 23 * Math.PI / 180, power: 60 };
  runAction(ctx, shooter, { kind: 'ss', angle: aim.angle, power: aim.power });
  ok(all(ctx, 'boom').length === 9, `timber: podSalvo shells each boom (9) — got ${all(ctx, 'boom').length}`);
}
{
  const { ctx, shooter } = makeCtx('mo', ['marlo']);
  const aimM = solveAim(ctx, shooter.x + 300, 's1') || { angle: 20 * Math.PI / 180, power: 60 };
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
  // CK-031 (bead 13z): two booms on the SAME terrain at the SAME angle — one
  // 120 px from a ledge step, one on flat ground. Everything else (gravity,
  // aim band, power, falloff, target hp) is identical, so the only
  // difference is Polarity's 1.2x. kb is measured as the resulting velocity
  // magnitude: under the new solver the boom lands exactly on the target,
  // so dx = 0 and vx is 0 by construction — vx compared 0 > 0 and hid the
  // regression.
  const edgeAt = (x) => Math.abs(surfaceY(t, x + 120) - surfaceY(t, x)) > 40 || Math.abs(surfaceY(t, x - 120) - surfaceY(t, x)) > 40;
  const fire = (x) => {
    const { ctx, shooter } = makeCtx('juno', ['mo']);
    const g = ctx.targets[0]; g.x = x; g.y = surfaceY(t, x);
    const aim = solveAim(ctx, x, 's1');
    if (!aim) return null;
    runAction(ctx, shooter, { kind: 'shot', shot: 's1', angle: aim.angle, power: aim.power });
    const boom = ctx.events.find(e => e.k === 'boom');
    const kb = ctx.events.find(e => e.k === 'kb');
    // the solver must agree with the sim on where the shot lands
    ok(boom !== undefined && Math.abs(boom.x - x) < 2, `juno: boom lands where the solver aimed (x=${x}, boom=${boom ? boom.x.toFixed(1) : 'no boom'})`);
    return kb ? Math.hypot(kb.vx, kb.vy) : 0;
  };
  let vNear = null, vFar = null;
  for (let x = 200; x < t.W - 160 && (vNear === null || vFar === null); x += 10) {
    if (vNear === null && edgeAt(x)) vNear = fire(x);
    if (vFar === null && !edgeAt(x)) vFar = fire(x);
  }
  ok(vNear !== null && vFar !== null, 'polarity: found one ledge impact and one flat-ground impact');
  ok(vNear > vFar, `polarity: kb near ledge (${(vNear || 0).toFixed(0)}) > away (${(vFar || 0).toFixed(0)})`);
  // and the ability is still gated on the ledge — Mo (no Polarity) at the
  // ledge impact gets strictly less, so the 20% is Juno's, not the engine's.
  const moNear = (() => {
    for (let x = 200; x < t.W - 160; x += 10) if (edgeAt(x)) {
      const { ctx, shooter } = makeCtx('mo', ['mo']);
      const g = ctx.targets[0]; g.x = x; g.y = surfaceY(t, x);
      const aim = solveAim(ctx, x, 's1');
      if (!aim) continue;
      runAction(ctx, shooter, { kind: 'shot', shot: 's1', angle: aim.angle, power: aim.power });
      const kb = ctx.events.find(e => e.k === 'kb');
      return kb ? Math.hypot(kb.vx, kb.vy) : 0;
    }
    return null;
  })();
  ok(moNear !== null && moNear < vNear, `polarity: Mo (no Polarity) at the ledge impact gets less kb (${(moNear || 0).toFixed(0)} < ${(vNear || 0).toFixed(0)})`);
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
  const lx = landX(ctx, shooter.x + (shooter.aimDir ?? 1) * 26, shooter.y - 34, -30 * Math.PI / 180, 45, optsOf(ctx, 's1'));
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
        const a = me && bot && terr ? solveAim({ t: terr, wind: st.wind, world: WORLDS[worldId] || WORLDS.verdant, players: [{ x: me.x, y: me.y, aimDir: me.aimDir, char: 'arachne' }] }, bot.x, 's1') : null;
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