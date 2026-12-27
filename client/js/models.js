// Crater Kings — character models (bead 08).
//
// One unique animated 2D model per character. The FORM of every model is
// derived from the character's own description in shared/data.js — tagline,
// passive, super-shot description — NOT from any previous art. The palette is
// the game's colour contract (client/style.css design system: 3px ink
// outlines, hard shapes, no soft shadows).
//
// Every model is a MOUNT: it has a visible, unobstructed seat and the data
// carries a mount point (`ch.mount` in shared/data.js):
//
//   mount: { x, y, face, front: [partName, ...] }
//     x, y   seat anchor offset (model units, y negative = up)
//     face   direction the rider faces relative to the machine's facing
//     front  parts drawn IN FRONT of the rider (layer order is data)
//
// Draw order inside drawCharacterModel: back geometry -> rider placeholder ->
// mount.front parts. The rider placeholder is a grey silhouette that proves
// the mount point; the real avatars ride this anchor in a later bead.
//
// Animation is driven by game state, never a free-running loop:
//   gait   0..1 — how hard the machine is moving this frame (eases toward 1
//          while its x changes, eases toward 0 when it stops, so locomotion
//          settles when idle)
//   aim    radians, + = up, relative to facing — the weapon rotates with it
//   recoil 0..1 — 1 the instant the shot leaves; the weapon pulls back along
//          its own axis and flashes at the muzzle, then settles

import { drawFlash } from './shotfx.js';

export const TAU = Math.PI * 2;

// Generic front-of-rider parts, drawn in seat-relative mirrored space.
// Each name appears in a character's `mount.front` list (the layer order is
// the data, not the code).
function frontPart(c, z, name, pal) {
  const O = pal.o;
  const ink = (fn) => { c.fillStyle = fn.fill; c.fill(); c.strokeStyle = O; c.lineWidth = 2.5 * z; c.stroke(); };
  switch (name) {
    case 'rim': // deck rim bar across the front of the seat
      c.beginPath(); c.moveTo(4 * z, -2 * z); c.lineTo(14 * z, -3 * z); c.lineTo(14 * z, 1 * z); c.lineTo(4 * z, 1 * z); c.closePath();
      ink({ fill: pal.b });
      break;
    case 'cradle': // open cradle bowl rim around the seat
      c.beginPath(); c.arc(0, 4 * z, 10 * z, 0.15 * Math.PI, 0.85 * Math.PI);
      c.strokeStyle = pal.b; c.lineWidth = 3 * z; c.stroke();
      c.strokeStyle = O; c.lineWidth = 1.2 * z; c.stroke();
      break;
    case 'plate': // armour plate bolted across the chest line
      c.beginPath(); c.rect(3 * z, -8 * z, 8 * z, 5 * z);
      ink({ fill: pal.c });
      break;
    case 'strap': // harness strap diagonally across the seat
      c.beginPath(); c.moveTo(-6 * z, -12 * z); c.lineTo(7 * z, -1 * z);
      c.strokeStyle = pal.d; c.lineWidth = 2.5 * z; c.stroke();
      c.strokeStyle = O; c.lineWidth = 1 * z; c.stroke();
      break;
    case 'cowl': // front cowl over the frame
      c.beginPath(); c.arc(8 * z, 2 * z, 8 * z, Math.PI, 0);
      c.lineTo(16 * z, 4 * z); c.closePath();
      ink({ fill: pal.a });
      break;
    case 'insulator': // stacked insulator discs
      c.beginPath(); c.arc(6 * z, -1 * z, 4 * z, 0, TAU); c.moveTo(10 * z, -1 * z); c.arc(6 * z, -1 * z, 2.4 * z, 0, TAU);
      ink({ fill: pal.d });
      break;
    case 'arc': // magnet arc glyph in front of the chest
      c.beginPath(); c.arc(7 * z, -4 * z, 6 * z, Math.PI, 0);
      c.strokeStyle = pal.b; c.lineWidth = 3 * z; c.stroke();
      c.strokeStyle = O; c.lineWidth = 1 * z; c.stroke();
      break;
    case 'canopy': // translucent canopy glass over the cockpit well
      c.beginPath(); c.arc(0, 2 * z, 9 * z, Math.PI, 0); c.closePath();
      c.fillStyle = pal.c + '77'; c.fill();
      c.strokeStyle = O; c.lineWidth = 2 * z; c.stroke();
      break;
    default: break;
  }
}

// Grey placeholder rider — proves the mount point. Deliberately NOT a
// character: flat grey silhouette, ink outline, visor slit showing facing.
function riderPlaceholder(c, z, O, face) {
  c.save();
  c.scale(face, 1);
  c.fillStyle = '#9AA5AE';
  c.strokeStyle = O;
  c.lineWidth = 2.5 * z;
  // seated torso
  c.beginPath();
  c.moveTo(-5 * z, 0); c.lineTo(-6 * z, -13 * z); c.lineTo(6 * z, -13 * z); c.lineTo(5 * z, 0);
  c.closePath();
  c.fill(); c.stroke();
  // head
  c.beginPath(); c.arc(0, -18 * z, 5.5 * z, 0, TAU);
  c.fill(); c.stroke();
  // visor slit — facing +x in mirrored space
  c.beginPath(); c.moveTo(1 * z, -19 * z); c.lineTo(5 * z, -18.4 * z);
  c.strokeStyle = O; c.lineWidth = 1.6 * z; c.stroke();
  c.restore();
}

