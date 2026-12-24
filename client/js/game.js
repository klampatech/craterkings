// Crater Kings — in-match renderer, input, and replay engine.
import { CHARACTERS, ITEMS, WORLDS, CELL } from '../../shared/data.js';
import { genTerrain, findSpawns, solidAt, surfaceY, previewTrajectory, makeProj, powerToSpeed, mulberry32 } from '../../shared/sim.js';
import { ASSET, loadImage, loadedImage, preload, manifestP, hasAsset } from './assets.js';
import { audio } from './audio.js';
import { drawCharacterModel } from './models.js';
import { flightShape, trailParticle, drawImpact, shotSig } from './shotfx.js';
import { itemSig, drawItemGlyph } from './itemfx.js';

const TAU = Math.PI * 2;

// Placeholder-art mode: the generated sprite images are disabled until the art set is
// replaced (the current batch has inconsistent facing — some sprites face left, some
// front — while the renderer assumes all of them face right). The procedural renderer
// below draws every character from its `shape` + palette, and it honours facing, so it
// is a correct stand-in. Flip this back to true when the replacement art lands.
const USE_GENERATED_SPRITES = false;

// The one keymap the in-match handler, the "?" overlay and the Settings panel all
// describe. Keys are matched on e.key (lower-cased) / e.code in bindInput().
const KEYMAP = [
  ['Move', 'A / D  or  ← / →'],
  ['Aim angle', '↑ / ↓   (Shift = coarse)'],
  ['Charge & fire', 'Space  or  left mouse'],
  ['Shot 1 / 2 / Super Shot', '1 / 2 / 3'],
  ['Loadout item 1–6', '4 – 9'],
  ['USE selected item', 'U  or  0'],
  ['Cycle weapons & items', 'Tab'],
  ['Leave match', 'Esc'],
  ['This help', '?'],
];

