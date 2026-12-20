// Crater Kings — practice/quick-match bot.
// All angles sent to the server are in AIM space (0 = facing dir, up positive);
// the sim mirrors for backward-facing characters.
import { CHARACTERS, ITEMS } from '../shared/data.js';
import { previewTrajectory } from '../shared/sim.js';

export class Bot {
  constructor(pid) { this.pid = pid; }

  takeTurn(match, forceWeak = false) {
    const me = match.players.find(p => p.pid === this.pid);
    if (!me || !me.alive || match.over || match.currentPid !== this.pid) return;
    const ch = CHARACTERS[me.char];
    const enemies = match.players.filter(p => p.alive && p.team !== me.team);
    if (!enemies.length) return;
    const target = enemies.reduce((a, b) => (Math.hypot(a.x - me.x, a.y - me.y) < Math.hypot(b.x - me.x, b.y - me.y) ? a : b));
    const dx = target.x - me.x;

    // maybe reposition (part of this turn; turn continues to fire)
    if (!forceWeak && Math.random() < 0.4 && Math.abs(dx) > 350) {
      const steps = 1 + Math.floor(Math.random() * ch.stamina);
      if (process.env.CK_DEBUG) console.log('[bot] moving', Date.now() % 100000);
      match.handleAction(this.ws(match), { kind: 'move', dir: Math.sign(dx), steps });
    }
    if (process.env.CK_DEBUG) console.log('[bot] firing', Date.now() % 100000);
    this.fire(match, me, ch, target, forceWeak);
  }

  ws(match) {
    const slot = [...match.room.slots.values()].find(s => s.id === this.pid) || { id: this.pid };
    return { ck: { slot }, readyState: 1, send: () => {} };
  }

  fire(match, me, ch, target, forceWeak) {
    const t = match.terrain;
    const ox = me.x + ch.aimDir * 26, oy = me.y - 34;
    const aimAngle = this.aimAngle(oy - (target.y - 20), Math.abs(target.x - ox));

    let action = null;
    const myItems = Object.keys(me.loadout).filter(id => me.loadout[id] > 0);

    if (!forceWeak && me.ssReady && Math.random() < 0.85) {
      action = { kind: 'ss', angle: aimAngle, power: this.bestPower(match, t, ox, oy, aimAngle, target), targetX: target.x };
    } else if (!forceWeak && myItems.length && Math.random() < 0.5) {
      const itemId = myItems[Math.floor(Math.random() * myItems.length)];
      const it = ITEMS[itemId];
      if (it.kind === 'projectile' && it.hitscan) {
        action = { kind: 'item', item: itemId, angle: aimAngle };
      } else if (it.aim === 'point' && it.kind !== 'utility') {
        action = { kind: 'item', item: itemId, targetX: target.x + (Math.random() - 0.5) * 90, targetY: Math.max(20, target.y - 20 + (Math.random() - 0.5) * 60) };
      } else if (it.kind === 'placed') {
        action = { kind: 'item', item: itemId };
      } else if (it.kind === 'utility') {
        if (it.util === 'blink' || it.util === 'grapple') {
          action = { kind: 'item', item: itemId, targetX: Math.max(40, Math.min(t.W - 40, me.x - ch.aimDir * (140 + Math.random() * 260))), targetY: Math.max(30, me.y - 100 - Math.random() * 100) };
        } else if (it.util === 'bat' || it.util === 'prod') {
          action = { kind: 'item', item: itemId }; // only useful up close; wasted otherwise
        } else action = { kind: 'item', item: itemId };
      } else {
        action = { kind: 'item', item: itemId, angle: aimAngle, power: this.bestPower(match, t, ox, oy, aimAngle, target) };
      }
      // don't waste blink/grapple/bat at range
      if (it.kind === 'utility' && ['blink', 'grapple'].includes(it.util) && Math.abs(target.x - me.x) < 200) action = null;
    }

    if (!action) {
      const useS2 = !forceWeak && Math.random() < 0.35;
      action = { kind: 'shot', shot: useS2 ? 's2' : 's1', angle: aimAngle, power: this.bestPower(match, t, ox, oy, aimAngle, target) };
    }
    if (process.env.CK_DEBUG) console.log('[bot] dispatch', JSON.stringify(action).slice(0, 120));
    match.handleAction(this.ws(match), action);
  }

  aimAngle(dy, dx) {
    return Math.max(0.12, Math.min(1.45, Math.atan2(Math.max(25, dy), Math.max(50, dx))));
  }

  bestPower(match, t, ox, oy, aimAngle, target) {
    const worldAngle = CHARACTERS ? aimAngle : aimAngle; // aim space; mirror for preview
    const facing = match.players.find(p => p.pid === this.pid)?.facing ?? 1;
    // previewTrajectory takes WORLD angles (y-down): up = negative
    const ang = facing >= 0 ? -aimAngle : Math.PI + aimAngle;
    let best = 60, bd = 1e9;
    for (let p = 30; p <= 100; p += 4) {
      const pts = previewTrajectory(t, match.wind, match.world, ox, oy, ang, p);
      let d = 1e9;
      for (let i = 0; i < pts.length; i += 2) {
        const dd = Math.hypot(pts[i] - target.x, pts[i + 1] - (target.y - 20));
        if (dd < d) d = dd;
      }
      if (d < bd) { bd = d; best = p; }
    }
    best += (Math.random() - 0.5) * 16; // human-like error
    return Math.max(20, Math.min(100, best));
  }
}