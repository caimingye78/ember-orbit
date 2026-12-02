// Ember Orbit — the screenshot autopilot: stages the ?shot= scenes
// from real play, so every screenshot is a render of the game itself.
//   ?shot=start&seed=1  title screen over a live arena
//   ?shot=play&seed=1   mid-game, wave 3-4, score on the board
//   ?shot=play&seed=42  the same, a different seed's run
//   ?shot=end&seed=1    game over with a final score and a cause
// Each scene sets window.__shotReady once it has been painted.

import { createWorld, startGame, update, hostilesLeft } from './world.js';
import { SHIP, ARENA } from './config.js';

// A simple bot that plays the real game: chase the nearest ember,
// keep off the star, aim at the nearest enemy and hold fire.
function botInput(w) {
  const s = w.ship;
  const input = {
    up: false, down: false, left: false, right: false,
    firing: true, aimX: s.x + 100, aimY: s.y,
    dash: false, overdrive: false, pause: false, mute: false, restart: false,
  };
  let tx = w.cx;
  let ty = w.cy - 200;
  if (w.embers.length > 0) {
    let best = null;
    let bd = Infinity;
    for (const e of w.embers) {
      const d = Math.hypot(e.x - s.x, e.y - s.y);
      if (d < bd) { bd = d; best = e; }
    }
    tx = best.x;
    ty = best.y;
  }
  // Keep a safe orbit: never drift inside the star's burn radius.
  const ds = Math.hypot(s.x - w.cx, s.y - w.cy);
  if (ds < ARENA.starRadius + SHIP.radius + 40) {
    const a = Math.atan2(s.y - w.cy, s.x - w.cx);
    tx = w.cx + Math.cos(a) * 220;
    ty = w.cy + Math.sin(a) * 220;
  }
  const dx = tx - s.x;
  const dy = ty - s.y;
  if (dx < -12) input.left = true;
  if (dx > 12) input.right = true;
  if (dy < -12) input.up = true;
  if (dy > 12) input.down = true;
  let target = null;
  let td = Infinity;
  for (const e of w.enemies) {
    const d = Math.hypot(e.x - s.x, e.y - s.y);
    if (d < td) { td = d; target = e; }
  }
  if (target) {
    // Lead the target slightly.
    input.aimX = target.x + target.vx * 0.25;
    input.aimY = target.y + target.vy * 0.25;
  }
  if (w.overdrive >= 100) input.overdrive = true;
  return input;
}

function runBot(w, seconds, stopWhen) {
  const dt = 1 / 60;
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    update(w, botInput(w), dt);
    if (stopWhen && stopWhen(w)) break;
    if (w.screen === 'over') break;
  }
}

function idleInput(w) {
  return {
    up: false, down: false, left: false, right: false,
    firing: false, aimX: w.ship.x + 100, aimY: w.ship.y,
    dash: false, overdrive: false, pause: false, mute: false, restart: false,
  };
}

export function stageShot(params) {
  const shot = params.get('shot');
  if (!shot) return null;
  const seed = Number(params.get('seed') ?? '1') || 1;
  const width = window.innerWidth;
  const height = window.innerHeight;
  const w = createWorld(width, height, seed);
  if (shot === 'start') {
    // A live arena behind the title: embers drifting, a few hostiles out.
    w.screen = 'title';
    w.wave = 1;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      w.embers.push({ x: w.cx + Math.cos(a) * 170, y: w.cy + Math.sin(a) * 170, vx: 12, vy: -8, life: 14, pulse: i });
    }
    const dt = 1 / 60;
    for (let i = 0; i < 30; i++) update(w, idleInput(w), dt);
    w.screen = 'title';
    return { world: w, freeze: true };
  }
  if (shot === 'play') {
    startGame(w);
    // Play until the frame is busy: wave 3+, a score on the board,
    // and at least five hostiles actually visible on screen.
    runBot(w, 45, (world) => world.wave >= 3 && world.score > 800 && world.enemies.length >= 5);
    if (w.screen !== 'playing') {
      // The bot died early on this seed: restart and play gentler.
      startGame(w);
      runBot(w, 12);
    }
    return { world: w, freeze: true };
  }
  if (shot === 'end') {
    startGame(w);
    runBot(w, 22, (world) => world.score > 600);
    // Then stop flying: the arena finishes the run for real.
    const dt = 1 / 60;
    let guard = 0;
    while (w.screen !== 'over' && guard < 60 * 120) {
      update(w, idleInput(w), dt);
      guard++;
    }
    if (w.screen !== 'over') {
      // Last resort, still through the real collision: park on the star.
      w.lives = 1;
      w.ship.invuln = 0;
      w.ship.x = w.cx;
      w.ship.y = w.cy;
      update(w, idleInput(w), dt);
    }
    return { world: w, freeze: true };
  }
  return null;
}

export { hostilesLeft };
