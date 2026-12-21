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
  const isHost = currentRoom.host === myId;
  $('btnAddBot').classList.toggle('hidden', !isHost);
  $('btnStart').classList.toggle('hidden', !isHost);
  const allPicked = currentRoom.players.every(p => p.char);
  const humans = currentRoom.players.filter(p => !p.bot);
  $('btnStart').disabled = !(allPicked && humans.length);
  $('btnStart').textContent = allPicked ? 'Start match' : 'Players must pick fighters';
  $('roomStatus').textContent = humans.every(p => p.char)
    ? (isHost ? 'All fighters picked — start when ready!' : 'Everyone picked. Waiting for the host to start.')
    : 'Waiting for players to pick fighters';
  const s = m_settings(currentRoom);
  $('roomSettings').innerHTML = [
    ['Mode', modeName(s.mode)], ['Team size', `${s.size}v${s.size}`],
    ['World', s.world === 'random' ? '🎲 Random' : (WORLDS[s.world]?.name || '?')],
    ['Lives', s.lives], ['Wind', s.wind === false ? 'Off' : 'On'], ['Turn timer', `${s.turnTime || 30} s`],
  ].map(([k, v]) => `<div class="row"><span>${k}</span><b>${v}</b></div>`).join('');
}
let lastSettings = {};
function m_settings(room) { return Object.assign({ mode: room.mode, size: room.size, world: room.world, lives: room.lives, wind: room.windOn, turnTime: room.turnTime }, lastSettings); }

function renderTeam(elId, team) {
  const el = $(elId).querySelector('.team-slots');
  el.innerHTML = '';
  const ps = currentRoom.players.filter(p => p.team === team);
  const me = currentRoom.players.find(p => p.id === myId);
  const joinBtn = $(elId).querySelector('.join-team-btn');
  joinBtn.classList.toggle('hidden', !(me && me.team !== team && ps.length < currentRoom.size));
  for (let i = 0; i < currentRoom.size; i++) {
    const p = ps[i];
    const div = document.createElement('div');
    div.className = 'slot-row';
    if (p) {
      const isHost = currentRoom.host === p.id;
      const ch = p.char ? CHARACTERS[p.char] : null;
      div.innerHTML = `${ch ? `<img class="face" src="${ASSET.portrait(ch.id)}" alt="">` : '<span class="face-empty">?</span>'}
        <b>${esc(p.name)}${p.bot ? ' 🤖' : ''}${ch ? ` — ${esc(ch.name.split('"')[0])}` : ''}</b>
        ${isHost ? '<span class="tag">Host</span>' : ''}${p.ready ? '<span class="tag">Ready</span>' : ''}${p.char ? '<span class="tag">✓</span>' : ''}`;
      if (currentRoom.host === myId && p.id !== myId) {
        const kick = document.createElement('span'); kick.className = 'kick'; kick.textContent = '✕';
        kick.onclick = () => send({ t: 'kick', pid: p.id });
        div.appendChild(kick);
      }
    } else {
      div.innerHTML = '<span class="face-empty">?</span><b style="color:#8b8874">Open seat</b>';
    }
    el.appendChild(div);
  }
}
$('btnReady').onclick = () => { openSelect(null); };
$('btnAddBot').onclick = () => send({ t: 'addBot' });
$('btnStart').onclick = () => { send({ t: 'startMatch' }); };
$('btnLeaveRoom').onclick = () => send({ t: 'leaveRoom' });
document.querySelectorAll('.join-team-btn').forEach(b => b.addEventListener('click', () => toast('Teams are assigned when you join — ask the host to move you.')));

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
connect();
setTitle();