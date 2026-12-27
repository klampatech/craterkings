// Crater Kings — client main: networking, screens, lobby, fighter select, loadout.
import { CHARACTERS, ITEMS, ITEM_BLURBS, WORLDS, STARTERS, MATCHUPS, statWord, ABILITIES } from '../../shared/data.js';
import { Game } from './game.js';
import { ASSET } from './assets.js';

const $ = (id) => document.getElementById(id);
const screens = ['title', 'menu', 'settings', 'browser', 'createRoom', 'room', 'select', 'loadout', 'game'];

let ws = null, myId = null, myName = localStorage.getItem('ck_name') || '';
let currentRoom = null, game = null;
let selChar = null, selLoadout = [];
let browserSize = 2, itemRule = 'all';

function show(name) {
  for (const s of screens) $(s).classList.toggle('hidden', s !== name);
  if (name === 'browser') renderLobbyChat();
}

// ---------------------------------------------------------------- background layers (design system v3)
// v3 replaced the v2 parallax landscape (clouds / far hills / near turf) with flat
// pattern fields: an ink icon pattern on sky blue (menu, browser, settings, loadout,
// select — the menu runs it at 20s, everything else 14s), a target pattern on the
// create-room screen, a team chevron split in the pre-match room, and falling
// confetti on the results overlay (static markup in index.html).
//
// SVG ids must be unique in a document: `url(#…)`/`href="#…"` resolve document-wide,
// to the FIRST definition, so screens sharing one pattern id would all render the
// first screen's pattern. Every injected pattern gets a unique id from a counter.
let bgSeq = 0;
function patternSvg(cls, inner) {
  return `<svg aria-hidden="true" width="2400" height="1600" class="${cls}"><defs><pattern id="ck${++bgSeq}" width="160" height="160" patternUnits="userSpaceOnUse">${inner}</pattern></defs><rect width="2400" height="1600" fill="url(#ck${bgSeq})"/></svg>`;
}
const INK = '#14182B';
function bgDiag(slow) {
  // crown / leaf / dashed-ring icon motif (the v2 "pt" pattern, v3 at 0.14 opacity)
  const motif = `<path d="M20 54L14 22L30 36L42 14L54 36L70 22L64 54Z" fill="${INK}"/>` +
    `<path d="M95 100H120Q142 112 120 124H95Z" fill="${INK}"/>` +
    `<circle cx="40" cy="120" r="16" fill="none" stroke="${INK}" stroke-width="6" stroke-dasharray="14 8"/>`;
  return patternSvg('bgl-diag' + (slow ? ' bgl-slow' : ''), motif);
}
function bgTargets() {
  // concentric target with tick marks and corner brackets (create room)
  const motif = `<circle cx="80" cy="80" r="30" fill="none" stroke="${INK}" stroke-width="5"/>` +
    `<circle cx="80" cy="80" r="12" fill="none" stroke="${INK}" stroke-width="5"/>` +
    `<path d="M80 30V50M80 110V130M30 80H50M110 80H130" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M10 10H34M10 10V34M150 150H126M150 150V126" fill="none" stroke="${INK}" stroke-width="5"/>`;
  return patternSvg('bgl-targets', motif);
}
function bgTeams() {
  // team chevron split: red chevrons on the left half, blue on the right, sliding
  // in opposite directions (the pre-match room). Each half carries its own pattern
  // id — ids resolve document-wide, so two halves sharing one id would both render
  // the first definition.
  const half = (side, fill) => {
    const id = 'ckch' + (++bgSeq);
    return `<div class="bgl-half ${side}"><svg aria-hidden="true" width="2400" height="1600"><defs><pattern id="${id}" width="160" height="160" patternUnits="userSpaceOnUse"><path d="M20 120L80 60L140 120V146L80 86L20 146Z" fill="${fill}"/></pattern></defs><rect width="2400" height="1600" fill="url(#${id})"/></svg></div>`;
  };
  return half('l', '#C62F35') + half('r', '#1F66C9');
}

function bgLayer(kind) {
  const wrap = document.createElement('div');
  wrap.className = kind === 'teams' ? 'bg-fx bgl-teams' : 'bg-fx';
  if (kind === 'diag') wrap.innerHTML = bgDiag(false);
  else if (kind === 'diag-slow') wrap.innerHTML = bgDiag(true);
  else if (kind === 'targets') wrap.innerHTML = bgTargets();
  else if (kind === 'teams') wrap.innerHTML = bgTeams();
  return wrap;
}

// screen id -> background kind (v3)
const SCREEN_BG = {
  menu: 'diag-slow', browser: 'diag', createRoom: 'targets', room: 'teams',
  settings: 'diag', loadout: 'diag', select: 'diag',
};
function injectBackgrounds() {
  for (const [id, kind] of Object.entries(SCREEN_BG)) {
    const el = $(id);
    if (!el || el.querySelector('.bg-fx')) continue;
    el.prepend(bgLayer(kind));
  }
}

