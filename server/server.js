// Crater Kings — game server: static hosting + WebSocket authoritative rooms/matches.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { CHARACTERS, ITEMS, SHOTS, WORLDS, WORLD_IDS, WIND_PROFILES, WIND_DRIFT, WEATHER, WEATHER_IDS, WEATHER_CHANCE, MAP_SIZES, TURN_TIME, PREP_TIME, CELL, CRATE_POOL } from '../shared/data.js';
import { genTerrain, findSpawns, mulberry32, runAction, roundTick, surfaceY, previewTrajectory, applyWeather, applySupport } from '../shared/sim.js';
import { Bot, BOT_LEVELS } from './ai.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const PORT = process.env.PORT || 3702;

// ---------------------------------------------------------------- static
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  let file;
  if (p.startsWith('/shared/')) file = path.join(ROOT, 'shared', p.slice(8));
  else file = path.join(ROOT, 'client', p);
  file = path.normalize(file);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server });

// ---------------------------------------------------------------- state
let uidc = 1;
const uid = () => 'p' + (uidc++);
const rooms = new Map();     // id -> room
let roomIdc = 1;
const queues = new Map();    // key `${mode}-${size}` -> [ws]
const sockets = new Map();   // ws -> state

// Bead 14 — the ITEM TERM: the sum of the carried items' `carry` tax, for every
// item with ammo left. Charged EVERY turn, whether you use it or not (§5.4).
function carryTax(p) {
  let sum = 0;
  for (const id of Object.keys(p.loadout || {})) {
    const it = ITEMS[id];
    if (!it || (p.loadout[id] || 0) <= 0) continue;
    sum += it.carry ?? 0;
  }
  return sum;
}

function now() { return Date.now(); }
function rnd() { return Math.random(); }

function send(ws, msg) { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); }
function roomPlayers(room) { return [...room.slots.values()].filter(Boolean); }

// ================================================================ LOBBY
function publicRoom(room) {
  return {
    id: room.id, name: room.name, host: room.host, mode: room.mode, size: room.size,
    world: room.world, locked: room.locked, hasPassword: !!room.pw, lives: room.lives,
    players: [...room.slots.values()].filter(Boolean).map(s => ({ id: s.id, name: s.name, team: s.team, ready: !!s.ready, bot: !!s.bot, char: s.char || null })),
    inMatch: !!room.match, channel: room.channel, botLevel: room.botLevel,
  };
}
function broadcastRooms() {
  const list = [...rooms.values()].filter(r => !r.match).map(publicRoom);
  for (const ws of sockets.keys()) send(ws, { t: 'rooms', rooms: list });
}
function sendRoom(room, ws) {
  const st = { t: 'room', room: publicRoom(room), settings: { mode: room.mode, size: room.size, world: room.world, lives: room.lives, wind: room.windOn, turnTime: room.turnTime } };
  if (ws && ws.ck && ws.ck.slot) st.youId = ws.ck.slot.id;
  if (room.match) st.matchState = matchSummary(room.match);
  send(ws || room, st);
}
function sendRoomAll(room) { for (const s of roomPlayers(room)) if (s.ws) sendRoom(room, s.ws); }

function createRoom(hostWs, opts = {}) {
  const id = 'r' + (roomIdc++);
  const room = {
    id, name: opts.name || `${hostWs.ck.name}'s Room`, host: hostWs.ck.id,
    mode: opts.mode || 'score', size: opts.size || 1, world: opts.world || 'random',
    locked: !!opts.locked, pw: opts.pw || null, lives: opts.lives ?? 3, windOn: opts.windOn !== false,
    // Bead 03: bot level is a room setting — selectable per match, defaults to
    // something sane (veteran ≈ the old single-bot behaviour).
    botLevel: BOT_LEVELS[opts.botLevel] ? opts.botLevel : 'veteran',
    seed: Number.isFinite(opts.seed) ? opts.seed : undefined,
    turnTime: Math.max(10, Math.min(90, +opts.turnTime || TURN_TIME)), channel: opts.channel || 'casual', slots: new Map(), match: null, createdAt: now(),
  };
  rooms.set(id, room);
  return room;
}
function joinRoom(ws, room, pw) {
  if (room.match) return { error: 'Match in progress' };
  if (room.locked && room.pw !== pw) return { error: 'Incorrect password' };
  const slots = [...room.slots.values()];
  const free = slots.find(s => !s);
  const teamCount = { red: 0, blue: 0 };
  for (const s of slots) if (s) teamCount[s.team]++;
  let team = teamCount.red <= teamCount.blue ? 'red' : 'blue';
  const slot = { id: uid(), ws, name: ws.ck.name, team, ready: false, bot: false, char: null, loadout: [] };
  const key = [...room.slots.entries()].find(([, v]) => !v)?.[0] ?? room.slots.size;
  room.slots.set(key, slot);
  ws.ck.room = room; ws.ck.slot = slot;
  return { slot };
}
function leaveRoom(ws) {
  const room = ws.ck.room;
  if (!room) return;
  const slot = ws.ck.slot;
  if (room.match) abortMatch(room, 'player left');
  if (slot) room.slots.delete(slotKey(room, slot));
  ws.ck.room = null; ws.ck.slot = null;
  // Bots have no socket, so they can never trigger cleanup on their own. Once the
  // last human leaves, a bot-only room is a zombie — delete it instead of letting it
  // linger in the browser forever.
  const hasHuman = roomPlayers(room).some(s => !s.bot);
  if (!hasHuman) rooms.delete(room.id);
  else {
    if (room.host === (slot?.id)) { const first = roomPlayers(room)[0]; if (first?.ws) room.host = first.id; }
    sendRoomAll(room);
  }
  broadcastRooms();
}
function slotKey(room, slot) { for (const [k, v] of room.slots) if (v === slot) return k; return null; }

