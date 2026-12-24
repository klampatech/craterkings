// Crater Kings — in-match renderer, input, and replay engine.
import { CHARACTERS, ITEMS, WORLDS, CELL } from '../../shared/data.js';
import { genTerrain, findSpawns, solidAt, surfaceY, previewTrajectory, makeProj, powerToSpeed, mulberry32 } from '../../shared/sim.js';
import { ASSET, loadImage, loadedImage, preload, manifestP, hasAsset } from './assets.js';
import { audio } from './audio.js';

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
    this.replaySpeed = 1.7;
    this.liveFx = { trail: null, burrow: null };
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
      case 'shot': audio.fire(); this.replayQ.push({ kind: 'shot', m }); this.pumpReplay(); break;
      case 'events': this.replayQ.push({ kind: 'events', m }); this.pumpReplay(); break;
      case 'yourTurn': this.onYourTurn(m); audio.turn(); break;
      case 'wind': this.wind = m.wind; this.drawWindArrow(); break;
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
      case 'taunt': this.floatText(TAUNTS[m.i] || '💬', null, '#fff', m.pid); break;      case 'gameover': this.onGameOver(m); break;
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
    this.pendingProjIcon = null;
    if (job.kind === 'shot' && m.t === 'item' && ITEMS[m.item]) this.pendingProjIcon = ASSET.item(m.item);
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
        if (done) { this.applyCraterOps(ev.ops); }
        break;
      case 'dmg': {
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
      case 'impact': this.spawnBurst(ev.x, ev.y, ev.color || '#FFD166', 5); break;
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
  useSelected() {
    const it = this.selectedItem();
    if (!it) { this.toast('Select an item first'); return; }
    if (it.aim === 'ap' || it.aim === 'point') { this.toast(`${it.name} is aimed, not deployed`); return; }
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
    this.lastPower = pow; // remembered on the gauge for the next shot
    if (this.weapon === 'ss') this.send({ t: 'ss', angle: ang, power: pow, targetX: this.mouseWorld.x });
    else if (this.weapon.startsWith('i:')) {
      const it = ITEMS[this.weapon.slice(2)];
      if (it.aim === 'ap') this.send({ t: 'item', item: it.id, angle: ang, power: pow });
      else if (it.aim === 'point') this.send({ t: 'item', item: it.id, targetX: this.mouseWorld.x, targetY: this.mouseWorld.y, angle: ang, power: pow });
      else this.send({ t: 'item', item: it.id }); // self / none: deploy in place
    } else this.send({ t: 'shot', shot: this.weapon, angle: ang, power: pow });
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
  drawLiveFx(c) {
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
        const icon = loadedImage(this.pendingProjIcon || '');
        if (icon) {
          // generated projectile sprite for item shots
          c.save();
          c.globalAlpha = 1;
          c.translate(hx, hy);
          const vx = tf.ev.frames[Math.min(hi + 1, n - 1) * 2] - tf.ev.frames[Math.max(0, hi - 1) * 2];
          const vy = tf.ev.frames[Math.min(hi + 1, n - 1) * 2 + 1] - tf.ev.frames[Math.max(0, hi - 1) * 2 + 1];
          c.rotate(Math.atan2(vy, vx));
          const s = Math.max(28, r * 6);
          c.drawImage(icon, -s / 2, -s / 2, s, s);
          c.restore();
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
      drawCharacterBody(c, ch, pal, face, z, time, p);
    }

    // aim barrel for current actor
    if (p.pid === this.currentPid && !this.playing) {
      const a = (p.pid === this.hooks.myId && this.myTurn) ? this.aimAngle : 0.6;
      const aimDir = p.aimDir ?? p.facing ?? 1;
      // world angle (y-down): right = -a, left = PI + a
      const wa = aimDir === -1 ? Math.PI + a : -a;
      c.save();
      c.translate(aimDir * 14 * z, -30 * z);
      c.rotate(wa);
      c.fillStyle = '#14182B';
      c.fillRect(0, -3 * z, 24 * z, 6 * z);
      c.fillStyle = '#FFC53D';
      c.fillRect(18 * z, -4 * z, 6 * z, 8 * z);
      c.restore();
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

// ---------------------------------------------------- procedural characters
function drawCharacterBody(c, ch, pal, face, z, time, p) {
  c.lineJoin = 'round';
  const O = pal.o;
  const body = (pts, fill) => {
    c.beginPath();
    pts.forEach(([px, py], i) => i ? c.lineTo(px * z, py * z) : c.moveTo(px * z, py * z));
    c.closePath();
    c.fillStyle = fill; c.fill();
    c.strokeStyle = O; c.lineWidth = 2.5 * z; c.stroke();
  };
  const circ = (x, y, r, fill) => { c.beginPath(); c.arc(x * z, y * z, r * z, 0, TAU); c.fillStyle = fill; c.fill(); c.strokeStyle = O; c.lineWidth = 2.5 * z; c.stroke(); };
  const eye = (x, y, r = 2.2) => { circ(x * face, y, r, '#fff'); c.fillStyle = O; c.beginPath(); c.arc((x + 0.8) * face * z, y * z, r * 0.45 * z, 0, TAU); c.fill(); };

  switch (ch.shape) {
    case 'walker': { // Colonel Brickhaus: boxy steam walker
      // legs
      body([[-14, -14], [-8, -14], [-8, 0], [-14, 0]], pal.b);
      body([[8, -14], [14, -14], [14, 0], [8, 0]], pal.b);
      // hull
      body([[-18, -40], [18, -40], [22, -14], [-22, -14]], pal.a);
      // rivets
      c.fillStyle = O;
      for (const rx of [-14, -4, 6, 14]) { c.beginPath(); c.arc(rx * z, -18 * z, 1.4 * z, 0, TAU); c.fill(); }
      // dome
      circ(0, -46, 12, pal.d);
      // colonel face in dome
      circ(-2 * face, -46, 6, '#e8b88a');
      eye(0, -47, 1.6);
      // mustache
      c.fillStyle = O; c.fillRect((-4 + (face === 1 ? 0 : -4)) * z, -43 * z, 8 * z, 2 * z);
      // smokestack puff
      c.fillStyle = 'rgba(200,200,200,.5)';
      const puff = (time * 2) % 2;
      c.beginPath(); c.arc((-16 + Math.sin(time) * 2) * z, (-52 - puff * 4) * z, (3 + puff) * z, 0, TAU); c.fill();
      // red trim
      c.fillStyle = pal.c; c.fillRect(-22 * z, -16 * z, 44 * z, 3 * z);
      break;
    }
    case 'witch': { // Mirelle: floating prism witch
      // robe
      body([[-10, -36], [10, -36], [16, -2], [-16, -2]], pal.a);
      c.fillStyle = pal.b; c.fillRect(-14 * z, -20 * z, 28 * z, 4 * z);
      // head
      circ(0, -44, 9, '#f2d4b8');
      // hat
      body([[-10, -48], [10, -48], [2 * face, -66]], pal.b);
      circ(2 * face, -66, 2.5, pal.c);
      eye(2, -44, 2);
      // staff
      c.strokeStyle = pal.c; c.lineWidth = 3 * z;
      c.beginPath(); c.moveTo(12 * face * z, -30 * z); c.lineTo(16 * face * z, -58 * z); c.stroke();
      circ(16 * face, -60, 4, pal.d + (Math.sin(time * 4) > 0 ? '' : 'cc'));
      break;
    }
    case 'arachnid': { // Skitter Vex / Arachne
      // legs x3 per side
      c.strokeStyle = O; c.lineWidth = 2.5 * z;
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(s * 6 * z, -16 * z);
        c.lineTo(s * (16 + i * 4) * z, (-10 + Math.sin(time * 6 + i) * 1.5) * z);
        c.lineTo(s * (20 + i * 4) * z, 0);
        c.stroke();
      }
      // body
      body([[-18, -30], [14, -34], [20, -12], [-16, -10]], pal.a);
      // armor plates
      c.fillStyle = pal.c;
      c.fillRect(-12 * z, -28 * z, 6 * z, 16 * z);
      c.fillRect(0, -30 * z, 6 * z, 18 * z);
      // head with eyes
      circ(12 * face, -30, 7, pal.b);
      eye(13 * face, -31, 2);
      // drill tail (opposite side of cannon)
      body([[-18 * face, -26], [-30 * face, -22], [-18 * face, -16]], pal.c);
      // cannon on back
      c.fillStyle = pal.o; c.fillRect((face === 1 ? -26 : 10) * z, -40 * z, 16 * z, 6 * z);
      break;
    }
    case 'dino': { // Trixabelle
      // legs
      body([[-16, -12], [-8, -12], [-8, 0], [-16, 0]], pal.a);
      body([[8, -12], [16, -12], [16, 0], [8, 0]], pal.a);
      // body
      body([[-20, -36], [12, -40], [22, -12], [-18, -10]], pal.a);
      // belly
      c.fillStyle = pal.d; c.beginPath(); c.ellipse(0, -16 * z, 14 * z, 7 * z, 0, 0, TAU); c.fill();
      // frill
      circ(14 * face, -40, 11, pal.b);
      // head
      circ(18 * face, -34, 8, pal.a);
      eye(19 * face, -35, 2.4);
      // horns
      body([[16 * face, -44], [22 * face, -52], [20 * face, -42]], pal.c);
      body([[24 * face, -40], [30 * face, -46], [26 * face, -36]], pal.c);
      // cannons between horns
      c.fillStyle = pal.d;
      c.fillRect(14 * face * z, -46 * z, 10 * face * z * (face === 1 ? 1 : -1) + (face === 1 ? 0 : 0), 4 * z);
      c.fillRect((face === 1 ? 14 : -24) * z, -46 * z, 10 * z, 4 * z);
      // tail
      body([[-20 * face, -28], [-30 * face, -20], [-18 * face, -16]], pal.a);
      break;
    }
    case 'sasquatch': { // Timber
      // legs
      body([[-14, -14], [-6, -14], [-6, 0], [-14, 0]], pal.b);
      body([[6, -14], [14, -14], [14, 0], [6, 0]], pal.b);
      // furry body
      body([[-18, -42], [18, -42], [22, -12], [-22, -12]], pal.b);
      // fur tufts
      c.fillStyle = shade(pal.b, -20);
      for (let i = 0; i < 5; i++) { c.beginPath(); c.arc((-16 + i * 8) * z, -42 * z, 4 * z, Math.PI, 0); c.fill(); }
      // flannel vest
      c.fillStyle = pal.a; c.fillRect(-16 * z, -36 * z, 32 * z, 20 * z);
      c.strokeStyle = shade(pal.a, -40); c.lineWidth = 1 * z;
      for (let i = -12; i <= 12; i += 8) { c.beginPath(); c.moveTo(i * z, -36 * z); c.lineTo(i * z, -16 * z); c.stroke(); }
      for (let j = -32; j <= -20; j += 8) { c.beginPath(); c.moveTo(-16 * z, j * z); c.lineTo(16 * z, j * z); c.stroke(); }
      // head
      circ(2 * face, -50, 9, pal.b);
      eye(4 * face, -51, 2.2);
      // missile pod on back
      c.fillStyle = pal.c; c.fillRect((face === 1 ? -28 : 16) * z, -52 * z, 12 * z, 18 * z);
      c.fillStyle = pal.d;
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc((face === 1 ? -22 : 22) * z, (-48 + i * 6) * z, 2 * z, 0, TAU); c.fill(); }
      break;
    }
    case 'aviator': { // Kestrel
      // glider wings
      body([[-26, -30], [26, -30], [18, -24], [-18, -24]], pal.c);
      // body
      body([[-10, -38], [10, -38], [12, -10], [-12, -10]], pal.a);
      // scarf
      c.fillStyle = pal.d;
      c.beginPath(); c.moveTo(-6 * face * z, -36 * z);
      c.quadraticCurveTo((-20 - Math.sin(time * 5) * 4) * face * z, -30 * z, (-26 - Math.sin(time * 5) * 6) * face * z, -22 * z);
      c.lineWidth = 4 * z; c.strokeStyle = pal.d; c.stroke();
      // head w/ goggles
      circ(0, -46, 8, pal.b);
      c.fillStyle = pal.o; c.fillRect(-8 * z, -50 * z, 16 * z, 5 * z);
      circ(-3 * face, -47.5, 3, '#9adcf0'); circ(4 * face, -47.5, 3, '#9adcf0');
      // boomerang on back
      c.strokeStyle = pal.a; c.lineWidth = 3.5 * z;
      c.beginPath(); c.arc((-16 * face) * z, -34 * z, 9 * z, -0.6, 1.8); c.stroke();
      break;
    }
    case 'tinbot': { // Marlo
      // round tin body
      circ(0, -26, 17, pal.a);
      c.fillStyle = pal.d; c.beginPath(); c.ellipse(0, -22 * z, 10 * z, 8 * z, 0, 0, TAU); c.fill();
      // wind-up key
      c.strokeStyle = pal.b; c.lineWidth = 3 * z;
      const ka = time * 3;
      c.beginPath(); c.moveTo((-18 * face) * z, -30 * z); c.lineTo((-26 * face) * z, -30 * z); c.stroke();
      c.beginPath(); c.arc((-28 * face) * z, -30 * z, 5 * z, ka, ka + Math.PI); c.stroke();
      // head
      circ(2 * face, -50, 10, pal.d);
      eye(4 * face, -52, 2.6); eye(9 * face, -52, 2.6);
      // antenna
      c.strokeStyle = pal.o; c.lineWidth = 2 * z;
      c.beginPath(); c.moveTo(2 * face * z, -60 * z); c.lineTo(2 * face * z, -66 * z); c.stroke();
      circ(2 * face, -68, 2.5, pal.c);
      // little legs
      body([[-10, -10], [-4, -10], [-4, 0], [-10, 0]], pal.c);
      body([[4, -10], [10, -10], [10, 0], [4, 0]], pal.c);
      break;
    }
    case 'coil': { // Voltaire
      // spindly legs
      c.strokeStyle = pal.c; c.lineWidth = 3 * z;
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 5 * z, -26 * z); c.lineTo(s * 12 * z, -12 * z); c.lineTo(s * 8 * z, 0); c.stroke(); }
      // coil tower body
      body([[-8, -52], [8, -52], [12, -26], [-12, -26]], pal.b);
      c.strokeStyle = pal.c; c.lineWidth = 2 * z;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-9 * z, (-30 - i * 6) * z); c.lineTo(9 * z, (-33 - i * 6) * z); c.stroke(); }
      // prongs + arcs
      c.strokeStyle = pal.a; c.lineWidth = 3 * z;
      c.beginPath(); c.moveTo(-6 * z, -52 * z); c.lineTo(-8 * z, -64 * z); c.moveTo(6 * z, -52 * z); c.lineTo(8 * z, -64 * z); c.stroke();
      if (Math.sin(time * 8) > 0.2) {
        c.strokeStyle = pal.d; c.lineWidth = 1.5 * z;
        c.beginPath(); c.moveTo(-8 * z, -64 * z);
        c.lineTo((-2 + Math.random() * 4) * z, -60 * z);
        c.lineTo((2 + Math.random() * 4) * z, -64 * z);
        c.lineTo(8 * z, -64 * z); c.stroke();
      }
      // head
      circ(0, -56, 6, pal.a);
      eye(1 * face, -56, 2);
      break;
    }
    case 'junkyard': { // Magna Juno
      // hovering rig base
      body([[-16, -12], [16, -12], [12, -4], [-12, -4]], pal.c);
      c.fillStyle = pal.d;
      c.beginPath(); c.arc(-8 * z, -2 * z, 3 * z, 0, TAU); c.arc(8 * z, -2 * z, 3 * z, 0, TAU); c.fill();
      // torso
      body([[-12, -38], [12, -38], [14, -12], [-14, -12]], pal.a);
      // hazard stripe
      c.fillStyle = pal.d; c.fillRect(-14 * z, -16 * z, 28 * z, 4 * z);
      // magnet arms
      c.strokeStyle = pal.b; c.lineWidth = 5 * z;
      c.beginPath(); c.arc(16 * face * z, -30 * z, 8 * z, face === 1 ? -1.2 : 1.9, face === 1 ? 1.2 : 4.4); c.stroke();
      // head
      circ(0, -46, 8, pal.c);
      eye(2 * face, -47, 2.2);
      // goggle strap
      c.strokeStyle = pal.o; c.lineWidth = 2 * z;
      c.beginPath(); c.moveTo(-8 * z, -49 * z); c.lineTo(8 * z, -47 * z); c.stroke();
      break;
    }
    case 'gunship': { // Ori
      // ship hull
      body([[-22, -26], [18, -30], [24, -16], [-18, -12]], pal.a);
      c.fillStyle = pal.b; c.fillRect(-18 * z, -20 * z, 36 * z, 5 * z);
      // cockpit
      circ(8 * face, -28, 7, pal.c + 'aa');
      eye(9 * face, -28, 2);
      // neon accents
      c.strokeStyle = pal.d; c.lineWidth = 2 * z;
      c.beginPath(); c.moveTo(-20 * z, -14 * z); c.lineTo(20 * z, -18 * z); c.stroke();
      // companion satellite
      const sa = time * 1.5;
      const stX = -20 * face + Math.cos(sa) * 6, stY = -52 + Math.sin(sa) * 4;
      c.fillStyle = pal.c; c.fillRect((stX - 4) * z, (stY - 3) * z, 8 * z, 6 * z);
      c.fillStyle = pal.b; c.fillRect((stX - 9) * z, (stY - 1) * z, 4 * z, 2 * z); c.fillRect((stX + 5) * z, (stY - 1) * z, 4 * z, 2 * z);
      c.strokeStyle = pal.d; c.lineWidth = 1.5 * z;
      c.beginPath(); c.moveTo(stX * z, stY * z); c.lineTo(0, -30 * z); c.stroke();
      break;
    }
    case 'mammoth': { // Mo
      // legs
      body([[-16, -16], [-8, -16], [-8, 0], [-16, 0]], pal.b);
      body([[8, -16], [16, -16], [16, 0], [8, 0]], pal.b);
      // woolly body
      body([[-20, -44], [16, -46], [22, -14], [-20, -12]], pal.a);
      // fur skirt
      c.fillStyle = shade(pal.a, -25);
      for (let i = 0; i < 6; i++) { c.beginPath(); c.arc((-18 + i * 7) * z, -14 * z, 4.5 * z, 0, Math.PI); c.fill(); }
      // harness
      c.strokeStyle = pal.b; c.lineWidth = 3 * z;
      c.beginPath(); c.moveTo(-16 * z, -36 * z); c.lineTo(10 * z, -22 * z); c.stroke();
      // head
      circ(16 * face, -40, 10, pal.a);
      eye(18 * face, -42, 2.4);
      // trunk cannon
      c.strokeStyle = pal.c; c.lineWidth = 6 * z;
      c.beginPath(); c.moveTo(22 * face * z, -36 * z);
      c.quadraticCurveTo(30 * face * z, -30 * z, 28 * face * z, -20 * z); c.stroke();
      c.fillStyle = pal.b; c.beginPath(); c.arc(28 * face * z, -18 * z, 4 * z, 0, TAU); c.fill();
      // tusks
      c.strokeStyle = pal.d; c.lineWidth = 3 * z;
      c.beginPath(); c.moveTo(20 * face * z, -32 * z); c.quadraticCurveTo(26 * face * z, -26 * z, 24 * face * z, -22 * z); c.stroke();
      // frost crystals
      c.fillStyle = '#AEE6FF';
      c.beginPath(); c.moveTo(-6 * z, -50 * z); c.lineTo(-3 * z, -44 * z); c.lineTo(-9 * z, -44 * z); c.closePath(); c.fill();
      break;
    }
    case 'duchess': { // Arachne
      // eight legs
      c.strokeStyle = pal.b; c.lineWidth = 2.5 * z;
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.moveTo(s * 5 * z, -24 * z);
        c.quadraticCurveTo(s * (18 + i * 3) * z, (-34 + i * 6) * z, s * (14 + i * 5) * z, 0);
        c.stroke();
      }
      // gown
      body([[-10, -40], [10, -40], [18, -6], [-18, -6]], pal.a);
      // lace trim
      c.fillStyle = pal.c; c.fillRect(-18 * z, -10 * z, 36 * z, 3 * z);
      // head with veil
      circ(0, -48, 8, pal.c);
      c.fillStyle = pal.b + '88';
      c.beginPath(); c.arc(0, -50 * z, 10 * z, Math.PI, 0); c.fill();
      eye(2 * face, -48, 2.2);
      // tiara
      c.fillStyle = pal.d;
      body([[-5, -55], [5, -55], [0, -60]], pal.d);
      // rear cannon (fires opposite body facing)
      c.fillStyle = pal.o;
      c.fillRect((face === 1 ? -30 : 12) * z, -36 * z, 18 * z, 7 * z);
      c.fillStyle = pal.d;
      c.fillRect((face === 1 ? -32 : 28) * z, -37 * z, 4 * z, 9 * z);
      break;
    }
    default: {
      circ(0, -26, 16, pal.a);
      eye(3 * face, -28, 3);
    }
  }
}