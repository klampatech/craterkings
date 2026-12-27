// test/three-spike.mjs — bead 00i: three.js renderer spike harness.
// Runs the four spikes (001 harness-webgl, 002 renderer-parity,
// 003 input-parity, 004 fx-pays) against a server on CK_URL (default :3811).
//
// 001: launches Chromium WITH the swiftshader GL flags; asserts webgl2 is
//      available, the app's frame counters move, and the captured in-match
//      frame is NON-BLANK (a blank capture FAILS this test, not skips).
// 002: same-frame pixel parity — the GL canvas mirrors the 2D canvas, so the
//      diff must be ~zero; plus side-by-side PNGs of both paths.
// 003: pinned-state input parity — same mouse position -> same aimDeg and
//      same {t:'shot', angle, power} payload in both paths.
// 004: one GPU explosion (debris + smoke + bloom) captured next to the
//      canvas 2D explosion; frame cost recorded for both paths.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BASE = process.env.CK_URL || 'http://localhost:3811';
const SPIKE = fileURLToPath(new URL('../spikes/', import.meta.url));
const NAME = 'SpikeTester';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };

async function runMode(mode) {
  const three = mode === 'three';
  const dir = SPIKE + (three ? '004-fx-pays/' : '002-renderer-parity/');
  mkdirSync(dir, { recursive: true });
  const out = { mode, checks: 0, fails: 0, notes: [] };
  const ok2 = (m) => { out.checks++; out.notes.push('✓ ' + m); console.log('  ✓ ' + m); };
  const bad2 = (m) => { out.checks++; out.fails++; out.notes.push('✗ ' + m); console.log('  ✗ ' + m); };

  const pageErrors = [];
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/chromium',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1600,900'],
    defaultViewport: { width: 1600, height: 900 },
  });
  const page = await browser.newPage();
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  await page.evaluateOnNewDocument(() => {
    window.__raf = 0;
    const oRAF = window.requestAnimationFrame;
    window.requestAnimationFrame = (cb) => oRAF.call(window, (t) => { window.__raf++; cb(t); });
    window.__sent = [];
    const oSend = WebSocket.prototype.send;
    WebSocket.prototype.send = function (d) { try { window.__sent.push(JSON.parse(d)); } catch {} return oSend.call(this, d); };
  });

  try {
    // ---- practice flow (same shape as test/chat-hud.mjs) ----------------
    await page.goto(BASE + (three ? '/?renderer=three' : ''), { waitUntil: 'networkidle0', timeout: 20000 });
    await page.keyboard.press('Enter');
    await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
    await page.evaluate((n) => { document.getElementById('nameInput').value = n; }, NAME);
    await page.select('#quickSize', '1');
    await page.click('#btnPractice');
    await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
    await page.click('.tc-action');
    await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });
    await page.evaluate(() => { [...document.querySelectorAll('.char-card')].find((c) => c.textContent.includes('Marlo')).click(); });
    await page.click('#btnPickChar');
    await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });
    await page.evaluate(() => { [...document.querySelectorAll('.pool-item')].filter((b) => !b.classList.contains('disabled')).slice(0, 6).forEach((b) => b.click()); });
    await page.click('#btnSubmitLoadout');
    await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
    await page.waitForFunction(() => window.__ckGame && window.__ckGame.myTurn && !window.__ckGame.playing && !window.__ckGame.over, { timeout: 15000 });
    ok2('practice flow reaches an in-match frame (#game visible, my turn)');

    // ---- 001: WebGL availability + frame counter + non-blank ------------
    if (three) {
      const probe = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
      if (probe) ok2('webgl2 available under swiftshader flags (throwaway-canvas probe)');
      else bad2('webgl2 NOT available — harness cannot run a WebGL path');
      const glInfo = await page.evaluate(() => {
        const gl = document.getElementById('gameCanvasGL')?.getContext('webgl2');
        if (!gl) return null;
        return { renderer: gl.getParameter(gl.RENDERER), vendor: gl.getParameter(gl.VENDOR) };
      });
      if (glInfo) ok2(`app GL context alive: ${glInfo.vendor} / ${glInfo.renderer}`);
      else bad2('app GL context missing — the mirror canvas did not initialize');

      const f0 = await page.evaluate(() => ({ raf: window.__raf, three: window.__ckGame.__threeFrames || 0 }));
      await sleep(600);
      const f1 = await page.evaluate(() => ({ raf: window.__raf, three: window.__ckGame.__threeFrames || 0 }));
      if (f1.raf > f0.raf && f1.three > f0.three) ok2(`frame counters move: rAF +${f1.raf - f0.raf}, three mirror +${f1.three - f0.three} in 600ms`);
      else bad2(`frame counters stalled: rAF +${f1.raf - f0.raf}, three +${f1.three - f0.three}`);

      // Parity needs a STILL frame: the GL mirror is one tick behind the live
      // canvas, so any animation (replay, camera ease, particles) makes every
      // pixel differ. Wait for the replay to end and the scene to settle.
      let settled = true;
      try {
        await page.waitForFunction(() => {
          const g = window.__ckGame;
          return !g.playing && !g.particles.length && !g.flashes.length && !g.fxImp.length
            && Math.abs(g.cam.x - g.camTarget.x) < 0.5 && Math.abs(g.cam.y - g.camTarget.y) < 0.5;
        }, { timeout: 20000 });
      } catch { settled = false; bad2('scene never settled (replay/camera/particles still animating) — parity not measurable'); }

      // Retry until a lit frame is in the buffer (readPixels can race the
      // frame loop on the software rasteriser; a blank capture FAILS, not skips).
      const nb = await page.evaluate(async (settled) => {
        const gl = document.getElementById('gameCanvasGL').getContext('webgl2');
        const c2 = document.getElementById('gameCanvas');
        const w = 400, h = 300;
        const x = ((c2.width - w) / 2) | 0, y = ((c2.height - h) / 2) | 0;
        const buf = new Uint8Array(w * h * 4);
        // Parity is measured on the PURE mirror: bloom AND the placeholder
        // rider off (the rider sits at the actor, i.e. in the centre region),
        // so the only difference can be the FX/mount layers. Bloom goes back
        // on for 004; the rider goes back on for the mount capture.
        window.__ckTune(false); window.__ckRider(false);
        // let one rendered frame land with bloom+rider off before reading
        await new Promise((res) => requestAnimationFrame(() => setTimeout(res, 120)));
        let lit = null;
        for (let i = 0; i < 6; i++) {
          gl.readPixels(x, c2.height - y - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
          let nonzero = 0; const colors = new Set();
          for (let k = 0; k < buf.length; k += 4) {
            if (buf[k] || buf[k + 1] || buf[k + 2] || buf[k + 3]) nonzero++;
            colors.add(buf[k] + ',' + buf[k + 1] + ',' + buf[k + 2] + ',' + buf[k + 3]);
          }
          if (nonzero > 1000 && colors.size >= 50) { lit = { nonzero, colors: colors.size }; break; }
          await new Promise((r) => setTimeout(r, 250));
        }
        const restore = () => { window.__ckRider(true); window.__ckTune(true); };
        if (!lit) { restore(); return { fail: true }; }
        if (!settled) { restore(); return { fail: false, unsettled: true }; }
        // same-frame parity: compare the lit GL buffer against the 2D canvas region
        const a = c2.getContext('2d').getImageData(x, y, w, h).data;
        let diff = 0;
        for (let k = 0; k < buf.length; k += 4) {
          if (Math.abs(a[k] - buf[k]) > 8 || Math.abs(a[k + 1] - buf[k + 1]) > 8 || Math.abs(a[k + 2] - buf[k + 2]) > 8) diff++;
        }
        restore();
        return { ...lit, diff, total: w * h };
      }, settled);
      // same-frame visual evidence: both canvases of ONE frame, bloom+rider off
      await page.evaluate(() => { window.__ckTune(false); window.__ckRider(false); });
      await sleep(400);
      const el2d = await page.$('#gameCanvas');
      await el2d.screenshot({ path: SPIKE + '002-renderer-parity/same-frame-2d.png' });
      const elgl = await page.$('#gameCanvasGL');
      await elgl.screenshot({ path: SPIKE + '002-renderer-parity/same-frame-three.png' });
      // mount proof: rider ON (bloom on) — the placeholder rider rides the seat
      await page.evaluate(() => { window.__ckRider(true); window.__ckTune(true); });
      await sleep(300);
      await page.screenshot({ path: SPIKE + '126-three-renderer-build/mount-rider.png' });
      ok2('mount anchor + placeholder rider captured -> spikes/126-three-renderer-build/mount-rider.png');
      if (nb.fail) bad2('in-match GL frame stayed BLANK across 6 attempts — FAIL');
      else if (nb.unsettled) bad2('parity skipped: scene unsettled');
      else {
        ok2(`in-match GL frame is non-blank (${nb.nonzero}/${nb.total} px lit, ${nb.colors} unique colors)`);
        const pct = (100 * nb.diff / nb.total).toFixed(2);
        if (nb.diff / nb.total < 0.1) ok2(`same-frame pixel parity: ${nb.diff}/${nb.total} px differ (${pct}%) — GL mirror matches the 2D frame`);
        else bad2(`same-frame pixel parity FAILED: ${nb.diff}/${nb.total} px differ (${pct}%)`);
      }
      await page.screenshot({ path: SPIKE + '001-harness-webgl/in-match-three.png' });
    }

    // ---- 003: input parity (pinned state, both modes) -------------------
    const aim = await page.evaluate(() => {
      const g = window.__ckGame;
      const me = g.players.find((p) => p.pid === g.hooks.myId);
      me.x = 600; me.y = 400; me.aimDir = 1;
      g.zoom = 1; g.cam.x = 600; g.cam.y = 400;
      g.weapon = 's1';
      const cv = document.getElementById('gameCanvas');
      const r = cv.getBoundingClientRect();
      cv.dispatchEvent(new MouseEvent('mousemove', { clientX: r.left + 100, clientY: r.top - 150, bubbles: true }));
      return { aimDeg: g.aimDeg, mouseWorld: { ...g.mouseWorld } };
    });
    ok2(`mouse at fixed offset -> aimDeg=${aim.aimDeg}, mouseWorld=(${aim.mouseWorld.x.toFixed(1)},${aim.mouseWorld.y.toFixed(1)})`);

    if (three) {
      // bead 128 (§3.0): mount anchors track the LIVE player state and
      // facing. Driven by real key actions (q = face, d = move) — server
      // `state` packets overwrite client-side mutations, so pinning is not
      // a valid probe.
      const read = () => page.evaluate(() => {
        const g = window.__ckGame;
        const me = g.players.find((p) => p.pid === g.hooks.myId);
        const m = window.__ckMounts.find((q) => q.pid === g.hooks.myId);
        return { live: { x: me.x, y: me.y, dir: me.aimDir ?? me.facing ?? 1 }, m };
      });
      await sleep(300);
      const a1 = await read();
      if (a1.m && a1.m.seat.dy === -34 && a1.m.facing === a1.live.dir && a1.m.x === a1.live.x && a1.m.y === a1.live.y) ok2(`mount anchor tracks live player (x=${a1.m.x}, y=${a1.m.y}, facing=${a1.m.facing}, seat dy=${a1.m.seat.dy})`);
      else bad2(`anchor: ${JSON.stringify(a1)}`);
      await page.keyboard.press('q'); // face left — free action
      await sleep(400);
      const a2 = await read();
      if (a2.m && a2.m.facing === -1) ok2('anchor facing flips with the face action (facing=-1)');
      else bad2(`facing: ${JSON.stringify(a2.m)}`);
      await page.keyboard.press('d'); // move right
      await sleep(900); // let two mirror frames land so the anchor catches up
      const a3 = await read();
      if (a3.m && a3.m.x === a3.live.x) ok2('anchor x follows the player (tracks live x)');
      else bad2(`anchor x: ${JSON.stringify(a3.m && a3.m.x)} vs live ${a3.live.x}`);
    }

    // fire with pinned power — one synchronous evaluate per attempt: charge,
    // set power, release. No frame may run in between (update() ramps power
    // while charging, which is what made the first run drift to 62). The
    // turn order is random, so retry keyed on myTurn: a fire that lands on
    // the bot's turn is refused (null payload) and re-armed.
    let payload = null;
    for (let i = 0; i < 4 && !payload; i++) {
      await page.waitForFunction(() => window.__ckGame && window.__ckGame.myTurn && !window.__ckGame.playing && !window.__ckGame.over, { timeout: 15000 }).catch(() => {});
      await page.evaluate(() => { const g = window.__ckGame; g.charging = true; g.power = 60; window.dispatchEvent(new MouseEvent('mouseup')); });
      await sleep(150);
      payload = await page.evaluate(() => window.__sent.filter((m) => m.t === 'shot' || m.t === 'ss').pop() || null);
    }
    if (payload && payload.shot === 's1' && payload.power === 60) ok2(`sent {t:'shot', shot:'${payload.shot}', angle:${payload.angle.toFixed(4)}, power:${payload.power}}`);
    else bad2(`shot payload wrong: ${JSON.stringify(payload)}`);
    out.aimDeg = aim.aimDeg; out.payload = payload;

    // ---- 004: frame cost (both paths) ----------------------------------
    const fps = await page.evaluate(() => new Promise((res) => {
      const n0 = window.__raf; const t0 = performance.now();
      setTimeout(() => res(+((window.__raf - n0) / ((performance.now() - t0) / 1000)).toFixed(1)), 1000);
    }));
    out.fps = fps;
    ok2(`frame cost: ${fps} fps over 1s (software raster — no real GPU in this harness)`);

    // ---- 002: side-by-side — capture mid-flight (projectile visible) ----
    await sleep(700);
    await page.screenshot({ path: SPIKE + `002-renderer-parity/${three ? 'three' : '2d'}-inflight.png` });
    ok2(`in-flight frame captured -> spikes/002-renderer-parity/${three ? 'three' : '2d'}-inflight.png`);

    if (three) {
      // GPU explosion demo at screen centre, captured mid-flight
      await page.evaluate(() => window.__ckFXDemo(800, 450));
      await sleep(350);
      await page.screenshot({ path: SPIKE + '004-fx-pays/gpu-explosion.png' });
      ok2('GPU explosion (debris + smoke + bloom) captured -> spikes/004-fx-pays/gpu-explosion.png');
    } else {
      // canvas 2D explosion: the real impact FX from the fired shot — burst capture
      for (let i = 0; i < 8; i++) {
        await page.screenshot({ path: SPIKE + `004-fx-pays/canvas2d-burst-${i}.png` });
        await sleep(380);
      }
      ok2('canvas 2D explosion burst captured (8 frames across the shot impact)');
    }
    if (pageErrors.length === 0) ok2('no page errors');
    else bad2(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
  } catch (e) {
    bad2(`FLOW FAILURE: ${e.message}`);
    try { await page.screenshot({ path: SPIKE + `flowfail-${mode}.png` }); } catch {}
  } finally {
    await browser.close();
  }
  return out;
}