// ================================================================ MATCH
export class Match {
  constructor(room, players, botsMap = new Map()) {
    this.room = room;
    this.bots = botsMap;
    this.mode = room.mode;
    this.size = room.size;
    this.worldId = room.world === 'random' ? WORLD_IDS[Math.floor(rnd() * WORLD_IDS.length)] : room.world;
    this.seed = room.seed ?? Math.floor(rnd() * 1e9); // fixed seed = reproducible match (bead 03 test)
    this.terrain = genTerrain(this.worldId, this.seed, this.size);
    this.world = WORLDS[this.worldId];
    // findSpawns expects the TOTAL player count (it splits into two sides via ceil(n/2)).
    // room.size is PER-TEAM, so passing this.size under-spawns and crashes when
    // players.length > spawns.length (e.g. 2v2 = 4 players but only 2 spawns). Use players.length.
    this.spawns = findSpawns(this.terrain, players.length, this.seed);
    this.rnd = mulberry32(this.seed ^ 0xBEEF);
    this.craterLog = [];
    this.objects = [];
    this.objId = 1;
    this.nextObjId = () => this.objId++;
    this.roundNum = 0;
    this.phase = 'play';
    this.windAngle = null;
    this.windCycle = 0;
    this.weather = null;
    this.pendingWeather = null;
    this.wind = this.rollWind();
    this.players = players.map((p, i) => ({
      pid: p.id, name: p.name, bot: !!p.bot, char: p.char, team: p.team,
      hp: CHARACTERS[p.char].hp, hpMax: CHARACTERS[p.char].hp,
      shield: CHARACTERS[p.char].shield || 0, shieldMax: CHARACTERS[p.char].shield || 0,
      shieldRegen: !!CHARACTERS[p.char].regenShield,
      frost: 0, burn: 0, poison: 0,
      x: this.spawns[i].x, y: this.spawns[i].y, vx: 0, vy: 0,
      grounded: true, airborne: false, facing: p.team === 'red' ? 1 : -1,
      // The aim direction is the PLAYER's, not the character's constant. It seeds
      // from the team so both sides can hit from the first shot, and the `face`
      // action changes it mid-turn. `ch.aimDir` is deliberately NOT used here:
      // 10 of the 12 characters carry +1, which made the blue side unable to
      // damage the red side at all (CK-006).
      aimDir: p.team === 'red' ? 1 : -1,
      alive: true, glide: false, boost: false,
      loadout: Array.isArray(p.loadout)
        ? Object.fromEntries(p.loadout.map(id => [id, ITEMS[id]?.ammo ?? 3]))
        : { ...(p.loadout || {}) },
      ssUsedTurns: 0, ssReady: false, ssLock: 0, ownTurns: 0, actedThisRound: false,
      due: Math.floor(this.rnd() * 30), lives: room.mode === 'score' ? room.lives : 0,
      respawnIn: 0, dealt: 0, kills: 0, ringouts: 0,
    }));
    this.simCtx = {
      t: this.terrain, players: this.players, world: this.world, wind: this.wind,
      rand: () => this.rnd(), events: [], craterLog: this.craterLog,
      objects: this.objects, nextObjId: this.nextObjId,
    };
    if (this.mode === 'beacon') this.spawnDrones();
    this.currentPid = null;
    this.turnStart = 0;
    this.timer = room.turnTime || TURN_TIME;
    this.timerHandle = null;
    this.over = false;
    this.beginTurn();
  }
  // Bead 15: the wind is { force: int 0-25, angle: deg }. The angle is rolled
  // ONCE for the match (an updraft world blows straight up at 90; a horizontal
  // wind blows left or right, as it always has) and the FORCE drifts by +/-1
  // every turn on WIND_DRIFT — see beginTurn().
  rollWind() {
    if (!this.room.windOn) return { force: 0, angle: this.windAngle || 0 };
    const prof = WIND_PROFILES[this.world.wind] || { min: 0, max: 5, dir: 'h' };
    if (prof.max === 0) return { force: 0, angle: this.windAngle || 0 };
    if (this.windAngle == null) this.windAngle = prof.dir === 'up' ? 90 : (this.rnd() < 0.5 ? 0 : 180);
    const mag = Math.round(prof.min + this.rnd() * (prof.max - prof.min));
    return { force: Math.max(0, Math.min(25, mag)), angle: this.windAngle };
  }
  // Bead 16 (§5.5): roll a weather event for this turn. CK_WEATHER_TEST=1 lets
  // the harness FORCE one (test-only flag) so the suite is deterministic
  // instead of waiting for the 1-in-WEATHER_CHANCE roll.
  rollWeather(actor) {
    if (process.env.CK_WEATHER_TEST === '1' && this.pendingWeather) { const w = this.pendingWeather; this.pendingWeather = null; return this.applyWeather(w); }
    if (this.rnd() >= 1 / WEATHER_CHANCE) return this.applyWeather(null);
    const pool = WEATHER_IDS.filter(id => WEATHER[id].weight > 0);
    const total = pool.reduce((a, id) => a + WEATHER[id].weight, 0);
    let r = this.rnd() * total;
    for (const id of pool) { r -= WEATHER[id].weight; if (r <= 0) return this.applyWeather(WEATHER[id]); }
    return this.applyWeather(WEATHER[pool[pool.length - 1]]);
  }
  applyWeather(w) {
    // Bead 84: the rules live in shared/sim.js `applyWeather()` (pure, tested);
    // this is the broadcast/apply side of the same call.
    const r = applyWeather(this.players, this.wind, w, { terrainW: this.terrain.W, rnd: () => this.rnd() });
    this.weather = r.weather;
    this.wind = r.wind;
    for (const h of r.heals) this.broadcast({ t: 'events', events: [{ k: 'heal', pid: h.pid, amount: h.amount }], replayOnly: true });
    if (!w) { this.broadcast({ t: 'weather', weather: null }); return; }
    this.broadcast({ t: 'weather', weather: r.weather });
  }
  // test-only hook (CK_WEATHER_TEST=1): force the next turn's weather
  forceWeather(ws, id) {
    if (!process.env.CK_WEATHER_TEST || !this.room.match) return;
    this.pendingWeather = WEATHER[id] ? WEATHER[id] : null;
  }
  spawnDrones() {
    this.drones = [];
    for (let i = 0; i < 3; i++) this.spawnDrone();
  }
  spawnDrone() {
    const x = this.terrain.W * (0.3 + this.rnd() * 0.4);
    const y = 100 + this.rnd() * (this.terrain.H * 0.3);
    this.drones.push({ x, y, hp: 100, max: 100 });
  }
  ctx() { const c = this.simCtx; c.wind = this.wind; c.weather = this.weather; c.events = []; return c; }