// ---------------------------------------------------------------- settings
const SETTINGS_KEY = 'ck_settings';
let settings = { master: 80, music: 60, effects: 80, shake: true, reduceMotion: false, teamShapes: false, chargeTap: false };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch {}
function applySettings() {
  document.body.classList.toggle('reduce-motion', !!settings.reduceMotion);
  window.__ckShake = settings.shake;
  window.__ckTeamShapes = settings.teamShapes;
  window.__ckChargeTap = !!settings.chargeTap;
}
applySettings();
function fillSettingsUI() {
  $('setMaster').value = settings.master; $('setMusic').value = settings.music; $('setEffects').value = settings.effects;
  $('setShake').checked = settings.shake; $('setReduceMotion').checked = settings.reduceMotion; $('setTeamShapes').checked = settings.teamShapes;
  $('setChargeTap').checked = !!settings.chargeTap;
}
$('btnSettingsOpen').onclick = () => { fillSettingsUI(); show('settings'); };
$('btnSettingsBack').onclick = () => show(currentRoom ? 'room' : 'menu');
$('btnSettingsSave').onclick = () => {
  settings = {
    master: +$('setMaster').value, music: +$('setMusic').value, effects: +$('setEffects').value,
    shake: $('setShake').checked, reduceMotion: $('setReduceMotion').checked, teamShapes: $('setTeamShapes').checked,
    chargeTap: $('setChargeTap').checked,
  };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  applySettings();
  show(currentRoom ? 'room' : 'menu');
};

// ---------------------------------------------------------------- title
let titleActive = false;
function setTitle() { titleActive = true; show('title'); }
function leaveTitle() { if (!titleActive) return; titleActive = false; show('menu'); }
$('btnStart').onclick = leaveTitle;
window.addEventListener('keydown', (e) => { if (titleActive && e.key !== 'F5' && !e.ctrlKey && !e.metaKey) leaveTitle(); });
window.addEventListener('mousedown', (e) => { if (titleActive && e.target.id !== 'btnStart') leaveTitle(); });

// ---------------------------------------------------------------- net
function connect() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}`);
  ws.onmessage = (e) => handle(JSON.parse(e.data));
  ws.onclose = () => { setTimeout(connect, 1500); };
  ws.onerror = () => ws.close();
}
function send(msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }

function handle(m) {
  switch (m.t) {
    case 'welcome': myId = m.id; if (m.name) $('nameInput').value = m.name; break;
    case 'rooms': renderRooms(m.rooms); break;
    case 'room': onRoom(m); break;
    case 'roomCleared': show('room'); break;
    case 'left': show('menu'); currentRoom = null; break;
    case 'error': toast(m.msg); break;
    // bead 31/32: the server now REPORTS a dropped action (no live match / match
    // over) instead of silence — show it in the same notice channel.
    case 'stale': toast(m.msg); break;
    case 'queued': $('queueStatus').classList.remove('hidden'); $('queueStatus').textContent = `⌛ In queue (${m.key})... matching will start shortly.`; break;
    case 'unqueued': $('queueStatus').classList.add('hidden'); break;
    case 'matchStart': enterGame(m); break;
    case 'chat': appendChat(m); break;
  }
}

let toastTimer = null;
function toast(msg) {
  let el = document.querySelector('.ck-toast');
  if (!el) { el = document.createElement('div'); el.className = 'ck-toast'; document.body.appendChild(el); }
  el.textContent = msg; el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}
window.ckToast = toast;

// ---------------------------------------------------------------- menu
$('nameInput').value = myName;
$('nameInput').addEventListener('change', () => { myName = $('nameInput').value.trim() || 'Guest'; localStorage.setItem('ck_name', myName); send({ t: 'setName', name: myName }); });
function ensureName() { myName = $('nameInput').value.trim() || 'Guest'; localStorage.setItem('ck_name', myName); send({ t: 'setName', name: myName }); return myName; }

$('btnQuick').onclick = () => {
  ensureName();
  const mode = $('quickMode').value === 'quick' ? 'quick' : $('quickMode').value;
  send({ t: 'quick', mode, size: +$('quickSize').value });
  $('queueStatus').classList.remove('hidden');
  $('queueStatus').textContent = '⌛ Searching for opponents... (bots join after a short wait)';
};
$('btnPractice').onclick = () => { ensureName(); send({ t: 'practice', size: +$('quickSize').value, level: $('pracLevel').value }); };
$('btnBrowse').onclick = () => { show('browser'); send({ t: 'listRooms' }); };
$('btnBackFromBrowser').onclick = () => show('menu');
$('btnCreate').onclick = () => show('createRoom');
$('btnCreateFromBrowser').onclick = () => show('createRoom');
$('btnBackFromCreate').onclick = () => show('menu');
$('btnRefreshRooms').onclick = () => send({ t: 'listRooms' });

// world options
for (const w of Object.values(WORLDS)) {
  const o = document.createElement('option'); o.value = w.id; o.textContent = w.name;
  $('crWorld').appendChild(o);
}
$('crWorld').addEventListener('change', updateWorldPreview);
function updateWorldPreview() {
  const id = $('crWorld').value;
  if (id === 'random') { $('crWorldPreview').src = ASSET.world('verdant'); $('crWorldName').textContent = 'Random world'; return; }
  $('crWorldPreview').src = ASSET.world(id);
  $('crWorldName').textContent = WORLDS[id].name;
}
updateWorldPreview();

// items-allowed toggles (host preference; filters this client's loadout pool)
$('itemToggles').addEventListener('click', (e) => {
  const btn = e.target.closest('.item-toggle'); if (!btn) return;
  itemRule = btn.dataset.items;
  document.querySelectorAll('.item-toggle').forEach(b => {
    const on = b === btn;
    b.classList.toggle('sel', on);
    b.classList.toggle('brass', on);
    b.classList.toggle('parchment', !on);
  });
});

$('btnDoCreate').onclick = () => {
  ensureName();
  send({
    t: 'createRoom', room: {
      name: $('crName').value.trim() || `${myName}'s Room`,
      mode: $('crMode').value, size: +$('crSize').value, world: $('crWorld').value,
      lives: +$('crLives').value || 3, pw: $('crPw').value || null, windOn: $('crWindSel').value === 'on',
      botLevel: $('crBotLevel').value,
      turnTime: +$('crTurn').value || 30,
    },
  });
};

