// Ember Orbit — the rules: ship, enemies, waves, embers, scoring, collisions.
// Pure logic: no canvas, no audio, no DOM. main.js drives it at a fixed step;
// shots.js and the headless sim can drive it the same way.

import { ARENA, SHIP, EMBER, SCORING, OVERDRIVE, ENEMY, wavePlan } from './config.js';
import { makeRng } from './random.js';

export const TAU = Math.PI * 2;

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clampSpeed(vx, vy, max) {
  const s = Math.hypot(vx, vy);
  if (s > max) {
    const k = max / s;
    return [vx * k, vy * k];
  }
  return [vx, vy];
}

export function createWorld(width, height, seed = 1) {
  const rng = makeRng(seed);
  const cx = width / 2;
  const cy = height / 2;
  return {
    width,
    height,
    cx,
    cy,
    rng,
    time: 0,
    screen: 'title', // title | playing | paused | over
    score: 0,
    best: 0,
    lives: SHIP.lives,
    wave: 0,
    kills: 0,
    maxCombo: 0,
    combo: 0,
    comboTimer: 0,
    overdrive: 0, // meter 0..100
    overdriveTime: 0, // seconds of double fire left
    waveState: 'idle', // idle | spawning | fighting | clear
    waveTimer: 0,
    spawnQueue: [],
    spawnTimer: 0,
    spawnIndex: 0,
    deathCause: '',
    ship: {
      x: cx,
      y: cy - 190,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      fireTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      invuln: 0,
      alive: true,
    },
    bullets: [],
    enemies: [],
    embers: [],
    orbs: [],
    particles: [],
    floaters: [], // floating score popups {x, y, text, life, color}
    events: [], // one-frame sound cues for main.js: 'shoot' | 'catch' | 'kill' | 'hit' | 'near' | 'overdrive' | 'wave' | 'dash'
    stats: { shots: 0, nearMisses: 0, braveKills: 0 },
  };
}

export function startGame(world) {
  const w = world;
  w.score = 0;
  w.lives = SHIP.lives;
  w.wave = 0;
  w.kills = 0;
  w.maxCombo = 0;
  w.combo = 0;
  w.comboTimer = 0;
  w.overdrive = 0;
  w.overdriveTime = 0;
  w.deathCause = '';
  w.bullets = [];
  w.enemies = [];
  w.embers = [];
  w.orbs = [];
  w.particles = [];
  w.floaters = [];
  w.stats = { shots: 0, nearMisses: 0, braveKills: 0 };
  w.ship.x = w.cx;
  w.ship.y = w.cy - 190;
  w.ship.vx = 0;
  w.ship.vy = 0;
  w.ship.alive = true;
  w.ship.invuln = 1;
  w.screen = 'playing';
  beginWave(w);
}

export function beginWave(world) {
  const w = world;
  w.wave += 1;
  const plan = wavePlan(w.wave);
  w.spawnQueue = plan.mix.slice();
  w.spawnIndex = 0;
  w.spawnTimer = 0.4;
  w.waveState = 'spawning';
  w.waveTimer = 0;
  w.events.push('wave');
  addFloater(w, w.cx, w.cy - 120, `WAVE ${w.wave}`, '#f4f1e6', 1.6);
}

function edgeSpawn(w, type) {
  const m = ARENA.spawnEdge;
  const side = w.rng.int(0, 3);
  let x;
  let y;
  if (side === 0) { x = w.rng.range(m, w.width - m); y = m; }
  else if (side === 1) { x = w.rng.range(m, w.width - m); y = w.height - m; }
  else if (side === 2) { x = m; y = w.rng.range(m, w.height - m); }
  else { x = w.width - m; y = w.rng.range(m, w.height - m); }
  return makeEnemy(w, type, x, y);
}

function ringSpawn(w, type, i, total) {
  const a = (i / total) * TAU + w.wave * 0.35;
  const r = Math.min(w.width, w.height) * 0.44;
  return makeEnemy(w, type, w.cx + Math.cos(a) * r, w.cy + Math.sin(a) * r);
}

function streamSpawn(w, type, i) {
  const a = w.rng.angle();
  const r = Math.min(w.width, w.height) * 0.42 - i * 26;
  return makeEnemy(w, type, w.cx + Math.cos(a) * r, w.cy + Math.sin(a) * r);
}