  beginTurn() {
    if (this.over) return;
    // handle respawns (score mode)
    for (const p of this.players) {
      if (!p.alive && p.respawnIn > 0) {
        p.respawnIn--;
        if (p.respawnIn === 0 && p.lives > 0) {
          p.lives--; p.alive = true; p.hp = p.hpMax; p.shield = p.shieldMax;
          p.frost = 0; p.burn = 0; p.poison = 0;
          const side = p.team === 'red' ? this.spawns.slice(0, Math.ceil(this.size / 2)) : this.spawns.slice(Math.ceil(this.size / 2));
          const sp = side[Math.floor(this.rnd() * side.length)];
          p.x = sp.x; p.y = sp.y; p.vx = 0; p.vy = 0; p.grounded = true; p.airborne = false;
          this.broadcast({ t: 'respawn', pid: p.pid, x: p.x, y: p.y });
        }
      }
    }
    const alive = this.players.filter(p => p.alive);
    if (alive.length === 0) return this.finish();
    // safety: only bots left alive (and no human who can respawn) → end, don't let bots loop forever
    if (alive.every(p => p.bot) && !this.players.some(p => !p.bot && this.inGame(p))) return this.finish();
    // round bookkeeping
    if (alive.every(p => p.actedThisRound)) {
      this.endRound();
    }
    alive.sort((a, b) => a.due - b.due);
    const actor = alive[0];
    this.currentPid = actor.pid;
    if (process.env.CK_DEBUG) console.log('[turn]', Date.now()%100000, '->', actor.pid, 'due', actor.due, 'alive', this.players.filter(p=>p.alive).map(p=>p.pid+':'+p.due).join(','));
    // Bead 15 (section 5.5): the wind force oscillates by the fixed cycle
    // [-1,0,+1,0,+1,0,-1,0] ONCE PER TURN, clamped to 0-25. The angle is fixed
    // for the match. The gauge is re-broadcast every turn so the player sees it.
    if (this.room.windOn && this.wind) {
      const d = WIND_DRIFT[(this.windCycle || 0) % WIND_DRIFT.length];
      this.windCycle = (this.windCycle || 0) + 1;
      this.wind = { force: Math.max(0, Math.min(25, (this.wind.force || 0) + d)), angle: this.wind.angle };
      this.broadcast({ t: 'wind', wind: this.wind });
    }
    // Bead 16 (§5.5): weather is rolled ONCE PER TURN (not per round) and
    // applied to that turn only. The client renders it next to the wind gauge.
    this.rollWeather(actor);
    this.turnStart = now();
    actor.turnDelay = 0; actor.turnMoves = 0;
    // Bead 14 §4.4 [REWRITE]: the Super Shot is open on the player's FIRST own
    // turn and, once used, locked for FOUR of that player's OWN turns. CK used
    // to gate it on `ownTurns >= 3` and then re-arm it every turn, so from
    // turn 3 on it was effectively unlimited. `ssLock` counts own turns down.
    actor.ssLock = Math.max(0, (actor.ssLock || 0) - 1);
    actor.ssReady = actor.ssLock === 0;
    // Bead 14 §5.4 [BINARY]: the item term — you pay for what you CARRY.
    actor.turnDelay += carryTax(actor);
    this.timer = this.room.turnTime || TURN_TIME;
    this.broadcastState();
    this.startTimer();
    // notify — only the ACTOR gets a yourTurn.
    //
    // This used to loop over every human player and send each one a `yourTurn`
    // carrying the ACTOR's pid. The non-acting player was therefore told "it is your
    // turn", acted on it, and was rejected by handleAction() with "Not your turn".
    // In a two-human match both players fired at each other on every turn: the real
    // actor's shot landed, the spoofer's was refused, and the match never settled.
    const actorWs = this.findWs(actor.pid);
    if (actorWs) send(actorWs, { t: 'yourTurn', pid: actor.pid, turnTime: this.timer });
    if (actor.bot && this.bots.size) {
      const bot = this.bots.get(actor.pid);
      if (bot) setTimeout(() => {
        if (this.over || this.currentPid !== actor.pid) return;
        try { bot.takeTurn(this); }
        catch (e) { console.error('bot error', e); const fake = { ck: { slot: { id: actor.pid } }, readyState: 1, send: () => {} }; this.handleAction(fake, { kind: 'shot', shot: 's1', angle: 0.7, power: 40 }); }
      }, 700 + this.rnd() * 1200);
    }
  }
  isBotProxy(p) { return false; }
  findWs(pid) {
    for (const s of roomPlayers(this.room)) if (s.id === pid && s.ws) return s.ws;
    return null;
  }
  startTimer() {
    clearTimeout(this.timerHandle);
    this.timerHandle = setTimeout(() => {
      if (this.over || this.phase !== 'play') return;
      const p = this.players.find(q => q.pid === this.currentPid);
      if (!p) return;
      if (p.bot) { const bot = this.bots.get(p.pid); if (bot) bot.takeTurn(this, true); return; }
      // human timeout: auto-fire a weak shot
      // Bead 14 §4.2/§9.6: a timeout is a PASS, not a free weak shot — you lose
      // the turn AND pay the time penalty. Burning the whole 20 s window costs
      // 20 x 10 = 200 delay, which is exactly the rewrite's documented 200
      // timeout-pass hypothesis: the hypothesis and the time term agree.
      const fake = { ck: { slot: { id: p.pid } }, readyState: 1, send: () => {} };
      this.handleAction(fake, { kind: 'pass' });
    }, this.timer * 1000);
  }
  endRound() {
    this.roundNum++;
    for (const p of this.players) p.actedThisRound = false;
    // statuses
    const ctx = this.ctx();
    applySupport(ctx);
    roundTick(ctx, this.roundNum);
    this.scheduleRespawns();
    this.creditRingouts(ctx);
    this.flushEvents(ctx.events, /*noFire*/ true);
    this.broadcast({ t: 'events', events: ctx.events, replayOnly: true });
    this.syncCraters();
    // Bead 15: the wind is no longer re-rolled once per ROUND — it drifts once
    // per TURN in beginTurn(), so the player must read the gauge every shot.
    // crates every 3 rounds (every 2 in Crate Rush, max 5 crates per match)
    const crateEvery = this.mode === 'quick' ? 2 : 3;
    if (this.roundNum % crateEvery === 0 && this.mode !== 'beacon') this.dropCrate();
    // beacon drones drift
    if (this.mode === 'beacon' && this.drones) for (const d of this.drones) { d.x += (this.rnd() - 0.5) * 120; d.y = Math.max(60, Math.min(this.terrain.H * 0.5, d.y + (this.rnd() - 0.5) * 80)); }
    this.checkWin();
  }
  dropCrate() {
    if (this.mode === 'quick' && (this.crateDrops || 0) >= 5) return;
    const cand = this.players.filter(p => p.alive);
    if (!cand.length) return;
    const p = cand[Math.floor(this.rnd() * cand.length)];
    let options = Object.keys(p.loadout).filter(id => !ITEMS[id]?.ultimate);
    if (!options.length && this.mode === 'quick') options = CRATE_POOL.filter(id => !ITEMS[id]?.ultimate);
    if (!options.length) return;
    const item = options[Math.floor(this.rnd() * options.length)];
    p.loadout[item] = (p.loadout[item] || 0) + 1;
    this.crateDrops = (this.crateDrops || 0) + 1;
    this.broadcast({ t: 'crate', pid: p.pid, item });
  }
  // Bead 00a: ONE definition of "still in the game", shared by the win check
  // and the respawn bookkeeping so a player can never be alive-for-the-win
  // and dead-for-the-respawn. A player who explicitly left is out.
  inGame(p) { return !p.left && (p.alive || p.lives > 0 || p.respawnIn > 0); }
  // Bead 00a: score-mode respawn is scheduled for ANY death (dot included),
  // not only when an action ends, so a burn/poison death still respawns.
  scheduleRespawns() {
    if (this.mode !== 'score') return;
    for (const p of this.players) {
      if (!p.alive && p.respawnIn === 0 && (p.lives > 0)) p.respawnIn = 4;
    }
  }
  // Bead 00a: credit ring-outs (the game-over "N ROs" was always 0).
  creditRingouts(ctx) {
    for (const e of ctx.events) {
      if (e.k === 'die' && e.cause === 'ringout') {
        const p = this.players.find(q => q.pid === e.pid);
        if (p) p.ringouts++;
      }
    }
  }
  checkWin() {
    const teams = { red: 0, blue: 0 };
    for (const p of this.players) if (p.alive) teams[p.team]++;
    if (this.mode === 'beacon') {
      for (const p of this.players) {
        if ((p.beaconScore || 0) >= 100) return this.finish(p.team, 'beacon');
      }
      return;
    }
    const aliveRed = this.players.some(p => p.team === 'red' && this.inGame(p));
    const aliveBlue = this.players.some(p => p.team === 'blue' && this.inGame(p));
    // 02a: if BOTH teams are out, it is a DRAW — never a win by default.
    if (!aliveRed && !aliveBlue) return this.finish(null, 'draw');
    if (!aliveRed || !aliveBlue) {
      const winner = aliveRed ? 'red' : 'blue';
      if (this.mode === 'score') {
        // also check lives exhaustion
        const livesRed = this.players.filter(p => p.team === 'red').reduce((a, p) => a + (this.inGame(p) ? 1 : 0), 0);
        const livesBlue = this.players.filter(p => p.team === 'blue').reduce((a, p) => a + (this.inGame(p) ? 1 : 0), 0);
        if (livesRed === 0 || livesBlue === 0) return this.finish(livesRed > 0 ? 'red' : 'blue');
      }
      return this.finish(winner);
    }
  }
  finish(forceTeam, reason) {
    if (this.over) return;
    this.over = true;
    clearTimeout(this.timerHandle);
    this.phase = 'over';
    let winner = forceTeam;
    if (!winner) {
      const teams = { red: 0, blue: 0 };
      for (const p of this.players) if (p.alive) teams[p.team]++;
      // 02a: no default-blue-wins. Both out → draw.
      winner = teams.red > 0 ? 'red' : (teams.blue > 0 ? 'blue' : 'draw');
    }
    // 02a: every gameover carries an explicit reason — no silent wins, ever.
    if (!reason) reason = winner === 'draw' ? 'draw' : (this.lastCause === 'ringout' ? 'ringout' : 'damage');
    this.broadcast({
      t: 'gameover', winner, reason, shots: this.shots || 0,
      stats: this.players.map(p => ({ pid: p.pid, name: p.name, team: p.team, char: p.char, dealt: Math.round(p.dealt), kills: p.kills, ringouts: p.ringouts, alive: p.alive })),
    });
    // cleanup after a bit
    setTimeout(() => {
      const room = this.room;
      if (rooms.has(room.id)) {
        room.match = null;
        for (const s of roomPlayers(room)) {
          s.ready = false; s.char = null; s.loadout = [];
          if (s.ws) { send(s.ws, { t: 'roomCleared' }); }
        }
        sendRoomAll(room);
        broadcastRooms();
      }
    }, 8000);
  }
  broadcast(msg) {
    for (const p of this.players) {
      const ws = this.findWs(p.pid);
      if (ws) send(ws, msg);
    }
  }
  broadcastState() {
    for (const p of this.players) {
      const ws = this.findWs(p.pid);
      if (!ws) continue;
      send(ws, {
        t: 'state',
        wind: this.wind, weather: this.weather, roundNum: this.roundNum,
        currentPid: this.currentPid,
        timer: Math.max(0, Math.round((this.timerHandle ? this.timer - (now() - this.turnStart) / 1000 : this.timer))),
        phase: this.phase,
        objects: this.objects.map(o => ({ id: o.id, kind: o.kind, x: o.x, y: o.y, w: o.w, owner: o.owner })),
        drones: this.drones || null,
        players: this.players.map(q => ({
          pid: q.pid, name: q.name, char: q.char, team: q.team, bot: q.bot,
          hp: Math.max(0, Math.round(q.hp)), hpMax: q.hpMax, shield: Math.round(q.shield), shieldMax: q.shieldMax,
          frost: q.frost, burn: q.burn, poison: q.poison,
          x: Math.round(q.x), y: Math.round(q.y), grounded: q.grounded, alive: q.alive,
          facing: q.facing, aimDir: q.aimDir ?? q.facing, stamina: CHARACTERS[q.char].stamina,
          lives: q.lives, beaconScore: q.beaconScore || 0,
          ssReady: q.ssReady, ssLock: q.ssLock || 0, due: q.due, loadout: q.loadout,
          turnMoves: q.turnMoves || 0, stamina: CHARACTERS[q.char] ? CHARACTERS[q.char].stamina : null,
        })),
        turnOrder: this.players.filter(p => p.alive).sort((a, b) => a.due - b.due).map(p => ({ pid: p.pid, char: p.char, due: p.due })),
      });
    }
  }
  syncCraters() { /* craters already sent via events */ }
  flushEvents(events, replayOnly) {
    // events are sent inside shot/state messages; standalone replayOnly handled by caller
  }