// ---------------------------------------------------------------- browser
function renderRooms(rooms) {
  const list = $('roomList');
  list.innerHTML = '';
  let n = 101;
  for (const r of rooms) {
    const hasSpace = r.players.length < r.size * 2;
    const row = document.createElement('div');
    row.className = 'room-row' + (hasSpace ? '' : ' full');
    row.innerHTML = `<b class="rid">${n++}</b><b class="rname">${r.locked ? '🔒 ' : ''}${esc(r.name)}</b>
      <span class="rmode">${modeName(r.mode)}</span><span class="rworld">${r.world === 'random' ? '🎲 Random' : (WORLDS[r.world]?.name || r.world)}</span>
      <span class="rplayers">${r.players.length}/${r.size * 2}${r.players.some(p => p.bot) ? '🤖' : ''}</span>
      <span class="rping">${20 + (n * 37) % 60} ms</span>`;
    const btn = document.createElement('button');
    btn.className = 'btn small ' + (hasSpace ? 'brass' : 'locked');
    btn.textContent = hasSpace ? 'Join' : 'Full';
    if (!hasSpace) btn.disabled = true;
    btn.onclick = () => {
      if (r.hasPassword) {
        const pw = prompt('Room password:'); if (pw === null) return;
        send({ t: 'joinRoom', id: r.id, pw });
      } else send({ t: 'joinRoom', id: r.id });
    };
    row.appendChild(btn);
    list.appendChild(row);
  }
  if (!rooms.length) list.innerHTML = '<div class="room-empty">No rooms yet — create one or hop into Quick Match!</div>';
}
function modeName(m) { return { score: 'Score', solo: 'Solo', beacon: 'Beacon', quick: 'Crate Rush', practice: 'Practice' }[m] || m; }
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

// quick match sizes in browser
$('browserSizes').addEventListener('click', (e) => {
  const btn = e.target.closest('.size-btn'); if (!btn) return;
  browserSize = +btn.dataset.size;
  document.querySelectorAll('.size-btn').forEach(b => {
    const on = b === btn;
    b.classList.toggle('brass', on); b.classList.toggle('parchment', !on); b.classList.toggle('sel', on);
  });
  $('quickSize').value = String(browserSize);
});
$('btnFindMatch').onclick = () => {
  ensureName();
  const mode = $('quickMode').value === 'quick' ? 'quick' : $('quickMode').value;
  send({ t: 'quick', mode, size: browserSize });
  toast('Searching for opponents... (bots join after a short wait)');
};

// channel tabs (visual; room list is the same server feed)
$('channelRow').addEventListener('click', (e) => {
  const btn = e.target.closest('.channel-btn'); if (!btn) return;
  document.querySelectorAll('.channel-btn').forEach(b => {
    const on = b === btn;
    b.classList.toggle('brass', on); b.classList.toggle('parchment', !on); b.classList.toggle('sel', on);
  });
  send({ t: 'listRooms' });
});

// ---------------------------------------------------------------- room lobby
function onRoom(m) {
  currentRoom = m.room;
  if (m.youId) myId = m.youId;
  $('queueStatus').classList.add('hidden');
  if (!currentRoom) return;
  {
    // don't yank the player out of select/loadout/game screens
    const onLobbyScreen = !$('menu').classList.contains('hidden') || !$('browser').classList.contains('hidden') ||
      !$('room').classList.contains('hidden') || !$('createRoom').classList.contains('hidden');
    if (onLobbyScreen) show('room');
  }
  renderRoom();
}

