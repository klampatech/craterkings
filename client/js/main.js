// Crater Kings — client main: networking, screens, lobby, character select.
import { CHARACTERS, ITEMS, WORLDS, STARTERS } from '../../shared/data.js';
import { Game } from './game.js';

const $ = (id) => document.getElementById(id);
const screens = ['menu', 'browser', 'createRoom', 'room', 'select', 'game'];

let ws = null, myId = null, myName = localStorage.getItem('ck_name') || '';
let currentRoom = null, game = null;
let selChar = null, selLoadout = [];

function show(name) {
  for (const s of screens) $(s).classList.toggle('hidden', s !== name);
}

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
  let el = $('toastEl');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toastEl';
    el.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);background:#7a2b2b;border:2px solid #ff9a9a;color:#fff;padding:10px 22px;border-radius:10px;z-index:99;font-size:15px;';
    document.body.appendChild(el);
  }
  el.textContent = msg; el.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.style.display = 'none', 2600);
}

// ---------------------------------------------------------------- menu
$('nameInput').value = myName;
$('nameInput').addEventListener('change', () => { myName = $('nameInput').value.trim() || 'Guest'; localStorage.setItem('ck_name', myName); send({ t: 'setName', name: myName }); });

$('btnQuick').onclick = () => {
  myName = $('nameInput').value.trim() || 'Guest'; send({ t: 'setName', name: myName });
  const mode = $('quickMode').value === 'quick' ? 'quick' : $('quickMode').value;
  send({ t: 'quick', mode, size: +$('quickSize').value });
  $('queueStatus').classList.remove('hidden');
  $('queueStatus').textContent = '⌛ Searching for opponents... (bots join after a short wait)';
};
$('btnPractice').onclick = () => {
  myName = $('nameInput').value.trim() || 'Guest'; send({ t: 'setName', name: myName });
  send({ t: 'practice', size: +$('quickSize').value });
};
$('btnBrowse').onclick = () => { show('browser'); send({ t: 'listRooms' }); };
$('btnBackFromBrowser').onclick = () => show('menu');
$('btnCreate').onclick = () => show('createRoom');
$('btnBackFromCreate').onclick = () => show('menu');

// world options
for (const w of Object.values(WORLDS)) {
  const o = document.createElement('option'); o.value = w.id; o.textContent = w.name;
  $('crWorld').appendChild(o);
}

$('btnDoCreate').onclick = () => {
  myName = $('nameInput').value.trim() || 'Guest'; send({ t: 'setName', name: myName });
  send({
    t: 'createRoom', room: {
      name: $('crName').value.trim() || `${myName}'s Room`,
      mode: $('crMode').value, size: +$('crSize').value, world: $('crWorld').value,
      lives: +$('crLives').value || 3, pw: $('crPw').value || null, windOn: $('crWind').checked,
    },
  });
};

// ---------------------------------------------------------------- browser
let roomsCache = [];
function renderRooms(rooms) {
  roomsCache = rooms;
  const tb = $('roomTableBody');
  tb.innerHTML = '';
  for (const r of rooms) {
    const tr = document.createElement('tr');
    const hasSpace = r.players.length < r.size * 2;
    tr.innerHTML = `<td>${r.locked ? '🔒 ' : ''}${esc(r.name)}</td><td>${modeName(r.mode)}</td><td>${r.size}v${r.size}</td>
      <td>${r.world === 'random' ? '🎲 Random' : (WORLDS[r.world]?.name || r.world)}</td>
      <td>${r.players.length}/${r.size * 2}${r.players.some(p => p.bot) ? ' 🤖' : ''}</td><td></td>`;
    const btn = document.createElement('button');
    btn.className = 'btn small'; btn.textContent = 'Join';
    if (!hasSpace) { btn.disabled = true; btn.textContent = 'Full'; }
    btn.onclick = () => {
      if (r.hasPassword) {
        const pw = prompt('Room password:'); if (pw === null) return;
        send({ t: 'joinRoom', id: r.id, pw });
      } else send({ t: 'joinRoom', id: r.id });
    };
    tr.lastElementChild.appendChild(btn);
    tb.appendChild(tr);
  }
  if (!rooms.length) tb.innerHTML = '<tr><td colspan="6" class="hint" style="text-align:center">No rooms yet — create one or hop into Quick Match!</td></tr>';
}
function modeName(m) { return { score: 'Score', solo: 'Solo', beacon: 'Beacon', quick: 'Crate Rush', practice: 'Practice' }[m] || m; }
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