  handleAction(ws, action) {
    const room = this.room;
    const slot = ws.ck.slot;
    if (process.env.CK_DEBUG) console.log('[ha]', Date.now()%100000, action.kind, action.item || action.shot || action.dir, 'slot', slot?.id, 'cur', this.currentPid);
    if (!slot) return;
    const me = this.players.find(p => p.pid === slot.id);
    if (!me) return;
    if (this.phase !== 'play' || this.over) return;
    if (this.currentPid !== slot.id) return send(ws, { t: 'error', msg: 'Not your turn' });
    // Bead 16 (§5.5): Item Lock disables the item bar for the turn — and the
    // server refuses the action too, so a hand-crafted client cannot fire it.
    if (action.kind === 'item' && this.weather && this.weather.lockItems)
      return send(ws, { t: 'error', msg: 'Item Lock: items are disabled this turn' });

    if (action.kind === 'face') {
      // Turning is free in stamina — only moving costs stamina. It costs a small
      // delay so it is not free in the delay economy (CK-006).
      me.facing = action.dir >= 0 ? 1 : -1;
      me.aimDir = me.facing;
      me.turnDelay = (me.turnDelay || 0) + 15;
      this.broadcast({ t: 'events', events: [{ k: 'face', pid: me.pid, dir: me.facing }], replayOnly: true });
      this.broadcastState();
      return;
    }

    if (action.kind === 'move') {
      // movement is part of the turn; does not end it
      const ch = CHARACTERS[me.char];
      const steps = Math.min(action.steps || 1, ch.stamina);
      if ((me.turnMoves || 0) + steps > ch.stamina) return send(ws, { t: 'error', msg: 'No stamina left this turn' });
      const ctx = this.ctx();
      runAction(ctx, me, { kind: 'move', dir: action.dir, steps });
      // Moving no longer changes where you face. You face first, then move —
      // otherwise a step would undo the turn you just made (CK-006).
      // Bead 14 §4.5 [BINARY]: movement has NO per-step delay term — stamina
      // and the 10/s time-spent term are the only channels.
      me.turnMoves = (me.turnMoves || 0) + steps;
      this.broadcast({ t: 'events', events: ctx.events, replayOnly: true });
      this.broadcastState();
      return;
    }

    clearTimeout(this.timerHandle);
    const timeSpent = Math.min(60, (now() - this.turnStart) / 1000);

    if (action.kind === 'pass') {
      // skip turn: hand it to the next player. The old `me.due += 10 * timeSpent`
      // added ~0 (pass happens instantly), so the sort re-picked the SAME actor
      // forever — an infinite turn loop (found in bead 03). Set this actor's due
      // past everyone else so beginTurn can never select them again.
      me.actedThisRound = true;
      const others = this.players.filter(p => p.alive && p !== me);
      me.due = (others.length ? Math.max(...others.map(p => p.due)) : 0) + 1 + 10 * Math.min(30, timeSpent) + carryTax(me);
      this.broadcastState();
      this.beginTurn();
      return;
    }

    // validate offensive
    // The SS arrives as kind 'ss' (the client sends {t:'ss'}) OR as
    // {t:'shot', shot:'ss'} — the old guard only tested the latter, so the
    // Super Shot gate was DEAD on the wire: every SS was accepted, ready or not.
    const isSS = action.kind === 'ss' || (action.kind === 'shot' && action.shot === 'ss');
    if (isSS) {
      if (!me.ssReady) return send(ws, { t: 'error', msg: 'Super Shot not ready' });
      // Bead 14 §4.4: locked for FOUR of this player's own turns, available on
      // the fifth. beginTurn() decrements once per own turn, so the counter
      // starts at 5 and reaches 0 on the fifth.
      me.ssReady = false; me.ssLock = 5;
    } else if (action.kind === 'item') {
      const it = ITEMS[action.item];
      if (!it) return send(ws, { t: 'error', msg: 'Unknown item' });
      if (!(me.loadout[action.item] > 0)) return send(ws, { t: 'error', msg: 'No ammo' });
      me.loadout[action.item]--;
    }
    const ctx = this.ctx();
    const beforeHp = this.players.map(p => p.hp + p.shield);
    if (process.env.CK_DEBUG) console.log('[ha] pre-runAction');
    const res = runAction(ctx, me, action);
    if (process.env.CK_DEBUG) console.log('[ha] post-runAction', ctx.events.length);
    // tally damage dealt
    this.players.forEach((p, i) => {
      const lost = beforeHp[i] - (p.hp + p.shield);
      if (lost > 0 && p.pid !== me.pid) { me.dealt += lost; if (!p.alive) me.kills++; }
    });
    // drone hits (beacon)
    if (this.mode === 'beacon' && this.drones) {
      for (const ev of ctx.events) {
        if (ev.k === 'boom') {
          for (const d of this.drones) {
            if (Math.hypot(d.x - ev.x, d.y - ev.y) < ev.r + 30) {
              d.hp -= (action.kind === 'shot' ? (action.shot === 's2' ? 170 : 100) : (ITEMS[action.item]?.dmg || 100));
              if (d.hp <= 0) {
                this.drones = this.drones.filter(x => x !== d);
                me.beaconScore = (me.beaconScore || 0) + 10;
                this.broadcast({ t: 'droneDown', x: d.x, y: d.y, pid: me.pid, score: me.beaconScore });
                this.spawnDrone();
              }
            }
          }
        }
      }
    }
    // Thor charge (arachne) is handled in the sim on the player (thorCharge,
    // cap 5) — no write to the shared CHARACTERS const (CK-005).
    // Ori · Uplink: track the last enemy hit this turn; the satellite ping
    // fires AFTER the turn (below), not on any damage event.
    if (me.char === 'ori') {
      const dmgEv = ctx.events.filter(e => e.k === 'dmg' && e.pid !== me.pid && this.players.find(p => p.pid === e.pid)?.team !== me.team).pop();
      if (dmgEv) me.lastHitPid = dmgEv.pid;
    }
    if (me.char === 'ori' && me.lastHitPid) {
      const target = this.players.find(p => p.pid === me.lastHitPid);
      if (target && target.alive) {
        target.hp -= 25; me.dealt += 25;
        ctx.events.push({ k: 'dmg', pid: target.pid, amount: 25, dot: true, uplink: true });
        if (target.hp <= 0) { target.alive = false; ctx.events.push({ k: 'die', pid: target.pid, cause: 'hp' }); me.kills++; }
      }
      me.lastHitPid = null;
    }
    this.finishAction(me, ctx, res, timeSpent, action);
    if (process.env.CK_DEBUG) console.log('[ha] finishAction done');
  }