export function makeEnemy(w, type, x, y) {
  const base = ENEMY[type];
  const e = {
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: base.radius,
    hp: base.hp,
    speed: base.speed * w.rng.range(0.9, 1.15),
    state: 'chase', // dart: chase | telegraph | lunge
    stateTimer: 0,
    fireTimer: w.rng.range(1, ENEMY.spitter.fireEvery),
    nearMissed: false,
    angle: 0,
  };
  return e;
}

function spawnNext(w) {
  const plan = wavePlan(w.wave);
  const type = w.spawnQueue[w.spawnIndex];
  let e;
  if (plan.pattern === 'ring') e = ringSpawn(w, type, w.spawnIndex, w.spawnQueue.length);
  else if (plan.pattern === 'stream') e = streamSpawn(w, type, w.spawnIndex);
  else e = edgeSpawn(w, type);
  w.enemies.push(e);
  w.spawnIndex += 1;
  w.spawnTimer = 0.22;
  burst(w, e.x, e.y, '#9a94a8', 6, 90);
}

function spawnEmber(w, x, y) {
  const a = w.rng.angle();
  w.embers.push({
    x: x ?? w.cx + Math.cos(a) * ARENA.emberOrbit,
    y: y ?? w.cy + Math.sin(a) * ARENA.emberOrbit,
    vx: Math.cos(a) * EMBER.driftSpeed,
    vy: Math.sin(a) * EMBER.driftSpeed,
    life: EMBER.lifetime,
    pulse: w.rng.range(0, TAU),
  });
}

export function burst(w, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = w.rng.angle();
    const s = w.rng.range(speed * 0.3, speed);
    w.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: w.rng.range(0.3, 0.7), max: 0.7, color, size: w.rng.range(2, 4.5) });
  }
}

export function addFloater(w, x, y, text, color, life = 0.9) {
  w.floaters.push({ x, y, text, color, life, max: life });
}

function awardScore(w, base, x, y, label) {
  const brave = dist(x, y, w.ship.x, w.ship.y) <= SCORING.braveRadius;
  const mult = brave ? SCORING.braveMult : 1;
  const pts = Math.round(base * mult);
  w.score += pts;
  if (brave) w.stats.braveKills += 1;
  addFloater(w, x, y - 14, `${label ? `${label} ` : ''}+${pts}${brave ? ' BRAVE' : ''}`, brave ? '#ffd76a' : '#f4f1e6');
  return pts;
}

function killEnemy(w, e, cause) {
  w.kills += 1;
  awardScore(w, SCORING.kill[e.type], e.x, e.y, e.type === 'mini' ? 'Mini' : e.type[0].toUpperCase() + e.type.slice(1));
  burst(w, e.x, e.y, '#ffb347', 14, 220);
  w.events.push('kill');
  if (e.type === 'splitter') {
    for (let i = 0; i < 2; i++) {
      const mini = makeEnemy(w, 'mini', e.x + (i === 0 ? -14 : 14), e.y);
      mini.vx = w.rng.range(-120, 120);
      mini.vy = w.rng.range(-120, 120);
      w.enemies.push(mini);
    }
  }
  if (w.rng.next() < 0.45) spawnEmber(w, e.x, e.y);
  void cause;
}

function hurtShip(w, cause) {
  const s = w.ship;
  if (s.invuln > 0 || s.dashTimer > 0 || !s.alive) return;
  w.lives -= 1;
  w.combo = 0;
  w.comboTimer = 0;
  w.overdrive = Math.max(0, w.overdrive - 25);
  burst(w, s.x, s.y, '#ff5a4e', 22, 300);
  w.events.push('hit');
  if (w.lives <= 0) {
    s.alive = false;
    w.deathCause = cause;
    w.screen = 'over';
    if (w.score > w.best) w.best = w.score;
    return;
  }
  s.invuln = SHIP.invulnAfterHit;
  // Knock the ship back to a safe orbit so one hit never chains into two.
  const a = Math.atan2(s.y - w.cy, s.x - w.cx);
  s.x = w.cx + Math.cos(a) * 190;
  s.y = w.cy + Math.sin(a) * 190;
  s.vx = 0;
  s.vy = 0;
}