// ---------------------------------------------------------------- room lobby
function onRoom(m) {
  currentRoom = m.room;
  if (m.youId) myId = m.youId;
  $('queueStatus').classList.add('hidden');
  if (!currentRoom) return;
  show('room');
  $('roomTitle').textContent = currentRoom.name + (currentRoom.hasPassword ? ' 🔒' : '');
  renderTeam('teamRed', 'red'); renderTeam('teamBlue', 'blue');
  const isHost = currentRoom.host === myId;
  $('btnAddBot').classList.toggle('hidden', !isHost);
  $('btnStart').classList.toggle('hidden', !isHost);
  const allPicked = currentRoom.players.every(p => p.char);
  const humans = currentRoom.players.filter(p => !p.bot);
  $('btnStart').disabled = !(allPicked && humans.length);
  $('btnStart').textContent = allPicked ? '▶ Start Match' : '⚠ Players must pick loadouts';
  // settings
  const s = m.settings || {};
  $('roomSettings').innerHTML = `
    <div class="row"><span>Mode</span><b>${modeName(s.mode || currentRoom.mode)}</b></div>
    <div class="row"><span>Team size</span><b>${s.size || currentRoom.size}v${s.size || currentRoom.size}</b></div>
    <div class="row"><span>World</span><b>${(s.world || currentRoom.world) === 'random' ? '🎲 Random' : (WORLDS[s.world || currentRoom.world]?.name || '?')}</b></div>
    <div class="row"><span>Lives</span><b>${s.lives ?? currentRoom.lives}</b></div>
    <div class="row"><span>Wind</span><b>${s.wind === false ? 'Off' : 'On'}</b></div>
    <div class="row"><span>Turn timer</span><b>${s.turnTime || 30}s</b></div>`;
}
function renderTeam(elId, team) {
  const el = $(elId).querySelector('.team-slots');
  el.innerHTML = '';
  const ps = currentRoom.players.filter(p => p.team === team);
  for (let i = 0; i < currentRoom.size; i++) {
    const p = ps[i];
    const div = document.createElement('div');
    div.className = `slot ${team}`;
    if (p) {
      const isHost = currentRoom.host === myId;
      div.innerHTML = `<span class="who"><span class="ready-dot ${p.ready ? 'on' : ''}"></span>${esc(p.name)}${p.bot ? ' 🤖' : ''}${p.char ? ` — <b>${esc(CHARACTERS[p.char].name.split('"')[0])}</b>` : ''}</span>`;
      if (isHost && p.id !== myId) {
        const kick = document.createElement('span'); kick.className = 'kick'; kick.textContent = '✕';
        kick.onclick = () => send({ t: 'kick', pid: p.id });
        div.querySelector('.who').after(kick);
      }
    } else div.innerHTML = '<span class="who" style="color:#565170">empty slot</span>';
    el.appendChild(div);
  }
}
$('btnReady').onclick = () => { openSelect(null); };
$('btnAddBot').onclick = () => send({ t: 'addBot' });
$('btnStart').onclick = () => { send({ t: 'startMatch' }); };
$('btnLeaveRoom').onclick = () => send({ t: 'leaveRoom' });

