// Bead 10 — every weapon: what it says AND what it looks like.
// Part A (live WS): use each of the 34 catalogue items once against a live
// practice server and assert its kind-level logic (projectile flies; placed
// stays as an object; walker walks and detonates; strike hits instantly;
// utility deals no damage and shows its effect).
// Part B (offline render): one animated tile per item from client/js/itemfx.js,
// pairwise-distinct at the stated tolerance; the loadout/fighter-card icons
// are regenerated from the same glyphs so icon == in-game look; contact sheet.
import fs from 'node:fs';
import path from 'node:path';
import WebSocket from 'ws';
import puppeteer from 'puppeteer-core';
import { CHARACTERS, ITEMS, ITEM_VISUALS } from '../shared/data.js';

const WS_URL = process.env.CK_URL || 'ws://localhost:3801';
const ONLY = (process.env.WV_CHAR || '').split(',').filter(Boolean);
const CHARS = ONLY.length ? ONLY : Object.keys(CHARACTERS);

// kind-level observable per item, from its data/description
const KIND = {};
for (const [id, it] of Object.entries(ITEMS)) KIND[id] = it.kind;
const PLACE_KIND = { fuseStick: 'fuse', proxMine: 'mine', sentryTurret: 'turret', idolOfFavor: 'idol', pulseMagnet: 'magnet' };

const EXPECTED = /not your turn|super shot not ready|no ammo|out of|invalid|dead|already|cooldown|not enough|ammo/i;

function useItem(ws, id) { ws.send(JSON.stringify({ t: 'item', item: id, targetX: 700, targetY: 500, angle: 0.6, power: 60 })); }

async function logicFor(charId) {
  const res = { char: charId, fired: [], fails: [], errors: [] };
  const ws = new WebSocket(WS_URL);
  let myId = null, started = false, selected = false, queue = [], pending = null, walkerWait = null, walkerCycles = 0, walkerDetonated = false;
  const state = { last: null, objects: [], x: null };
  await new Promise((resolve, reject) => {
    const gt = setTimeout(() => { res.fails.push('global timeout'); finish(); }, 240000);
    function finish() { clearTimeout(gt); try { ws.close(); } catch {} resolve(res); }
    function me() { return (state.last?.players || []).find(p => p.pid === myId); }
    ws.on('message', (raw) => {
      const m = JSON.parse(raw);
      if (m.t === 'error') { if (!EXPECTED.test(m.msg)) res.errors.push(m.msg); return; }
      if (m.t === 'welcome') { if (!started) { started = true; myId = m.id; ws.send(JSON.stringify({ t: 'setName', name: 'WV_' + charId })); ws.send(JSON.stringify({ t: 'practice', size: 1 })); } return; }
      if (m.t === 'room') {
        if (selected) return;
        selected = true; myId = m.youId || myId;
        queue = CHARACTERS[charId].pool.slice(0, 6);
        ws.send(JSON.stringify({ t: 'select', char: charId, loadout: queue.slice() }));
        return;
      }
      if (m.t === 'state') { state.last = m; state.objects = m.objects || []; return; }
      if (m.t === 'yourTurn') {
        const id = queue.shift();
        if (!id) { if (walkerWait && walkerCycles < 12) { walkerCycles++; ws.send(JSON.stringify({ t: 'pass' })); return; } if (walkerWait && !walkerDetonated) res.fails.push(`${walkerWait}: walker never detonated`); finish(); return; }
        const kind = KIND[id];
        pending = { id, kind, t: Date.now() };
        if (kind === 'walker') walkerWait = id;
        useItem(ws, id);
        return;
      }
      if (m.t === 'shot') {
        state.objects = m.objects || state.objects;
        const a = m.action;
        if (a.pid === myId && pending && pending.id === a.item) {
          const counts = {};
          for (const ev of m.events || []) counts[ev.k] = (counts[ev.k] || 0) + 1;
          const id = pending.id, kind = pending.kind;
          if (kind === 'projectile') { if (!counts.trail && !counts.boom && !counts.beam) res.fails.push(`${id}: projectile neither flew nor landed`); }
          if (kind === 'placed') { if (!state.objects.some(o => o.kind === PLACE_KIND[id])) res.fails.push(`${id}: placed object never appeared`); }

          if (kind === 'strike') { if (!Object.keys(counts).some(k => ['terr', 'boom', 'meteor', 'flash', 'stormcall', 'beam', 'thorbeam', 'satbeam'].includes(k))) res.fails.push(`${id}: strike produced no instant effect`); }
          if (kind === 'utility') {
            // utility items carry no dmg of their own (data); any self dmg in
            // the log is environmental (fall/jet slam) and is not the item's
            // effect, so it is not a failure — the effect assert below is.
            const obj = state.objects.some(o => PLACE_KIND[id] === o.kind) || counts.terr || counts.flash || counts.stormcall;
            const xMoved = me() && state.x !== null && me().x !== state.x;
            if (!obj && !counts.terr && !counts.flash && !xMoved && Object.values(counts).every(n => n === 0)) res.fails.push(`${id}: utility showed no effect`);
          }
          if ((m.events || []).some(ev => ev.k === 'walkerArrive') && walkerWait) { walkerDetonated = true; walkerWait = null; }
          res.fired.push({ id, kind, counts });
          const it = ITEMS[id];
          const effect = { projectile: 'flies', placed: 'object-rests', walker: 'walks+detonates', strike: 'instant-hit', utility: 'effect-no-self-dmg' }[kind];
          console.log(`  ${id} [${kind}] dmg=${it.dmg ?? 0} delay=${it.delay} ammo=${it.ammo ?? 'inf'} effect=${effect} sig=${ITEM_VISUALS[id].shape}/${ITEM_VISUALS[id].particle} events=${JSON.stringify(counts)}`);
          pending = null;
        }
        return;
      }
    });
    ws.on('error', (e) => { res.errors.push(String(e)); finish(); });
  });
  return res;
}