function renderRoom() {
  if (!currentRoom) return;
  $('roomTitle').textContent = currentRoom.name + (currentRoom.hasPassword ? ' 🔒' : '');
  // Bead 00h — both players see which level the bots are playing.
  $('roomBotLevel').textContent = 'Bots: ' + (currentRoom.botLevel || 'veteran');
  renderTeam('teamRed', 'red'); renderTeam('teamBlue', 'blue');
  const s = m_settings(currentRoom);
  const worldImg = s.world === 'random' ? ASSET.world('verdant') : ASSET.world(s.world);
  $('roomWorldPreview').innerHTML = `<img src="${worldImg}" alt="World preview" style="width:100%;height:100%;object-fit:cover;border-radius:9px">`;
  $('roomSettings').innerHTML = [
    ['Mode', modeName(s.mode)], ['Team size', `${s.size}v${s.size}`],
    ['World', s.world === 'random' ? 'Random' : (WORLDS[s.world]?.name || '?')],
    ['Lives', s.lives], ['Wind', s.wind === false ? 'Off' : 'On'], ['Turn timer', `${s.turnTime || 30} s`],
  ].map(([k, v]) => `<div class="row"><span>${k}</span><b>${v}</b></div>`).join('');
  // ready / start buttons live in the middle column footer
  const humans = currentRoom.players.filter(p => !p.bot);
  const allPicked = humans.length && humans.every(p => p.char);
  const btn = $('btnReady');
  btn.textContent = allPicked ? 'Start match' : 'Ready up';
  btn.disabled = !allPicked;
  btn.className = 'btn ' + (allPicked ? 'brass' : 'locked') + (allPicked ? ' pulse' : '');
  btn.style.width = '100%'; btn.style.fontSize = '26px'; btn.style.minHeight = '60px';
  $('roomStatus').textContent = allPicked
    ? 'All fighters picked — start when ready!'
    : 'Choose a fighter to ready up';
}
let lastSettings = {};
function m_settings(room) { return Object.assign({ mode: room.mode, size: room.size, world: room.world, lives: room.lives, wind: room.windOn, turnTime: room.turnTime }, lastSettings); }

function renderTeam(elId, team) {
  const el = $(elId);
  const ps = currentRoom.players.filter(p => p.team === team);
  const me = currentRoom.players.find(p => p.id === myId);
  const isHost = currentRoom.host === myId;
  let html = `<div class="tc-head"><div class="tc-name">${team === 'red' ? 'Red' : 'Blue'} team</div><b>${ps.length} / ${currentRoom.size}</b></div>`;
  // art area: the team's picked fighter (first human's pick, else first bot's)
  const primary = ps.find(p => !p.bot && p.char) || ps.find(p => p.char);
  html += `<div class="tc-art">${primary ? `<img src="${ASSET.portrait(primary.char)}" alt="">` : '<div class="art-empty">Open seat</div>'}</div>`;
  html += '<div class="tc-players">';
  for (const p of ps) {
    const badge = p.ready ? 'Ready ✓' : (p.char ? 'Picking' : 'Open');
    html += `<div class="tc-row"><div class="tc-pname">${esc(p.name)}${p.bot ? ' 🤖' : ''}</div><b class="tc-badge">${badge}</b></div>`;
  }
  for (let i = ps.length; i < currentRoom.size; i++) {
    html += `<div class="tc-row"><div class="tc-pname" style="color:#8b8874">Open seat</div></div>`;
  }
  html += '</div>';
  el.innerHTML = html;
  // action button: choose fighter (you, if on this team) / remove bot / join team
  const action = document.createElement('button');
  action.className = 'btn tc-action';
  if (me && me.team === team) {
    action.classList.add(me.char ? 'brass' : 'brass', 'pulse');
    action.textContent = me.char ? 'Change fighter' : 'Choose fighter';
    action.onclick = () => openSelect(null);
  } else if (me && me.team !== team && ps.length < currentRoom.size) {
    action.classList.add('parchment');
    action.textContent = `Join ${team === 'red' ? 'red' : 'blue'}`;
    action.onclick = () => toast('Teams are assigned when you join — ask the host to move you.');
  } else if (isHost && ps.some(p => p.bot)) {
    action.classList.add('parchment');
    action.textContent = 'Remove bot';
    const bot = ps.find(p => p.bot);
    action.onclick = () => send({ t: 'kick', pid: bot.id });
  } else {
    action.classList.add('parchment');
    action.textContent = 'Open seat';
    action.disabled = true;
  }
  el.appendChild(action);
}
$('btnLeaveRoom').onclick = () => send({ t: 'leaveRoom' });
$('btnReady').onclick = () => {
  if (!currentRoom) return;
  const humans = currentRoom.players.filter(p => !p.bot);
  const allPicked = humans.length && humans.every(p => p.char);
  if (allPicked && currentRoom.host === myId) send({ t: 'startMatch' });
};

