// Ember Orbit — every frame of drawing: the dying star, the arena,
// the ship and its enemies, the HUD, and the title / pause / game-over panels.
// Nothing here touches game state; it only reads the world.

import { ARENA, SHIP, EMBER, OVERDRIVE, PALETTE } from './config.js';
import { TAU } from './world.js';

let stars = null;

function backgroundStars(w, h) {
  if (!stars || stars.length !== 140) {
    stars = [];
    for (let i = 0; i < 140; i++) {
      stars.push({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.4 + 0.4, tw: Math.random() * TAU });
    }
  }
  return stars;
}

function glowCircle(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawStar(ctx, w) {
  const pulse = 1 + Math.sin(w.time * 2.2) * ARENA.starPulse;
  const r = ARENA.starRadius * pulse;
  glowCircle(ctx, w.cx, w.cy, r * 3.4, 'rgba(255,77,46,0.55)', 0.9);
  glowCircle(ctx, w.cx, w.cy, r * 1.9, 'rgba(255,154,60,0.8)', 0.95);
  const g = ctx.createRadialGradient(w.cx - r * 0.25, w.cy - r * 0.25, 0, w.cx, w.cy, r);
  g.addColorStop(0, PALETTE.starCore);
  g.addColorStop(0.55, PALETTE.starMid);
  g.addColorStop(1, PALETTE.starEdge);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(w.cx, w.cy, r, 0, TAU);
  ctx.fill();
  // Solar flares: short bright tongues around the rim.
  ctx.strokeStyle = 'rgba(255,214,106,0.85)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + w.time * 0.35;
    const len = r * (0.22 + 0.14 * Math.sin(w.time * 3 + i * 2.1));
    ctx.beginPath();
    ctx.moveTo(w.cx + Math.cos(a) * r * 0.92, w.cy + Math.sin(a) * r * 0.92);
    ctx.lineTo(w.cx + Math.cos(a) * (r + len), w.cy + Math.sin(a) * (r + len));
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE DYING STAR — DO NOT TOUCH', w.cx, w.cy + r + 20);
}

function drawShip(ctx, w) {
  const s = w.ship;
  if (!s.alive || w.screen === 'title') return; // no ship on the title screen
  if (s.invuln > 0 && Math.floor(w.time * 14) % 2 === 0) return; // blink while invulnerable
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  if (s.dashTimer > 0) {
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = PALETTE.shipFlame;
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.lineTo(-34, 0);
    ctx.lineTo(-10, 6);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Flame flicker when thrusting.
  const thrust = Math.hypot(s.vx, s.vy) > 60;
  if (thrust) {
    ctx.fillStyle = 'rgba(127,231,255,0.8)';
    ctx.beginPath();
    ctx.moveTo(-9, -4);
    ctx.lineTo(-16 - Math.random() * 6, 0);
    ctx.lineTo(-9, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, -10);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.arc(2, 0, 3.2, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Dash cooldown pip under the ship.
  if (s.dashCooldown > 0) {
    const k = 1 - s.dashCooldown / 1.1;
    ctx.strokeStyle = 'rgba(127,231,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 20, -Math.PI / 2, -Math.PI / 2 + k * TAU);
    ctx.stroke();
  }
}

function enemyShape(ctx, e, w) {
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.type === 'cinder') {
    glowCircle(ctx, 0, 0, e.radius * 2.1, 'rgba(255,122,46,0.5)', 0.8);
    ctx.fillStyle = PALETTE.cinder;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + w.time * 0.6;
      const r = i % 2 === 0 ? e.radius + 4 : e.radius - 2;
      ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, TAU);
    ctx.fill();
  } else if (e.type === 'dart') {
    const a = e.state === 'telegraph' || e.state === 'lunge' ? e.angle : Math.atan2(w.ship.y - e.y, w.ship.x - e.x);
    ctx.rotate(a);
    if (e.state === 'telegraph') {
      ctx.strokeStyle = 'rgba(255,90,78,0.9)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(e.radius, 0);
      ctx.lineTo(230, 0);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = PALETTE.dart;
    ctx.beginPath();
    ctx.moveTo(e.radius + 6, 0);
    ctx.lineTo(-e.radius, -e.radius * 0.8);
    ctx.lineTo(-e.radius * 0.4, 0);
    ctx.lineTo(-e.radius, e.radius * 0.8);
    ctx.closePath();
    ctx.fill();
  } else if (e.type === 'splitter') {
    ctx.rotate(w.time * 0.8);
    ctx.fillStyle = PALETTE.splitter;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * e.radius, Math.sin(a) * e.radius);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(7,6,15,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-e.radius * 0.7, 0);
    ctx.lineTo(e.radius * 0.7, 0);
    ctx.stroke();
  } else if (e.type === 'mini') {
    ctx.fillStyle = PALETTE.mini;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#07330a';
    ctx.beginPath();
    ctx.arc(-3, -2, 1.8, 0, TAU);
    ctx.arc(3, -2, 1.8, 0, TAU);
    ctx.fill();
  } else if (e.type === 'spitter') {
    ctx.rotate(Math.sin(w.time * 1.4) * 0.3);
    ctx.fillStyle = PALETTE.spitter;
    ctx.beginPath();
    ctx.moveTo(0, -e.radius);
    ctx.lineTo(e.radius, 0);
    ctx.lineTo(0, e.radius);
    ctx.lineTo(-e.radius, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  if (e.hp > 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`x${e.hp}`, e.x, e.y - e.radius - 6);
  }
}

function drawEmbers(ctx, w) {
  for (const e of w.embers) {
    const flicker = 0.75 + 0.25 * Math.sin(e.pulse);
    glowCircle(ctx, e.x, e.y, 16, 'rgba(255,201,60,0.6)', flicker);
    ctx.fillStyle = PALETTE.ember;
    ctx.beginPath();
    ctx.arc(e.x, e.y, 5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff7d6';
    ctx.beginPath();
    ctx.arc(e.x, e.y, 2.2, 0, TAU);
    ctx.fill();
  }
}

function drawHud(ctx, w) {
  const pad = 18;
  ctx.textBaseline = 'alphabetic';
  // Score, top-centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(String(w.score), w.width / 2, 38);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('SCORE', w.width / 2, 54);
  if (w.combo > 1) {
    ctx.fillStyle = PALETTE.ember;
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(`COMBO x${w.combo}`, w.width / 2, 78);
    const k = Math.max(0, w.comboTimer / 4);
    ctx.fillStyle = 'rgba(255,201,60,0.35)';
    ctx.fillRect(w.width / 2 - 40, 84, 80 * k, 4);
  }
  // Lives (hearts), top-left.
  ctx.textAlign = 'left';
  for (let i = 0; i < 3; i++) {
    const x = pad + i * 28;
    const y = 26;
    ctx.fillStyle = i < w.lives ? '#ff5a6e' : 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.moveTo(x, y + 5);
    ctx.bezierCurveTo(x - 9, y - 4, x - 4, y - 11, x, y - 5);
    ctx.bezierCurveTo(x + 4, y - 11, x + 9, y - 4, x, y + 5);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText('LIVES', pad, 52);
  // Wave + hostiles, top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText(`WAVE ${w.wave}`, w.width - pad, 36);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 12px system-ui, sans-serif';
  const hostiles = w.enemies.length + (w.spawnQueue.length - w.spawnIndex);
  ctx.fillText(`HOSTILES ${hostiles}`, w.width - pad, 56);
  // Overdrive meter, bottom-left.
  const bw = 180;
  const bh = 12;
  const bx = pad;
  const by = w.height - 34;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText(w.overdriveTime > 0 ? `OVERDRIVE ${w.overdriveTime.toFixed(1)}s` : 'OVERDRIVE — press E when full', bx, by - 6);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(bx, by, bw, bh);
  const fill = w.overdriveTime > 0 ? 1 : w.overdrive / OVERDRIVE.need;
  ctx.fillStyle = w.overdriveTime > 0 ? PALETTE.overdrive : (w.overdrive >= OVERDRIVE.need ? '#ffd76a' : PALETTE.overdrive);
  ctx.fillRect(bx, by, bw * fill, bh);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx + 0.5, by + 0.5, bw, bh);
}

function panel(ctx, w, h, title, lines, prompt, accent) {
  const pw = Math.min(560, w.width * 0.8);
  const ph = 96 + lines.length * 30 + 74;
  const x = (w.width - pw) / 2;
  const y = (w.height - ph) / 2;
  ctx.fillStyle = 'rgba(5,4,12,0.82)';
  ctx.fillRect(x, y, pw, ph);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, pw - 2, ph - 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(title, w.width / 2, y + 52);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '400 16px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, w.width / 2, y + 92 + i * 30));
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(prompt, w.width / 2, y + ph - 22);
}

function drawTitle(ctx, w) {
  ctx.fillStyle = 'rgba(5,4,12,0.45)';
  ctx.fillRect(0, 0, w.width, w.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ember;
  ctx.font = '800 58px system-ui, sans-serif';
  ctx.fillText('EMBER ORBIT', w.width / 2, w.height * 0.30);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '400 17px system-ui, sans-serif';
  ctx.fillText('The star is dying. Catch its embers. Shoot its children. Survive.', w.width / 2, w.height * 0.30 + 34);
  const rules = [
    'Catch golden embers — they chain a combo up to x8',
    'Kills up close pay BRAVE 1.5x · near misses fill Overdrive',
    'WASD / arrows move · mouse aims · click or Space fires',
    'Shift dashes through danger · E fires Overdrive · P pauses · M mutes',
    'Never touch the burning star.',
  ];
  ctx.font = '400 15px system-ui, sans-serif';
  rules.forEach((line, i) => ctx.fillText(line, w.width / 2, w.height * 0.42 + i * 26));
  const blink = Math.floor(w.time * 1.6) % 2 === 0;
  if (blink) {
    ctx.fillStyle = PALETTE.ember;
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText('PRESS SPACE OR CLICK TO FLY', w.width / 2, w.height * 0.42 + rules.length * 26 + 36);
  }
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('EMBER ORBIT — an original arcade game · best score ' + w.best, w.width / 2, w.height - 22);
}

function drawGameOver(ctx, w) {
  ctx.fillStyle = 'rgba(5,4,12,0.55)';
  ctx.fillRect(0, 0, w.width, w.height);
  const lines = [
    `FINAL SCORE  ${w.score}`,
    `BEST  ${w.best}   ·   WAVE  ${w.wave}   ·   KILLS  ${w.kills}   ·   MAX COMBO x${w.maxCombo}`,
    w.deathCause ? `Lost to: ${w.deathCause}` : '',
    `${w.stats.braveKills} brave kills · ${w.stats.nearMisses} near misses`,
  ].filter(Boolean);
  panel(ctx, w, 0, 'GAME OVER', lines, 'Press Space or click to fly again', PALETTE.danger);
}

function drawPaused(ctx, w) {
  ctx.fillStyle = 'rgba(5,4,12,0.5)';
  ctx.fillRect(0, 0, w.width, w.height);
  panel(ctx, w, 0, 'PAUSED', [`Score ${w.score} · Wave ${w.wave} · ${w.lives} lives left`], 'Press P to resume', PALETTE.overdrive);
}

export function render(ctx, w) {
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, w.width, w.height);
  const bgStars = backgroundStars(w.width, w.height);
  for (const s of bgStars) {
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(w.time + s.tw);
    ctx.fillStyle = '#cdd6ff';
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;
  // Faint orbit rings to read the arena at a glance.
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (const r of [110, 190, 280]) {
    ctx.beginPath();
    ctx.arc(w.cx, w.cy, r, 0, TAU);
    ctx.stroke();
  }
  drawStar(ctx, w);
  drawEmbers(ctx, w);
  for (const o of w.orbs) {
    glowCircle(ctx, o.x, o.y, 16, 'rgba(255,138,194,0.6)', 0.9);
    ctx.fillStyle = PALETTE.orb;
    ctx.beginPath();
    ctx.arc(o.x, o.y, 6, 0, TAU);
    ctx.fill();
  }
  for (const e of w.enemies) enemyShape(ctx, e, w);
  for (const b of w.bullets) {
    ctx.fillStyle = PALETTE.bullet;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 4, 0, TAU);
    ctx.fill();
  }
  for (const p of w.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawShip(ctx, w);
  ctx.textAlign = 'center';
  for (const f of w.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    ctx.fillStyle = f.color;
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  if (w.screen === 'playing' || w.screen === 'paused' || w.screen === 'over') drawHud(ctx, w);
  if (w.screen === 'title') drawTitle(ctx, w);
  if (w.screen === 'paused') drawPaused(ctx, w);
  if (w.screen === 'over') drawGameOver(ctx, w);
}