mkdirSync(SPIKE + '001-harness-webgl/', { recursive: true });
mkdirSync(SPIKE + '002-renderer-parity/', { recursive: true });
mkdirSync(SPIKE + '003-input-parity/', { recursive: true });
mkdirSync(SPIKE + '004-fx-pays/', { recursive: true });
mkdirSync(SPIKE + '126-three-renderer-build/', { recursive: true });

console.log('--- 2D baseline (no flag) ---');
const two = await runMode('2d');
console.log('--- three.js path (?renderer=three) ---');
const thr = await runMode('three');

console.log('\n--- cross-path comparison ---');
if (two.aimDeg != null && thr.aimDeg != null) {
  if (two.aimDeg === thr.aimDeg) ok(`input parity: same mouse position -> same aimDeg (${thr.aimDeg}) in both paths`);
  else bad(`input parity DIVERGED: 2D=${two.aimDeg} three=${thr.aimDeg}`);
}
if (two.payload && thr.payload) {
  const same = two.payload.shot === thr.payload.shot && two.payload.power === thr.payload.power && Math.abs(two.payload.angle - thr.payload.angle) < 1e-9;
  if (same) ok(`input parity: identical shot payload {shot:${thr.payload.shot}, angle:${thr.payload.angle.toFixed(4)}, power:${thr.payload.power}}`);
  else bad(`payload diverged: 2D=${JSON.stringify(two.payload)} three=${JSON.stringify(thr.payload)}`);
}
console.log(`frame cost: 2D=${two.fps} fps · three(+bloom)=${thr.fps} fps (SwiftShader software raster; real-GPU cost UNMEASURED — no GPU in this harness)`);

const total = two.checks + thr.checks;
const failed = two.fails + thr.fails + fails;
console.log(failed ? `\n❌ THREE-SPIKE: ${total - failed}/${total} checks passed` : `\n✅ THREE-SPIKE: ${total}/${total} checks passed`);
process.exit(failed ? 1 : 0);