  finishAction(me, ctx, res, timeSpent, action) {
    // Bead 00a: terrain may have changed under a standing player; start the fall.
    applySupport(ctx);
    // score-mode respawn bookkeeping (any death, dot included)
    this.scheduleRespawns();
    this.creditRingouts(ctx);
    me.ownTurns++;
    const delayTotal = (res.delay || 0) + (me.turnDelay || 0) + Math.round(10 * timeSpent);
    // GunBound-style delay accumulation: actor's next turn = this due + total delay cost
    me.due += delayTotal;
    me.actedThisRound = true;
    me.turnDelay = 0; me.turnMoves = 0;

    // send replay + resulting state
    const msg = {
      t: 'shot',
      action: { kind: action.kind, shot: action.shot, item: action.item, pid: me.pid },
      events: ctx.events,
      players: this.players.map(q => ({ pid: q.pid, hp: Math.max(0, Math.round(q.hp)), shield: Math.round(q.shield), x: Math.round(q.x), y: Math.round(q.y), alive: q.alive, frost: q.frost, burn: q.burn, poison: q.poison, grounded: q.grounded, beaconScore: q.beaconScore || 0, facing: q.facing, aimDir: q.aimDir ?? q.facing })),
      wind: this.wind, objects: this.objects.map(o => ({ id: o.id, kind: o.kind, x: o.x, y: o.y, w: o.w, owner: o.owner })),
      drones: this.drones || null,
    };
    this.broadcast(msg);
    // 02a: remember why the last death happened so finish() can label the win
    // (ringout vs damage) — every gameover must say WHY it ended.
    const dieEv = ctx.events.filter(e => e.k === 'die').pop();
    if (dieEv) this.lastCause = dieEv.cause;
    this.checkWin();
    if (!this.over) {
      // slight pause, then next turn
      setTimeout(() => { if (!this.over) this.beginTurn(); }, 250);
    }
  }