// the browser screen's chat strip mirrors the latest lobby messages (the server's
// chat is room-scoped, so before joining anything the strip shows a hint instead).
let lobbyLog = [];
function renderLobbyChat() {
  const el = $('lobbyChat');
  if (!el) return;
  if (!lobbyLog.length) {
    el.innerHTML = '<span class="sys">No messages yet — join a room to say hello.</span>';
    return;
  }
  el.innerHTML = lobbyLog.slice(-3).map(c => `<b>${esc(c.from)}:</b> ${esc(c.text)}`).join('<br>');
  el.scrollTop = el.scrollHeight;
}

function appendChat(m) {
  lobbyLog.push(m);
  if (lobbyLog.length > 50) lobbyLog.shift();
  renderLobbyChat();
  for (const id of ['chatLog', 'chatLogGame']) {
    const log = $(id);
    if (!log) continue;
    const div = document.createElement('div');
    if (m.pid === myId) { div.className = 'me'; }
    div.innerHTML = `<b>${esc(m.from)}:</b> ${esc(m.text)}`;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    while (log.children.length > 60) log.removeChild(log.firstChild);
  }
}
function sendChat(inputId) {
  const inp = $(inputId);
  const text = inp.value.trim();
  if (!text) return;
  send({ t: 'chat', text });
  inp.value = '';
}
$('btnChatSend').onclick = () => sendChat('chatInput');
$('chatInput').addEventListener('keydown', e => { if (e.key === 'Enter') sendChat('chatInput'); });
$('btnChatSendGame').onclick = () => sendChat('chatInputGame');
$('chatInputGame').addEventListener('keydown', e => { if (e.key === 'Enter') sendChat('chatInputGame'); });

// ---------------------------------------------------------------- fighter select
let lastMatchInfo = null;

function openSelect(matchInfo) {
  selChar = null; selLoadout = [];
  show('select');
  renderCharGrid(matchInfo || currentRoom);
  $('charDetail').innerHTML = '<div class="hint-detail">Select a fighter to see their story.</div>';
  updateSelectStatus();
}

function myTeamCharTaken(charId, info) {
  const ps = info.players || [];
  const me = ps.find(p => p.id === myId || p.pid === myId);
  return ps.some(p => (p.id !== myId && p.pid !== myId) && p.team === me?.team && p.char === charId);
}

function renderCharGrid(info) {
  const grid = $('charGrid');
  grid.innerHTML = '';
  const players = info.players || [];
  const me = players.find(p => p.id === myId || p.pid === myId);
  for (const ch of Object.values(CHARACTERS)) {
    const card = document.createElement('div');
    card.className = 'char-card';
    const taken = me && myTeamCharTaken(ch.id, info);
    if (taken) card.classList.add('taken');
    const pickedByMe = me && me.char === ch.id;
    if (pickedByMe) card.classList.add('sel');
    card.innerHTML = `<div class="inner"><img src="${ASSET.portrait(ch.id)}" alt="${esc(ch.name)}" onerror="this.style.opacity=.25">
      <b>${esc(ch.name.split('"')[0])}</b><span class="arch">${ch.archetype}</span>
      <span class="abil">${(ABILITIES[ch.id] || []).map(a => `<span>${esc(a)}</span>`).join('')}</span></div>`;
    if (me) {
      const tag = document.createElement('span');
      tag.className = 'teambadge';
      tag.style.background = me.team === 'red' ? 'var(--red)' : 'var(--blue)';
      tag.textContent = me.team.toUpperCase();
      card.appendChild(tag);
    }
    for (const p of players) {
      if ((p.id === myId || p.pid === myId) || p.char !== ch.id) continue;
      const t = document.createElement('span');
      t.className = 'tagpick';
      t.style.background = p.team === (me?.team) ? 'var(--turf)' : 'var(--blast)';
      t.textContent = p.team === me?.team ? 'ALLY' : 'FOE';
      card.appendChild(t);
    }
    card.onclick = () => {
      if (taken) { toast('Teammate already picked that fighter'); return; }
      selChar = ch.id;
      document.querySelectorAll('.char-card').forEach(c => c.classList.remove('sel'));
      card.classList.add('sel');
      showCharDetail(ch);
    };
    grid.appendChild(card);
  }
}

