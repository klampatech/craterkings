// Crater Kings — client main: networking, screens, lobby, fighter select, loadout.
import { CHARACTERS, ITEMS, ITEM_BLURBS, WORLDS, STARTERS } from '../../shared/data.js';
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
}

// ---------------------------------------------------------------- background layers (design system v2)
// Each lobby screen gets an animated SVG background: parallax hills (menu/browser/create/room),
// diagonal pattern (settings/loadout/select) or falling confetti (results).
const BG_CL = '<svg aria-hidden="true" width="3840" height="200" class="bgl-cl"><defs><g id="ckcl"><path transform="translate(40 40) scale(0.8)" d="M0 60Q-6 30 30 32Q38 -4 82 8Q112 -20 148 10Q196 4 196 38Q232 40 224 60Z" fill="#fff" stroke="#14182B" stroke-width="3" opacity=".8"/><path transform="translate(380 100) scale(0.5)" d="M0 60Q-6 30 30 32Q38 -4 82 8Q112 -20 148 10Q196 4 196 38Q232 40 224 60Z" fill="#fff" stroke="#14182B" stroke-width="3" opacity=".8"/></g></defs><use href="#ckcl" x="0"/><use href="#ckcl" x="640"/><use href="#ckcl" x="1280"/><use href="#ckcl" x="1920"/><use href="#ckcl" x="2560"/><use href="#ckcl" x="3200"/></svg>';
const BG_FAR = '<svg aria-hidden="true" width="3840" height="220" class="bgl-far"><defs><g id="ckfar"><path d="M0 220V150Q80 60 160 130T320 120Q420 30 500 130T640 150V220Z" fill="#7BB6A8"/></g></defs><use href="#ckfar" x="0"/><use href="#ckfar" x="640"/><use href="#ckfar" x="1280"/><use href="#ckfar" x="1920"/><use href="#ckfar" x="2560"/><use href="#ckfar" x="3200"/></svg>';
const BG_NEAR = '<svg aria-hidden="true" width="3840" height="130" class="bgl-near"><defs><g id="cknear"><path d="M0 130V60Q70 20 150 55Q175 100 215 58Q330 20 430 70Q520 100 640 60V130Z" fill="#6DBB3C" stroke="#14182B" stroke-width="4"/></g></defs><use href="#cknear" x="0"/><use href="#cknear" x="640"/><use href="#cknear" x="1280"/><use href="#cknear" x="1920"/><use href="#cknear" x="2560"/><use href="#cknear" x="3200"/></svg>';
const BG_DIAG = '<svg aria-hidden="true" width="2400" height="1600" class="bgl-diag"><defs><pattern id="ckpt" width="160" height="160" patternUnits="userSpaceOnUse"><path d="M20 54L14 22L30 36L42 14L54 36L70 22L64 54Z" fill="#14182B"/><path d="M95 100H120Q142 112 120 124H95Z" fill="#14182B"/><circle cx="40" cy="120" r="16" fill="none" stroke="#14182B" stroke-width="6" stroke-dasharray="14 8"/></pattern></defs><rect width="2400" height="1600" fill="url(#ckpt)"/></svg>';
const BG_CONFETTI = '<svg aria-hidden="true" width="1280" height="900" class="bgl-confetti"><defs><g id="ckcf"><rect x="20" y="30" width="9" height="18" rx="2" fill="#FFC53D" transform="rotate(30 20 30)"/><rect x="90" y="150" width="9" height="18" rx="2" fill="#fff" transform="rotate(-40 90 150)"/><rect x="150" y="60" width="9" height="18" rx="2" fill="#C62F35" transform="rotate(65 150 60)"/><rect x="200" y="200" width="9" height="18" rx="2" fill="#6DBB3C" transform="rotate(15 200 200)"/><rect x="60" y="215" width="9" height="18" rx="2" fill="#8AD4F4" transform="rotate(-20 60 215)"/><rect x="215" y="95" width="9" height="18" rx="2" fill="#FFC53D" transform="rotate(-60 215 95)"/></g></defs><use href="#ckcf" x="0"/><use href="#ckcf" x="320"/><use href="#ckcf" x="640"/><use href="#ckcf" x="960"/><use href="#ckcf" x="20" y="300"/><use href="#ckcf" x="340" y="300"/><use href="#ckcf" x="660" y="300"/><use href="#ckcf" x="980" y="300"/></svg>';