function fireBullet(w) {
  const s = w.ship;
  const n = w.overdriveTime > 0 ? OVERDRIVE.fireMult : 1;
  for (let i = 0; i < n; i++) {
    const spread = n === 2 ? (i === 0 ? -0.07 : 0.07) : 0;
    const a = s.angle + spread;
    const side = n === 2 ? (i === 0 ? -7 : 7) : 0;
    const px = s.x + Math.cos(s.angle + Math.PI / 2) * side;
    const py = s.y + Math.sin(s.angle + Math.PI / 2) * side;
    w.bullets.push({
      x: px + Math.cos(a) * 16,
      y: py + Math.sin(a) * 16,
      vx: Math.cos(a) * SHIP.bulletSpeed,
      vy: Math.sin(a) * SHIP.bulletSpeed,
      life: 1.1,
    });
  }
  w.stats.shots += 1;
  w.events.push('shoot');
}

function updateShip(w, input, dt) {
  const s = w.ship;
  if (!s.alive) return;
  let ax = 0;
  let ay = 0;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  if (ax !== 0 || ay !== 0) {
    const len = Math.hypot(ax, ay);
    s.vx += (ax / len) * SHIP.accel * dt;
    s.vy += (ay / len) * SHIP.accel * dt;
  }
  const drag = Math.pow(SHIP.drag, dt * 60);
  s.vx *= drag;
  s.vy *= drag;
  if (s.dashTimer > 0) {
    s.dashTimer -= dt;
    [s.vx, s.vy] = clampSpeed(s.vx, s.vy, SHIP.dashSpeed);
  } else {
    [s.vx, s.vy] = clampSpeed(s.vx, s.vy, SHIP.maxSpeed);
  }
  if (input.dash && s.dashCooldown <= 0 && (ax !== 0 || ay !== 0 || Math.hypot(s.vx, s.vy) > 40)) {
    const a = ax !== 0 || ay !== 0 ? Math.atan2(ay, ax) : Math.atan2(s.vy, s.vx);
    s.vx = Math.cos(a) * SHIP.dashSpeed;
    s.vy = Math.sin(a) * SHIP.dashSpeed;
    s.dashTimer = SHIP.dashTime;
    s.dashCooldown = SHIP.dashCooldown;
    w.events.push('dash');
    burst(w, s.x, s.y, '#7fe7ff', 8, 140);
  }
  s.dashCooldown = Math.max(0, s.dashCooldown - dt);
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.x = Math.max(14, Math.min(w.width - 14, s.x));
  s.y = Math.max(14, Math.min(w.height - 14, s.y));
  s.angle = Math.atan2(input.aimY - s.y, input.aimX - s.x);
  s.fireTimer -= dt;
  if (input.firing && s.fireTimer <= 0) {
    fireBullet(w);
    s.fireTimer = SHIP.fireCooldown;
  }
  if (input.overdrive && w.overdrive >= OVERDRIVE.need && w.overdriveTime <= 0) {
    w.overdriveTime = OVERDRIVE.duration;
    w.overdrive = 0;
    w.events.push('overdrive');
    addFloater(w, s.x, s.y - 26, 'OVERDRIVE!', '#39d0ff', 1.2);
  }
  s.invuln = Math.max(0, s.invuln - dt);
}