function showCharDetail(ch) {
  const R = Object.values(CHARACTERS);
  const maxTotal = Math.max(...R.map(c => c.hp + c.shield));
  const dMin = Math.min(...R.map(c => c.baseDelay)), dMax = Math.max(...R.map(c => c.baseDelay));
  const bestStam = Math.max(...R.map(c => c.stamina));
  const mu = MATCHUPS[ch.id] || { strong: '—', watch: '—' };
  const p = ch.passive.split(':');
  const fires = ch.aimDir === -1 ? 'Fires backward' : 'Fires forward';
  const mobRatio = ch.stamina / bestStam;
  $('charDetail').innerHTML = `
    <div class="dt-top">
      <img class="dt-portrait" src="${ASSET.portrait(ch.id)}" alt="" onerror="this.style.opacity=.25">
      <div class="dt-id"><h2>${esc(ch.name)}</h2>
        <div class="dt-tags"><span class="pill p-ult">${esc(ch.archetype)}</span><span class="pill p-teal">${esc(ch.armor)}</span><span class="pill p-ghost">${fires}</span></div>
        <p class="dt-desc">${esc(ch.tagline)}</p></div>
    </div>
    <div class="dt-stat"><div class="dt-sh"><b>Toughness</b><span>${ch.hp} HP${ch.shield ? ' + ' + ch.shield + ' shield' : ''}</span><em>${statWord(ch.hp, R.map(c => c.hp))}</em></div><div class="dt-bar"><i class="fill tough" style="width:${Math.round((ch.hp + ch.shield) / maxTotal * 100)}%"></i></div></div>
    <div class="dt-stat"><div class="dt-sh"><b>Turn speed</b><span>delay ${ch.baseDelay}, lower is sooner</span><em>${statWord(ch.baseDelay, R.map(c => c.baseDelay))}</em></div><div class="dt-bar"><i class="fill speed" style="width:${Math.round((ch.baseDelay - dMin) / (dMax - dMin) * 100)}%"></i></div></div>
    <div class="dt-stat"><div class="dt-sh"><b>Mobility</b><span>stamina ${ch.stamina} of a best ${bestStam}</span><em>${mobRatio >= 0.75 ? 'High' : mobRatio >= 0.4 ? 'Average' : 'Below average'}</em></div><div class="dt-bar seg"><i class="fill mob" style="width:${Math.round(mobRatio * 100)}%"></i></div></div>
    <div class="dt-match"><div class="dt-strong"><b>▲ Strong against</b><span>${esc(mu.strong)}</span></div><div class="dt-watch"><b>▼ Watch out for</b><span>${esc(mu.watch)}</span></div></div>
    <div class="dt-box p"><span class="dt-ico">icon</span><div><span class="dt-lbl">PASSIVE</span><b>${esc(p[0].trim())}</b><span class="dt-eff">${esc(p.slice(1).join(':').trim())}</span></div></div>
    <div class="dt-box s"><span class="dt-ico">icon</span><div><span class="dt-lbl">SUPER SHOT</span><b>${esc(ch.ss.name)}</b><span class="dt-eff">${esc(ch.ss.desc)}</span></div></div>
    <button class="btn blast big2" id="btnPickChar">Pick ${esc(ch.name.split(' ')[0])}</button>`;
  $('btnPickChar').onclick = () => openLoadout(ch);
}

function openLoadout(ch) {
  show('loadout');
  $('loPortrait').src = ASSET.portrait(ch.id);
  $('loCharName').textContent = ch.name;
  const R = Object.values(CHARACTERS);
  const maxTotal = Math.max(...R.map(c => c.hp + c.shield));
  const dMin = Math.min(...R.map(c => c.baseDelay)), dMax = Math.max(...R.map(c => c.baseDelay));
  const bestStam = Math.max(...R.map(c => c.stamina));
  const p = ch.passive.split(':');
  const mob = ch.stamina / bestStam;
  $('loStats').innerHTML = `
    <div class="lo-tags"><span class="pill p-console">${esc(ch.archetype)}</span><span class="pill p-teal">${esc(ch.armor)}</span></div>
    <div class="lo-stat"><b>Toughness</b><span>${ch.hp} HP${ch.shield ? ` + ${ch.shield} shield` : ''}</span><em>${statWord(ch.hp, R.map(c => c.hp))}</em><i class="lb"><s style="width:${Math.round((ch.hp + ch.shield) / maxTotal * 100)}%"></s></i></div>
    <div class="lo-stat"><b>Turn speed</b><span>delay ${ch.baseDelay}, lower is sooner</span><em>${statWord(ch.baseDelay, R.map(c => c.baseDelay))}</em><i class="lb"><s class="sp" style="width:${Math.round((ch.baseDelay - dMin) / (dMax - dMin) * 100)}%"></s></i></div>
    <div class="lo-stat"><b>Mobility</b><span>stamina ${ch.stamina} of a best ${bestStam}</span><em>${mob >= 0.75 ? 'High' : mob >= 0.4 ? 'Average' : 'Below average'}</em><i class="lb seg"><s class="sp" style="width:${Math.round(mob * 100)}%"></s></i></div>
    <div class="lo-panel p"><span class="lo-lbl">PASSIVE</span><b>${esc(p[0].trim())}</b><span>${esc(p.slice(1).join(':').trim())}</span></div>
    <div class="lo-panel s"><span class="lo-lbl">SUPER SHOT</span><b>${esc(ch.ss.name)}</b><span>${esc(ch.ss.desc)}</span></div>`;
  selLoadout = [];
  const quick = currentRoom?.mode === 'quick';
  const maxSlots = currentRoom?.mode === 'beacon' ? 3 : 6;
  renderPool(ch, quick, maxSlots);
  startPrepTimer();
}

