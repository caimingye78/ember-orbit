// Ember Orbit — every tuning number and colour in one place.
// The star is dying: its embers are gold, its children are hostile,
// and the only safe orbit is the one you keep moving in.

export const ARENA = {
  starRadius: 46, // touching the star burns a life
  starPulse: 0.06, // breathing speed of the star's glow
  emberOrbit: 150, // embers drift out from this ring around the star
  spawnEdge: 60, // enemies appear this far inside the screen edge
};

export const SHIP = {
  radius: 12,
  accel: 2400,
  maxSpeed: 340,
  drag: 0.86, // velocity kept each frame at 60fps
  fireCooldown: 0.16,
  bulletSpeed: 620,
  bulletRadius: 4,
  dashSpeed: 900,
  dashTime: 0.16,
  dashCooldown: 1.1,
  invulnAfterHit: 2.0,
  lives: 3,
};

export const EMBER = {
  value: 25,
  catchRadius: 30,
  driftSpeed: 26,
  lifetime: 14,
  comboMax: 8,
  comboWindow: 4.0, // seconds before an un-fed combo cools off
};

export const SCORING = {
  braveRadius: 150, // kills closer than this pay 1.5x
  braveMult: 1.5,
  nearMissRadius: 42,
  nearMissScore: 10,
  nearMissDrive: 9, // overdrive meter gained per near miss
  waveClearBonus: 120, // times the wave number
  kill: { cinder: 50, dart: 75, splitter: 100, mini: 25, spitter: 100 },
};

export const OVERDRIVE = {
  need: 100,
  duration: 6.0, // seconds of double fire
  fireMult: 2, // bullets per shot while overdriven
};

export const ENEMY = {
  cinder: { radius: 15, hp: 1, speed: 95, score: 50 },
  dart: { radius: 13, hp: 1, speed: 70, lungeSpeed: 520, telegraph: 0.55, score: 75 },
  splitter: { radius: 22, hp: 2, speed: 60, score: 100 },
  mini: { radius: 9, hp: 1, speed: 150, score: 25 },
  spitter: { radius: 16, hp: 2, speed: 55, keepAway: 260, fireEvery: 2.4, orbSpeed: 190, score: 100 },
  orbRadius: 6,
};

// Wave n spawns 4 + 2n hostiles, mixed by a readable pattern:
// rings on even waves, streams on multiples of three, packs otherwise.
export function wavePlan(n) {
  const count = 4 + 2 * n;
  const pattern = n % 3 === 0 ? 'stream' : n % 2 === 0 ? 'ring' : 'pack';
  const mix = [];
  for (let i = 0; i < count; i++) {
    const r = (i * 2654435761 + n * 97) % 100; // cheap deterministic spread
    mix.push(r < 40 ? 'cinder' : r < 62 ? 'dart' : r < 80 ? 'splitter' : 'spitter');
  }
  return { count, pattern, mix };
}

export const PALETTE = {
  bg: '#07060f',
  starCore: '#ffd76a',
  starMid: '#ff9a3c',
  starEdge: '#ff4d2e',
  ember: '#ffc93c',
  ship: '#eaf6ff',
  shipFlame: '#7fe7ff',
  bullet: '#bfe9ff',
  cinder: '#ff7a2e',
  dart: '#c77dff',
  splitter: '#7dff6a',
  mini: '#a8ff9e',
  spitter: '#ff5da2',
  orb: '#ff8ac2',
  hud: '#f4f1e6',
  hudDim: '#9a94a8',
  overdrive: '#39d0ff',
  danger: '#ff5a4e',
};