function updateEnemies(w, dt) {
  const s = w.ship;
  for (const e of w.enemies) {
    const dx = s.x - e.x;
    const dy = s.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    if (e.type === 'cinder' || e.type === 'mini') {
      e.vx += ux * e.speed * 2.4 * dt;
      e.vy += uy * e.speed * 2.4 * dt;
      [e.vx, e.vy] = clampSpeed(e.vx, e.vy, e.speed);
    } else if (e.type === 'dart') {
      e.stateTimer -= dt;
      if (e.state === 'chase') {
        e.vx += ux * e.speed * 2 * dt;
        e.vy += uy * e.speed * 2 * dt;
        [e.vx, e.vy] = clampSpeed(e.vx, e.vy, e.speed);
        if (d < 220 && e.stateTimer <= 0) {
          e.state = 'telegraph';
          e.stateTimer = ENEMY.dart.telegraph;
          e.angle = Math.atan2(dy, dx);
        }
      } else if (e.state === 'telegraph') {
        e.vx *= 0.9;
        e.vy *= 0.9;
        e.angle = Math.atan2(dy, dx);
        if (e.stateTimer <= 0) {
          e.state = 'lunge';
          e.stateTimer = 0.5;
          e.vx = Math.cos(e.angle) * ENEMY.dart.lungeSpeed;
          e.vy = Math.sin(e.angle) * ENEMY.dart.lungeSpeed;
        }
      } else {
        if (e.stateTimer <= 0) {
          e.state = 'chase';
          e.stateTimer = w.rng.range(0.6, 1.4);
        }
      }
    } else if (e.type === 'splitter') {
      e.vx += ux * e.speed * 2 * dt;
      e.vy += uy * e.speed * 2 * dt;
      [e.vx, e.vy] = clampSpeed(e.vx, e.vy, e.speed);
    } else if (e.type === 'spitter') {
      if (d < ENEMY.spitter.keepAway) {
        e.vx -= ux * e.speed * 2 * dt;
        e.vy -= uy * e.speed * 2 * dt;
      } else if (d > ENEMY.spitter.keepAway + 80) {
        e.vx += ux * e.speed * 2 * dt;
        e.vy += uy * e.speed * 2 * dt;
      }
      [e.vx, e.vy] = clampSpeed(e.vx, e.vy, e.speed);
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && s.alive && d < 560) {
        e.fireTimer = ENEMY.spitter.fireEvery * w.rng.range(0.85, 1.2);
        const a = Math.atan2(dy, dx) + w.rng.range(-0.12, 0.12);
        w.orbs.push({ x: e.x, y: e.y, vx: Math.cos(a) * ENEMY.spitter.orbSpeed, vy: Math.sin(a) * ENEMY.spitter.orbSpeed, life: 4, nearMissed: false });
      }
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.x = Math.max(10, Math.min(w.width - 10, e.x));
    e.y = Math.max(10, Math.min(w.height - 10, e.y));
    // Near miss: a live enemy sweeping past the ship pays for nerve.
    if (s.alive && !e.nearMissed && d < SCORING.nearMissRadius + e.radius && d > SHIP.radius + e.radius) {
      e.nearMissed = true;
      w.score += SCORING.nearMissScore;
      w.overdrive = Math.min(OVERDRIVE.need, w.overdrive + SCORING.nearMissDrive);
      w.stats.nearMisses += 1;
      w.events.push('near');
      addFloater(w, s.x, s.y - 24, `NEAR MISS +${SCORING.nearMissScore}`, '#39d0ff');
    }
  }
}

function updateBullets(w, dt) {
  for (const b of w.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
  }
  w.bullets = w.bullets.filter((b) => b.life > 0 && b.x > -20 && b.x < w.width + 20 && b.y > -20 && b.y < w.height + 20);
  for (const o of w.orbs) {
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    o.life -= dt;
  }
  w.orbs = w.orbs.filter((o) => o.life > 0 && o.x > -20 && o.x < w.width + 20 && o.y > -20 && o.y < w.height + 20);
}

function updateEmbers(w, dt) {
  for (const e of w.embers) {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.life -= dt;
    e.pulse += dt * 5;
    // Embers drift outward, then curve back toward the star's pull.
    const dx = w.cx - e.x;
    const dy = w.cy - e.y;
    const d = Math.hypot(dx, dy) || 1;
    e.vx += (dx / d) * 6 * dt;
    e.vy += (dy / d) * 6 * dt;
  }
  w.embers = w.embers.filter((e) => e.life > 0);
}

function updateParticles(w, dt) {
  for (const p of w.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
  }
  w.particles = w.particles.filter((p) => p.life > 0);
  for (const f of w.floaters) {
    f.y -= 34 * dt;
    f.life -= dt;
  }
  w.floaters = w.floaters.filter((f) => f.life > 0);
}

