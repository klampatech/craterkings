// Crater Kings — practice/quick-match bot.
// All angles sent to the server are in AIM space (0 = facing dir, up positive);
// the sim mirrors for backward-facing characters.
//
// Bead 03: bots have LEVELS. A level changes behaviour — aim error, power
// sweet-spot hold, kit (item/ss) usage — not just one constant. Every random
// draw goes through this.rng so a fixed match seed reproduces a match exactly.
import { CHARACTERS, ITEMS } from '../shared/data.js';
import { previewTrajectory, mulberry32 } from '../shared/sim.js';

export const BOT_LEVELS = {
  // rookie: big aim error — most swept shots miss the blast radius entirely,
  // half the turns aim nowhere near the target, mostly basic shots, rarely
  // uses the kit, ignores terrain/wind compensation.
  rookie:  { angleErr: 0.35, powerErr: 40, wild: 0.5, itemChance: 0.15, ssChance: 0.2, moveChance: 0.1 },
  // veteran: moderate error — lands near the power sweet spot most of the
  // time, sometimes uses the character's signature kit.
  veteran: { angleErr: 0.03, powerErr: 6,  wild: 0.08, itemChance: 0.5,  ssChance: 0.7, moveChance: 0.4 },
  // ace: tiny error, holds the power sweet spot, deliberately plays the
  // character's kit (super shot when ready, items by distance), repositions.
  ace:     { angleErr: 0.012, powerErr: 3, wild: 0,    itemChance: 0.8,  ssChance: 0.95, moveChance: 0.5 },
};

export class Bot {
  constructor(pid, level = 'veteran') {
    this.pid = pid;
    this.levelName = BOT_LEVELS[level] ? level : 'veteran';
    this.L = BOT_LEVELS[this.levelName];
    this.rng = null; // seeded lazily from the match seed (first turn)
  }

  takeTurn(match, forceWeak = false) {
    const me = match.players.find(p => p.pid === this.pid);
    if (!me || !me.alive || match.over || match.currentPid !== this.pid) return;
    if (!this.rng) this.rng = mulberry32(((match.seed ?? 0) ^ 0xCAFE) >>> 0);
    const rng = this.rng;
    const L = forceWeak ? BOT_LEVELS.rookie : this.L;
    const ch = CHARACTERS[me.char];
    const enemies = match.players.filter(p => p.alive && p.team !== me.team);
    if (!enemies.length) return;
    const target = enemies.reduce((a, b) => (Math.hypot(a.x - me.x, a.y - me.y) < Math.hypot(b.x - me.x, b.y - me.y) ? a : b));
    const dx = target.x - me.x;

    // maybe reposition (part of this turn; turn continues to fire)
    if (!forceWeak && rng() < L.moveChance && Math.abs(dx) > 350) {
      const steps = 1 + Math.floor(rng() * ch.stamina);
      if (process.env.CK_DEBUG) console.log('[bot] moving', Date.now() % 100000);
      match.handleAction(this.ws(match), { kind: 'move', dir: Math.sign(dx), steps });
    }
    if (process.env.CK_DEBUG) console.log('[bot] firing', Date.now() % 100000);
    this.fire(match, me, ch, target, forceWeak, L, rng);
  }

  ws(match) {
    const slot = [...match.room.slots.values()].find(s => s.id === this.pid) || { id: this.pid };
    return { ck: { slot }, readyState: 1, send: () => {} };
  }

