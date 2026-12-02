// Ember Orbit — the loop: fixed-step updates, screens, shot mode.
// Owns the canvas, the input, the audio cues and the status line;
// the rules live in world.js, the drawing in render.js.

import { createWorld, startGame, update } from './world.js';
import { render } from './render.js';
import { createInput, attachInput, consume } from './input.js';
import { createAudio, playCue, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);

const input = createInput();
input.aimX = window.innerWidth / 2;
input.aimY = window.innerHeight / 2 - 200;
attachInput(input, canvas);
const audio = createAudio();

let world;
let frozen = false;
const shot = stageShot(params);
if (shot) {
  world = shot.world;
  frozen = shot.freeze;
} else {
  world = createWorld(window.innerWidth, window.innerHeight, 1);
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  world.width = canvas.width;
  world.height = canvas.height;
  world.cx = canvas.width / 2;
  world.cy = canvas.height / 2;
}
window.addEventListener('resize', resize);
resize();

let lastStatus = '';
function announce() {
  const text =
    world.screen === 'title'
      ? 'Ember Orbit. Press Space to fly.'
      : world.screen === 'over'
        ? `Game over. Final score ${world.score}, wave ${world.wave}. ${world.deathCause}`
        : world.screen === 'paused'
          ? `Paused. Score ${world.score}, wave ${world.wave}.`
          : `Score ${world.score}, wave ${world.wave}, ${world.lives} lives.`;
  if (text !== lastStatus) {
    lastStatus = text;
    statusEl.textContent = text;
  }
}

const STEP = 1 / 60;
let acc = 0;
let last = performance.now();
let shotReady = false;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!frozen) {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      tick(STEP);
    }
  }
  render(ctx, world);
  announce();
  if (shot && !shotReady) {
    shotReady = true;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

function tick(dt) {
  if (consume(input, 'mute')) {
    const muted = toggleMute(audio);
    statusEl.textContent = muted ? 'Muted.' : 'Sound on.';
    lastStatus = statusEl.textContent;
  }
  if (world.screen === 'title') {
    world.time += dt;
    if (consume(input, 'restart')) {
      startGame(world);
      playCue(audio, 'wave');
    }
    consume(input, 'pause');
    return;
  }
  if (world.screen === 'over') {
    world.time += dt;
    if (consume(input, 'restart')) {
      startGame(world);
      playCue(audio, 'wave');
    }
    return;
  }
  if (consume(input, 'pause')) {
    world.screen = world.screen === 'paused' ? 'playing' : 'paused';
    return;
  }
  if (world.screen === 'paused') {
    consume(input, 'restart');
    return;
  }
  update(world, input, dt);
  for (const cue of world.events) playCue(audio, cue);
}

requestAnimationFrame(frame);