$('btnReselect').onclick = () => openSelect(currentRoom);

function itemAllowed(it) {
  if (itemRule === 'noteleport' && it.util === 'blink') return false;
  if (itemRule === 'noult' && it.ultimate) return false;
  return true;
}

function renderPool(ch, quick, maxSlots) {
  const groupsEl = $('poolGroups');
  groupsEl.innerHTML = '<div class="lo-legend">Bars:&nbsp; <i class="lg dmg"></i> damage&nbsp;&nbsp; <i class="lg dly"></i> delay&nbsp;&nbsp; <i class="lg am"></i> ammo</div>';
  $('loadoutCount').textContent = `0/${maxSlots}`;
  updateSubmitBtn(maxSlots);
  if (quick) {
    groupsEl.innerHTML = '<div class="hint-detail" style="padding:60px 20px;font-size:18px">📦 <b>Crate Rush!</b><br>No loadout — power crates fall from the sky.<br>Shoot near a crate to claim its item!</div>';
    $('btnSubmitLoadout').disabled = false;
    $('btnSubmitLoadout').textContent = 'To battle!';
    $('btnSubmitLoadout').className = 'btn blast big2';
    return;
  }
  const groups = [
    { title: 'Attack', sub: 'Arcing shots', ids: ch.pool.filter(id => ITEMS[id].kind === 'projectile' && !ITEMS[id].ultimate) },
    { title: 'Traps and movement', sub: 'Set up the ground', ids: ch.pool.filter(id => ['placed', 'walker', 'utility'].includes(ITEMS[id].kind) && !ITEMS[id].ultimate) },
    { title: 'Ultimates', sub: 'Pack one at most', ids: ch.pool.filter(id => ITEMS[id].ultimate || ITEMS[id].kind === 'strike') },
  ];
  const btns = {};
  for (const g of groups) {
    if (!g.ids.length) continue;
    const div = document.createElement('div');
    div.className = 'pool-group';
    div.innerHTML = `<div class="pool-group-head"><div class="card-title">${g.title}</div><span>${g.sub}</span></div>`;
    const grid = document.createElement('div');
    grid.className = 'pool-grid2';
    for (const id of g.ids) {
      const it = ITEMS[id];
      const allowed = itemAllowed(it);
      const b = document.createElement('button');
      b.className = 'pool-item' + (allowed ? '' : ' disabled');
      b.dataset.id = id;
      const dmgBar = it.dmg ? `<i class="ib dmg"><s style="width:${Math.min(100, it.dmg / 260 * 100)}%"></s><em>${it.dmg}</em></i>` : '';
      const dlyBar = it.delay ? `<i class="ib dly"><s style="width:${Math.min(100, it.delay / 500 * 100)}%"></s><em>+${it.delay}</em></i>` : '';
      const ammo = it.ammo === Infinity ? '∞' : '▪'.repeat(Math.min(6, it.ammo));
      b.innerHTML = `<img src="${ASSET.item(id)}" alt="" onerror="this.style.visibility='hidden'">
        <span class="pi-txt"><b>${esc(it.name)}${it.signature ? ' ★' : ''}</b>
        <small>${esc(ITEM_BLURBS[id] || it.kind)}</small>
        <span class="pi-bars">${it.dmg ? '' : '<span class="pi-nd">UTILITY, NO DAMAGE</span>'}${dmgBar}${dlyBar}<span class="pi-ammo">${ammo}</span></span></span>
        <b class="pi-state">${allowed ? 'Add' : 'Blocked'}</b>`;
      b.onclick = () => {
        if (!allowed) { toast('This room disallows that item'); return; }
        const idx = selLoadout.indexOf(id);
        if (idx >= 0) {
          selLoadout.splice(idx, 1);
        } else {
          if (selLoadout.length >= maxSlots) { toast(`Loadout is full (${maxSlots} items)`); return; }
          if (it.ultimate && selLoadout.some(o => ITEMS[o].ultimate)) { toast('Max 1 Ultimate per loadout'); return; }
          selLoadout.push(id);
        }
        refreshPoolButtons();
      };
      grid.appendChild(b);
      btns[id] = b;
    }
    div.appendChild(grid);
    groupsEl.appendChild(div);
  }
  function refreshPoolButtons() {
    for (const [id, b] of Object.entries(btns)) {
      const packed = selLoadout.includes(id);
      const it = ITEMS[id];
      const ultLocked = it.ultimate && !packed && selLoadout.some(o => ITEMS[o].ultimate);
      b.classList.toggle('packed', packed);
      b.classList.toggle('disabled', ultLocked || !itemAllowed(it));
      const st = b.querySelector('.pi-state');
      st.textContent = packed ? '✓ Packed' : (ultLocked ? 'Swap' : 'Add');
    }
    $('loadoutCount').textContent = `${selLoadout.length}/${maxSlots}`;
    updateSubmitBtn(maxSlots);
    renderLoadoutSlots();
  }
  window.__refreshPool = refreshPoolButtons;
  refreshPoolButtons();
}

