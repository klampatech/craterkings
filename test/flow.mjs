// test/flow.mjs — bead 00a: the gameplay flow (turn/win/respawn machine).
// Drives the exported Match in-process (CK_FLOW_TEST guards the listen) and
// asserts the bullets the old e2e could never exercise:
//   * a standing player falls when the ground under them is destroyed;
//   * a ring-out is credited and ends a non-score match;
//   * a leaver is eliminated (no ghost);
//   * a burn/poison death is alive:false in the same tick;
//   * a score-mode death is respawned and the match continues.
//
// Usage: CK_FLOW_TEST=1 node test/flow.mjs
process.env.CK_FLOW_TEST = '1';
const { Match } = await import('../server/server.js');
const { carveCircle } = await import('../shared/sim.js');

let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };

const mk = (mode, lives) => new Match(
  { mode, size: 1, lives, windOn: false, turnTime: 20, wind: { force: 0, angle: 0 }, world: 'random', slots: new Map() },
  [
    { id: 'r', name: 'R', char: 'marlo', team: 'red', bot: false, loadout: {} },
    { id: 'b', name: 'B', char: 'marlo', team: 'blue', bot: false, loadout: {} },
  ],
  new Map(),
);

console.log('\n--- gameplay flow (bead 00a) ---');

// (a) standing player falls when the floor under them is destroyed
{
  const m = mk('score', 3);
  const r = m.players.find(p => p.pid === 'r');
  const oldY = r.y;
  carveCircle(m.terrain, r.x, r.y + 2, 30);
  m.endRound();
  if (r.y > oldY) ok(`standing player falls when the floor under them is destroyed (y ${oldY} -> ${Math.round(r.y)})`);
  else bad(`player not falling: y=${r.y} (was ${oldY})`);
}

// (b) ring-out is credited and ends a non-score (quick) match
{
  const m = mk('quick', 0);
  const b = m.players.find(p => p.pid === 'b');
  b.y = m.terrain.H + 70; // blown-out pit: no floor, falls out of the world
  m.endRound();
  if (m.over && b.ringouts === 1) ok(`ring-out credited + quick match ends (ROs=${b.ringouts})`);
  else bad(`ringout: over=${m.over} ringouts=${b.ringouts}`);
}

// (c) a leaver is eliminated (no ghost, match ends)
{
  const m = mk('score', 3);
  m.handleLeave('b');
  if (m.over && m.players.find(p => p.pid === 'b').left) ok('a leaver is eliminated and the match ends');
  else bad(`leave: over=${m.over}`);
}

// (d) a burn death is alive:false in the same tick
{
  const m = mk('score', 3);
  const b = m.players.find(p => p.pid === 'b');
  b.hp = 10; b.burn = 5;
  m.endRound();
  if (!b.alive) ok('burn/poison death is alive:false in the same tick');
  else bad(`burn death: alive=${b.alive}`);
}

// (e) a score-mode death is respawned and the match continues
{
  const m = mk('score', 3);
  const b = m.players.find(p => p.pid === 'b');
  b.hp = 0;
  m.endRound();           // scheduleRespawns sets respawnIn=4
  for (let i = 0; i < 4; i++) m.beginTurn(); // decrement to 0 -> respawn
  if (b.alive && b.lives === 2) ok(`score-mode death respawns and match continues (lives=${b.lives})`);
  else bad(`respawn: alive=${b.alive} lives=${b.lives}`);
}

console.log(fails ? `\n❌ FLOW: ${checks - fails}/${checks} checks passed` : `\n✅ FLOW: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);