function appendChat(m) {
  for (const id of ['chatLog', 'chatLogGame']) {
    const log = $(id);
    if (!log) continue;
    const div = document.createElement('div');
    if (m.pid === myId) div.className = 'me';
    div.textContent = `${m.from}: ${m.text}`;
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

// ---------------------------------------------------------------- character select
let lastMatchInfo = null;

function openSelect(matchInfo) {
  selChar = null; selLoadout = [];
  show('select');
  renderCharGrid(matchInfo || currentRoom);
  $('loadoutPicker').classList.add('hidden');
  $('charInfo').classList.remove('hidden');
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
    if (pickedByMe) card.classList.add('picked');
    card.innerHTML = `<img src="assets/ports/${ch.id}_001.jpg" alt="${ch.name}" onerror="this.style.display='none'">
      <div class="nm">${ch.name.split('"')[0]}<span class="arch">${ch.archetype} · ${ch.armor}</span></div>`;
    if (me) {
      const tag = document.createElement('span');
      tag.className = 'teamtag';
      tag.style.background = me.team === 'red' ? '#a33' : '#369';
      tag.textContent = me.team.toUpperCase();
      card.appendChild(tag);
    }
    // show teammate picks
    for (const p of players) {
      if ((p.id === myId || p.pid === myId) || p.char !== ch.id) continue;
      const t = document.createElement('span');
      t.style.cssText = `position:absolute;top:6px;left:6px;font-size:10px;padding:2px 6px;border-radius:6px;font-weight:800;background:${p.team === 'red' ? '#a33' : '#369'}`;
      t.textContent = p.team === (me?.team) ? 'ALLY' : 'FOE';
      card.appendChild(t);
    }
    card.onclick = () => {
      if (taken) { toast('Teammate already picked that character'); return; }
      selChar = ch.id;
      document.querySelectorAll('.char-card').forEach(c => c.classList.remove('picked'));
      card.classList.add('picked');
      showCharInfo(ch);
    };
    grid.appendChild(card);
  }
}

function showCharInfo(ch) {
  $('charInfo').innerHTML = `
    <h3>${ch.name}</h3>
    <div class="stats">
      <b>HP</b> ${ch.hp}${ch.shield ? ` <b>+${ch.shield} shield</b>` : ''} &nbsp; <b>Class</b> ${ch.armor}<br>
      <b>Delay</b> ${ch.baseDelay} &nbsp; <b>Stamina</b> ${ch.stamina} &nbsp; <b>Fires</b> ${ch.aimDir === -1 ? 'backward ⬅' : 'forward ➡'}
    </div>
    <div class="passive-box"><b>Passive:</b> ${ch.passive}</div>
    <div class="ss-box"><b>⚡ Super Shot — ${ch.ss.name}:</b> ${ch.ss.desc}</div>`;
  if (currentRoom?.mode === 'quick') {
    // Crate Rush: no loadout — items come from falling crates
    selLoadout = [];
    $('charInfo').classList.add('hidden');
    $('loadoutPicker').classList.remove('hidden');
    $('poolGrid').innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:22px;font-size:15px;line-height:1.6;">📦 <b>Crate Rush!</b><br>No loadout — power crates fall from the sky (5 per match).<br>Shoot near a crate to claim its item!</div>';
    $('loadoutCount').textContent = 'crates only';
    $('btnSubmitLoadout').disabled = false;
    return;
  }
  renderPool(ch);
  $('charInfo').classList.add('hidden');
  $('loadoutPicker').classList.remove('hidden');
}

function renderPool(ch) {
  selLoadout = [];
  const maxSlots = currentRoom?.mode === 'beacon' ? 3 : 6;
  const grid = $('poolGrid');
  grid.innerHTML = '';
  $('loadoutCount').textContent = `0/${maxSlots}`;
  $('btnSubmitLoadout').disabled = currentRoom?.mode === 'beacon'; // beacon: 0–3 items allowed
  for (const id of ch.pool) {
    const it = ITEMS[id];
    const div = document.createElement('div');
    div.className = 'pool-item';
    div.innerHTML = `<div class="pi-name">${it.icon} ${it.name} ${it.signature ? '<span class="tagS">★</span>' : ''} ${it.ultimate ? '<span class="tagU">U</span>' : ''}</div>
      <div class="pi-meta">${it.kind}${it.dmg ? ` · ${it.dmg} dmg` : ''} · +${it.delay} delay · ${it.ammo === Infinity ? '∞' : it.ammo + ' ammo'}</div>`;
    div.onclick = () => {
      const idx = selLoadout.indexOf(id);
      if (idx >= 0) selLoadout.splice(idx, 1);
      else {
        if (selLoadout.length >= maxSlots) { toast(`Loadout is full (${maxSlots} items)`); return; }
        if (it.ultimate && selLoadout.some(o => ITEMS[o].ultimate)) { toast('Max 1 Ultimate per loadout'); return; }
        selLoadout.push(id);
      }
      div.classList.toggle('sel', selLoadout.includes(id));
      $('loadoutCount').textContent = `${selLoadout.length}/${maxSlots}`;
      $('btnSubmitLoadout').disabled = currentRoom?.mode !== 'beacon' && selLoadout.length !== 6;
    };
    grid.appendChild(div);
  }
}

$('btnReselect').onclick = () => {
  $('loadoutPicker').classList.add('hidden');
  $('charInfo').classList.remove('hidden');
  document.querySelectorAll('.char-card').forEach(c => c.classList.remove('picked'));
};

$('btnSubmitLoadout').onclick = () => {
  send({ t: 'select', char: selChar, loadout: selLoadout });
  toast(`Locked in: ${CHARACTERS[selChar].name}`);
  updateSelectStatus();
};

function updateSelectStatus() {
  const st = $('selectStatus');
  const players = currentRoom?.players || [];
  if (!players.length) { st.textContent = ''; return; }
  const picked = players.filter(p => p.char).length;
  const total = players.length;
  const humans = players.filter(p => !p.bot);
  st.textContent = `Fighters locked in: ${picked}/${total}` + (humans.every(p => p.char) ? ' — ready! Host can start the match.' : '');
  const back = document.getElementById('btnBackToRoom2');
  if (back) back.textContent = humans.every(p => p.char) ? 'Back to room' : 'Back to room (pick to start)';
}

// back-to-room button on select screen (added dynamically)
{
  const b = document.createElement('button');
  b.className = 'btn small'; b.id = 'btnBackToRoom2'; b.textContent = 'Back to room';
  b.onclick = () => show('room');
  document.querySelector('.select-left').appendChild(b);
}

// keep select status fresh from room updates
const origOnRoom = onRoom;
onRoom = function (m) {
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
show('menu');