function renderLoadoutSlots() {
  const el = $('loadoutSlots');
  el.innerHTML = '';
  const maxSlots = currentRoom?.mode === 'beacon' ? 3 : 6;
  for (let i = 0; i < maxSlots; i++) {
    const id = selLoadout[i];
    const div = document.createElement('div');
    if (id) {
      const it = ITEMS[id];
      div.className = 'lo-slot';
      div.innerHTML = `<b class="key">${i + 4}</b><img src="${ASSET.item(id)}" alt="">
        <span class="los-txt"><b>${esc(it.name)}${it.signature ? ' ★' : ''}</b><br><small>×${it.ammo}${it.ultimate ? ', ultimate' : ''}</small></span>
        <button aria-label="Remove ${esc(it.name)}">×</button>`;
      div.querySelector('button').onclick = () => { selLoadout.splice(i, 1); window.__refreshPool?.(); };
    } else {
      div.className = 'lo-slot empty';
      div.textContent = `${i + 4}  Empty: add one more item`;
    }
    el.appendChild(div);
  }
}

function updateSubmitBtn(maxSlots) {
  const btn = $('btnSubmitLoadout');
  const beacon = currentRoom?.mode === 'beacon';
  const need = beacon ? 0 : maxSlots;
  const ok = selLoadout.length === need || (beacon && selLoadout.length <= 3);
  // beacon allows 0-3; others need exactly 6
  const ready = currentRoom?.mode === 'quick' ? true : (beacon ? selLoadout.length <= 3 : selLoadout.length === 6);
  btn.disabled = !ready;
  btn.className = 'btn ' + (ready ? 'brass' : 'locked');
  btn.textContent = ready ? (beacon && !selLoadout.length ? 'To battle!' : 'Lock in loadout') : `Pick ${need - selLoadout.length} more to lock in`;
}

let prepTimerInt = null;
function startPrepTimer() {
  clearInterval(prepTimerInt);
  let t = 45;
  const el = $('prepTimer');
  const tick = () => {
    t = Math.max(0, t - 1);
    el.textContent = `0:${String(t).padStart(2, '0')}`;
    if (t <= 0) clearInterval(prepTimerInt);
  };
  el.textContent = '0:45';
  prepTimerInt = setInterval(tick, 1000);
}

$('btnSubmitLoadout').onclick = () => {
  clearInterval(prepTimerInt);
  send({ t: 'select', char: selChar, loadout: selLoadout });
  toast(`Locked in: ${CHARACTERS[selChar].name}`);
  show('room');
  updateSelectStatus();
};
$('btnBackToRoom2').onclick = () => show('room');

function updateSelectStatus() {
  const players = currentRoom?.players || [];
  const chip = $('selectCount');
  if (!players.length) { chip.textContent = 'Locked in 0 of 0'; return; }
  const picked = players.filter(p => p.char).length;
  chip.textContent = `Locked in ${picked} of ${players.length}`;
}

// keep select status fresh from room updates
const origOnRoom = onRoom;
onRoom = function (m) {
  lastSettings = m.settings || {};
  origOnRoom(m);
  if (!$('select').classList.contains('hidden')) updateSelectStatus();
};

// when the match starts, enter the game screen
// 'weather' rides here so game.handle() sees it (bead 87: it was missing, so
// #weatherLabel never updated in the browser and Item Lock never greyed the
// bar client-side — the wire rules were asserted, the render was not).
const MATCH_MSGS = new Set(['state', 'shot', 'events', 'yourTurn', 'wind', 'weather', 'gameover', 'crate', 'droneDown', 'respawn', 'taunt']);
const origHandle = handle;
handle = function (m) {
  if (m.t === 'matchStart') {
    game = new Game(m, { send, myId, getName: () => myName, onExit: () => { show('menu'); game = null; window.__ckGame = null; } });
    window.__ckGame = game;
    show('game');
    return;
  }
  if (game && MATCH_MSGS.has(m.t)) game.handle(m);
  if (m.t === 'roomCleared') { if (game) { game.destroy(); game = null; } show('room'); return; }
  origHandle(m);
};

// ---------------------------------------------------------------- boot
injectBackgrounds();
connect();
setTitle();