export class Game {
  constructor(msg, hooks) {
    const matchInfo = msg.match || msg;
    this.info = matchInfo;
    this.hooks = hooks;
    this.me = matchInfo.players.find(p => p.pid === hooks.myId) || matchInfo.players[0];
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.send = hooks.send;

    // terrain (regenerate deterministically from seed)
    this.terrain = genTerrain(matchInfo.worldId, matchInfo.seed, matchInfo.size);
    this.applyCraters(matchInfo.craterLog || []);
    this.buildTerrainCanvas();
    this.buildSky();
    this.loadGeneratedArt();

    this.W = this.terrain.W; this.H = this.terrain.H;
    this.zoomMult = 1;
    this.zoom = 0.7;
    this.cam = { x: this.W / 2, y: this.H / 2 };
    this.camTarget = { x: this.W / 2, y: this.H / 2 };
    this.shake = 0;

    this.players = [];
    this.objects = [];
    this.drones = null;
    this.wind = matchInfo.wind || 0;
    this.roundNum = 1;
    this.currentPid = null;
    this.timer = 30;
    this.phase = 'play';
    this.turnOrder = [];
    this.myTurn = false;

    this.weapon = 's1';
    this.power = 0; this.charging = false; this.chargeDir = 1;
    this.lastPower = null; // where the previous shot's meter stopped — marked on the gauge
    this.aimAngle = 0.7;
    this.mouseWorld = { x: 0, y: 0 };
    this.pointTarget = null;
    this.replayQ = []; this.curAnim = null; this.playing = false;
    this.curShotSig = null;   // bead 09: visual signature of the shot in flight
    this.fxImp = [];          // bead 09: impact scorch/debris FX
    this.replaySpeed = 1.7;
    this.liveFx = { trail: null, burrow: null };
    this.tell = null;
    this.beams = [];
    this.particles = []; this.floaters = []; this.flashes = [];
    this.lastState = null;
    this.over = false;

    this.bindUI();
    this.bindInput();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  // ---------------------------------------------------- network
  handle(m) {
    switch (m.t) {
      case 'state': this.onState(m); break;
      case 'shot': audio.fire(); this._firedAt = performance.now(); this.replayQ.push({ kind: 'shot', m }); this.pumpReplay(); break;
      case 'events': this.replayQ.push({ kind: 'events', m }); this.pumpReplay(); break;
      case 'yourTurn': this.onYourTurn(m); audio.turn(); break;
      case 'wind': this.wind = m.wind; this.drawWindArrow(); { const svg = document.getElementById('windArrowSvg'); if (svg) { svg.classList.add('gust'); setTimeout(() => svg.classList.remove('gust'), 1500); } } break;
      case 'crate': {
        const cp = this.players.find(q => q.pid === m.pid);
        if (cp) { cp.loadout = cp.loadout || {}; cp.loadout[m.item] = (cp.loadout[m.item] || 0) + 1; }
        if (this.lastState) {
          const lp = (this.lastState.players || []).find(q => q.pid === m.pid);
          if (lp) { lp.loadout = lp.loadout || {}; lp.loadout[m.item] = (lp.loadout[m.item] || 0) + 1; }
        }
        this.updateWeaponBar();
        this.floatText(`📦 ${ITEMS[m.item]?.name || m.item} +1`, null, '#ffd166'); audio.crate(); this.spawnBurst(this.players.find(p=>p.pid===m.pid)?.x ?? this.cx, this.players.find(p=>p.pid===m.pid)?.y ?? this.cy, '#ffd166', 14);
        break;
      }
      case 'droneDown': this.floatText('🎯 +10!', { x: m.x, y: m.y }, '#00e5ff'); this.spawnBurst(m.x, m.y, '#00e5ff', 24); break;
      case 'respawn': { const p = this.players.find(q => q.pid === m.pid); if (p) { p.x = m.x; p.y = m.y; p.alive = true; p.hp = p.hpMax; } break; }
      case 'taunt': this.floatText(TAUNTS[m.i] || '💬', null, '#fff', m.pid); break;
      case 'yourTurn': this.tell = { kind: 'yourturn', until: performance.now() + 500 };
      case 'gameover': this.tell = { kind: 'gameover', until: performance.now() + 2500, text: 'GAME OVER — ' + (CHARACTERS[m.char]?.name || '') }; this.onGameOver(m); break;
    }
  }

  onState(m) {
    if (this.playing) { this.pendingState = m; return; }
    this.applyState(m);
  }
  applyState(m) {
    this.lastState = m;
    this.wind = m.wind ?? this.wind;
    this.roundNum = m.roundNum || this.roundNum;
    this.currentPid = m.currentPid;
    // CK-002: turn ownership is derived from the authoritative state, not from the
    // one-way `yourTurn` notification. The server sends the first actor's `yourTurn`
    // from inside the Match constructor — before the `matchStart` packet — so a
    // notification-only flag was always false on the opening turn ("It's my turn but
    // I can't shoot"). The state carries `currentPid` on every message, so the client
    // can never drift from the server's notion of whose turn it is.
    this.myTurn = m.currentPid === this.hooks.myId;
    this.timer = m.timer ?? this.timer;
    this.objects = m.objects || [];
    if (m.drones !== undefined) this.drones = m.drones;
    this.turnOrder = m.turnOrder || [];
    for (const sp of m.players) {
      let p = this.players.find(q => q.pid === sp.pid);
      if (!p) { p = { pid: sp.pid }; this.players.push(p); }
      Object.assign(p, sp);
    }
    this.updateHUD();
  }

  onYourTurn(m) {
    this.myTurn = m.pid === this.hooks.myId;
    this.currentPid = m.pid;
    this.timer = m.turnTime;
    this.pointTarget = null;
    this.moveUsed = 0;
    if (this.myTurn) {
      if (!this.playing) this.banner(`YOUR TURN — ${Math.round(this.timer)}s`);
      this.weapon = this.ssAvailable() ? 'ss' : 's1';
    } else {
      const p = this.players.find(q => q.pid === m.pid);
      this.banner(`${p ? p.name : '?'}'s turn`);
    }
    this.updateWeaponBar();
  }

  onGameOver(m) {
    this.over = true;
    clearTimeout(this._bannerT);
    document.getElementById('turnBanner')?.classList.add('hidden');
    document.getElementById('replayHint')?.classList.add('hidden');
    const el = document.getElementById('results');
    el.classList.remove('hidden');
    const wt = document.getElementById('winnerText');
    // 02a: the results screen always says the winner AND the reason —
    // "You won" with no reason is not acceptable.
    const REASON = { damage: 'by damage', ringout: 'by ringout', beacon: 'by beacon', draw: 'draw — both teams are out', aborted: 'match abandoned' };
    const why = REASON[m.reason] || m.reason || '';
    if (m.winner) {
      const head = m.winner === 'red' ? 'Red team wins!' : m.winner === 'blue' ? 'Blue team wins!' : 'Draw!';
      wt.textContent = why ? `${head} · ${why}` : head;
      const winner = (m.stats || []).find(s => s.team === m.winner);
      const art = document.getElementById('victoryArt');
      if (winner) { art.src = ASSET.card(winner.char); art.style.display = ''; }
      else art.style.display = 'none';
    } else { wt.textContent = 'Match abandoned' + (m.aborted ? ` (${m.aborted})` : ''); document.getElementById('victoryArt').style.display = 'none'; }
    const rows = (m.stats || []).map(s => {
      const gold = 50 + s.kills * 50 + (s.ringouts || 0) * 30 + Math.round(s.dealt / 20);
      return `<div class="res-row"><span class="res-teambar ${s.team}"></span>
        <img src="${ASSET.portrait(s.char)}" alt="" onerror="this.style.opacity=.25">
        <b class="rname">${s.name}${s.bot ? ' 🤖' : ''} (${s.team})</b>
        <span class="rdmg">${s.dealt} dmg</span><span class="rko">${s.kills} KOs · ${s.ringouts || 0} ROs</span>
        <b class="rgold">+${gold} Gold</b></div>`;
    }).join('');
    const meta = `<div class="res-row" style="justify-content:center;opacity:.75;font-size:12px">Shots fired: ${m.shots ?? 0}${m.reason ? ` · reason: ${m.reason}` : ''}</div>`;
    document.getElementById('finalStats').innerHTML = meta + (rows || '<div class="res-row">No stats</div>');
  }

  // ---------------------------------------------------- replay
  pumpReplay() {
    if (this.playing || !this.replayQ.length) return;
    const job = this.replayQ.shift();
    const m = job.m;
    this.playing = true;
    this.liveFx.trail = null; this.liveFx.burrow = null;
    // remember which projectile art to draw for this replay
    this.pendingProjId = null;
    if (job.kind === 'shot' && m.t === 'item' && ITEMS[m.item]) this.pendingProjId = m.item;
    document.getElementById('replayHint').classList.remove('hidden');
    this.curAnim = { events: m.events || [], idx: 0, t: 0, final: m };
    // pre-apply move events immediately for snappiness
    this.stepReplay(0);
  }
  stepReplay(dt) {
    const a = this.curAnim;
    if (!a) return;
    a.t += dt * this.replaySpeed;
    while (a.idx < a.events.length) {
      const ev = a.events[a.idx];
      const dur = this.eventDuration(ev);
      if (a.t < dur) break;
      a.t -= dur;
      this.renderEvent(ev, true);
      a.idx++;
    }
    // continuous anims
    const curEv = a.events[a.idx];
    if (curEv) this.renderEvent(curEv, false, a.t / Math.max(0.001, this.eventDuration(curEv)));
    if (a.idx >= a.events.length) this.finishReplay();
  }
  finishReplay() {
    const a = this.curAnim;
    if (!a) return;
    const m = a.final;
    if (m.players) for (const sp of m.players) {
      let p = this.players.find(q => q.pid === sp.pid);
      if (!p) { p = { pid: sp.pid }; this.players.push(p); }
      Object.assign(p, sp);
    }
    if (m.objects) this.objects = m.objects;
    if (m.drones !== undefined) this.drones = m.drones;
    if (m.wind !== undefined) this.wind = m.wind;
    if (this.pendingState) { const ps = this.pendingState; this.pendingState = null; this.applyState(ps); }
    this.curAnim = null; this.playing = false;
    this.liveFx.trail = null; this.liveFx.burrow = null;
    document.getElementById('replayHint').classList.add('hidden');
    this.updateHUD();
    if (this.myTurn && !this.over) { this.banner(`YOUR TURN — ${Math.round(this.timer)}s`); this.updateWeaponBar(); }
    this.pumpReplay();
  }
  skipReplay() {
    const a = this.curAnim;
    if (!a || !this.playing) return;
    while (a.idx < a.events.length) { this.renderEvent(a.events[a.idx], true); a.idx++; }
    this.finishReplay();
  }
  eventDuration(ev) {
    switch (ev.k) {
      case 'trail': return ev.frames.length / 2 / 60;
      case 'boom': audio.boom(); return 0.5;
      case 'beam': return 0.3;
      case 'burrow': return ev.frames.length / 2 / 60;
      case 'die': audio.death(); return 0.7;
      case 'fire': return 0.12;
      case 'impact': return 0.1;
      case 'meteor': return 0.35;
      case 'satbeam': case 'thorbeam': return 0.6;
      case 'stormcall': return 0.7;
      case 'monolith': return 0.5;
      case 'magnet': return 0.5;
      case 'dmg': return 0.25;
      default: return 0.05;
    }
  }
  // render one event; done=true means fully elapsed (fire final visuals), else progress in [0,1)
  renderEvent(ev, done, prog = 1) {
    switch (ev.k) {
      case 'trail':
        // animated in draw() via liveFx (drawing here would be overwritten by the scene pass)
        if (!done) this.liveFx.trail = { ev, prog };
        break;
      case 'boom':
        if (done || !this._boomSeen?.has(ev)) {
          if (!done && !this._boomStarted?.has(ev)) {
            this._boomStarted = this._boomStarted || new Set();
            this._boomStarted.add(ev);
            this.spawnBurst(ev.x, ev.y, BOOM_COLORS[ev.type] || '#FFB347', Math.floor(ev.r / 3));
            this.flashes.push({ x: ev.x, y: ev.y, r: ev.r, t: 0 });
            this.shake = Math.min(14, this.shake + ev.r / 12);
            this.playSound('boom');
          }
        }
        break;
      case 'terr':
        if (!done && !this._terrSeen?.has(ev)) {
          this._terrSeen = this._terrSeen || new Set(); this._terrSeen.add(ev);
        }
        if (done) { this.applyCraterOps(ev.ops); const op = (ev.ops || [])[0]; const mp = this.players.find(p => p.pid === this.myId); if (op) { this.spawnBurst(op.x, mp ? mp.y : this.cy, '#c9a066', 12); this.tell = { kind: 'craterrim', until: performance.now() + 900, x: op.x, y: mp ? mp.y : this.cy }; } }
        break;
      case 'kb': {
        const kp = this.players.find(p => p.pid === ev.pid);
        if (kp) this.spawnBurst(kp.x, kp.y, '#ffd166', 10);
        break;
      }
      case 'dmg': { this.tell = { kind: 'hitflash', until: performance.now() + 400 };
        if (ev.shield) this.spawnBurst((this.players.find(p => p.pid === ev.pid) || {}).x ?? this.cx, (this.players.find(p => p.pid === ev.pid) || {}).y ?? this.cy, '#9adcf0', 10);
        if (done) {
          const p = this.players.find(q => q.pid === ev.pid);
          this.floatText(`-${ev.amount}`, p ? { x: p.x, y: p.y - 60 } : null, ev.shield ? '#7ecbff' : '#ff6b6b', ev.pid);
        }
        break;
      }
      case 'heal': {
        if (done) { const p = this.players.find(q => q.pid === ev.pid); this.floatText(`+${ev.amount}`, p ? { x: p.x, y: p.y - 60 } : null, '#66ff88', ev.pid); }
        break;
      }
      case 'beam':
        if (!this._beamSeen?.has(ev)) {
          (this._beamSeen = this._beamSeen || new Set()).add(ev);
          this.beams.push({ pts: ev.pts, color: '#e0aaff', t: 0, ttl: 0.5 });
        }
        break;
      case 'move': {
        const p = this.players.find(q => q.pid === ev.pid);
        if (p) { p.x = ev.x; p.y = ev.y; p.grounded = true; p.airborne = false; }
        break;
      }
      case 'face': {
        // Turning is instant on the client: mirror the server's facing into the local player
        // object so the sprite and the aim mirror flip on the next frame, without waiting
        // for the state message to land.
        const p = this.players.find(q => q.pid === ev.pid);
        if (p) { p.facing = ev.dir; p.aimDir = ev.dir; }
        break;
      }
      case 'die':
        if (done) {
          const p = this.players.find(q => q.pid === ev.pid);
          if (p) {
            p.alive = false;
            this.floatText(ev.cause === 'ringout' ? 'RING OUT!' : ev.cause === 'void' ? 'LOST TO THE VOID' : 'K.O.!', { x: p.x, y: p.y - 50 }, '#ffd166', ev.pid);
            this.spawnBurst(p.x, p.y - 20, '#ffd166', 30);
          }
        }
        break;
      case 'fire': this.playSound('fire'); break;
      case 'meteor':
        if (!this._metSeen?.has(ev)) {
          this._metSeen = this._metSeen || new Set(); this._metSeen.add(ev);
          this.flashes.push({ x: ev.x, y: 0, r: 0, t: -0.3, meteor: ev.x });
        }
        break;
      case 'satbeam':
        if (!this._beamSeen?.has(ev)) {
          (this._beamSeen = this._beamSeen || new Set()).add(ev);
          this.beams.push({ pts: [[ev.x, -100], [ev.x, this.H]], color: '#00e5ff', t: 0, ttl: 0.6 });
          this.playSound('beam');
        }
        break;
      case 'thorbeam':
        if (!this._beamSeen?.has(ev)) {
          (this._beamSeen = this._beamSeen || new Set()).add(ev);
          this.beams.push({ pts: [[ev.x, -100], [ev.x, this.H]], color: '#5CE1FF', t: 0, ttl: 0.6 });
          this.playSound('beam');
        }
        break;
      case 'stormcall': this.flashes.push({ x: ev.x, y: ev.y, r: 220, t: 0, storm: true }); break;
      case 'monolith': this.flashes.push({ x: ev.x, y: 60, r: 0, t: -0.2, monolith: true }); break;
      case 'magnet': this.flashes.push({ x: ev.x, y: ev.y, r: 200, t: 0, magnet: true }); break;
      case 'burrow':
        if (!done) this.liveFx.burrow = { ev, prog };
        break;
      case 'impact': this.spawnBurst(ev.x, ev.y, ev.color || '#FFD166', 5);
        if (this.curShotSig) { this.fxImp.push({ x: ev.x, y: ev.y, sig: this.curShotSig, t: 0 }); if (this.fxImp.length > 12) this.fxImp.shift(); }
        break;
      case 'strikeImpact': this.flashes.push({ x: ev.x, y: ev.y, r: 60, t: 0 }); break;
      case 'walkerArrive': this.playSound('boom'); break;
      case 'fuseTick': case 'turretFire': this.playSound('fire'); break;
      case 'mineTrigger': this.playSound('boom'); break;
      case 'glide': case 'boost': case 'melee': case 'blink': case 'grapple': break;
      default: break;
    }
  }

  // ---------------------------------------------------- terrain
  buildTerrainCanvas() {
    const t = this.terrain;
    this.tcan = document.createElement('canvas');
    this.tcan.width = t.W; this.tcan.height = t.H;
    this.tctx = this.tcan.getContext('2d');
    this.redrawTerrain();
  }
  redrawTerrain() {
    const t = this.terrain, w = t.world;
    const c = this.tctx;
    c.clearRect(0, 0, t.W, t.H);
    const rnd = mulberry32(1234);
    for (let cy = 0; cy < t.rows; cy++) {
      for (let cx = 0; cx < t.cols; cx++) {
        const v = t.grid[cy * t.cols + cx];
        if (!v) continue;
        const x = cx * CELL, y = cy * CELL;
        let col;
        if (v === 3) col = w.girders && this.hash(cx, cy) % 5 === 0 ? w.accent : '#7a828f';
        else {
          const top = !this.cellSolid(cx, cy - 1);
          const depth = cy / t.rows;
          if (top) col = w.ground;
          else if (depth > 0.75) col = shade(w.rock, -18);
          else col = shade(w.rock, 0);
          const n = this.hash(cx, cy) % 14;
          if (n < 3) col = shade(col, -12); else if (n > 11) col = shade(col, 10);
        }
        c.fillStyle = col;
        c.fillRect(x, y, CELL, CELL);
        if (v === 3) { c.fillStyle = '#00000030'; c.fillRect(x, y + CELL - 2, CELL, 2); }
      }
    }
    // top grass edge highlight
    c.fillStyle = w.accent + '55';
    for (let cx = 0; cx < t.cols; cx++) {
      for (let cy = 1; cy < t.rows; cy++) {
        if (t.grid[cy * t.cols + cx] && !t.grid[(cy - 1) * t.cols + cx]) { c.fillRect(cx * CELL, cy * CELL, CELL, 2); break; }
      }
    }
  }
  hash(x, y) { let h = (x * 374761393 + y * 668265263) ^ (x * 1274126177); h = (h ^ (h >> 13)) * 1103515245; return Math.abs(h); }
  cellSolid(cx, cy) {
    const t = this.terrain;
    if (cx < 0 || cy < 0 || cx >= t.cols || cy >= t.rows) return false;
    return t.grid[cy * t.cols + cx] > 0;
  }
  applyCraters(log) {
    for (const op of log) {
      if (op.fill) {
        // plank: fill rect
        for (let y = Math.floor(op.y / CELL); y <= Math.floor((op.y + (op.h || 12)) / CELL); y++)
          for (let x = Math.floor(op.x / CELL); x <= Math.floor((op.x + (op.w || 96)) / CELL); x++)
            if (x >= 0 && y >= 0 && x < this.terrain.cols && y < this.terrain.rows) this.terrain.grid[y * this.terrain.cols + x] = 1;
      } else {
        const cx = Math.floor(op.x / CELL), cy = Math.floor(op.y / CELL);
        if (cx >= 0 && cy >= 0 && cx < this.terrain.cols && cy < this.terrain.rows) this.terrain.grid[cy * this.terrain.cols + cx] = 0;
      }
    }
  }
  applyCraterOps(ops) {
    if (!ops?.length) return;
    const c = this.tctx;
    for (const op of ops) {
      const cx = Math.floor(op.x / CELL), cy = Math.floor(op.y / CELL);
      if (cx < 0 || cy < 0 || cx >= this.terrain.cols || cy >= this.terrain.rows) continue;
      this.terrain.grid[cy * this.terrain.cols + cx] = 0;
      c.clearRect(op.x, op.y, CELL, CELL);
    }
    this.terrainDirty = true;
  }

  // ---------------------------------------------------- generated art
  loadGeneratedArt() {
    const w = this.terrain.world;
    this.worldBgUrl = ASSET.world(w.id);
    this.terrainTexUrl = ASSET.terrain(w.id);
    this.vfxUrl = ASSET.vfx();
    manifestP.then((man) => {
      const urls = [];
      if ((man.worlds || []).includes(w.id)) urls.push(this.worldBgUrl);
      if ((man.terrain || []).includes(w.id)) urls.push(this.terrainTexUrl);
      if ((man.misc || []).includes('vfx')) urls.push(this.vfxUrl);
      if (USE_GENERATED_SPRITES) for (const ch of Object.values(CHARACTERS)) if ((man.sprites || []).includes(ch.id)) urls.push(ASSET.sprite(ch.id));
      for (const id of Object.keys(ITEMS)) if ((man.items || []).includes(id)) urls.push(ASSET.item(id));
      return preload(urls);
    }).then(() => { this.applyTerrainTexture(); this.drawSkyCanvas(w); });
  }
  applyTerrainTexture() {
    const img = loadedImage(this.terrainTexUrl);
    if (!img || !this.tcan) return;
    const t = this.terrain;
    const c = this.tctx;
    c.save();
    c.globalCompositeOperation = 'source-atop';
    c.globalAlpha = 0.28;
    const pat = c.createPattern(img, 'repeat');
    if (pat) { c.fillStyle = pat; c.fillRect(0, 0, t.W, t.H); }
    c.restore();
  }

  // ---------------------------------------------------- sky
  buildSky() {
    const w = this.terrain.world;
    this.sky = document.createElement('canvas');
    this.sky.width = 2000; this.sky.height = 1200;
    this.drawSkyCanvas(w);
  }
  drawSkyCanvas(w) {
    const c = this.sky.getContext('2d');
    const img = loadedImage(this.worldBgUrl);
    if (img) {
      // cover-fit the generated parallax background
      const s = Math.max(2000 / img.width, 1200 / img.height);
      const dw = img.width * s, dh = img.height * s;
      c.drawImage(img, (2000 - dw) / 2, (1200 - dh) / 2, dw, dh);
      return;
    }
    // fallback: procedural gradient sky
    const g = c.createLinearGradient(0, 0, 0, 1200);
    g.addColorStop(0, w.sky[0]); g.addColorStop(1, w.sky[1]);
    c.fillStyle = g; c.fillRect(0, 0, 2000, 1200);
    const rnd = mulberry32(this.info.seed ^ 77);
    if (w.stars || w.id === 'metro') {
      c.fillStyle = '#ffffff';
      for (let i = 0; i < (w.stars ? 260 : 90); i++) {
        c.globalAlpha = 0.3 + rnd() * 0.7;
        c.fillRect(rnd() * 2000, rnd() * (w.stars ? 1200 : 500), rnd() < 0.1 ? 3 : 2, rnd() < 0.1 ? 3 : 2);
      }
      c.globalAlpha = 1;
    }
    if (w.city) { // skyline silhouette
      c.fillStyle = '#0a0c22';
      let x = 0;
      while (x < 2000) {
        const bw = 40 + rnd() * 90, bh = 150 + rnd() * 420;
        c.fillRect(x, 1200 - bh, bw, bh);
        // windows
        c.fillStyle = '#FFD93D22';
        for (let wy = 1200 - bh + 14; wy < 1180; wy += 26) for (let wx = x + 8; wx < x + bw - 8; wx += 20) if (rnd() < 0.4) c.fillRect(wx, wy, 8, 12);
        c.fillStyle = '#0a0c22';
        x += bw + 8 + rnd() * 30;
      }
    }
    if (!w.stars && !w.city) { // distant hills
      c.fillStyle = shade(w.sky[0], -25) + 'aa';
      c.beginPath(); c.moveTo(0, 1200);
      for (let x = 0; x <= 2000; x += 40) c.lineTo(x, 850 + Math.sin(x * 0.01 + rnd()) * 90 - rnd() * 40);
      c.lineTo(2000, 1200); c.fill();
    }
    if (w.lava) { c.fillStyle = '#FF6B3522'; c.fillRect(0, 1050, 2000, 150); }
  }

  // ---------------------------------------------------- coords
  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = window.innerWidth * dpr;
    this.canvas.height = window.innerHeight * dpr;
    this.dpr = dpr;
    this.applyZoom();
  }
  applyZoom() {
    if (!this.terrain) return;
    const fit = Math.min(this.canvas.width / (this.W + 240), this.canvas.height / (this.H + 300));
    this.zoom = Math.max(0.35, Math.min(fit * (this.zoomMult || 1), 3.2));
  }
  sx(x) { return (x - this.cam.x) * this.zoom + this.canvas.width / 2; }
  sy(y) { return (y - this.cam.y) * this.zoom + this.canvas.height / 2; }
  toWorld(px, py) { return { x: (px - this.canvas.width / 2) / this.zoom + this.cam.x, y: (py - this.canvas.height / 2) / this.zoom + this.cam.y }; }