function bgLayer(kind) {
  const wrap = document.createElement('div');
  wrap.className = 'bg-fx';
  if (kind === 'parallax') wrap.innerHTML = BG_CL + BG_FAR + BG_NEAR;
  else if (kind === 'diag') wrap.innerHTML = BG_DIAG;
  else if (kind === 'confetti') wrap.innerHTML = BG_CONFETTI;
  return wrap;
}

// screen id -> background kind
const SCREEN_BG = {
  menu: 'parallax', browser: 'parallax', createRoom: 'parallax', room: 'parallax',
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
let settings = { master: 80, music: 60, effects: 80, shake: true, reduceMotion: false, teamShapes: false };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch {}
function applySettings() {
  document.body.classList.toggle('reduce-motion', !!settings.reduceMotion);
  window.__ckShake = settings.shake;
  window.__ckTeamShapes = settings.teamShapes;
}
applySettings();
function fillSettingsUI() {
  $('setMaster').value = settings.master; $('setMusic').value = settings.music; $('setEffects').value = settings.effects;
  $('setShake').checked = settings.shake; $('setReduceMotion').checked = settings.reduceMotion; $('setTeamShapes').checked = settings.teamShapes;
}
$('btnSettingsOpen').onclick = () => { fillSettingsUI(); show('settings'); };
$('btnSettingsBack').onclick = () => show(currentRoom ? 'room' : 'menu');
$('btnSettingsSave').onclick = () => {
  settings = {
    master: +$('setMaster').value, music: +$('setMusic').value, effects: +$('setEffects').value,
    shake: $('setShake').checked, reduceMotion: $('setReduceMotion').checked, teamShapes: $('setTeamShapes').checked,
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
$('btnPractice').onclick = () => { ensureName(); send({ t: 'practice', size: +$('quickSize').value }); };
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

function appendChat(m) {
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
      <b>${esc(ch.name.split('"')[0])}</b><span class="arch">${ch.archetype}</span></div>`;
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
  const shieldLine = ch.shield ? `HP ${ch.hp} plus ${ch.shield} shield` : `HP ${ch.hp}`;
  $('charDetail').innerHTML = `
    <img class="detail-card" src="${ASSET.card(ch.id)}" alt="" onerror="this.style.opacity=.25">
    <h2>${esc(ch.name)}</h2>
    <div class="det-lines">${esc(ch.archetype)}, ${ch.armor}. ${shieldLine}<br>
      Delay ${ch.baseDelay}, stamina ${ch.stamina}${ch.aimDir === -1 ? ' — fires backward' : ''}<br>
      <b>${esc(ch.passive.split(':')[0])}:</b> ${esc(ch.passive.split(':').slice(1).join(':').trim())}<br>
      <b>Super shot:</b> ${esc(ch.ss.name)}</div>
    <button class="btn blast big2" id="btnPickChar">Pick ${esc(ch.name.split(' ')[0])}</button>`;
  $('btnPickChar').onclick = () => openLoadout(ch);
}

function openLoadout(ch) {
  show('loadout');
  $('loPortrait').src = ASSET.portrait(ch.id);
  $('loCharName').textContent = ch.name;
  $('loStats').innerHTML = `HP ${ch.hp}${ch.shield ? ` (+${ch.shield} shield)` : ''}<br>Delay ${ch.baseDelay}<br>Stamina ${ch.stamina}
    <br><b>Super shot:</b><br>${esc(ch.ss.name)}<br><b>${esc(ch.passive.split(':')[0])}:</b><br>${esc(ch.passive.split(':').slice(1).join(':').trim())}`;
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
  groupsEl.innerHTML = '';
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
      const dmgLine = it.dmg ? `${it.dmg}${it.shots ? '×2' : it.splits ? `×${it.splits}` : ''} dmg, ` : '';
      b.innerHTML = `<img src="${ASSET.item(id)}" alt="" onerror="this.style.visibility='hidden'">
        <span class="pi-txt"><b>${esc(it.name)}${it.signature ? ' ★' : ''}</b>
        <small>${esc(ITEM_BLURBS[id] || it.kind)}<br>${dmgLine}×${it.ammo === Infinity ? '∞' : it.ammo}, delay +${it.delay}</small></span>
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
const MATCH_MSGS = new Set(['state', 'shot', 'events', 'yourTurn', 'wind', 'gameover', 'crate', 'droneDown', 'respawn', 'taunt']);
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