// STARFALL SURVEY — bootstrap.
// Wires the canvas, input and audio together, runs the frame loop, handles
// pause and mute, and stages the screenshot scenes the kit's shots.json
// names. All rules live in game.js; all drawing lives in render.js.

import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { createAudio } from './audio.js';
import { createGame, updateGame } from './game.js';
import { createInput } from './input.js';
import { renderGame } from './render.js';
import { applyShotMode } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : (Math.random() * 1e9) | 0;

const audio = createAudio();
const input = createInput(canvas);
const state = createGame(seed);

const shot = params.get('shot');
if (shot) applyShotMode(state, shot, audio);

// Exposed for the screenshot tooling and for anyone poking at the game in
// devtools: the whole state, live.
window.__starfall = { state, audio };

let paused = false;
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;

  if (input.justPressed('KeyM')) audio.toggleMute();
  if (input.justPressed('KeyP', 'Escape') && state.mode === 'playing') paused = !paused;

  if (paused) {
    input.endFrame();
  } else {
    updateGame(state, input, audio, dt);
  }
  // Screenshot scenes render at a fixed clock so the staged frames are
  // identical every run (the title prompt's blink phase included).
  renderGame(ctx, state, shot ? 0.9 : now / 1000);
  if (paused) {
    ctx.fillStyle = 'rgba(3, 6, 14, 0.55)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.font = '800 40px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f5efe0';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
    ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#a9c6e8';
    ctx.fillText('Press P to resume', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 34);
    ctx.textAlign = 'left';
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