  // ---------------------------------------------------- input
  bindInput() {
    const cv = this.canvas;
    cv.addEventListener('mousemove', (e) => {
      const r = cv.getBoundingClientRect();
      const px = (e.clientX - r.left) * this.dpr, py = (e.clientY - r.top) * this.dpr;
      this.mouseWorld = this.toWorld(px, py);
      this.updateAim();
    });
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomMult = Math.max(0.5, Math.min(3.2, this.zoomMult * (e.deltaY < 0 ? 1.12 : 0.9)));
      this.applyZoom();
    }, { passive: false });
    cv.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      if (this.playing) { this.skipReplay(); return; }
      if (!this.myTurn || this.over) return;
      const it = this.selectedItem();
      if (it) {
        if (it.aim === 'point') { this.firePoint(); return; }
        if (it.aim === 'self' || it.aim === 'none') return; // fire via the USE button
      }
      if (this.tapMode() && this.charging) this.releaseCharge();
      else this.startCharge();
    });
    // In tap mode the mouse release does NOT fire — only the second click does.
    window.addEventListener('mouseup', () => { if (!this.tapMode()) this.releaseCharge(); });
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    window.addEventListener('keydown', (e) => {
      // Never steal keys from a focused text field (match chat, name entry).
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      // "?" toggles the controls cheat sheet — available at any time, even off-turn.
      if (e.key === '?') { e.preventDefault(); this.toggleControls(); return; }
      if (e.code === 'Space' || e.key === ' ') {
        if (this.myTurn && !this.playing && !this.over) {
          e.preventDefault();
          if (!e.repeat) {
            // Tap mode: the first tap starts the meter, the second one fires.
            // Hold mode: held to charge, released to fire (see the keyup handler).
            if (this.tapMode() && this.charging) this.releaseCharge();
            else this.startCharge();
          }
        }
        return;
      }
      // Esc (back / leave) works at any time; everything else needs your turn.
      if (e.key === 'Escape') { this.leaveMatch(); return; }
      if (!this.myTurn || this.playing || this.over) return;
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); this.adjustAim(e.key === 'ArrowUp' ? 1 : -1, e.shiftKey ? 2 : 0.5); return; }
      if (k === 'a' || k === 'arrowleft') { this.move(-1); return; }
      if (k === 'd' || k === 'arrowright') { this.move(1); return; }
      // CK-006: Q/E turn to face left/right. Free in stamina (only moving costs); the
      // gun and sprite swing with the body. Q = face left, E = face right.
      if (k === 'q') { this.face(-1); return; }
      if (k === 'e') { this.face(1); return; }
      if (k === '1') { this.setWeapon('s1'); return; }
      if (k === '2') { this.setWeapon('s2'); return; }
      if (k === '3') { this.setWeapon(this.ssAvailable() ? 'ss' : 's1'); return; }
      if (k >= '4' && k <= '9') { this.selectLoadoutSlot(parseInt(k, 10) - 4); return; }
      if (k === '0' || k === 'u') { this.useSelected(); return; }
      if (e.key === 'Tab') { e.preventDefault(); this.cycleWeapon(e.shiftKey ? -1 : 1); return; }
    });
    window.addEventListener('keyup', (e) => {
      // In tap mode the release does NOT fire — only the second tap does.
      if ((e.code === 'Space' || e.key === ' ') && !this.tapMode()) this.releaseCharge();
    });
  }
  // Charge mode: "hold" (default) charges while the key/button is held and fires on
  // release. "tap" starts the meter on the first tap and fires on the second. Selected
  // in Settings → Controls; persisted through main.js on window.__ckChargeTap.
  tapMode() { return !!window.__ckChargeTap; }
  startCharge() {
    if (this.charging) return;
    this.charging = true; this.power = 0; this.chargeDir = 1;
    this.updateLastPowerMarker();
    document.getElementById('powerWrap').classList.remove('hidden');
  }
  releaseCharge() {
    if (!this.charging) return;
    this.charging = false;
    document.getElementById('powerWrap').classList.add('hidden');
    if (this.myTurn && !this.playing && !this.over) this.fireShot();
  }
  // Tick on the gauge marking where the previous shot's power stopped, so every shot is
  // a calibration against the last one. Hidden until there is something to mark.
  updateLastPowerMarker() {
    const el = document.getElementById('powerLast');
    if (!el) return;
    if (this.lastPower == null) { el.style.display = 'none'; return; }
    el.style.display = '';
    el.style.left = this.lastPower + '%';
  }
  move(dir) {
    const me = this.players.find(p => p.pid === this.hooks.myId);
    if (!me) return;
    const ch = CHARACTERS[me.char];
    if ((this.moveUsed || 0) >= ch.stamina) { this.toast('No stamina left this turn'); return; }
    this.moveUsed = (this.moveUsed || 0) + 1;
    // A/D turns you toward the way you move: facing is free in stamina, and you always
    // fire the way you face. Send the free `face` action first, then step.
    const want = dir >= 0 ? 1 : -1;
    if ((me.aimDir ?? me.facing ?? want) !== want) this.send({ t: 'face', dir: want });
    this.send({ t: 'move', dir, steps: 1 });
  }
  // CK-006: turning is free in stamina — only moving costs. Facing/aimDir are player-owned,
  // so the gun swings with the body. The server validates and echoes the new facing back.
  face(dir) {
    if (!this.myTurn || this.playing || this.over) return;
    const me = this.players.find(p => p.pid === this.hooks.myId);
    const d = dir >= 0 ? 1 : -1;
    if (me && (me.aimDir || 1) === d) return; // already facing that way — nothing to send
    this.send({ t: 'face', dir: d });
  }
  updateAim() {
    const me = this.players.find(p => p.pid === this.hooks.myId);
    if (!me) return;
    // Aim relative to the PLAYER's aim direction, not the character's constant.
    // The muzzle sits 26px in front of the machine, on the side being aimed at —
    // the same origin the sim launches from (shared/sim.js `launch()`).
    const aimDir = me.aimDir ?? me.facing ?? 1;
    const ox = me.x + aimDir * 26, oy = me.y - 34;
    const dx = (this.mouseWorld.x - ox) * (aimDir === -1 ? -1 : 1);
    const dy = oy - this.mouseWorld.y;
    let a = Math.atan2(Math.max(-40, dy), Math.max(6, dx));
    this.aimAngle = Math.max(-0.25, Math.min(1.55, a));
    this.updateAngleDial();
  }
  // Keyboard aiming: nudge the angle by `deg` degrees (0.5 fine, 2 with Shift).
  // The mouse stays the faster path, but the keyboard no longer loses to it — the
  // angle is a first-class value the arrows move, and the preview follows.
  adjustAim(dir, deg) {
    this.aimAngle = Math.max(-0.25, Math.min(1.55, this.aimAngle + dir * deg * Math.PI / 180));
    this.updateAngleDial();
  }
  // Keys 4–9 select loadout slots 1–6, in the same order the weapon bar numbers them
  // (Object.entries of the player's loadout, i.e. selection order).
  selectLoadoutSlot(n) {
    const me = this.players.find(p => p.pid === this.hooks.myId);
    if (!me) return;
    const ids = Object.keys(me.loadout || {});
    if (n >= ids.length) { this.toast('No item in that slot'); return; }
    const id = ids[n];
    if (!((me.loadout[id] || 0) > 0)) { this.toast('No ammo left'); return; }
    this.setWeapon('i:' + id);
  }
  // U / 0 deploys the selected item — the keyboard twin of the on-screen USE button.
  setTell(id) {
    const now = performance.now();
    if (id === 'grappleLine') this.tell = { kind: 'grapple', until: now + 1200 };
    else if (id === 'boostPack') this.tell = { kind: 'boost', until: now + 1200 };
    else if (id === 'blink') { const me = this.players.find(p => p.pid === this.myId); this.tell = { kind: 'blink', until: now + 900, x: me?.x, y: me?.y }; }
  }
  useSelected() {
    const it = this.selectedItem();
    if (!it) { this.toast('Select an item first'); return; }
    if (it.aim === 'ap' || it.aim === 'point') { this.toast(`${it.name} is aimed, not deployed`); return; }
    this.setTell(it.id);
    this.send({ t: 'item', item: it.id });
    this.moveUsed = 0;
  }
  // Tab cycles the weapons and items actually available this turn, wrapping around.
  // Skips items with no ammo and the locked Super Shot.
  cycleWeapon(dir) {
    const me = this.players.find(p => p.pid === this.hooks.myId);
    if (!me) return;
    const avail = ['s1', 's2'];
    if (this.ssAvailable()) avail.push('ss');
    for (const [id, ammo] of Object.entries(me.loadout || {})) if ((ammo || 0) > 0) avail.push('i:' + id);
    if (!avail.length) return;
    let i = avail.indexOf(this.weapon);
    if (i < 0) i = 0;
    this.setWeapon(avail[(i + dir + avail.length) % avail.length]);
  }
  toggleControls() {
    let ov = document.getElementById('controlsOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'controlsOverlay';
      ov.className = 'controls-overlay hidden';
      ov.innerHTML = '<div class="co-card"><h2 class="card-title light">Controls</h2>' +
        KEYMAP.map(([act, keys]) => `<div class="co-row"><span>${act}</span><b>${keys}</b></div>`).join('') +
        '<p class="co-hint">Press <b>?</b> again to close</p></div>';
      document.getElementById('game').appendChild(ov);
    }
    ov.classList.toggle('hidden');
  }
  // Esc leaves. Off-turn it needs a second press so a stray key doesn't quit the match.
  leaveMatch() {
    if (this.over) { this.send({ t: 'leaveRoom' }); return; }
    const now = Date.now();
    if (this._escArmed && now - this._escArmed < 3000) { this._escArmed = 0; this.send({ t: 'leaveRoom' }); return; }
    this._escArmed = now;
    this.banner('Press Esc again to leave match');
  }
  selectedItem() { return this.weapon.startsWith('i:') ? ITEMS[this.weapon.slice(2)] : null; }
  ssAvailable() { const me = this.players.find(p => p.pid === this.hooks.myId); return !!(me?.ssReady); }

  fireShot() {
    const ang = this.aimAngle, pow = Math.round(this.power);
    const me = this.players.find(p => p.pid === this.hooks.myId);
    this.curShotSig = me ? shotSig(this.weapon, CHARACTERS[me.char]) : null;
    this.lastPower = pow; // remembered on the gauge for the next shot
    if (this.weapon === 'ss') { const mp = this.players.find(p => p.pid === this.myId); this.tell = { kind: 'ssburst', until: performance.now() + 600, x: (mp?.x ?? 0) + (mp?.aimDir ?? 1) * 26, y: (mp?.y ?? 0) - 34 }; }
    if (this.weapon === 'ss') { const mp = this.players.find(p => p.pid === this.myId); this.tell = { kind: 'ssburst', until: performance.now() + 600, x: (mp?.x ?? 0) + (mp?.aimDir ?? 1) * 26, y: (mp?.y ?? 0) - 34 }; }
    if (this.weapon === 'ss') { const mp = this.players.find(p => p.pid === this.myId); this.tell = { kind: 'ssburst', until: performance.now() + 600, x: (mp?.x ?? 0) + (mp?.aimDir ?? 1) * 26, y: (mp?.y ?? 0) - 34 }; }
    if (this.weapon === 'ss') { const mp = this.players.find(p => p.pid === this.myId); this.tell = { kind: 'ssburst', until: performance.now() + 600, x: (mp?.x ?? 0) + (mp?.aimDir ?? 1) * 26, y: (mp?.y ?? 0) - 34 }; }
    if (this.weapon === 'ss') { const mp = this.players.find(p => p.pid === this.myId); this.tell = { kind: 'ssburst', until: performance.now() + 600, x: (mp?.x ?? 0) + (mp?.aimDir ?? 1) * 26, y: (mp?.y ?? 0) - 34 }; }
    if (this.weapon === 'ss') { const mp = this.players.find(p => p.pid === this.myId); this.tell = { kind: 'ssburst', until: performance.now() + 600, x: (mp?.x ?? 0) + (mp?.aimDir ?? 1) * 26, y: (mp?.y ?? 0) - 34 }; }
    if (this.weapon === 'ss') this.send({ t: 'ss', angle: ang, power: pow, targetX: this.mouseWorld.x });
    else if (this.weapon.startsWith('i:')) {
      const it = ITEMS[this.weapon.slice(2)];
      this.setTell(it.id);
      if (it.aim === 'ap') this.send({ t: 'item', item: it.id, angle: ang, power: pow });
      else if (it.aim === 'point') this.send({ t: 'item', item: it.id, targetX: this.mouseWorld.x, targetY: this.mouseWorld.y, angle: ang, power: pow });
      else this.send({ t: 'item', item: it.id }); // self / none: deploy in place
    } else { if (this.charging) this.tell = { kind: 'chargeflash', until: performance.now() + 400 }; this.send({ t: 'shot', shot: this.weapon, angle: ang, power: pow }); }
    this.moveUsed = 0;
  }
  firePoint() {
    const it = this.selectedItem();
    if (!it) return;
    const tx = Math.max(10, Math.min(this.W - 10, this.mouseWorld.x));
    const ty = Math.max(10, Math.min(this.H - 10, this.mouseWorld.y));
    this.send({ t: 'item', item: it.id, targetX: tx, targetY: ty, angle: 0.6, power: 70 });
    this.moveUsed = 0;
  }

  // ---------------------------------------------------- UI
  bindUI() {
    document.getElementById('btnMoveL').onclick = () => this.move(-1);
    document.getElementById('btnMoveR').onclick = () => this.move(1);
    document.getElementById('btnFaceL').onclick = () => this.face(-1);
    document.getElementById('btnFaceR').onclick = () => this.face(1);
    const fire = document.getElementById('btnFire');
    fire.addEventListener('mousedown', (e) => {
      e.preventDefault();
      if (!this.myTurn || this.playing || this.over) return;
      if (this.tapMode() && this.charging) this.releaseCharge();
      else this.startCharge();
    });
    document.getElementById('btnSkipTurn').onclick = () => {
      if (!this.myTurn || this.playing || this.over) return;
      this.send({ t: 'pass' });
      this.banner('Turn skipped');
    };
    document.getElementById('btnPlayAgain').onclick = () => { document.getElementById('results').classList.add('hidden'); this.send({ t: 'spectate' }); };
    document.getElementById('btnBackToRooms').onclick = () => { this.send({ t: 'leaveRoom' }); };
    const tauntBox = document.getElementById('tauntBox');
    for (const [label, kind] of QUICK_CHAT) {
      const b = document.createElement('button');
      b.className = 'btn parchment small';
      b.textContent = label;
      if (kind === 'chat') {
        b.onclick = () => document.getElementById('gameChat').classList.toggle('hidden');
      } else {
        b.onclick = () => this.send({ t: 'chat', text: label });
      }
      tauntBox.appendChild(b);
    }
    this.updateWeaponBar();
    this.drawWindArrow();
  }
  setWeapon(w) {
    if (w === 'ss' && !this.ssAvailable()) return;
    this.weapon = w;
    this.pointTarget = null;
    this.updateWeaponBar();
  }
  updateWeaponBar() {
    const bar = document.getElementById('weaponBar');
    bar.innerHTML = '';
    const me = this.players.find(p => p.pid === this.hooks.myId);
    let key = 1;
    const mk = (id, name, meta, iconUrl, cls = '') => {
      const b = document.createElement('button');
      b.className = `wbtn ${cls} ${this.weapon === id ? 'sel' : ''}`;
      b.innerHTML = `<span class="wb-inner"><b>${key++}</b>${iconUrl ? `<img src="${iconUrl}" alt="" onerror="this.style.display='none'">` : ''}<span class="wb-name">${name}</span><span class="wb-meta">${meta}</span></span>`;
      b.onclick = () => this.setWeapon(id);
      if (!this.myTurn || this.playing) b.disabled = true;
      bar.appendChild(b);
      return b;
    };
    mk('s1', 'Shot 1', '+50', ASSET.item('siegeRocket'));
    mk('s2', 'Shot 2', '+240', ASSET.item('lobber'));
    const ssReady = this.ssAvailable();
    const ssBtn = mk('ss', CHARACTERS[me?.char]?.ss.name.split(' ')[0] || 'Super', 'SS +600', ASSET.item('hallowedCharge'), 'ss' + (ssReady ? ' ssready' : ''));
    if (!ssReady) ssBtn.disabled = true;
    if (me) for (const [id, ammo] of Object.entries(me.loadout || {})) {
      const it = ITEMS[id];
      if (!it) continue;
      const b = mk('i:' + id, it.name, `×${ammo} +${it.delay}`, ASSET.item(id), (it.ultimate ? 'ult' : '') + (ammo === 0 ? ' out' : ''));
      if (ammo === 0) b.disabled = true;
    }
    const hint = document.getElementById('aimHint');
    const it = this.selectedItem();
    const needsUse = it && it.aim !== 'ap' && it.aim !== 'point';
    if (!this.myTurn) hint.textContent = this.playing ? 'Watching replay…' : 'Waiting for your turn…';
    else if (it && it.aim === 'point') hint.textContent = `Click a target point to use ${it.name}`;
    else if (it && ['bat', 'prod'].includes(it.util)) hint.textContent = `${it.name}: press USE (melee — must be close)`;
    else if (it && it.aim === 'self') hint.textContent = `${it.name}: press USE to deploy at your feet`;
    else if (it && it.aim === 'none') hint.textContent = `${it.name}: press USE`;
    else hint.textContent = this.tapMode()
      ? 'Aim with the mouse, tap Space to start the meter, tap again to fire, scroll to zoom'
      : 'Aim with the mouse, hold Space to charge, release to fire, scroll to zoom';
    const fireBtn = document.getElementById('btnFire');
    if (fireBtn) fireBtn.textContent = this.tapMode() ? 'Tap Space to fire' : 'Hold Space to fire';
    if (needsUse) {
      const use = document.createElement('button');
      use.className = 'wbtn ult sel primary';
      use.innerHTML = `<span class="wb-inner"><b>USE</b><span class="wb-name">${it.name.split(' ')[0]}</span><span class="wb-meta">deploy</span></span>`;
      use.onclick = () => { this.send({ t: 'item', item: it.id }); this.moveUsed = 0; };
      bar.appendChild(use);
    }
  }
  updateHUD() {
    // timer
    const tb = document.getElementById('timerBox');
    tb.textContent = Math.max(0, Math.ceil(this.timer));
    tb.classList.toggle('urgent', this.timer <= 5 && this.myTurn);
    // round
    document.getElementById('roundBox').textContent = `Round ${this.roundNum}`;
    // turn order timeline
    const tl = document.getElementById('turnTimeline');
    tl.innerHTML = '';
    for (const t of this.turnOrder.slice(0, 5)) {
      const ch = CHARACTERS[t.char];
      const d = document.createElement('div');
      d.className = 'tt-row' + (t.pid === this.currentPid ? ' current' : '');
      d.innerHTML = `<img src="${ASSET.portrait(t.char)}" alt="" onerror="this.style.opacity=.25"><span>${ch ? ch.name.split('"')[0] : t.char}</span><b>${Math.round(t.due)}</b>`;
      tl.appendChild(d);
    }
    // team score panels (alive HP totals)
    const totals = { red: 0, blue: 0, redMax: 0, blueMax: 0 };
    for (const p of this.players) {
      totals[p.team] += Math.max(0, p.hp || 0);
      totals[p.team + 'Max'] += p.hpMax || 0;
    }
    const fmt = (n) => n >= 10000 ? (n / 1000).toFixed(1) + 'k' : String(Math.round(n));
    document.getElementById('redTotal').textContent = fmt(totals.red);
    document.getElementById('blueTotal').textContent = fmt(totals.blue);
    document.getElementById('redFill').style.width = totals.redMax ? (totals.red / totals.redMax * 100) + '%' : '0%';
    document.getElementById('blueFill').style.width = totals.blueMax ? (totals.blue / totals.blueMax * 100) + '%' : '0%';
    // stamina
    const me = this.players.find(p => p.pid === this.hooks.myId);
    if (me) {
      const ch = CHARACTERS[me.char];
      const stam = Math.max(0, ch.stamina - (this.moveUsed || 0));
      document.getElementById('staminaFill').style.width = (stam / ch.stamina * 100) + '%';
    }
    this.updateWeaponBar();
    this.drawWindArrow();
    this.updateAngleDial();
  }
  updateAngleDial() {
    const a = this.aimAngle;
    document.getElementById('angleVal').textContent = Math.round(a * 180 / Math.PI) + '°';
    const needle = document.getElementById('angleNeedle');
    const len = 45;
    needle.setAttribute('x2', String(60 + Math.cos(a) * len));
    needle.setAttribute('y2', String(88 - Math.sin(a) * len));
  }
  drawWindArrow() {
    const svg = document.getElementById('windArrowSvg');
    const w = this.wind;
    const calm = Math.abs(w) < 0.05;
    document.getElementById('windLabel').textContent = calm ? 'Wind calm' : `Wind ${Math.abs(w).toFixed(0)}`;
    const path = svg.querySelector('path');
    if (calm) { path.setAttribute('d', 'M30 28H90'); path.setAttribute('fill', 'none'); svg.style.opacity = .45; return; }
    svg.style.opacity = 1;
    path.setAttribute('fill', '#FFC53D');
    path.setAttribute('d', 'M12 20H70V8L110 28L70 48V36H12Z');
    // mirror for leftward wind, scale length with strength
    const sx = w < 0 ? -1 : 1;
    const k = 0.45 + Math.min(1, Math.abs(w) / 10) * 0.55;
    path.setAttribute('transform', `translate(60 28) scale(${sx * k} 1) translate(-60 -28)`);
  }
  banner(text) {
    const b = document.getElementById('turnBanner');
    b.textContent = text;
    b.classList.remove('hidden');
    clearTimeout(this._bannerT);
    this._bannerT = setTimeout(() => b.classList.add('hidden'), 2200);
  }
  toast(msg) { this.banner(msg); }
  floatText(text, at, color, pid) {
    const p = pid ? this.players.find(q => q.pid === pid) : null;
    const pos = at || (p ? { x: p.x, y: p.y - 50 } : { x: this.cam.x, y: this.cam.y - 100 });
    this.floaters.push({ text, x: pos.x, y: pos.y, t: 0, color: color || '#fff' });
  }
  spawnBurst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = 60 + Math.random() * 340;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, t: 0, life: 0.5 + Math.random() * 0.7, color, size: 2 + Math.random() * 5 });
    }
  }
  playSound(kind) { /* audio hooks reserved; silent for now */ }

  // ---------------------------------------------------- main loop
  loop(ts) {
    const dt = Math.min(0.05, (ts - (this._lastTs || ts)) / 1000);
    this._dt = dt;
    this._lastTs = ts;
    this.update(dt);
    this.draw(ts / 1000, dt);
    requestAnimationFrame(this.loop);
  }
  update(dt) {
    // charging — 60 units/s: a 0 → 100 sweep in ~1.7 s, slow enough to dial in a power
    // by feel instead of reacting to a blur of meter
    if (this.charging) {
      this.power += this.chargeDir * 60 * dt;
      if (this.power >= 100) { this.power = 100; this.chargeDir = -1; }
      if (this.power <= 0) { this.power = 0; this.chargeDir = 1; }
      document.getElementById('powerMeter').style.width = this.power + '%';
      document.getElementById('powerNeedle').style.left = this.power + '%';
      document.getElementById('powerVal').textContent = Math.round(this.power);
    }
    // timer countdown (local, for display)
    if (!this.playing && !this.over && this.currentPid) {
      this.timer -= dt;
      const tb = document.getElementById('timerBox');
      tb.textContent = Math.max(0, Math.ceil(this.timer));
      tb.classList.toggle('urgent', this.timer <= 5);
    }
    // replay
    if (this.playing) this.stepReplay(dt);
    // bead 09 — impact FX advance
    for (const f of this.fxImp) f.t += dt;
    this.fxImp = this.fxImp.filter(f => f.t < 0.9);
    // camera follow current actor
    const actor = this.players.find(p => p.pid === this.currentPid) || this.players.find(p => p.pid === this.hooks.myId);
    if (actor && actor.alive !== false) {
      // follow with soft clamping; zoom shows most of the map
      const viewW = this.canvas.width / this.zoom;
      if (viewW >= this.W) this.camTarget.x = this.W / 2;
      else this.camTarget.x = Math.max(viewW / 2 - 80, Math.min(this.W - viewW / 2 + 80, actor.x));
    }
    this.cam.x += (this.camTarget.x - this.cam.x) * Math.min(1, dt * 3);
    this.cam.y += (this.camTarget.y - this.cam.y) * Math.min(1, dt * 3);
    // particles
    for (const p of this.particles) { p.t += dt; p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.particles = this.particles.filter(p => p.t < p.life);
    for (const f of this.floaters) f.t += dt;
    this.floaters = this.floaters.filter(f => f.t < 1.4);
    for (const f of this.flashes) f.t += dt;
    this.flashes = this.flashes.filter(f => f.t < 0.6);
    for (const b of this.beams) b.t += dt;
    this.beams = this.beams.filter(b => b.t < b.ttl);
    this.shake = Math.max(0, this.shake - dt * 26);
  }

  draw(time, dt) {
    const c = this.ctx, cw = this.canvas.width, chh = this.canvas.height;
    c.save();
    if (this.shake > 0.3 && window.__ckShake !== false) c.translate((Math.random() - 0.5) * this.shake * this.dpr, (Math.random() - 0.5) * this.shake * this.dpr);
    // sky
    c.drawImage(this.sky, 0, 0, 2000, 1200, 0, 0, cw, chh);
    // terrain
    c.imageSmoothingEnabled = false;
    c.drawImage(this.tcan, this.sx(0), this.sy(0), this.W * this.zoom, this.H * this.zoom);
    // objects
    this.drawObjects(c, time);
    for (const f of this.fxImp) drawImpact(c, f.sig, this.sx(f.x), this.sy(f.y), f.t, this.zoom);
    // drones
    if (this.drones) for (const d of this.drones) {
      const x = this.sx(d.x), y = this.sy(d.y + Math.sin(time * 2 + d.x) * 8);
      c.fillStyle = '#0e2433'; c.strokeStyle = '#00e5ff'; c.lineWidth = 2 * this.zoom;
      c.beginPath(); c.arc(x, y, 16 * this.zoom, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#00e5ff'; c.font = `${10 * this.zoom}px sans-serif`; c.textAlign = 'center';
      c.fillText(`${d.hp}`, x, y + 4 * this.zoom);
    }
    // players
    for (const p of this.players) this.drawPlayer(c, p, time);
    // live replay visuals (projectile trails, burrows, beams)
    this.drawLiveFx(c);
    // aim preview (my turn)
    if (this.myTurn && !this.playing && !this.over) this.drawAim(c, time);
    // point target marker
    if (this.pointTarget) {
      const x = this.sx(this.pointTarget.x), y = this.sy(this.pointTarget.y);
      c.strokeStyle = '#ffd166'; c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, 12 * this.zoom + Math.sin(time * 6) * 3, 0, TAU); c.stroke();
    }
    // flashes / explosions
    for (const f of this.flashes) this.drawFlash(c, f);
    // particles
    for (const p of this.particles) {
      c.globalAlpha = 1 - p.t / p.life;
      c.fillStyle = p.color;
      c.fillRect(this.sx(p.x) - p.size * this.zoom / 2, this.sy(p.y) - p.size * this.zoom / 2, p.size * this.zoom, p.size * this.zoom);
    }
    c.globalAlpha = 1;
    // floating text
    for (const f of this.floaters) {
      const a = 1 - f.t / 1.4;
      c.globalAlpha = a;
      c.font = `${16 * this.dpr}px 'Lilita One', sans-serif`;
      c.textAlign = 'center';
      c.strokeStyle = '#14182B'; c.lineWidth = 3 * this.dpr; c.lineJoin = 'round';
      c.strokeText(f.text, this.sx(f.x), this.sy(f.y) - f.t * 40);
      c.fillStyle = f.color; c.fillText(f.text, this.sx(f.x), this.sy(f.y) - f.t * 40);
    }
    c.globalAlpha = 1;
    c.restore();
  }

  drawFlash(c, f) {
    const x = this.sx(f.x), y = this.sy(f.y);
    if (f.t < 0) { // pending meteor: draw warning line
      c.strokeStyle = '#ff6b3588'; c.lineWidth = 2;
      c.setLineDash([8, 8]);
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, ch_h(this)); c.stroke();
      c.setLineDash([]);
      return;
    }
    if (f.meteor !== undefined) {
      const py = (f.t / 0.35) * this.sy(this.H * 0.9);
      c.fillStyle = '#FF6B35';
      c.beginPath(); c.arc(x, py - (1 - f.t / 0.35) * this.sy(this.H), 8 * this.zoom, 0, TAU); c.fill();
      return;
    }
    if (f.monolith) {
      const h = Math.min(1, f.t / 0.2);
      c.fillStyle = '#9AA5AE';
      c.fillRect(x - 18 * this.zoom, this.sy(0), 36 * this.zoom, (this.sy(this.H * 0.8) - this.sy(0)) * h);
      return;
    }
    const r = f.r * (0.3 + f.t * 2.2) * this.zoom;
    const vfx = loadedImage(this.vfxUrl);
    if (vfx && !f.storm && !f.magnet) {
      // generated explosion VFX sheet
      const fade = Math.max(0, 1 - f.t / 0.6);
      const size = Math.max(8, f.r * 2.4) * this.zoom * (0.55 + f.t * 1.1);
      c.save();
      c.globalAlpha = fade;
      c.translate(x, y);
      c.rotate((f.t * 2) % TAU * 0.15);
      c.drawImage(vfx, -size / 2, -size / 2, size, size);
      c.restore();
      return;
    }
    const g = c.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
    const col = f.storm ? '#5CE1FF' : f.magnet ? '#C9CED6' : '#FFD166';
    g.addColorStop(0, '#fff'); g.addColorStop(0.35, col + 'cc'); g.addColorStop(1, col + '00');
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, Math.max(1, r), 0, TAU); c.fill();
  }
  drawTells(c) {
    // Bead 11/12/14 — utility + status tells.
    const me0 = this.players.find(p => p.pid === this.myId);
    if (me0) {
      const z0 = this.zoom, x0 = this.sx(me0.x), y0 = this.sy(me0.y);
      // Bead 13 — low-HP pulse: red ring while under 25% HP
      if (me0.hp > 0 && me0.hp / (me0.hpMax || 1) <= 0.25) { c.save(); c.strokeStyle = '#ff5d5d'; c.lineWidth = 2 * z0; c.globalAlpha = 0.4 + 0.4 * Math.sin(performance.now() / 120); c.beginPath(); c.arc(x0, y0 - 6 * z0, 18 * z0, 0, TAU); c.stroke(); c.restore(); }
      // Bead 13 — respawn beacon while a player is respawning
      const rsp = this.players.find(p => p.respawnIn > 0);
      if (rsp) { c.save(); c.fillStyle = '#ffd166'; c.globalAlpha = 0.5 + 0.3 * Math.sin(performance.now() / 150); c.beginPath(); c.arc(this.sx(rsp.x), this.sy(rsp.y) - 26 * z0, 7 * z0, 0, TAU); c.fill(); c.restore(); }
      if (me0.frost > 0) { c.save(); c.strokeStyle = '#9adcf0'; c.lineWidth = 1.5 * z0; for (let i = 0; i < 5; i++) { const a = performance.now() / 400 + i * 1.257; c.beginPath(); c.moveTo(x0 + Math.cos(a) * 8 * z0, y0 + Math.sin(a) * 8 * z0); c.lineTo(x0 + Math.cos(a) * 14 * z0, y0 + Math.sin(a) * 14 * z0); c.stroke(); } c.restore(); }
      if (me0.burn > 0) { c.save(); c.fillStyle = '#ff8c42'; c.globalAlpha = 0.7; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x0 - 6 * z0 + i * 4 * z0, y0 - 8 * z0 - ((performance.now() / 60 + i * 7) % 14) * z0, 2.5 * z0, 0, TAU); c.fill(); } c.restore(); }
    }
    if (!this.tell && !this.charging) return;
    if (this.tell && performance.now() > this.tell.until && this.tell.kind !== 'charge') return;
    const me = me0;
    if (!me) return;
    const k = this.tell ? Math.min(1, (this.tell.until - performance.now()) / 1200) : 1;
    const x = this.sx(me.x), y = this.sy(me.y), dir = me.aimDir ?? 1, z = this.zoom;
    c.save();
    if (this.tell && this.tell.kind === 'yourturn') { c.save(); c.strokeStyle = '#ffd166'; c.lineWidth = 2 * this.zoom; c.globalAlpha = 0.6 * ((this.tell.until - performance.now()) / 500); c.beginPath(); c.arc(this.sx(this.players.find(p => p.pid === this.myId)?.x ?? 0), this.sy(this.players.find(p => p.pid === this.myId)?.y ?? 0) - 6 * this.zoom, 20 * this.zoom, 0, TAU); c.stroke(); c.restore(); }
    if (this.tell && this.tell.kind === 'ssburst') { c.save(); c.fillStyle = '#ffd166'; c.globalAlpha = 0.7 * ((this.tell.until - performance.now()) / 600); for (let i = 0; i < 5; i++) { const a = i * 1.257 + performance.now() / 200; c.beginPath(); c.arc(this.sx(this.tell.x) + Math.cos(a) * 10 * this.zoom, this.sy(this.tell.y) + Math.sin(a) * 10 * this.zoom, 3 * this.zoom, 0, TAU); c.fill(); } c.restore(); }
    if (this.tell && this.tell.kind === 'chargeflash') { c.save(); c.fillStyle = '#fff7e0'; c.globalAlpha = 0.6 * ((this.tell.until - performance.now()) / 400); c.beginPath(); c.arc(this.sx(this.players.find(p => p.pid === this.myId)?.x ?? 0), this.sy(this.players.find(p => p.pid === this.myId)?.y ?? 0) - 6 * this.zoom, 14 * this.zoom, 0, TAU); c.fill(); c.restore(); }
    if (me0 && me0.shieldRegen && me0.shield > 0) { c.save(); c.strokeStyle = '#9adcf0'; c.lineWidth = 1.5 * this.zoom; c.globalAlpha = 0.5 + 0.3 * Math.sin(performance.now() / 180); c.beginPath(); c.arc(this.sx(me0.x), this.sy(me0.y) - 6 * this.zoom, 22 * this.zoom, -0.6, 0.6); c.stroke(); c.restore(); }
    if (this.tell && this.tell.kind === 'yourturn') { c.save(); c.strokeStyle = '#ffd166'; c.lineWidth = 2 * this.zoom; c.globalAlpha = 0.6 * ((this.tell.until - performance.now()) / 500); c.beginPath(); c.arc(this.sx(this.players.find(p => p.pid === this.myId)?.x ?? 0), this.sy(this.players.find(p => p.pid === this.myId)?.y ?? 0) - 6 * this.zoom, 20 * this.zoom, 0, TAU); c.stroke(); c.restore(); }
    if (this.tell && this.tell.kind === 'ssburst') { c.save(); c.fillStyle = '#ffd166'; c.globalAlpha = 0.7 * ((this.tell.until - performance.now()) / 600); for (let i = 0; i < 5; i++) { const a = i * 1.257 + performance.now() / 200; c.beginPath(); c.arc(this.sx(this.tell.x) + Math.cos(a) * 10 * this.zoom, this.sy(this.tell.y) + Math.sin(a) * 10 * this.zoom, 3 * this.zoom, 0, TAU); c.fill(); } c.restore(); }
    if (this.tell && this.tell.kind === 'chargeflash') { c.save(); c.fillStyle = '#fff7e0'; c.globalAlpha = 0.6 * ((this.tell.until - performance.now()) / 400); c.beginPath(); c.arc(this.sx(this.players.find(p => p.pid === this.myId)?.x ?? 0), this.sy(this.players.find(p => p.pid === this.myId)?.y ?? 0) - 6 * this.zoom, 14 * this.zoom, 0, TAU); c.fill(); c.restore(); }
    if (me0 && me0.shieldRegen && me0.shield > 0) { c.save(); c.strokeStyle = '#9adcf0'; c.lineWidth = 1.5 * this.zoom; c.globalAlpha = 0.5 + 0.3 * Math.sin(performance.now() / 180); c.beginPath(); c.arc(this.sx(me0.x), this.sy(me0.y) - 6 * this.zoom, 22 * this.zoom, -0.6, 0.6); c.stroke(); c.restore(); }
    if (this.tell && this.tell.kind === 'yourturn') { c.save(); c.strokeStyle = '#ffd166'; c.lineWidth = 2 * this.zoom; c.globalAlpha = 0.6 * ((this.tell.until - performance.now()) / 500); c.beginPath(); c.arc(this.sx(this.players.find(p => p.pid === this.myId)?.x ?? 0), this.sy(this.players.find(p => p.pid === this.myId)?.y ?? 0) - 6 * this.zoom, 20 * this.zoom, 0, TAU); c.stroke(); c.restore(); }
    if (this.tell && this.tell.kind === 'ssburst') { c.save(); c.fillStyle = '#ffd166'; c.globalAlpha = 0.7 * ((this.tell.until - performance.now()) / 600); for (let i = 0; i < 5; i++) { const a = i * 1.257 + performance.now() / 200; c.beginPath(); c.arc(this.sx(this.tell.x) + Math.cos(a) * 10 * this.zoom, this.sy(this.tell.y) + Math.sin(a) * 10 * this.zoom, 3 * this.zoom, 0, TAU); c.fill(); } c.restore(); }
    if (this.tell && this.tell.kind === 'chargeflash') { c.save(); c.fillStyle = '#fff7e0'; c.globalAlpha = 0.6 * ((this.tell.until - performance.now()) / 400); c.beginPath(); c.arc(this.sx(this.players.find(p => p.pid === this.myId)?.x ?? 0), this.sy(this.players.find(p => p.pid === this.myId)?.y ?? 0) - 6 * this.zoom, 14 * this.zoom, 0, TAU); c.fill(); c.restore(); }
    if (me0 && me0.shieldRegen && me0.shield > 0) { c.save(); c.strokeStyle = '#9adcf0'; c.lineWidth = 1.5 * this.zoom; c.globalAlpha = 0.5 + 0.3 * Math.sin(performance.now() / 180); c.beginPath(); c.arc(this.sx(me0.x), this.sy(me0.y) - 6 * this.zoom, 22 * this.zoom, -0.6, 0.6); c.stroke(); c.restore(); }
    if (this.tell && this.tell.kind === 'yourturn') { c.save(); c.strokeStyle = '#ffd166'; c.lineWidth = 2 * this.zoom; c.globalAlpha = 0.6 * ((this.tell.until - performance.now()) / 500); c.beginPath(); c.arc(this.sx(this.players.find(p => p.pid === this.myId)?.x ?? 0), this.sy(this.players.find(p => p.pid === this.myId)?.y ?? 0) - 6 * this.zoom, 20 * this.zoom, 0, TAU); c.stroke(); c.restore(); }
    if (this.tell && this.tell.kind === 'ssburst') { c.save(); c.fillStyle = '#ffd166'; c.globalAlpha = 0.7 * ((this.tell.until - performance.now()) / 600); for (let i = 0; i < 5; i++) { const a = i * 1.257 + performance.now() / 200; c.beginPath(); c.arc(this.sx(this.tell.x) + Math.cos(a) * 10 * this.zoom, this.sy(this.tell.y) + Math.sin(a) * 10 * this.zoom, 3 * this.zoom, 0, TAU); c.fill(); } c.restore(); }
    if (this.tell && this.tell.kind === 'chargeflash') { c.save(); c.fillStyle = '#fff7e0'; c.globalAlpha = 0.6 * ((this.tell.until - performance.now()) / 400); c.beginPath(); c.arc(this.sx(this.players.find(p => p.pid === this.myId)?.x ?? 0), this.sy(this.players.find(p => p.pid === this.myId)?.y ?? 0) - 6 * this.zoom, 14 * this.zoom, 0, TAU); c.fill(); c.restore(); }
    if (me0 && me0.shieldRegen && me0.shield > 0) { c.save(); c.strokeStyle = '#9adcf0'; c.lineWidth = 1.5 * this.zoom; c.globalAlpha = 0.5 + 0.3 * Math.sin(performance.now() / 180); c.beginPath(); c.arc(this.sx(me0.x), this.sy(me0.y) - 6 * this.zoom, 22 * this.zoom, -0.6, 0.6); c.stroke(); c.restore(); }
    if (this.tell && this.tell.kind === 'yourturn') { c.save(); c.strokeStyle = '#ffd166'; c.lineWidth = 2 * this.zoom; c.globalAlpha = 0.6 * ((this.tell.until - performance.now()) / 500); c.beginPath(); c.arc(this.sx(this.players.find(p => p.pid === this.myId)?.x ?? 0), this.sy(this.players.find(p => p.pid === this.myId)?.y ?? 0) - 6 * this.zoom, 20 * this.zoom, 0, TAU); c.stroke(); c.restore(); }
    if (this.tell && this.tell.kind === 'ssburst') { c.save(); c.fillStyle = '#ffd166'; c.globalAlpha = 0.7 * ((this.tell.until - performance.now()) / 600); for (let i = 0; i < 5; i++) { const a = i * 1.257 + performance.now() / 200; c.beginPath(); c.arc(this.sx(this.tell.x) + Math.cos(a) * 10 * this.zoom, this.sy(this.tell.y) + Math.sin(a) * 10 * this.zoom, 3 * this.zoom, 0, TAU); c.fill(); } c.restore(); }
    if (this.tell && this.tell.kind === 'chargeflash') { c.save(); c.fillStyle = '#fff7e0'; c.globalAlpha = 0.6 * ((this.tell.until - performance.now()) / 400); c.beginPath(); c.arc(this.sx(this.players.find(p => p.pid === this.myId)?.x ?? 0), this.sy(this.players.find(p => p.pid === this.myId)?.y ?? 0) - 6 * this.zoom, 14 * this.zoom, 0, TAU); c.fill(); c.restore(); }
    if (me0 && me0.shieldRegen && me0.shield > 0) { c.save(); c.strokeStyle = '#9adcf0'; c.lineWidth = 1.5 * this.zoom; c.globalAlpha = 0.5 + 0.3 * Math.sin(performance.now() / 180); c.beginPath(); c.arc(this.sx(me0.x), this.sy(me0.y) - 6 * this.zoom, 22 * this.zoom, -0.6, 0.6); c.stroke(); c.restore(); }
    if (this.tell && this.tell.kind === 'yourturn') { c.save(); c.strokeStyle = '#ffd166'; c.lineWidth = 2 * this.zoom; c.globalAlpha = 0.6 * ((this.tell.until - performance.now()) / 500); c.beginPath(); c.arc(this.sx(this.players.find(p => p.pid === this.myId)?.x ?? 0), this.sy(this.players.find(p => p.pid === this.myId)?.y ?? 0) - 6 * this.zoom, 20 * this.zoom, 0, TAU); c.stroke(); c.restore(); }
    if (this.tell && this.tell.kind === 'ssburst') { c.save(); c.fillStyle = '#ffd166'; c.globalAlpha = 0.7 * ((this.tell.until - performance.now()) / 600); for (let i = 0; i < 5; i++) { const a = i * 1.257 + performance.now() / 200; c.beginPath(); c.arc(this.sx(this.tell.x) + Math.cos(a) * 10 * this.zoom, this.sy(this.tell.y) + Math.sin(a) * 10 * this.zoom, 3 * this.zoom, 0, TAU); c.fill(); } c.restore(); }
    if (this.tell && this.tell.kind === 'chargeflash') { c.save(); c.fillStyle = '#fff7e0'; c.globalAlpha = 0.6 * ((this.tell.until - performance.now()) / 400); c.beginPath(); c.arc(this.sx(this.players.find(p => p.pid === this.myId)?.x ?? 0), this.sy(this.players.find(p => p.pid === this.myId)?.y ?? 0) - 6 * this.zoom, 14 * this.zoom, 0, TAU); c.fill(); c.restore(); }
    if (me0 && me0.shieldRegen && me0.shield > 0) { c.save(); c.strokeStyle = '#9adcf0'; c.lineWidth = 1.5 * this.zoom; c.globalAlpha = 0.5 + 0.3 * Math.sin(performance.now() / 180); c.beginPath(); c.arc(this.sx(me0.x), this.sy(me0.y) - 6 * this.zoom, 22 * this.zoom, -0.6, 0.6); c.stroke(); c.restore(); }
    if (this.tell && this.tell.kind === 'hitflash') { c.save(); c.fillStyle = '#ffffff'; c.globalAlpha = 0.5 * ((this.tell.until - performance.now()) / 400); c.beginPath(); c.arc(this.sx(this.players.find(p => p.pid === this.myId)?.x ?? 0), this.sy(this.players.find(p => p.pid === this.myId)?.y ?? 0) - 6 * this.zoom, 16 * this.zoom, 0, TAU); c.fill(); c.restore(); }
    if (this.tell && this.tell.kind === 'craterrim') { c.save(); c.strokeStyle = '#e8d9b0'; c.lineWidth = 3 * this.zoom; c.beginPath(); c.arc(this.sx(this.tell.x), this.sy(this.tell.y) + 4 * this.zoom, 12 * this.zoom, Math.PI, 0); c.stroke(); c.restore(); }
    if (this.tell && this.tell.kind === 'gameover') { c.save(); c.fillStyle = '#14182B'; c.globalAlpha = 0.85; c.fillRect(this.sx(0) - 90 * this.zoom, this.sy(0) - 30 * this.zoom, 180 * this.zoom, 60 * this.zoom); c.strokeStyle = '#ffd166'; c.lineWidth = 3 * this.zoom; c.strokeRect(this.sx(0) - 90 * this.zoom, this.sy(0) - 30 * this.zoom, 180 * this.zoom, 60 * this.zoom); c.fillStyle = '#ffd166'; c.font = `${16 * this.zoom}px sans-serif`; c.textAlign = 'center'; c.fillText(this.tell.text || 'GAME OVER', this.sx(0), this.sy(0) + 6 * this.zoom); c.restore(); }
    if ((this.tell && this.tell.kind === 'crate') || this.crateTint) { c.save(); c.fillStyle = this.crateTint || '#ffd166'; c.fillRect(x - 10 * z, y - 10 * z, 20 * z, 20 * z); c.fillStyle = '#14182B'; c.font = `${10 * z}px sans-serif`; c.textAlign = 'center'; c.fillText('📦', x, y + 4 * z); c.restore(); }
    if ((this.tell && this.tell.kind === 'charge') || this.charging) {
      c.strokeStyle = '#ffd166'; c.lineWidth = 2 * z; c.globalAlpha = 0.5 + 0.4 * Math.sin(performance.now() / 90);
      c.beginPath(); c.arc(x, y - 6 * z, 15 * z, 0, TAU); c.stroke();
      c.globalAlpha = 1;
    } else if (this.tell.kind === 'shieldbreak') {
      c.strokeStyle = '#9adcf0'; c.lineWidth = 2 * z;
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + performance.now() / 300; c.globalAlpha = k; c.beginPath(); c.moveTo(x + Math.cos(a) * 6 * z, y + Math.sin(a) * 6 * z); c.lineTo(x + Math.cos(a) * 16 * z, y + Math.sin(a) * 16 * z); c.stroke(); }
      c.globalAlpha = 1;
    } else if (this.tell.kind === 'ringout') {
      c.globalAlpha = k; c.strokeStyle = '#ff5d5d'; c.lineWidth = 3 * z;
      c.beginPath(); c.arc(x, y, (10 + (1 - k) * 26) * z, 0, TAU); c.stroke(); c.globalAlpha = 1;
    } else if (this.tell.kind === 'grapple') {
      const ax = x + dir * 70 * z, ay = y - 34 * z;
      c.strokeStyle = '#14182B'; c.lineWidth = 3 * z; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + ax) / 2, y - 10 * z, ax, ay); c.stroke();
      c.strokeStyle = '#9adcf0'; c.lineWidth = 1.5 * z;
      c.beginPath(); c.arc(ax, ay, 6 * z, 0, TAU); c.stroke();
      c.beginPath(); c.arc(x, y - 6 * z, 16 * z, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
    } else if (this.tell.kind === 'boost') {
      c.fillStyle = '#9adcf0';
      for (let i = 0; i < 3; i++) { c.globalAlpha = (0.7 - i * 0.2) * k; c.beginPath(); c.arc(x - dir * (12 + i * 9) * z, y + 2 * z, (5 - i) * z, 0, TAU); c.fill(); }
    } else if (this.tell.kind === 'blink') {
      c.globalAlpha = k; c.strokeStyle = '#9adcf0'; c.lineWidth = 3 * z;
      c.beginPath(); c.arc(this.sx(this.tell.x), this.sy(this.tell.y), (14 + (1 - k) * 22) * z, 0, TAU); c.stroke();
    }
    c.restore();
  }
  drawLiveFx(c) {
    this.drawTells(c);
    const bf = this.liveFx.burrow;
    if (bf) {
      const n = bf.ev.frames.length / 2;
      const upto = Math.floor(n * Math.min(1, bf.prog));
      c.fillStyle = '#c9a06688';
      for (let i = 0; i < upto; i++) { c.beginPath(); c.arc(this.sx(bf.ev.frames[i * 2]), this.sy(bf.ev.frames[i * 2 + 1]), 8 * this.zoom, 0, TAU); c.fill(); }
    }
    const tf = this.liveFx.trail;
    if (tf && tf.ev.frames?.length > 3) {
      const n = tf.ev.frames.length / 2;
      const upto = Math.max(2, Math.floor(n * Math.min(1, tf.prog)));
      c.save();
      // trail dots
      for (let i = 1; i < upto; i++) {
        const x = this.sx(tf.ev.frames[i * 2]), y = this.sy(tf.ev.frames[i * 2 + 1]);
        c.globalAlpha = 0.25 + 0.45 * (i / upto);
        c.fillStyle = tf.ev.color || '#FFB347';
        c.beginPath(); c.arc(x, y, (tf.ev.size || 4) * this.zoom, 0, TAU); c.fill();
      }
      // streak: connect the last few frames into a short line
      const s0 = Math.max(1, upto - 6);
      c.globalAlpha = 0.8;
      c.strokeStyle = tf.ev.color || '#FFB347';
      c.lineWidth = (tf.ev.size || 4) * this.zoom * 1.4;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(this.sx(tf.ev.frames[(s0 - 1) * 2]), this.sy(tf.ev.frames[(s0 - 1) * 2 + 1]));
      for (let i = s0; i < upto; i++) c.lineTo(this.sx(tf.ev.frames[i * 2]), this.sy(tf.ev.frames[i * 2 + 1]));
      c.stroke();
      // bright projectile head at the leading edge
      const hi = Math.min(upto - 1, n - 1);
      if (hi >= 0) {
        const hx = this.sx(tf.ev.frames[hi * 2]), hy = this.sy(tf.ev.frames[hi * 2 + 1]);
        const r = (tf.ev.size || 4) * this.zoom;
        if (this.pendingProjId) {
          // Bead 10 — item shots fly as their own signature glyph,
          // rotated to velocity, with a particle trail along the path.
          const sig = itemSig(this.pendingProjId);
          const vx = tf.ev.frames[Math.min(hi + 1, n - 1) * 2] - tf.ev.frames[Math.max(0, hi - 1) * 2];
          const vy = tf.ev.frames[Math.min(hi + 1, n - 1) * 2 + 1] - tf.ev.frames[Math.max(0, hi - 1) * 2 + 1];
          const ang = Math.atan2(vy, vx);
          c.save();
          c.translate(hx, hy);
          c.rotate(ang);
          drawItemGlyph(c, sig, performance.now() / 1000);
          c.restore();
          for (let i = s0; i < upto; i++) trailParticle(c, sig, this.sx(tf.ev.frames[i * 2]), this.sy(tf.ev.frames[i * 2 + 1]), performance.now() / 1000, this.zoom);
        } else if (this.curShotSig) {
          // Bead 09 — each standard/super shot flies with its own
          // silhouette + trail particle, rotated to its velocity.
          const vx = tf.ev.frames[Math.min(hi + 1, n - 1) * 2] - tf.ev.frames[Math.max(0, hi - 1) * 2];
          const vy = tf.ev.frames[Math.min(hi + 1, n - 1) * 2 + 1] - tf.ev.frames[Math.max(0, hi - 1) * 2 + 1];
          const ang = Math.atan2(vy, vx);
          c.save();
          c.translate(hx, hy);
          c.rotate(ang);
          flightShape(c, this.curShotSig, this.zoom, performance.now() / 1000);
          c.restore();
          trailParticle(c, this.curShotSig, hx - Math.cos(ang) * 9 * this.zoom, hy - Math.sin(ang) * 9 * this.zoom, performance.now() / 1000, this.zoom);
        } else {
          c.globalAlpha = 0.45;
          c.fillStyle = tf.ev.color || '#FFB347';
          c.beginPath(); c.arc(hx, hy, r * 2.4, 0, TAU); c.fill();
          c.globalAlpha = 1;
          c.fillStyle = '#fff';
          c.beginPath(); c.arc(hx, hy, r * 1.15, 0, TAU); c.fill();
        }
      }
      c.restore();
    }
    for (const b of this.beams) {
      c.save();
      c.globalAlpha = Math.max(0, 1 - b.t / b.ttl);
      this.drawBeam(b.pts, b.color);
      c.restore();
    }
  }

  drawBeam(pts, color) {
    if (!pts || pts.length < 4) return;
    const c = this.ctx;
    const base = c.globalAlpha;
    c.strokeStyle = color; c.lineWidth = 4 * this.zoom; c.globalAlpha = base * 0.9;
    c.beginPath();
    c.moveTo(this.sx(pts[0]), this.sy(pts[1]));
    for (let i = 2; i < pts.length; i += 2) c.lineTo(this.sx(pts[i]), this.sy(pts[i + 1]));
    c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 1.5 * this.zoom; c.stroke();
    c.globalAlpha = base;
  }

  drawObjects(c, time) {
    for (const o of this.objects) {
      const x = this.sx(o.x), y = this.sy(o.y);
      const z = this.zoom;
      switch (o.kind) {
        case 'mine':
          c.fillStyle = '#333'; c.beginPath(); c.arc(x, y - 4 * z, 9 * z, Math.PI, 0); c.fill();
          c.fillStyle = Math.sin(time * 6) > 0 ? '#ff3333' : '#661111';
          c.beginPath(); c.arc(x, y - 9 * z, 2.5 * z, 0, TAU); c.fill();
          break;
        case 'turret':
          c.fillStyle = '#3DA5D9'; c.fillRect(x - 10 * z, y - 16 * z, 20 * z, 16 * z);
          c.fillStyle = '#2B2233'; c.fillRect(x - 3 * z, y - 24 * z, 6 * z, 10 * z);
          break;
        case 'plank':
          c.fillStyle = '#8A5A2B'; c.fillRect(x, y, 96 * z, 12 * z);
          c.fillStyle = '#5A3E2B'; c.fillRect(x, y + 9 * z, 96 * z, 3 * z);
          break;
        case 'idol':
          c.fillStyle = '#8D99AE'; c.fillRect(x - 7 * z, y - 22 * z, 14 * z, 22 * z);
          c.fillStyle = '#FFD93D'; c.beginPath(); c.arc(x, y - 26 * z, 6 * z, 0, TAU); c.fill();
          c.strokeStyle = `rgba(255,217,61,${0.3 + 0.2 * Math.sin(time * 3)})`;
          c.beginPath(); c.arc(x, y - 10 * z, 160 * z * (0.8 + 0.2 * Math.sin(time * 3)), 0, TAU); c.stroke();
          break;
        case 'magnet':
          c.strokeStyle = '#D62828'; c.lineWidth = 6 * z;
          c.beginPath(); c.arc(x, y - 10 * z, 12 * z, Math.PI, 0); c.stroke();
          break;
        case 'fuse':
          c.fillStyle = '#C0392B'; c.fillRect(x - 2 * z, y - 18 * z, 4 * z, 18 * z);
          c.fillStyle = Math.sin(time * 20) > 0 ? '#FFD166' : '#fff';
          c.beginPath(); c.arc(x, y - 20 * z, 3 * z, 0, TAU); c.fill();
          break;
      }
    }
  }

  drawPlayer(c, p, time) {
    if (!p.alive && p.deathShown !== false && this.lastState) {
      // gravestone for the dead
      const x = this.sx(p.x), y = this.sy(p.y);
      c.fillStyle = '#666';
      c.beginPath(); c.arc(x, y - 14 * this.zoom, 10 * this.zoom, Math.PI, 0); c.fill();
      c.fillRect(x - 10 * this.zoom, y - 14 * this.zoom, 20 * this.zoom, 14 * this.zoom);
      c.fillStyle = '#ddd'; c.font = `${9 * this.zoom}px sans-serif`; c.textAlign = 'center';
      c.fillText('RIP', x, y - 8 * this.zoom);
      return;
    }
    if (!p.alive) return;
    const ch = CHARACTERS[p.char];
    if (!ch) return;
    const pal = ch.palette;
    const x = this.sx(p.x), y = this.sy(p.y);
    const z = this.zoom * 1.15;
    const face = p.facing >= 0 ? 1 : -1;
    const bob = p.grounded !== false ? Math.sin(time * 2.2 + p.x * 0.1) * 1.5 * z : 0;
    const teamColor = p.team === 'red' ? '#C62F35' : '#1F66C9';

    c.save();
    c.translate(x, y + bob);
    // team marker: ring (or shape when the setting is on)
    if (window.__ckTeamShapes) {
      c.fillStyle = teamColor;
      c.strokeStyle = '#14182B'; c.lineWidth = 2 * this.dpr;
      c.beginPath();
      const r = 7 * this.dpr;
      if (p.team === 'red') c.arc(0, 6 * this.dpr, r, 0, TAU);
      else { c.moveTo(0, 6 * this.dpr - r); c.lineTo(r, 6 * this.dpr + r * .8); c.lineTo(-r, 6 * this.dpr + r * .8); c.closePath(); }
      c.fill(); c.stroke();
    } else {
      c.fillStyle = p.team === 'red' ? 'rgba(198,47,53,.45)' : 'rgba(31,102,201,.45)';
      c.beginPath(); c.ellipse(0, 2 * z, 20 * z, 5 * z, 0, 0, TAU); c.fill();
    }

    const sprite = USE_GENERATED_SPRITES ? loadedImage(ASSET.sprite(ch.id)) : null;
    if (sprite) {
      // generated battle sprite (assumed to face right; mirrored by facing)
      const h = 92 * z;
      const w = h * (sprite.width / sprite.height);
      c.save();
      if (face < 0) c.scale(-1, 1);
      c.drawImage(sprite, -w / 2, -h, w, h);
      c.restore();
    } else {
      // Bead 08 — the animated mount model. Locomotion (gait) eases toward 1
      // while the player's x changes and settles to 0 when it stops; the
      // model's own weapon tracks the aim angle and recoils on fire; the
      // grey rider placeholder sits on the documented mount point.
      const lx = this._lx || (this._lx = {});
      const prevX = lx[p.pid];
      const moving = prevX !== undefined && Math.abs(p.x - prevX) > 0.01;
      lx[p.pid] = p.x;
      const gaitMap = this._gait || (this._gait = {});
      const target = moving ? 1 : 0;
      const cur = gaitMap[p.pid] ?? target;
      gaitMap[p.pid] = cur + (target - cur) * Math.min(1, (this._dt || 0.016) * 6);
      const isActor = p.pid === this.currentPid;
      const aim = isActor ? this.aimAngle : 0.55;
      const recoil = isActor ? Math.max(0, 1 - (performance.now() - (this._firedAt || -1e9)) / 400) : 0;
      drawCharacterModel(c, ch, {
        face, z, time,
        gait: gaitMap[p.pid],
        aim, recoil,
        rider: window.__ckRider !== false,
        flash: this.curShotSig,
      });
    }
    c.restore();

    // ---- nameplate: team-color pill + HP bar (design system)
    const top = y - (sprite ? 92 * z : 64 * z) - 14 * this.dpr;
    const label = p.name + (p.bot ? ' 🤖' : '');
    const hpPct = Math.max(0, p.hp / p.hpMax);
    const barW = Math.max(64 * z, 70 * this.dpr), barH = 8 * this.dpr;
    c.textAlign = 'center';
    c.font = `${13 * this.dpr}px 'Lilita One', sans-serif`;
    const tw = c.measureText(label).width + 16 * this.dpr;
    const pillH = 20 * this.dpr;
    const px = x - tw / 2, py = top - pillH;
    // pill
    c.fillStyle = teamColor;
    c.strokeStyle = '#14182B'; c.lineWidth = 2.5 * this.dpr;
    roundRect(c, px, py, tw, pillH, 7 * this.dpr);
    c.fill(); c.stroke();
    c.fillStyle = '#fff';
    c.fillText(label, x, py + pillH - 5.5 * this.dpr);
    // hp bar (ink track, turf fill)
    const bx = x - barW / 2, by = top + 2 * this.dpr;
    c.fillStyle = '#14182B';
    roundRect(c, bx - 2 * this.dpr, by - 2 * this.dpr, barW + 4 * this.dpr, barH + 4 * this.dpr, 5 * this.dpr);
    c.fill();
    c.fillStyle = hpPct > 0.25 ? '#6DBB3C' : '#C9371A';
    if (hpPct > 0) { roundRect(c, bx, by, barW * hpPct, barH, 3 * this.dpr); c.fill(); }
    // shield sliver (brass)
    if (p.shield > 0) {
      c.fillStyle = '#FFC53D';
      c.fillRect(bx, by - 4 * this.dpr, barW * Math.min(1, p.shield / Math.max(1, p.shieldMax)), 3 * this.dpr);
    }
    // facing indicator — which way the machine's gun points (CK-006)
    {
      const aimDir = p.aimDir ?? p.facing ?? 1;
      const ax = x + aimDir * (barW / 2 + 11 * this.dpr), ay = by + barH / 2;
      c.fillStyle = '#14182B';
      c.strokeStyle = '#FFC53D'; c.lineWidth = 2 * this.dpr;
      c.beginPath();
      if (aimDir >= 0) { c.moveTo(ax + 6 * this.dpr, ay); c.lineTo(ax - 3 * this.dpr, ay - 5.5 * this.dpr); c.lineTo(ax - 3 * this.dpr, ay + 5.5 * this.dpr); }
      else { c.moveTo(ax - 6 * this.dpr, ay); c.lineTo(ax + 3 * this.dpr, ay - 5.5 * this.dpr); c.lineTo(ax + 3 * this.dpr, ay + 5.5 * this.dpr); }
      c.closePath(); c.fill(); c.stroke();
    }
    // status icons
    let sx = x - 12 * z;
    c.font = `${10 * this.dpr}px sans-serif`;
    if (p.frost) { c.fillText('❄' + p.frost, sx, by + barH + 12 * this.dpr); sx += 14 * z; }
    if (p.burn) { c.fillText('🔥', sx, by + barH + 12 * this.dpr); sx += 12 * z; }
    if (p.poison) { c.fillText('☠', sx, by + barH + 12 * this.dpr); }
    // current actor marker (brass triangle)
    if (p.pid === this.currentPid) {
      c.fillStyle = '#FFC53D';
      c.strokeStyle = '#14182B'; c.lineWidth = 2 * this.dpr;
      c.beginPath();
      const my = py - 10 * this.dpr + Math.sin(time * 5) * 3;
      c.moveTo(x, my + 9 * this.dpr); c.lineTo(x - 7 * this.dpr, my); c.lineTo(x + 7 * this.dpr, my); c.closePath();
      c.fill(); c.stroke();
    }
  }

  drawAim(c, time) {
    const me = this.players.find(p => p.pid === this.hooks.myId);
    if (!me || !me.alive) return;
    const aimDir = me.aimDir ?? me.facing ?? 1;
    const ox = me.x + aimDir * 26, oy = me.y - 34;
    // world angle for preview (y-down)
    const wa = aimDir === -1 ? Math.PI + this.aimAngle : -this.aimAngle;
    const it = this.selectedItem();
    // trajectory preview for angle-power weapons
    if (!it || it.aim === 'ap') {
      const pow = this.charging ? this.power : 60;
      const pts = previewTrajectory(this.terrain, this.wind, this.terrain.world, ox, oy, wa, pow);
      // Only a short stub of the arc is drawn, and where it lands is NOT revealed —
      // power is a skill: dial it in by feel, calibrated against the last shot's mark
      // on the gauge. 3 px ink under a 2 px light marching-ants line so the stub reads
      // on pale skies too (the design system's outlined-stroke rule).
      const STUB = 130; // on-screen length of the indicator, canvas px
      if (pts.length >= 4) {
        c.lineCap = 'round';
        const trace = (len) => {
          c.beginPath();
          let px = this.sx(pts[0]), py = this.sy(pts[1]), left = len;
          c.moveTo(px, py);
          for (let i = 2; i < pts.length; i += 2) {
            const X = this.sx(pts[i]), Y = this.sy(pts[i + 1]);
            const d = Math.hypot(X - px, Y - py);
            if (d >= left) {
              const t = left / (d || 1);
              c.lineTo(px + (X - px) * t, py + (Y - py) * t);
              break;
            }
            c.lineTo(X, Y);
            px = X; py = Y;
          }
          c.stroke();
        };
        c.setLineDash([]);
        c.strokeStyle = '#14182B';
        c.lineWidth = 3.5 * this.dpr;
        trace(STUB);
        c.setLineDash([5 * this.dpr, 4 * this.dpr]);
        c.lineDashOffset = -time * 30;
        c.strokeStyle = '#FFF3D6';
        c.lineWidth = 2 * this.dpr;
        trace(STUB);
        c.setLineDash([]);
      }
    } else if (it.aim === 'point' || (it.kind === 'utility' && ['blink', 'grapple'].includes(it.util))) {
      const tx = this.mouseWorld.x, ty = this.mouseWorld.y;
      c.strokeStyle = 'rgba(255,209,102,.7)';
      c.setLineDash([6, 6]);
      c.beginPath(); c.moveTo(this.sx(ox), this.sy(oy)); c.lineTo(this.sx(tx), this.sy(ty)); c.stroke();
      c.setLineDash([]);
    }
  }

  destroy() {
    this.players = [];
  }
}

const TAUNTS = ['😂', '😱', '🤣', '😤', '🎉', '💀'];
const QUICK_CHAT = [['GG', 'gg'], ['Nice', 'nice'], ['Oops', 'oops'], ['Chat', 'chat']];
const BOOM_COLORS = { explosive: '#FFB347', electric: '#5CE1FF', arcane: '#c77dff', impact: '#c9c5dd', fire: '#FF6B35', poison: '#7CB342', frost: '#AEE6FF' };

function ch_h(game) { return game.H; }

function roundRect(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt)), g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt)), b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `#${(r << 16 | g << 8 | b).toString(16).padStart(6, '0')}`;
}