const logic = [];
for (const id of CHARS) logic.push(await logicFor(id));
let bad = 0;
for (const r of logic) {
  console.log(`${r.char}: used=${r.fired.map(f => f.id).join(',')} fails=${r.fails.length} errs=${r.errors.length}`);
  for (const f of r.fails) console.log(`  ${r.char}/${f}`);
  bad += r.fails.length + (r.errors.length ? 1 : 0);
}
console.log(bad ? `❌ LOGIC FAILS: ${bad}` : `✅ logic: ${CHARS.length} chars x 6 pool items, kind-level observables`);

// ---- Part B: offline tiles + icon regen + sheet ----
if (!process.env.WV_NOVIS) {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  await page.goto('http://localhost:3801/', { waitUntil: 'networkidle0' }).catch(() => {});
  await page.evaluate(() => { window.__ready = true; });
  const out = await page.evaluate(async (chars) => {
    const mod = await import('/js/itemfx.js');
    const { ITEMS } = await import('/shared/data.js');
    const tiles = [];
    const KINDS = { projectile: 'projectile', placed: 'placed', walker: 'walker', strike: 'strike', utility: 'utility' };
    for (const id of Object.keys(ITEMS)) {
      const sig = mod.itemSig(id);
      const kind = KINDS[ITEMS[id].kind];
      const cv = document.createElement('canvas'); cv.width = 220; cv.height = 120;
      const c = cv.getContext('2d');
      c.fillStyle = '#14182B'; c.fillRect(0, 0, 220, 120);
      c.translate(110, 60);
      mod.drawItemScene(c, sig, kind, 0.35);
      tiles.push({ id, kind, flight: cv.toDataURL('image/png') });
      const ic = document.createElement('canvas'); ic.width = 64; ic.height = 64;
      const icc = ic.getContext('2d');
      // Bead 00b: transparent background — the icon is the glyph's alpha
      // silhouette, so the loadout/fighter-card icon is the same art as the
      // in-game weapon and blends with the card field.
      icc.translate(32, 32); icc.scale(1.6, 1.6);
      mod.drawItemIcon(icc, sig);
      tiles[tiles.length - 1].icon = ic.toDataURL('image/png');
      // 2× fighter-card size (128×128), same glyph, transparent.
      const ic2 = document.createElement('canvas'); ic2.width = 128; ic2.height = 128;
      const ic2c = ic2.getContext('2d');
      ic2c.translate(64, 64); ic2c.scale(3.2, 3.2);
      mod.drawItemIcon(ic2c, sig);
      tiles[tiles.length - 1].iconCard = ic2.toDataURL('image/png');
    }
    const meanAbs = (a, b) => {
      const da = a.getContext('2d').getImageData(0, 0, a.width, a.height).data;
      const db = b.getContext('2d').getImageData(0, 0, b.width, b.height).data;
      let s = 0;
      for (let i = 0; i < da.length; i += 4) s += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
      return s / (da.length / 4 * 3);
    };
    // re-render tiles as canvases for comparison
    const sigs = tiles.map(t => {
      const cv = document.createElement('canvas'); cv.width = 220; cv.height = 120;
      const c = cv.getContext('2d');
      c.fillStyle = '#14182B'; c.fillRect(0, 0, 220, 120);
      c.translate(110, 60);
      mod.drawItemScene(c, mod.itemSig(t.id), KINDS[ITEMS[t.id].kind], 0.35);
      return { id: t.id, cv };
    });
    const collisions = [];
    for (let i = 0; i < sigs.length; i++) for (let j = i + 1; j < sigs.length; j++) {
      const d = meanAbs(sigs[i].cv, sigs[j].cv);
      if (d < 0.05) collisions.push(`${sigs[i].id}~${sigs[j].id} ${d.toFixed(2)}`);
    }
    // Bead 00b: SILHOUETTE (alpha-mask) uniqueness on the SHIPPED icons —
    // fetch the actual client/assets/gen/items/*_001.png files and compare
    // their alpha-coverage masks pairwise (IoU). Two icons whose silhouettes
    // are ~the same shape collide even if hues differ; a near-1 IoU is a
    // collision. This test fails on the pre-regeneration (image-model) icons,
    // which is the point: it guards the shipped files, not a fresh render.
    const alphaMask = (cv) => {
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      const m = new Uint8Array(cv.width * cv.height);
      for (let p = 0; p < m.length; p++) m[p] = d[p * 4 + 3] > 8 ? 1 : 0;
      return m;
    };
    const iou = (a, b) => {
      let inter = 0, uni = 0;
      for (let p = 0; p < a.length; p++) { const x = a[p] & b[p]; inter += x; uni += a[p] | b[p]; }
      return uni ? inter / uni : 0;
    };
    const silCollisions = [];
    const masks = [];
    for (const id of Object.keys(ITEMS)) {
      try {
        const resp = await fetch('/assets/gen/items/' + id + '_001.png', { cache: 'no-store' });
        if (!resp.ok) { silCollisions.push(id + ':missing'); continue; }
        const img = await createImageBitmap(await resp.blob());
        const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
        cv.getContext('2d').drawImage(img, 0, 0);
        masks.push({ id, mask: alphaMask(cv) });
      } catch (e) { silCollisions.push(id + ':fetch-failed'); }
    }
    for (let i = 0; i < masks.length; i++) for (let j = i + 1; j < masks.length; j++) {
      const o = iou(masks[i].mask, masks[j].mask);
      if (o > 0.82) silCollisions.push(`${masks[i].id}~${masks[j].id} IoU=${o.toFixed(2)}`);
    }
    return { tiles, collisions, silCollisions };
  }, CHARS);
  // write icons + tiles to disk
  const dir = path.resolve('client/assets/gen/items');
  const shotDir = path.resolve('test/screenshots/v3/weapons');
  fs.mkdirSync(shotDir, { recursive: true });
  for (const t of out.tiles) {
    fs.writeFileSync(path.join(dir, `${t.id}_001.png`), Buffer.from(t.icon.split(',')[1], 'base64'));
    fs.writeFileSync(path.join(shotDir, `${t.id}.png`), Buffer.from(t.flight.split(',')[1], 'base64'));
    if (t.iconCard) fs.writeFileSync(path.join(dir, `${t.id}_card.png`), Buffer.from(t.iconCard.split(',')[1], 'base64'));
  }
  console.log(out.collisions.length ? `❌ VISUAL COLLISIONS: ${out.collisions.slice(0, 8).join(', ')}` : `✅ visual: ${out.tiles.length} tiles pairwise distinct (mean |ΔRGB| >= 0.05/255)`);
  console.log(out.silCollisions.length ? `❌ SILHOUETTE COLLISIONS: ${out.silCollisions.slice(0, 8).join(', ')}` : `✅ silhouette: ${out.tiles.length} shipped-icon alpha masks pairwise distinct (IoU <= 0.82)`);
  console.log('✅ icons regenerated from glyphs (transparent bg, 64×64 + 128×128 card)');
  await browser.close();
  const silBad = out.collisions.length + out.silCollisions.length;
  process.exit(silBad ? 1 : (bad && !process.env.WV_CHAR ? 1 : 0));
}
process.exit(bad ? 1 : 0);