/**
 * Draw one character's model.
 * @param c canvas 2d context
 * @param ch character data (shared/data.js CHARACTERS entry)
 * @param o { face, z, time, gait, aim, recoil, rider }
 */
export function drawCharacterModel(c, ch, o) {
  const face = o.face >= 0 ? 1 : -1;
  const z = o.z;
  const time = o.time;
  const gait = Math.max(0, Math.min(1, o.gait ?? 0));
  const aim = o.aim ?? 0;
  const recoil = Math.max(0, Math.min(1, o.recoil ?? 0));
  const pal = ch.palette;
  const O = pal.o;

  c.lineJoin = 'round';
  // Bead 00c — ONE contour weight around the whole silhouette: every outline
  // stroke in every model uses OUT, so no part reads as a pasted-on shape
  // with its own heavier/lighter edge.
  const OUT = 2.5 * z;
  const body = (pts, fill) => {
    c.beginPath();
    pts.forEach(([px, py], i) => i ? c.lineTo(px * z, py * z) : c.moveTo(px * z, py * z));
    c.closePath();
    c.fillStyle = fill; c.fill();
    c.strokeStyle = O; c.lineWidth = OUT; c.stroke();
  };
  // Rounded-corner polygon: joints flow instead of stopping dead at a corner.
  const soft = (pts, fill, r = 2.2) => {
    const n = pts.length;
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n], prev = pts[(i + n - 1) % n];
      const ax = prev[0] - p[0], ay = prev[1] - p[1];
      const bx = q[0] - p[0], by = q[1] - p[1];
      const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
      const ra = Math.min(r, la / 2), rb = Math.min(r, lb / 2);
      const a = [p[0] + ax / la * ra, p[1] + ay / la * ra];
      const b = [p[0] + bx / lb * rb, p[1] + by / lb * rb];
      if (i === 0) c.moveTo(a[0] * z, a[1] * z); else c.lineTo(a[0] * z, a[1] * z);
      c.quadraticCurveTo(p[0] * z, p[1] * z, b[0] * z, b[1] * z);
    }
    c.closePath();
    c.fillStyle = fill; c.fill();
    c.strokeStyle = O; c.lineWidth = OUT; c.stroke();
  };
  const circ = (x, y, r, fill) => {
    c.beginPath(); c.arc(x * z, y * z, r * z, 0, TAU);
    c.fillStyle = fill; c.fill();
    c.strokeStyle = O; c.lineWidth = OUT; c.stroke();
  };
  const eye = (x, y, r = 2.2) => {
    circ(x * face, y, r, '#fff');
    c.fillStyle = O; c.beginPath();
    c.arc((x + 0.8) * face * z, y * z, r * 0.45 * z, 0, TAU); c.fill();
  };
  // leg lift: feet rise while moving, settle to 0 when idle
  const lift = (i, amp) => Math.max(0, Math.sin(time * 9 + i * 1.9)) * amp * gait;
  // hover bob: always present, harder while moving
  const bob = Math.sin(time * 2.2) * (0.6 + gait * 0.9);

  // Weapon helper: pivot at (px,py) in mirrored space, barrel along +x,
  // rotates with aim, pulls back along its axis on recoil, muzzle flash.
  const weapon = (px, py, len, draw) => {
    c.save();
    c.scale(face, 1);
    c.translate(px * z, py * z);
    c.rotate(-aim);
    c.translate(-recoil * 7 * z, 0);
    draw();
    if (recoil > 0.7) {
      // Bead 09 — the muzzle flash comes from the shot's own visual
      // signature (hue + shape), drawn at the weapon's muzzle.
      c.save();
      c.translate(len, 0);
      drawFlash(c, o.flash || { hue: 45, shape: 'std' }, z);
      c.restore();
    }
    c.restore();
  };

  // Mount: seat anchor + rider + front parts (layer order from data).
  const mount = ch.mount || { x: 0, y: -30, face: 1, front: [] };
  const drawSeat = () => {
    if (o.rider === false) return;
    // Rider placeholder: anchored at the mount point, facing the machine's
    // facing (mount.face = 1 means "same way the machine faces").
    c.save();
    c.translate(mount.x * face * z, mount.y * z);
    riderPlaceholder(c, z, O, face);
    c.restore();
    // Front-of-rider parts (layer order comes from mount.front data).
    c.save();
    c.translate(mount.x * face * z, mount.y * z);
    c.scale(face, 1);
    for (const part of mount.front || []) frontPart(c, z, part, pal);
    c.restore();
  };

  switch (ch.shape) {
    // ------------------------------------------------------------- Colonel
    // "Heavy hands, heavy hitters. Slow and steady wins." Heavy Hands: items
    // add +40 delay; explosions x0.9 (Mech). Hammerfall: "three giant shells
    // in a spread, wide craters." -> squat tracked siege platform, triple
    // wide-mouthed mortar, open gunner deck.
    case 'walker': {
      // tracks: link chains crawl while moving, drive wheels spin
      for (const s of [-1, 1]) {
        const tx = s * 12;
        soft([[tx - 9, -12], [tx + 9, -12], [tx + 11, 0], [tx - 11, 0]], pal.b);
        c.fillStyle = O;
        const crawl = (time * 26 * gait) % 6;
        for (let i = -1; i <= 1; i++) {
          c.fillRect((tx - 9 + ((i * 6 + crawl + 9) % 18)) * z, -10 * z, 1.6 * z, 8 * z);
        }
        // drive wheel with spokes (spins with gait)
        c.save();
        c.translate(tx * z, -6 * z);
        c.rotate(time * 5 * gait * s);
        c.strokeStyle = O; c.lineWidth = 1.6 * z;
        c.beginPath(); c.moveTo(-4 * z, 0); c.lineTo(4 * z, 0); c.moveTo(0, -4 * z); c.lineTo(0, 4 * z); c.stroke();
        c.restore();
        circ(tx, -6, 4.6, pal.d);
      }
      // hull: wide, riveted, slow — rounded corners so the hull flows into
      // the track pods instead of stopping dead at a corner
      soft([[-20, -38], [20, -38], [24, -12], [-24, -12]], pal.a);
      c.fillStyle = O;
      for (const rx of [-15, -5, 5, 15]) { c.beginPath(); c.arc(rx * z, -16 * z, 1.4 * z, 0, TAU); c.fill(); }
      c.fillStyle = pal.c; c.fillRect(-24 * z, -14 * z, 48 * z, 3 * z);
      // smokestack: puffs while moving (slow and steady)
      body([[-19, -50], [-13, -50], [-12, -38], [-20, -38]], pal.b);
      if (gait > 0.2) {
        c.fillStyle = 'rgba(200,200,200,.5)';
        const puff = (time * 2) % 2;
        c.beginPath(); c.arc((-16 + Math.sin(time) * 2) * z, (-54 - puff * 4) * z, (3 + puff) * z, 0, TAU); c.fill();
      }
      // triple wide-mouthed mortar — three giant shells in a spread
      weapon(-8, -38, 20, () => {
        for (const fan of [-0.16, 0, 0.16]) {
          c.save(); c.rotate(fan);
          c.fillStyle = pal.b;
          c.beginPath(); c.rect(0, -3 * z, 16 * z, 6 * z); c.fill();
          c.strokeStyle = O; c.lineWidth = 2 * z; c.stroke();
          // wide mouth
          c.fillStyle = pal.d;
          c.beginPath(); c.rect(16 * z, -4.5 * z, 4 * z, 9 * z); c.fill(); c.stroke();
          c.restore();
        }
      });
      // open gunner deck (seat) — rim + plate in front of the rider
      body([[-4, -40], [12, -40], [14, -36], [-6, -36]], pal.b);
      drawSeat();
      break;
    }

    // ------------------------------------------------------------- Mirelle
    // "Safe starter. Survives mistakes and cracks other shields." Prism Ward:
    // 220 shield, +20/round. Prism Beam: "precise laser." -> floating prism
    // lantern with one focused emitter; hovers, bobs harder while moving.
    case 'witch': {
      // hover glow
      c.fillStyle = pal.b + (gait > 0.5 ? '66' : '33');
      c.beginPath(); c.ellipse(0, -2 * z, (14 + gait * 4) * z, 4 * z, 0, 0, TAU); c.fill();
      // open cradle bowl (seat) — rim drawn in front of rider
      soft([[-11, -16], [11, -16], [8, -4], [-8, -4]], pal.a);
      drawSeat();
      // witch hat perched above the lantern — the description's promise
      c.fillStyle = pal.d;
      c.beginPath(); c.ellipse(0, -48 * z, 7.5 * z, 2.4 * z, 0, 0, TAU); c.fill();
      c.strokeStyle = O; c.lineWidth = OUT; c.stroke();
      c.beginPath(); c.moveTo(-4.5 * z, -48 * z); c.lineTo(0, -57 * z); c.lineTo(4.5 * z, -48 * z); c.closePath();
      c.fill(); c.stroke();
      // mast + rotating faceted prism
      c.strokeStyle = pal.b; c.lineWidth = 3 * z;
      c.beginPath(); c.moveTo(0, -16 * z); c.lineTo(0, -30 * z); c.stroke();
      c.save();
      c.translate(0, -38 * z);
      c.rotate(time * (0.8 + gait * 1.6));
      body([[0, -8], [7, 0], [0, 8], [-7, 0]], pal.d);
      c.strokeStyle = pal.b; c.lineWidth = 1.4 * z;
      c.beginPath(); c.moveTo(0, -8 * z); c.lineTo(0, 8 * z); c.moveTo(-7 * z, 0); c.lineTo(7 * z, 0); c.stroke();
      c.restore();
      // single focused emitter lens — precise laser, tracks the angle
      weapon(9, -30, 14, () => {
        c.strokeStyle = pal.b; c.lineWidth = 3 * z;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(10 * z, 0); c.stroke();
        circ(12, 0, 4.5, pal.c);
        circ(12, 0, 2, pal.d);
      });
      // spark trail while moving
      if (gait > 0.4) {
        c.fillStyle = pal.b + 'aa';
        for (let i = 0; i < 3; i++) {
          c.beginPath(); c.arc((-14 - i * 5 + Math.sin(time * 6 + i) * 2) * z, (-10 - i * 3) * z, (2 - i * 0.4) * z, 0, TAU); c.fill();
        }
      }
      break;
    }

    // -------------------------------------------------------------- Skitter
    // "Strikes from below. Nothing stays buried." Tunnel Sense. Undermine:
    // shells burrow along the surface. -> six-legged drill borer: hexapod
    // stride, spinning drill that tracks the aim.
    case 'arachnid': {
      // hexapod legs — stride while moving, settle idle
      c.strokeStyle = O; c.lineWidth = 2.5 * z;
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        const ph = time * 9 + i * 2.1 + (s > 0 ? 0 : Math.PI);
        const footY = -Math.max(0, Math.sin(ph)) * 3.5 * gait;
        c.beginPath();
        c.moveTo(s * 6 * z, -16 * z);
        c.lineTo(s * (15 + i * 4) * z, (-10 + Math.sin(ph) * 1.5 * gait) * z);
        c.lineTo(s * (19 + i * 4) * z, footY * z);
        c.stroke();
      }
      // armoured pod body
      soft([[-18, -30], [12, -34], [18, -12], [-16, -10]], pal.a);
      c.fillStyle = pal.c;
      c.fillRect(-12 * z, -28 * z, 6 * z, 14 * z);
      c.fillRect(-2 * z, -30 * z, 6 * z, 16 * z);
      // head
      circ(12 * face, -30, 7, pal.b);
      eye(13 * face, -31, 2);
      // saddle seat between the plates
      body([[-8, -32], [2, -32], [4, -28], [-10, -28]], pal.b);
      drawSeat();
      // drill — spins faster while moving, tracks the aim, recoils
      weapon(16, -26, 16, () => {
        const spin = time * (6 + gait * 26);
        c.fillStyle = pal.c;
        c.beginPath(); c.moveTo(0, -4 * z); c.lineTo(14 * z, 0); c.lineTo(0, 4 * z); c.closePath();
        c.fill(); c.strokeStyle = O; c.lineWidth = 2 * z; c.stroke();
        c.strokeStyle = O; c.lineWidth = 1.4 * z;
        for (let i = 0; i < 3; i++) {
          const t = ((spin + i * 2.1) % (Math.PI * 2)) / (Math.PI * 2);
          c.beginPath(); c.moveTo(t * 10 * z, -3.4 * z + t * 3 * z); c.lineTo(t * 10 * z + 2 * z, 3.4 * z - t * 3 * z); c.stroke();
        }
      });
      break;
    }

    // ---------------------------------------------------------------- Trix
    // "Thick hide. Hard to put down, harder to ignore." Thick Hide: immune
    // to knockback < 50. Triple Horn Volley: "three shells." -> armoured
    // triceratops charger with a triple horn-cannon.
    case 'dino': {
      // four stubby legs stride
      body([[-16 + 0, -12], [-8, -12], [-8, -lift(0, 3)], [-16, -lift(0, 3) - 0]], pal.a);
      body([[-16, -12], [-8, -12], [-8, 0], [-16, 0]], pal.a);
      body([[8, -12], [16, -12], [16, 0], [8, 0]], pal.a);
      // heavy hide body + plates
      soft([[-20, -36], [10, -40], [20, -12], [-18, -10]], pal.a);
      c.fillStyle = pal.d;
      c.beginPath(); c.ellipse(0, -16 * z, 14 * z, 7 * z, 0, 0, TAU); c.fill();
      c.strokeStyle = O; c.lineWidth = 1.6 * z; c.stroke();
      // frill + head
      circ(12 * face, -40, 11, pal.b);
      circ(18 * face, -34, 8, pal.a);
      eye(19 * face, -35, 2.4);
      // seat on the back, behind the frill
      body([[-12, -38], [-2, -38], [0, -34], [-14, -34]], pal.b);
      drawSeat();
      // triple horn volley — three wide-based horns, tracks the aim
      weapon(14, -38, 18, () => {
        for (const fan of [-0.22, 0, 0.22]) {
          c.save(); c.rotate(fan);
          c.fillStyle = pal.c;
          c.beginPath(); c.moveTo(0, -3.5 * z); c.lineTo(15 * z, -1 * z); c.lineTo(15 * z, 1 * z); c.lineTo(0, 3.5 * z); c.closePath();
          c.fill(); c.strokeStyle = O; c.lineWidth = 2 * z; c.stroke();
          c.restore();
        }
      });
      // tail stub
      body([[-20 * face, -26], [-28 * face, -18], [-18 * face, -14]], pal.a);
      break;
    }

    // ---------------------------------------------------------------- Timber
    // "Wide spread. Long-range firepower." Wide Spread: rockets split at long
    // range. Pod Salvo: "nine missiles in a fan." -> bipedal launcher with a
    // nine-tube pod rack.
    case 'sasquatch': {
      // legs stride
      body([[-14, -14], [-6, -14], [-6, -lift(1, 3)], [-14, -lift(1, 3)]], pal.b);
      body([[-14, -14], [-6, -14], [-6, 0], [-14, 0]], pal.b);
      body([[6, -14], [14, -14], [14, 0], [6, 0]], pal.b);
      // flannel torso — broad shoulders read as bulk at battle size
      soft([[-18, -42], [18, -42], [22, -12], [-22, -12]], pal.b);
      circ(-15, -38, 5, pal.b);
      circ(15, -38, 5, pal.b);
      c.fillStyle = pal.a; c.fillRect(-16 * z, -36 * z, 32 * z, 20 * z);
      c.strokeStyle = shade(pal.a, -40); c.lineWidth = 1 * z;
      for (let i = -12; i <= 12; i += 8) { c.beginPath(); c.moveTo(i * z, -36 * z); c.lineTo(i * z, -16 * z); c.stroke(); }
      for (let j = -32; j <= -20; j += 8) { c.beginPath(); c.moveTo(-16 * z, j * z); c.lineTo(16 * z, j * z); c.stroke(); }
      // head
      circ(2 * face, -50, 9, pal.b);
      eye(4 * face, -51, 2.2);
      // harness seat
      body([[-6, -36], [6, -36], [8, -32], [-8, -32]], pal.b);
      drawSeat();
      // nine-tube pod rack — tracks the aim, recoils
      weapon(-12, -44, 16, () => {
        c.fillStyle = pal.c;
        c.beginPath(); c.rect(-6 * z, -9 * z, 12 * z, 18 * z); c.fill();
        c.strokeStyle = O; c.lineWidth = 2 * z; c.stroke();
        c.fillStyle = pal.d;
        for (let r = 0; r < 3; r++) for (let col = 0; col < 3; col++) {
          c.beginPath(); c.arc((-3 + col * 3) * z, (-6 + r * 6) * z, 1.4 * z, 0, TAU); c.fill();
        }
      });
      break;
    }

    // -------------------------------------------------------------- Kestrel
    // "Light frame. Fast, elusive, hard to pin down." Light Frame: +2
    // stamina, -10% HP. Razor Return: boomerang. -> light hover-bike glider
    // rig: rolling wheel, streaming scarf, boomerang arm.
    case 'aviator': {
      // hover skirt + glow (bob)
      c.save(); c.translate(0, bob * 0.4);
      c.fillStyle = pal.b + '55';
      c.beginPath(); c.ellipse(0, -2 * z, 16 * z, 4 * z, 0, 0, TAU); c.fill();
      // wheel rolls while moving
      c.save();
      c.translate(12 * face * z, -6 * z);
      c.rotate(time * 8 * gait * face);
      c.strokeStyle = O; c.lineWidth = 1.6 * z;
      c.beginPath(); c.moveTo(-4 * z, 0); c.lineTo(4 * z, 0); c.moveTo(0, -4 * z); c.lineTo(0, 4 * z); c.stroke();
      c.restore();
      circ(12 * face, -6, 5, pal.o);
      // slim frame
      soft([[-10, -36], [10, -36], [12, -10], [-12, -10]], pal.a);
      // scarf streams harder while moving
      c.strokeStyle = pal.d; c.lineWidth = 4 * z;
      c.beginPath(); c.moveTo(-6 * face * z, -34 * z);
      c.quadraticCurveTo((-18 - Math.sin(time * 5) * 4 - gait * 4) * face * z, -28 * z, (-24 - Math.sin(time * 5) * 6 - gait * 6) * face * z, -20 * z);
      c.stroke();
      // head with goggles
      circ(0, -44, 8, pal.b);
      c.fillStyle = pal.o; c.fillRect(-8 * z, -48 * z, 16 * z, 5 * z);
      circ(-3 * face, -45.5, 3, '#9adcf0'); circ(4 * face, -45.5, 3, '#9adcf0');
      // saddle seat
      body([[-6, -32], [6, -32], [8, -28], [-8, -28]], pal.b);
      drawSeat();
      // boomerang arm — tracks the aim, recoils
      weapon(8, -30, 14, () => {
        c.strokeStyle = pal.a; c.lineWidth = 3.5 * z;
        c.beginPath(); c.arc(6 * z, 0, 8 * z, -0.9, 1.5); c.stroke();
        c.strokeStyle = O; c.lineWidth = 1.2 * z; c.stroke();
      });
      c.restore();
      // glider wing above (rides the bob)
      c.save(); c.translate(0, bob * 0.4);
      body([[-26, -44], [26, -44], [18, -38], [-18, -38]], pal.c);
      c.restore();
      break;
    }

    // ----------------------------------------------------------------- Marlo
    // "Tinker's magnet. Mine-bots hunt Mech targets." Swarm Pop: shell
    // bursts into three homing mine-bots. -> clockwork tin-bot: winding key
    // spins while moving, little legs stride, wide launcher mouth.
    case 'tinbot': {
      // little legs stride
      body([[-10 + 0, -10], [-4, -10], [-4, -lift(2, 3)], [-10, -lift(2, 3)]], pal.c);
      body([[-10, -10], [-4, -10], [-4, 0], [-10, 0]], pal.c);
      body([[4, -10], [10, -10], [10, 0], [4, 0]], pal.c);
      // round tin body
      circ(0, -26, 17, pal.a);
      c.fillStyle = pal.d;
      c.beginPath(); c.ellipse(0, -22 * z, 10 * z, 8 * z, 0, 0, TAU); c.fill();
      c.strokeStyle = O; c.lineWidth = 1.4 * z; c.stroke();
      // wind-up key — spins while moving (tinker's clockwork)
      c.save();
      c.translate(-18 * face * z, -30 * z);
      c.rotate(time * (1.2 + gait * 5) * face);
      c.strokeStyle = pal.b; c.lineWidth = 3 * z;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(-8 * face * z, 0); c.stroke();
      c.beginPath(); c.arc(-10 * face * z, 0, 5 * z, 0, Math.PI); c.stroke();
      c.restore();
      // head with googly eyes + antenna
      circ(2 * face, -48, 10, pal.d);
      eye(4 * face, -50, 2.6); eye(9 * face, -50, 2.6);
      c.strokeStyle = O; c.lineWidth = 2 * z;
      c.beginPath(); c.moveTo(2 * face * z, -58 * z); c.lineTo(2 * face * z, -64 * z); c.stroke();
      circ(2 * face, -66, 2.5, pal.c);
      // seat platform on top
      body([[-6, -42], [6, -42], [8, -38], [-8, -38]], pal.b);
      drawSeat();
      // wide launcher mouth — tracks the aim, recoils
      weapon(9, -40, 12, () => {
        c.fillStyle = pal.b;
        c.beginPath(); c.rect(0, -4 * z, 9 * z, 8 * z); c.fill();
        c.strokeStyle = O; c.lineWidth = 2 * z; c.stroke();
        c.fillStyle = O;
        c.beginPath(); c.arc(9 * z, 0, 2.6 * z, 0, TAU); c.fill();
      });
      break;
    }

    // -------------------------------------------------------------- Voltaire
    // "Capacitor. Electric hits fuel his shield." 300 shield, no regen,
    // electric restores. Stormcall: radial lightning. -> Tesla coil tower on
    // spindly legs: emitter fork tracks the aim, arcs crackle.
    case 'coil': {
      // spindly legs stride
      c.strokeStyle = pal.c; c.lineWidth = 3 * z;
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(s * 5 * z, -26 * z);
        c.lineTo(s * 12 * z, (-12 - lift(s > 0 ? 0 : 1, 2)) * z);
        c.lineTo(s * 8 * z, -lift(s > 0 ? 0 : 1, 2) * z);
        c.stroke();
      }
      // insulating platform seat
      body([[-9, -30], [9, -30], [11, -26], [-11, -26]], pal.b);
      drawSeat();
      // coil column — stacked toroid windings read as a Tesla coil tower
      soft([[-8, -52], [8, -52], [12, -28], [-12, -28]], pal.b);
      c.strokeStyle = pal.c; c.lineWidth = 1.6 * z;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(0, (-31 - i * 6) * z, (8.5 - i * 0.6) * z, 2.4 * z, 0, 0, TAU); c.stroke(); }
      // head
      circ(1 * face, -56, 6, pal.a);
      eye(2 * face, -56, 2);
      // emitter fork — tracks the aim, recoils; arcs crackle between prongs
      weapon(0, -60, 12, () => {
        c.strokeStyle = pal.a; c.lineWidth = 3 * z;
        c.beginPath(); c.moveTo(-5 * z, 0); c.lineTo(-7 * z, -8 * z); c.moveTo(5 * z, 0); c.lineTo(7 * z, -8 * z); c.stroke();
        if (Math.sin(time * 8) > 0.2 || recoil > 0.5) {
          c.strokeStyle = pal.d; c.lineWidth = 1.5 * z;
          c.beginPath();
          c.moveTo(-7 * z, -8 * z);
          c.lineTo((-1 + Math.sin(time * 23) * 3) * z, -4 * z);
          c.lineTo((1 + Math.sin(time * 19) * 3) * z, -8 * z);
          c.lineTo(7 * z, -8 * z);
          c.stroke();
        }
      });
      break;
    }

    // ----------------------------------------------------------------- Juno
    // "Polarity. Shots near edges gain knockback." Repulsor Blast: large
    // radial that shoves everything away. -> magnet-arm hover rig: thruster
    // pods glow while moving, horseshoe magnet tracks the aim.
    case 'junkyard': {
      // hover base with thruster pods
      body([[-16, -12], [16, -12], [12, -4], [-12, -4]], pal.c);
      c.fillStyle = pal.d;
      const flick = 0.5 + gait * 0.5;
      c.globalAlpha = flick * (0.6 + 0.4 * Math.sin(time * 11));
      c.beginPath(); c.arc(-8 * z, -2 * z, 3 * z, 0, TAU); c.arc(8 * z, -2 * z, 3 * z, 0, TAU); c.fill();
      c.globalAlpha = 1;
      // torso + hazard stripe
      body([[-12, -38], [12, -38], [14, -12], [-14, -12]], pal.a);
      c.fillStyle = pal.d; c.fillRect(-14 * z, -16 * z, 28 * z, 4 * z);
      // seat between the magnet arms
      body([[-7, -30], [7, -30], [9, -26], [-9, -26]], pal.b);
      drawSeat();
      // head + goggle strap
      circ(0, -46, 8, pal.c);
      eye(2 * face, -47, 2.2);
      c.strokeStyle = pal.o; c.lineWidth = 2 * z;
      c.beginPath(); c.moveTo(-8 * z, -49 * z); c.lineTo(8 * z, -47 * z); c.stroke();
      // horseshoe magnet arm — tracks the aim, recoils
      weapon(12, -30, 14, () => {
        c.strokeStyle = pal.b; c.lineWidth = 5 * z;
        c.beginPath(); c.arc(8 * z, 0, 8 * z, -1.2, 1.2); c.stroke();
        c.strokeStyle = O; c.lineWidth = 1.2 * z; c.stroke();
        c.fillStyle = pal.d;
        c.beginPath(); c.rect(13 * z, -8 * z, 3 * z, 4 * z); c.rect(13 * z, 4 * z, 3 * z, 4 * z); c.fill();
      });
      break;
    }

    // ------------------------------------------------------------------- Ori
    // "Uplink. The satellite marks your targets." Kill-Sat Beam: sustained
    // beam from orbit. -> compact gunship drone with a companion satellite.
    case 'gunship': {
      // hull + fins; stabiliser glow while moving
      c.fillStyle = pal.c + (gait > 0.3 ? '55' : '22');
      c.beginPath(); c.ellipse(0, -2 * z, 20 * z, 4 * z, 0, 0, TAU); c.fill();
      soft([[-22, -26], [18, -30], [24, -16], [-18, -12]], pal.a);
      // landing sled + wing stubs: the gunship read
      soft([[-16, -4], [16, -4], [16, 0], [-16, 0]], pal.b);
      soft([[14, -22], [24, -22], [24, -18], [14, -18]], pal.b);
      soft([[-24, -20], [-14, -20], [-14, -16], [-24, -16]], pal.b);
      c.fillStyle = pal.b; c.fillRect(-18 * z, -20 * z, 36 * z, 5 * z);
      c.strokeStyle = pal.d; c.lineWidth = 2 * z;
      c.beginPath(); c.moveTo(-20 * z, -14 * z); c.lineTo(20 * z, -18 * z); c.stroke();
      // cockpit well (open seat)
      c.fillStyle = pal.b;
      c.beginPath(); c.ellipse(8 * z, -28 * z, 8 * z, 4 * z, 0, 0, TAU); c.fill();
      c.strokeStyle = O; c.lineWidth = 2 * z; c.stroke();
      drawSeat();
      // cannon — tracks the aim, recoils
      weapon(12, -32, 16, () => {
        c.fillStyle = pal.b;
        c.beginPath(); c.rect(0, -2.5 * z, 13 * z, 5 * z); c.fill();
        c.strokeStyle = O; c.lineWidth = 2 * z; c.stroke();
        c.fillStyle = pal.c;
        c.beginPath(); c.rect(13 * z, -3.5 * z, 3 * z, 7 * z); c.fill(); c.stroke();
      });
      // companion satellite orbits; uplink flickers
      const sa = time * 1.5;
      const stX = -20 * face + Math.cos(sa) * 6, stY = -52 + Math.sin(sa) * 4;
      c.fillStyle = pal.c; c.fillRect((stX - 4) * z, (stY - 3) * z, 8 * z, 6 * z);
      c.fillStyle = pal.b; c.fillRect((stX - 9) * z, (stY - 1) * z, 4 * z, 2 * z); c.fillRect((stX + 5) * z, (stY - 1) * z, 4 * z, 2 * z);
      if (Math.sin(time * 7) > -0.2) {
        c.strokeStyle = pal.d; c.lineWidth = 1.5 * z;
        c.beginPath(); c.moveTo(stX * z, stY * z); c.lineTo(0, -30 * z); c.stroke();
      }
      break;
    }

    // -------------------------------------------------------------------- Mo
    // "Frostbite. Every hit makes them colder." Frost stacks; Glacier Burst:
    // radial frost. -> woolly mammoth walker: thick legs stride, trunk
    // cannon tracks the aim, frost crystals pulse.
    case 'mammoth': {
      // four thick legs stride
      body([[-16, -16], [-8, -16], [-8, -lift(3, 3)], [-16, -lift(3, 3)]], pal.b);
      body([[-16, -16], [-8, -16], [-8, 0], [-16, 0]], pal.b);
      body([[8, -16], [16, -16], [16, 0], [8, 0]], pal.b);
      // woolly body + fur skirt
      soft([[-20, -44], [14, -46], [20, -14], [-20, -12]], pal.a);
      // frost spikes on the back ridge — the ice read
      c.fillStyle = '#AEE6FF';
      c.beginPath(); c.moveTo(-14 * z, -44 * z); c.lineTo(-11 * z, -50 * z); c.lineTo(-8 * z, -44 * z); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(0 * z, -45 * z); c.lineTo(3 * z, -51 * z); c.lineTo(6 * z, -45 * z); c.closePath(); c.fill();
      c.fillStyle = shade(pal.a, -25);
      for (let i = 0; i < 6; i++) { c.beginPath(); c.arc((-18 + i * 7) * z, -14 * z, 4.5 * z, 0, Math.PI); c.fill(); }
      // harness seat
      body([[-10, -44], [2, -44], [4, -40], [-12, -40]], pal.b);
      drawSeat();
      // head
      circ(16 * face, -40, 10, pal.a);
      eye(18 * face, -42, 2.4);
      // tusks
      c.strokeStyle = pal.d; c.lineWidth = 3 * z;
      c.beginPath(); c.moveTo(20 * face * z, -34 * z); c.quadraticCurveTo(26 * face * z, -28 * z, 24 * face * z, -24 * z); c.stroke();
      // trunk cannon — tracks the aim, recoils
      weapon(18, -38, 14, () => {
        c.strokeStyle = pal.c; c.lineWidth = 6 * z;
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(8 * z, 2 * z, 10 * z, 8 * z); c.stroke();
        c.fillStyle = pal.b;
        c.beginPath(); c.arc(10 * z, 9 * z, 4 * z, 0, TAU); c.fill();
        c.strokeStyle = O; c.lineWidth = 1.6 * z; c.stroke();
      });
      // frost crystals pulse
      c.fillStyle = '#AEE6FF';
      c.globalAlpha = 0.55 + 0.45 * Math.sin(time * 3);
      c.beginPath(); c.moveTo(-6 * z, -52 * z); c.lineTo(-3 * z, -46 * z); c.lineTo(-9 * z, -46 * z); c.closePath(); c.fill();
      c.globalAlpha = 1;
      break;
    }

    // --------------------------------------------------------------- Arachne
    // "Thor Charge. Each hit empowers the beam." Sky beam on the impact
    // point. -> eight-legged spider-mech duchess: gaiting legs, crystal
    // beam emitter tracks the aim and charges on recoil.
    case 'duchess': {
      // eight legs gait
      c.strokeStyle = pal.b; c.lineWidth = 2.5 * z;
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
        const ph = time * 8 + i * 1.6 + (s > 0 ? 0 : Math.PI);
        c.beginPath();
        c.moveTo(s * 5 * z, -24 * z);
        c.quadraticCurveTo(s * (18 + i * 3) * z, (-34 + i * 6 + Math.sin(ph) * 2 * gait) * z, s * (14 + i * 5) * z, -lift(i, 2.5) * z);
        c.stroke();
      }
      // gown + lace
      soft([[-10, -40], [10, -40], [18, -6], [-18, -6]], pal.a);
      c.fillStyle = pal.c; c.fillRect(-18 * z, -10 * z, 36 * z, 3 * z);
      // head with veil + tiara
      circ(0, -48, 8, pal.c);
      c.fillStyle = pal.b + '88';
      c.beginPath(); c.arc(0, -50 * z, 10 * z, Math.PI, 0); c.fill();
      eye(2 * face, -48, 2.2);
      c.fillStyle = pal.d;
      body([[-5, -55], [5, -55], [0, -60]], pal.d);
      // open saddle
      body([[-6, -38], [6, -38], [8, -34], [-8, -34]], pal.b);
      drawSeat();
      // crystal beam emitter — tracks the aim; charges (glow) on recoil
      weapon(8, -36, 12, () => {
        c.fillStyle = pal.d;
        c.beginPath(); c.moveTo(0, -4 * z); c.lineTo(9 * z, 0); c.lineTo(0, 4 * z); c.closePath();
        c.fill(); c.strokeStyle = O; c.lineWidth = 2 * z; c.stroke();
        if (recoil > 0.3) {
          c.fillStyle = '#5CE1FF';
          c.globalAlpha = recoil;
          c.beginPath(); c.arc(9 * z, 0, (3 + recoil * 3) * z, 0, TAU); c.fill();
          c.globalAlpha = 1;
        }
      });
      break;
    }

    default: {
      // Fallback: inert round husk with an eye — never reached for the twelve.
      circ(0, -26, 16, pal.a);
      eye(3 * face, -28, 3);
    }
  }
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `#${(r << 16 | g << 8 | b).toString(16).padStart(6, '0')}`;
}