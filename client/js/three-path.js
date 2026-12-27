// client/js/three-path.js — SPIKE ONLY (bead 00i). Loaded ONLY when the URL
// carries ?renderer=three; the canvas-2D default path never touches this file.
//
// What it proves: the in-match frame can be mirrored into a WebGL canvas via
// three.js without touching gameplay — the sim is server-authoritative, the
// client only renders state. Each frame the 2D canvas is uploaded as a texture
// and drawn full-screen through an orthographic camera, so the WebGL output is
// pixel-identical to the 2D output by construction (renderer parity). On top of
// that, __ckFXDemo() spawns ONE GPU particle explosion (debris + smoke +
// additive glow through UnrealBloomPass) to answer the fx-pays question.
//
// Guardrails obeyed: nothing here runs unless the flag is set; the 2D context,
// input binding and draw code are untouched; three.js is vendored (no CDN);
// every loop bound is a constant (CK-015: no radius-derived loop bounds).
import * as THREE from 'three';
import { EffectComposer } from '../vendor/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/jsm/postprocessing/UnrealBloomPass.js';

// Soft radial sprite used for smoke / glow / debris cores.
function softSprite() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv);
  return t;
}

export function initThreePath(game) {
  const host = game.canvas.parentElement; // #game
  const glCanvas = document.createElement('canvas');
  glCanvas.id = 'gameCanvasGL';
  // pointer-events:none — input stays on the 2D canvas (input parity by construction).
  glCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
  host.appendChild(glCanvas);

  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  const W = game.canvas.width, H = game.canvas.height;
  renderer.setSize(W, H, false);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, -100, 100);
  camera.position.set(0, 0, 10);

  // The 2D canvas itself is the texture — same pixels, uploaded every frame.
  const tex = new THREE.CanvasTexture(game.canvas);
  // Canvas rows are top-first; the ortho quad samples v=0 at the bottom, so
  // keep the upload un-flipped or the mirror renders upside down.
  tex.flipY = false;
  // The 2D canvas holds sRGB pixels; without this the mirror is sampled as
  // linear and output-converted to sRGB — a washed-out, brighter frame.
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  );
  scene.add(quad);

  // --- GPU particle explosion (debris + smoke + bloom) -------------------
  const soft = softSprite();
  const parts = []; // { spr, vx, vy, g, t, life, s0, s1, a0 }
  const world = (x, y) => ({ x: x - W / 2, y: H / 2 - y }); // canvas px -> ortho units

  function addPart(x, y, opts) {
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: soft, color: opts.color, transparent: true,
      blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    }));
    const p = world(x, y);
    spr.position.set(p.x, p.y, 1);
    spr.scale.setScalar(opts.s0);
    spr.material.opacity = opts.a0;
    scene.add(spr);
    parts.push({ spr, vx: opts.vx, vy: opts.vy, g: opts.g, t: 0, life: opts.life, s0: opts.s0, s1: opts.s1, a0: opts.a0 });
  }

  // One explosion: hot core + glowing debris + rising smoke, all additive/glow
  // so the bloom pass has something bright to pick up. (x, y in device px.)
  function boom(x, y) {
    addPart(x, y, { color: 0xfff6d0, vx: 0, vy: 0, g: 0, s0: 70, s1: 140, a0: 1, life: 0.3, additive: true }); // core flash
    const N = 26; // constant bound — CK-015: no derived loop bounds
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + (i % 3) * 0.2;
      const sp = 260 + (i % 5) * 90;
      addPart(x, y, {
        color: i % 2 ? 0xffb347 : 0xff7a2f, vx: Math.cos(a) * sp, vy: -Math.sin(a) * sp,
        g: 900, s0: 26, s1: 10, a0: 1, life: 0.9 + (i % 4) * 0.12, additive: true,
      });
    }
    const M = 10;
    for (let i = 0; i < M; i++) {
      addPart(x + (i - M / 2) * 34, y, {
        color: 0x8a8f9a, vx: (i - M / 2) * 22, vy: -120 - i * 14,
        g: -60, s0: 40, s1: 150, a0: 0.5, life: 1.4 + i * 0.08, additive: false,
      });
    }
  }
  window.__ckFXDemo = (x, y) => boom(x, y);

  // Production FX pass: every REAL impact event spawns the GPU explosion at
  // its screen point (the 2D impact stamp stays exactly as it was on the
  // default path; this layer only rides on top under the flag).
  const origRE = game.renderEvent.bind(game);
  game.renderEvent = function (ev, done, prog) {
    const r = origRE(ev, done, prog);
    if (ev && ev.t === 'impact') boom(game.sx(ev.x), game.sy(ev.y));
    return r;
  };

  // Mount points (§3.0): every character model is a mount; the anchor is
  // exposed per player and the placeholder rider silhouette proves it.
  const TAU = Math.PI * 2;
  function riderTex() {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const c = cv.getContext('2d');
    c.fillStyle = '#14182B';
    c.beginPath(); c.arc(32, 18, 11, 0, TAU); c.fill(); // head
    c.beginPath(); // torso
    c.moveTo(20, 30); c.lineTo(44, 30); c.lineTo(40, 58); c.lineTo(24, 58); c.closePath(); c.fill();
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const RIDER = riderTex();
  const riderMap = new Map();
  let riderOn = true;
  window.__ckMounts = [];
  window.__ckRider = (on) => { riderOn = on; if (!on) for (const spr of riderMap.values()) spr.visible = false; };
  function syncMounts() {
    const mounts = [];
    for (const p of game.players) {
      if (p.alive === false) continue;
      const facing = p.aimDir ?? p.facing ?? 1;
      mounts.push({ pid: p.pid, x: p.x, y: p.y, facing, seat: { dx: facing * 2, dy: -34 } });
      let spr = riderMap.get(p.pid);
      if (!spr) { spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: RIDER, transparent: true, depthWrite: false, opacity: 0.9 })); scene.add(spr); riderMap.set(p.pid, spr); }
      const w = world(p.x + facing * 2, p.y - 34);
      spr.visible = riderOn;
      spr.position.set(w.x, w.y, 2);
      spr.scale.set(facing * 40, 40, 1);
    }
    for (const [pid, spr] of riderMap) if (!mounts.some((m) => m.pid === pid)) spr.visible = false;
    window.__ckMounts = mounts;
  }

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  // Threshold 0.85: only the additive core (lum 1.0) blooms — the pastel
  // sky (~0.75 lum) and mid-tone ground stay crisp; the explosion reads as a
  // hot core + additive sparks instead of washing the frame white.
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 1.15, 0.6, 0.85);
  composer.addPass(bloom);

  const origDraw = game.draw.bind(game);
  game.draw = function (time, dt) {
    origDraw(time, dt); // canvas 2D — untouched
    syncMounts();
    // advance GPU particles
    for (const p of parts) {
      p.t += dt;
      p.vy += p.g * dt;
      p.spr.position.x += p.vx * dt;
      p.spr.position.y += p.vy * dt;
      const k = Math.min(1, p.t / p.life);
      p.spr.scale.setScalar(p.s0 + (p.s1 - p.s0) * k);
      p.spr.material.opacity = p.a0 * (1 - k);
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      if (parts[i].t >= parts[i].life) { scene.remove(parts[i].spr); parts[i].spr.material.dispose(); parts.splice(i, 1); }
    }
    tex.needsUpdate = true;
    composer.render(dt);
    game.__threeFrames = (game.__threeFrames || 0) + 1; // the app's own frame counter
  };

  window.__ckThreeReady = true;
  // Spike probe: toggle the bloom pass so same-frame parity can be measured
  // against the pure mirror (the bright sky outranks a 0.32 threshold and
  // bloom lifts every lit pixel otherwise).
  window.__ckTune = (bloomOn) => { bloom.enabled = bloomOn; };
}