  handleLeave(pid) {
    const p = this.players.find(q => q.pid === pid);
    if (!p) return;
    p.alive = false;
    p.left = true; // Bead 00a: a leaver is eliminated, not a ghost with lives
    this.checkWin();
    if (!this.over) setTimeout(() => this.beginTurn(), 200);
  }
}

// attach bot registry per room
function getBots(room) {
  if (!room._bots) room._bots = new Map();
  return room._bots;
}

// monkey-patch: Match uses this.bots — wire it
const origBeginTurn = Match.prototype.beginTurn;
// (bots map is set in createMatch)

function createMatch(room, players) {
  const bots = new Map();
  for (const p of players) if (p.bot) bots.set(p.id, new Bot(p.id, room.botLevel));
  const match = new Match(room, players, bots);
  room.match = match;
  broadcastRooms();
  // match start packet
  const startMsg = (ws) => send(ws, {
    t: 'matchStart',
    match: {
      worldId: match.worldId, seed: match.seed, size: match.size, mode: match.mode,
      W: match.terrain.W, H: match.terrain.H,
      spawns: match.spawns, wind: match.wind, windOn: room.windOn,
      players: players.map(p => ({ pid: p.id, name: p.name, char: p.char, team: p.team, bot: !!p.bot })),
      craterLog: [], turnsAllowedNote: 'Lowest accumulated delay acts first.',
    },
  });
  for (const p of players) {
    const slot = roomPlayers(room).find(s => s.id === p.id);
    if (slot?.ws) startMsg(slot.ws);
  }
  match.broadcastState();
  return match;
}

function matchSummary(match) {
  return { phase: match.phase, roundNum: match.roundNum, currentPid: match.currentPid, over: match.over, winner: match.over ? 'see gameover' : null };
}

function abortMatch(room, why) {
  const m = room.match;
  if (!m) return;
  // A match that already FINISHED (results on screen) must not re-broadcast a
  // second gameover when the last human leaves — that re-shows the results
  // overlay on top of the menu (the results-overlay-vs-menu defect).
  const wasOver = m.over;
  m.over = true;
  clearTimeout(m.timerHandle);
  if (!wasOver) m.broadcast({ t: 'gameover', winner: null, reason: 'aborted', aborted: why });
  room.match = null;
  for (const s of roomPlayers(room)) { s.ready = false; if (s.ws) send(s.ws, { t: 'roomCleared' }); }
  broadcastRooms();
}

// ================================================================ WEBSOCKET
wss.on('connection', (ws) => {
  ws.ck = { id: uid(), name: 'Guest' + Math.floor(rnd() * 999), room: null, slot: null };
  sockets.set(ws, true);
  send(ws, { t: 'welcome', id: ws.ck.id });
  broadcastRooms();

  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    handle(ws, m);
  });
  ws.on('close', () => {
    sockets.delete(ws);
    if (ws.ck.room) leaveRoom(ws);
    for (const [k, q] of queues) { const i = q.indexOf(ws); if (i >= 0) q.splice(i, 1); }
    broadcastRooms();
  });
});