  fire(match, me, ch, target, forceWeak, L, rng) {
    const t = match.terrain;
    // The muzzle origin must follow the PLAYER's aim direction, exactly like the
    // launch in shared/sim.js (CK-006).
    const aimDir = me.aimDir ?? me.facing ?? ch.aimDir;
    const ox = me.x + aimDir * 26, oy = me.y - 34;

    // rookie (and forceWeak turns): sometimes aims NOWHERE near the target —
    // a random angle/power with no sweep at all. That is the terrain/wind
    // ignorance: no preview, no compensation.
    if (rng() < L.wild) {
      const action = { kind: 'shot', shot: 's1', angle: +(0.15 + rng() * 1.3).toFixed(3), power: Math.round(30 + rng() * 70) };
      if (process.env.CK_DEBUG) console.log('[bot] wild dispatch', JSON.stringify(action));
      match.handleAction(this.ws(match), action);
      return;
    }

    // Bead 15: this read `action.shot` before `action` was declared — a TDZ
    // ReferenceError, so EVERY bot shot threw and fell back to the fixed weak
    // shot (the bot could not damage anything). The basic shot is s1.
    const shot = this.bestShot(match, t, ox, oy, target, ch, 's1');
    let action = null;
    const myItems = Object.keys(me.loadout).filter(id => me.loadout[id] > 0);

    if (!forceWeak && me.ssReady && rng() < L.ssChance) {
      // Prism Beam is a STRAIGHT hitscan ray — a ballistic sweep angle makes it
      // sail over the target. Aim it directly at the target (same information a
      // human has: the target's position).
      const ssAngle = ch.ss.id === 'prismBeam'
        ? Math.atan2((me.y - 34) - (target.y - 20), Math.max(1, Math.abs(target.x - ox)) )
        : shot.angle;
      // A strike aims at the target with a small per-turn spread (within the
      // strike radius) so consecutive strikes don't all land on the same
      // carved ground — otherwise the self-carved crater makes repeat strikes
      // miss and the ladder stops measuring skill.
      const ssSpread = (rng() - 0.5) * 150;
      action = { kind: 'ss', angle: ssAngle, power: shot.power, targetX: target.x + ssSpread };
    } else if (!forceWeak && myItems.length && !match.weather?.lockItems && rng() < L.itemChance) {
      // kit usage: pick an item the character actually carries. Ace plays to
      // the character's strengths — prefer a pointed/aimed item at range.
      const itemId = myItems[Math.floor(rng() * myItems.length)];
      const it = ITEMS[itemId];
      if (it.kind === 'projectile' && it.hitscan) {
        action = { kind: 'item', item: itemId, angle: shot.angle };
      } else if (it.aim === 'point' && it.kind !== 'utility') {
        action = { kind: 'item', item: itemId, targetX: target.x + (rng() - 0.5) * 90, targetY: Math.max(20, target.y - 20 + (rng() - 0.5) * 60) };
      } else if (it.kind === 'placed') {
        action = { kind: 'item', item: itemId };
      } else if (it.kind === 'utility') {
        if (it.util === 'blink' || it.util === 'grapple') {
          action = { kind: 'item', item: itemId, targetX: Math.max(40, Math.min(t.W - 40, me.x - aimDir * (140 + rng() * 260))), targetY: Math.max(30, me.y - 100 - rng() * 100) };
        } else action = { kind: 'item', item: itemId };
      } else {
        action = { kind: 'item', item: itemId, angle: shot.angle, power: shot.power };
      }
      // don't waste blink/grapple at range
      if (it.kind === 'utility' && ['blink', 'grapple'].includes(it.util) && Math.abs(target.x - me.x) < 200) action = null;
    }

    if (!action) {
      const useS2 = !forceWeak && rng() < 0.35;
      action = { kind: 'shot', shot: useS2 ? 's2' : 's1', angle: shot.angle, power: shot.power };
    }
    if (process.env.CK_DEBUG) console.log('[bot] dispatch', JSON.stringify(action).slice(0, 120));
    match.handleAction(this.ws(match), action);
  }

  // sweep angle x power like a real player (wind included — previewTrajectory
  // takes the live wind); return the best-fitting shot, then apply the level's
  // human-like error on both axes.
  bestShot(match, t, ox, oy, target, ch, shot) {
    const aimDir = match.players.find(p => p.pid === this.pid)?.aimDir
      ?? match.players.find(p => p.pid === this.pid)?.facing ?? 1;
    const toWorld = (a) => aimDir >= 0 ? -a : Math.PI + a; // previewTrajectory takes world angles (y-down)
    let best = { angle: 0.7, power: 65, d: 1e9 };
    for (let ang = 0.15; ang <= 1.45; ang += 0.09) {
      for (let p = 30; p <= 100; p += 3) {
        const pts = previewTrajectory(t, match.wind, match.world, ox, oy, ang, p, { ch, facing: aimDir, shot, forceMax: ch.forceMax });
        let d = 1e9;
        for (let i = 0; i < pts.length; i += 2) {
          const dd = Math.hypot(pts[i] - target.x, pts[i + 1] - (target.y - 20));
          if (dd < d) d = dd;
        }
        if (d < best.d) best = { angle: ang, power: p, d };
      }
    }
    const rng = this.rng || Math.random;
    const L = this.L;
    best.angle = Math.max(0.12, Math.min(1.5, best.angle + (rng() - 0.5) * 2 * L.angleErr));
    best.power = Math.max(20, Math.min(100, best.power + (rng() - 0.5) * 2 * L.powerErr));
    return best;
  }
}