function collide(w) {
  const s = w.ship;
  // Bullets vs enemies.
  for (let i = w.bullets.length - 1; i >= 0; i--) {
    const b = w.bullets[i];
    let hit = false;
    for (let j = w.enemies.length - 1; j >= 0; j--) {
      const e = w.enemies[j];
      if (dist(b.x, b.y, e.x, e.y) < e.radius + 5) {
        e.hp -= 1;
        burst(w, b.x, b.y, '#bfe9ff', 4, 120);
        hit = true;
        if (e.hp <= 0) {
          killEnemy(w, e, e.type);
          w.enemies.splice(j, 1);
        }
        break;
      }
    }
    if (hit) w.bullets.splice(i, 1);
  }
  if (!s.alive) return;
  // Ship vs star: the burning heart is lethal.
  if (dist(s.x, s.y, w.cx, w.cy) < ARENA.starRadius + SHIP.radius - 2) {
    hurtShip(w, 'Burned by the star');
    return;
  }
  // Ship vs enemies.
  for (const e of w.enemies) {
    if (dist(s.x, s.y, e.x, e.y) < SHIP.radius + e.radius - 2) {
      const names = { cinder: 'Ram by a Cinder', dart: 'Pierced by a Dart', splitter: 'Crushed by a Splitter', mini: 'Torn by a Mini', spitter: 'Ram by a Spitter' };
      hurtShip(w, names[e.type] ?? 'Ram by an enemy');
      if (!s.alive || s.invuln > 0) return;
    }
  }
  // Ship vs orbs.
  for (let i = w.orbs.length - 1; i >= 0; i--) {
    const o = w.orbs[i];
    const d = dist(s.x, s.y, o.x, o.y);
    if (d < SHIP.radius + ENEMY.orbRadius) {
      w.orbs.splice(i, 1);
      hurtShip(w, 'Hit by a Spitter orb');
      return;
    }
    if (!o.nearMissed && d < SCORING.nearMissRadius + ENEMY.orbRadius && d > SHIP.radius + ENEMY.orbRadius) {
      o.nearMissed = true;
      w.score += SCORING.nearMissScore;
      w.overdrive = Math.min(OVERDRIVE.need, w.overdrive + SCORING.nearMissDrive);
      w.stats.nearMisses += 1;
      w.events.push('near');
      addFloater(w, s.x, s.y - 24, `NEAR MISS +${SCORING.nearMissScore}`, '#39d0ff');
    }
  }
  // Ship vs embers: the whole point of the game.
  for (let i = w.embers.length - 1; i >= 0; i--) {
    const e = w.embers[i];
    if (dist(s.x, s.y, e.x, e.y) < EMBER.catchRadius) {
      w.embers.splice(i, 1);
      w.combo = Math.min(EMBER.comboMax, w.combo + 1);
      w.comboTimer = EMBER.comboWindow;
      if (w.combo > w.maxCombo) w.maxCombo = w.combo;
      const pts = EMBER.value * w.combo;
      w.score += pts;
      w.overdrive = Math.min(OVERDRIVE.need, w.overdrive + 4);
      burst(w, e.x, e.y, '#ffc93c', 8, 160);
      w.events.push('catch');
      addFloater(w, e.x, e.y - 12, `+${pts}${w.combo > 1 ? ` x${w.combo}` : ''}`, '#ffc93c');
    }
  }
}

export function hostilesLeft(w) {
  return w.enemies.length + (w.spawnQueue.length - w.spawnIndex);
}

export function update(world, input, dt) {
  const w = world;
  w.time += dt;
  w.events.length = 0;
  if (w.screen !== 'playing') return;
  if (w.comboTimer > 0) {
    w.comboTimer -= dt;
    if (w.comboTimer <= 0) w.combo = 0;
  }
  if (w.overdriveTime > 0) w.overdriveTime -= dt;
  // A slow trickle of embers keeps the combo alive between waves.
  if (w.embers.length < 3 && w.rng.next() < dt * 0.5) spawnEmber(w);
  if (w.waveState === 'spawning') {
    w.spawnTimer -= dt;
    if (w.spawnTimer <= 0) {
      if (w.spawnIndex < w.spawnQueue.length) spawnNext(w);
      else w.waveState = 'fighting';
    }
  } else if (w.waveState === 'fighting' && w.enemies.length === 0) {
    w.waveState = 'clear';
    w.waveTimer = 1.4;
    const bonus = SCORING.waveClearBonus * w.wave;
    w.score += bonus;
    addFloater(w, w.cx, w.cy - 90, `WAVE CLEAR +${bonus}`, '#7dff6a', 1.4);
    w.events.push('wave');
  } else if (w.waveState === 'clear') {
    w.waveTimer -= dt;
    if (w.waveTimer <= 0) beginWave(w);
  }
  updateShip(w, input, dt);
  updateEnemies(w, dt);
  updateBullets(w, dt);
  updateEmbers(w, dt);
  updateParticles(w, dt);
  collide(w);
}