function handle(ws, m) {
  switch (m.t) {
    case 'setName': ws.ck.name = String(m.name || 'Guest').slice(0, 16) || 'Guest'; send(ws, { t: 'welcome', id: ws.ck.id, name: ws.ck.name }); break;
    case 'listRooms': broadcastRooms(); break;
    case 'createRoom': {
      if (ws.ck.room) leaveRoom(ws);
      const room = createRoom(ws, m.room || {});
      joinRoom(ws, room);
      if (ws.ck.slot) room.host = ws.ck.slot.id;
      sendRoomAll(room); broadcastRooms();
      break;
    }
    case 'joinRoom': {
      const room = rooms.get(m.id);
      if (!room) return send(ws, { t: 'error', msg: 'Room not found' });
      if (ws.ck.room) leaveRoom(ws);
      const res = joinRoom(ws, room, m.pw);
      if (res.error) return send(ws, { t: 'error', msg: res.error });
      sendRoomAll(room); broadcastRooms();
      break;
    }
    case 'leaveRoom': leaveRoom(ws); send(ws, { t: 'left' }); break;
    case 'ready': {
      const room = ws.ck.room, slot = ws.ck.slot;
      if (!room || !slot) break;
      slot.ready = !!m.v;
      // everyone ready + at least 1 human → can start
      const ps = roomPlayers(room);
      const humans = ps.filter(s => !s.bot);
      const allReady = humans.length > 0 && humans.every(s => s.ready);
      sendRoomAll(room);
      if (allReady && m.v && room.mode !== 'practice') {
        // host starts manually; nothing auto
      }
      break;
    }
    case 'startMatch': {
      const room = ws.ck.room;
      if (process.env.CK_DEBUG) console.log('[start]', 'room?', !!room, 'host', room?.host, 'slot', ws.ck.slot?.id, 'match?', !!room?.match);
      if (!room || room.host !== ws.ck.slot?.id) break;
      if (room.match) break;
      startFromRoom(room);
      break;
    }
    case 'addBot': {
      const room = ws.ck.room;
      if (!room || room.host !== ws.ck.slot?.id || room.match) break;
      const taken = roomPlayers(room).map(s => s.id);
      const bots = getBots(room);
      let bi = 1;
      let bid;
      do { bid = 'bot' + roomIdc + '_' + (uidc++); } while (taken.includes(bid));
      const botNames = ['Bot Ada', 'Bot Boomer', 'Bot Crater', 'Bot Dusty', 'Bot Ferro', 'Bot Glitch'];
      const chars = Object.keys(CHARACTERS);
      // bead 03: a test/lobby may pin the bot's character; otherwise random.
      const bchar = CHARACTERS[m.char] ? m.char : chars[Math.floor(rnd() * chars.length)];
      const slot = {
        id: bid, ws: null, name: botNames[(uidc) % botNames.length], bot: true, ready: true,
        team: roomPlayers(room).filter(s => s.team === 'red').length <= roomPlayers(room).filter(s => s.team === 'blue').length ? 'red' : 'blue',
        char: bchar, loadout: room.mode === 'quick' ? {} : defaultLoadout(bchar),
      };
      room.slots.set('bot' + bid, slot);
      sendRoomAll(room); broadcastRooms();
      break;
    }
    case 'kick': {
      const room = ws.ck.room;
      if (!room || room.host !== ws.ck.slot?.id || room.match) break;
      const target = roomPlayers(room).find(s => s.id === m.pid);
      if (target && !target.bot === false) { /* allow kick of humans */ }
      if (target && target.ws) { leaveRoom(target.ws); }
      else if (target) { room.slots.delete([...room.slots.keys()].find(k => room.slots.get(k) === target)); }
      sendRoomAll(room);
      break;
    }
    case 'select': {
      const room = ws.ck.room, slot = ws.ck.slot;
      if (!room || !slot) break;
      const ch = CHARACTERS[m.char];
      if (!ch) break;
      // no duplicate characters on same team
      const dup = roomPlayers(room).some(s => s !== slot && s.team === slot.team && s.char === m.char);
      if (dup) return send(ws, { t: 'error', msg: 'Character already picked on your team' });
      const loadout = (m.loadout || []).filter(id => ITEMS[id] && ch.pool.includes(id)).slice(0, 6);
      if (room.mode === 'quick') {
        // Crate Rush: no loadout — items come from falling crates
        slot.char = m.char; slot.loadout = {}; slot.ready = true;
        sendRoomAll(room);
        autoStartIfReady(room);
        break;
      }
      const maxSlots = room.mode === 'beacon' ? 3 : 6;
      if (loadout.length > maxSlots) return send(ws, { t: 'error', msg: room.mode === 'beacon' ? 'Beacon mode: max 3 loadout items' : 'Too many loadout items' });
      if (room.mode !== 'beacon' && loadout.length !== 6) return send(ws, { t: 'error', msg: 'Pick exactly 6 loadout items' });
      const ults = loadout.filter(id => ITEMS[id].ultimate).length;
      if (ults > 1) return send(ws, { t: 'error', msg: 'Max 1 Ultimate per loadout' });
      slot.char = m.char; slot.loadout = loadout; slot.ready = true;
      sendRoomAll(room);
      // practice rooms auto-start once the human is set
      if (room.channel === 'practice') {
        autoStartIfReady(room, 2000);
      } else if (room.channel === 'casual') {
        autoStartIfReady(room, 1200);
      }
      break;
    }
    case 'chat': {
      const room = ws.ck.room, slot = ws.ck.slot;
      if (!room || !slot) break;
      const text = String(m.text || '').slice(0, 200);
      if (!text) break;
      const msg = { t: 'chat', from: slot.name, text, chan: m.chan || 'room', pid: slot.id };
      for (const s of roomPlayers(room)) if (s.ws) send(s.ws, msg);
      break;
    }
    case 'taunt': {
      const room = ws.ck.room, slot = ws.ck.slot;
      if (!room || !slot || !room.match) break;
      room.match.broadcast({ t: 'taunt', pid: slot.id, i: m.i | 0 });
      break;
    }
    case 'quick': {
      const key = `${m.mode || 'quick'}-${m.size || 1}`;
      if (!queues.has(key)) queues.set(key, []);
      const q = queues.get(key);
      if (!q.includes(ws)) {
        if (ws.ck.room) leaveRoom(ws);
        q.push(ws); ws.ck.queue = key;
      }
      send(ws, { t: 'queued', key, count: q.length });
      // backfill bots after delay if underfilled
      setTimeout(() => {
        const cur = queues.get(key) || [];
        const need = (m.size || 1) * 2 - cur.length;
        if (cur.length && need > 0) {
          // create a room with bots filling in
          const room = createRoom(cur[0], { mode: m.mode || 'quick', size: m.size || 1, world: 'random', channel: 'casual', name: 'Quick Match' });
          for (const qws of cur) { joinRoom(qws, room); queues.get(key)?.splice(queues.get(key).indexOf(qws), 1); qws.ck.queue = null; }
          queues.delete(key);
          for (let i = 0; i < need; i++) addBotToRoom(room);
          sendRoomAll(room);
          setTimeout(() => startFromRoom(room), 800);
        }
      }, 15000);
      break;
    }
    case 'quickLeave': {
      const key = ws.ck.queue;
      if (key && queues.has(key)) { const q = queues.get(key); const i = q.indexOf(ws); if (i >= 0) q.splice(i, 1); }
      ws.ck.queue = null;
      send(ws, { t: 'unqueued' });
      break;
    }
    case 'practice': {
      if (ws.ck.room) leaveRoom(ws);
      const size = m.size || 1;
      const room = createRoom(ws, { mode: 'solo', size, world: 'random', channel: 'practice', name: 'Practice vs Bots', lives: 1, botLevel: m.level });
      joinRoom(ws, room);
      for (let i = 0; i < size * 2 - 1; i++) addBotToRoom(room);
      const slot = ws.ck.slot;
      slot.ready = true;
      sendRoomAll(room);
      // auto-pick loadout if user hasn't yet; they must select, then host start
      break;
    }
    case 'move': case 'face': case 'shot': case 'ss': case 'item': case 'pass': {
      const room = ws.ck.room;
      // Bead 31: a client that acts when there is no live match used to get
      // nothing at all — silently dropped. Tell it, so the player (and any
      // harness) knows the action did not apply.
      if (!room?.match) return send(ws, { t: 'stale', msg: 'No live match — action not applied', action: m.t });
      if (room.match.over) return send(ws, { t: 'stale', msg: 'Match over — action not applied', action: m.t });
      let action;
      if (m.t === 'pass') action = { kind: 'pass' };
      else if (m.t === 'face') action = { kind: 'face', dir: m.dir >= 0 ? 1 : -1 };
      else if (m.t === 'move') action = { kind: 'move', dir: m.dir, steps: m.steps };
      else if (m.t === 'shot' && m.shot === 'ss') action = { kind: 'ss', angle: +m.angle || 0.6, power: +m.power || 60, targetX: m.targetX };
      else if (m.t === 'shot') action = { kind: 'shot', shot: m.shot === 's2' ? 's2' : 's1', angle: +m.angle || 0.6, power: +m.power || 50 };
      else if (m.t === 'ss') action = { kind: 'ss', angle: +m.angle || 0.6, power: +m.power || 60, targetX: m.targetX };
      else action = { kind: 'item', item: m.item, angle: +m.angle || 0.6, power: +m.power || 60, targetX: m.targetX, targetY: m.targetY };
      // 02a: count fired shots on the Match instance (the old line read
      // `action` before its `let` — a TDZ crash on every shot message).
      if (m.t === 'shot' || m.t === 'ss') room.match.shots = (room.match.shots || 0) + 1;
      room.match.handleAction(ws, action);
      break;
    }
    case 'forceWeather': {
      // Bead 16: test-only hook (CK_WEATHER_TEST=1) — force the next turn's weather
      const room = ws.ck.room;
      if (room && room.match) room.match.forceWeather(ws, m.id);
      break;
    }
    case 'forceGameover': {
      // Bead 104: test-only hook (CK_WEATHER_TEST=1) — end the live match so the
      // results screen (and its buttons) are provable deterministically.
      if (!process.env.CK_WEATHER_TEST) return send(ws, { t: 'error', msg: 'forceGameover requires CK_WEATHER_TEST' });
      const room = ws.ck.room;
      if (room && room.match) room.match.finish('red', 'test-hook');
      break;
    }
    case 'spectate': {
      // request latest state (for reloads) — simplified: re-send room
      const room = ws.ck.room;
      if (room) sendRoom(room, ws);
      break;
    }
  }
}

function defaultLoadout(charId) {
  const pool = CHARACTERS[charId].pool;
  return pool.slice(0, 6);
}
function addBotToRoom(room) {
  const chars = Object.keys(CHARACTERS).filter(c => !roomPlayers(room).some(s => s.char === c && s.team !== undefined));
  const char = chars.length ? chars[Math.floor(rnd() * chars.length)] : Object.keys(CHARACTERS)[0];
  const botNames = ['Bot Ada', 'Bot Boomer', 'Bot Crater', 'Bot Dusty', 'Bot Ferro', 'Bot Glitch', 'Bot Ivory'];
  const ps = roomPlayers(room);
  const team = ps.filter(s => s.team === 'red').length <= ps.filter(s => s.team === 'blue').length ? 'red' : 'blue';
  const slot = {
    id: 'b' + (uidc++), ws: null, name: botNames[Math.floor(rnd() * botNames.length)], bot: true, ready: true,
    team, char, loadout: room.mode === 'quick' ? {} : (room.mode === 'beacon' ? defaultLoadout(char).slice(0, 3) : defaultLoadout(char)),
  };
  const key = [...room.slots.entries()].find(([, v]) => !v)?.[0] ?? room.slots.size;
  room.slots.set('k' + key + uidc, slot);
}

function autoStartIfReady(room, delay = 1500) {
  const humans = roomPlayers(room).filter(s => !s.bot);
  if (!humans.length) return;
  const need = room.mode === 'quick' ? 0 : room.mode === 'beacon' ? -1 : 6; // -1 = any loadout ok
  const ok = humans.every(s => s.char && (need === 0 || (Array.isArray(s.loadout) && (need < 0 || s.loadout.length === need))));
  if (!ok) return;
  setTimeout(() => { if (rooms.get(room.id) === room && !room.match) startFromRoom(room); }, delay);
}

function startFromRoom(room) {
  const ps = roomPlayers(room);
  const humans = ps.filter(s => !s.bot);
  if (process.env.CK_DEBUG) console.log('[startFromRoom] ps=', ps.length, ps.map(s => `${s.name}:${s.char}:${s.loadout?.length}`).join(' '));
  if (humans.length === 0) return;
  const quick = room.mode === 'quick';
  const beacon = room.mode === 'beacon';
  const needSix = !quick && !beacon;
  // validate selections
  for (const s of ps) {
    if (!s.char || (needSix && (!s.loadout || s.loadout.length !== 6))) {
      const who = s.ws ? 'You must pick a character and 6 items before starting.' : `${s.name} has no loadout.`;
      if (s.ws) send(s.ws, { t: 'error', msg: who });
      // auto-fill bots
      if (s.bot) { s.char = s.char || Object.keys(CHARACTERS)[0]; s.loadout = quick ? (s.loadout || {}) : (beacon ? defaultLoadout(s.char).slice(0, 3) : defaultLoadout(s.char)); }
      else return;
    }
  }
  createMatch(room, ps);
}

// ================================================================ GO
if (!process.env.CK_FLOW_TEST) server.listen(PORT, '0.0.0.0', () => {
  console.log(`Crater Kings server listening on http://0.0.0.0:${PORT}`);
});