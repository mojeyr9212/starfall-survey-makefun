// STARFALL SURVEY — all drawing.
// One pass per frame: the world (starfield, the star, planets, pods,
// asteroids, the ship, particles), then the instruments (fuel and hull,
// resources, the survey log, the minimap, off-screen pointers), then the
// title and ending screens over the top. Everything is drawn with canvas
// paths and gradients — the game ships no image files at all.

import {
  FUEL_MAX, HULL_MAX, PLANET_COUNT, SCAN_RANGE_BONUS, VIEW_HEIGHT,
  VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH,
} from './config.js';
import { liveScore, scanRangeOf } from './game.js';

const FONT = '600 13px "Segoe UI", system-ui, sans-serif';
const FONT_SMALL = '500 11.5px "Segoe UI", system-ui, sans-serif';
const FONT_TITLE = '800 64px "Segoe UI", system-ui, sans-serif';

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(trial).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

function bar(ctx, x, y, w, h, frac, fill, label, valueText) {
  ctx.fillStyle = 'rgba(8, 14, 26, 0.72)';
  ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.font = FONT_SMALL;
  ctx.fillStyle = '#dfe9f5';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 8);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y - 8);
  ctx.textAlign = 'left';
}

export function renderGame(ctx, state, tNow) {
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  const camX = state.camX + shakeX;
  const camY = state.camY + shakeY;
  const toX = (wx) => wx - camX;
  const toY = (wy) => wy - camY;

  drawSpace(ctx, state, camX, camY, tNow);
  drawStar(ctx, state, toX, toY, tNow);
  for (const pod of state.world.pods) if (!pod.taken) drawPod(ctx, pod, toX, toY, tNow);
  for (const kit of state.world.kits) if (!kit.taken) drawKit(ctx, kit, toX, toY, tNow);
  for (const rock of state.world.asteroids) drawAsteroid(ctx, rock, toX, toY);
  for (const planet of state.world.planets) drawPlanet(ctx, state, planet, toX, toY, tNow);
  drawParticles(ctx, state, toX, toY);
  if (state.mode !== 'lost') drawShip(ctx, state, toX, toY, tNow);

  if (state.mode === 'title') {
    drawTitleScreen(ctx, state, tNow);
    return;
  }
  drawPointers(ctx, state);
  drawHud(ctx, state, tNow);
  drawLogPanel(ctx, state);
  drawMinimap(ctx, state);
  if (state.mode === 'won') drawEndScreen(ctx, state, true);
  if (state.mode === 'lost') drawEndScreen(ctx, state, false);
}

function drawSpace(ctx, state, camX, camY, tNow) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  grad.addColorStop(0, '#050914');
  grad.addColorStop(0.55, '#081226');
  grad.addColorStop(1, '#04060f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Nebula washes, anchored to the world so they drift past as you fly.
  const nebulas = [
    [700, 500, 520, 'rgba(64, 44, 128, 0.20)'],
    [2600, 900, 640, 'rgba(16, 84, 110, 0.18)'],
    [1500, 2300, 580, 'rgba(110, 40, 84, 0.16)'],
    [3400, 2400, 560, 'rgba(28, 70, 130, 0.18)'],
    [3900, 400, 460, 'rgba(90, 60, 20, 0.14)'],
  ];
  for (const [nx, ny, nr, color] of nebulas) {
    const sx = nx - camX * 0.92;
    const sy = ny - camY * 0.92;
    if (sx < -nr || sy < -nr || sx > VIEW_WIDTH + nr || sy > VIEW_HEIGHT + nr) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, nr);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - nr, sy - nr, nr * 2, nr * 2);
  }

  for (const s of state.world.starfield) {
    const sx = s.x - camX * s.depth;
    const sy = s.y - camY * s.depth;
    if (sx < -4 || sy < -4 || sx > VIEW_WIDTH + 4 || sy > VIEW_HEIGHT + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(tNow * 1.7 + s.tw);
    ctx.globalAlpha = 0.35 + 0.6 * tw * s.depth;
    ctx.fillStyle = '#e8f1ff';
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, state, toX, toY, tNow) {
  const star = state.world.star;
  const sx = toX(star.x);
  const sy = toY(star.y);
  // Radiation shell.
  ctx.strokeStyle = 'rgba(255, 120, 60, 0.35)';
  ctx.setLineDash([10, 12]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, star.radiation, tNow * 0.05, tNow * 0.05 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = FONT_SMALL;
  ctx.fillStyle = 'rgba(255, 170, 110, 0.85)';
  ctx.textAlign = 'center';
  ctx.fillText('RADIATION SHELL', sx, sy - star.radiation - 10);
  // Corona and body.
  const pulse = 1 + Math.sin(tNow * 2.1) * 0.03;
  const corona = ctx.createRadialGradient(sx, sy, star.radius * 0.4, sx, sy, star.radius * 2.6 * pulse);
  corona.addColorStop(0, 'rgba(255, 214, 130, 0.85)');
  corona.addColorStop(0.35, 'rgba(255, 150, 60, 0.35)');
  corona.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(sx, sy, star.radius * 2.6 * pulse, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(sx - 18, sy - 18, 6, sx, sy, star.radius);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.6, '#ffc44d');
  body.addColorStop(1, '#f07f2e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, star.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff7dd';
  ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('AETHER PRIME', sx, sy + star.radius + 22);
  ctx.textAlign = 'left';
}

function drawPlanet(ctx, state, planet, toX, toY, tNow) {
  const sx = toX(planet.x);
  const sy = toY(planet.y);
  if (sx < -planet.radius - 90 || sy < -planet.radius - 90 || sx > VIEW_WIDTH + planet.radius + 90 || sy > VIEW_HEIGHT + planet.radius + 90) return;
  const isTarget = state.scanTarget === planet;

  if (isTarget) {
    ctx.strokeStyle = 'rgba(140, 230, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, scanRangeOf(planet), 0, Math.PI * 2);
    ctx.stroke();
  }
  if (planet.rings) {
    ctx.strokeStyle = planet.surveyed ? 'rgba(143, 227, 174, 0.55)' : 'rgba(230, 220, 190, 0.4)';
    ctx.lineWidth = planet.radius * 0.16;
    ctx.beginPath();
    ctx.ellipse(sx, sy, planet.radius * 1.65, planet.radius * 0.42, -0.32, 0, Math.PI * 2);
    ctx.stroke();
  }
  const body = ctx.createRadialGradient(
    sx - planet.radius * 0.4, sy - planet.radius * 0.45, planet.radius * 0.15,
    sx, sy, planet.radius,
  );
  body.addColorStop(0, planet.glow);
  body.addColorStop(0.45, planet.base);
  body.addColorStop(1, planet.shade);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, planet.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands and spots, turning slowly with the planet's spin.
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, planet.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#000';
  for (let i = 0; i < 3; i++) {
    const bx = sx + Math.cos(planet.spin + i * 2.2) * planet.radius * 0.45;
    const by = sy + Math.sin(planet.spin * 1.3 + i * 1.7) * planet.radius * 0.4;
    ctx.beginPath();
    ctx.arc(bx, by, planet.radius * (0.22 + i * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#fff';
  ctx.fillRect(sx - planet.radius, sy - planet.radius * 0.55, planet.radius * 2, planet.radius * 0.16);
  ctx.restore();
  ctx.globalAlpha = 1;

  // Orbiting belt rocks on some worlds.
  for (let i = 0; i < planet.beltCount; i++) {
    const a = planet.spin * 2 + (i / planet.beltCount) * Math.PI * 2;
    const rr = planet.radius + 22 + (i % 3) * 7;
    ctx.fillStyle = 'rgba(190, 180, 160, 0.8)';
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr * 0.9, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  if (planet.surveyed) {
    ctx.strokeStyle = '#8fe3ae';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(sx, sy, planet.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
  } else if (planet.scanProgress > 0) {
    ctx.strokeStyle = '#8ce6ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy, planet.radius + 7, -Math.PI / 2, -Math.PI / 2 + planet.scanProgress * Math.PI * 2);
    ctx.stroke();
  }

  ctx.font = '700 13.5px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = planet.surveyed ? '#8fe3ae' : '#f2e9d8';
  const label = planet.surveyed ? `${planet.name} ✓` : planet.name;
  ctx.fillText(label, sx, sy - planet.radius - 14);
  ctx.font = FONT_SMALL;
  ctx.fillStyle = 'rgba(210, 222, 240, 0.85)';
  ctx.fillText(planet.surveyed ? `${planet.kind} — surveyed` : planet.kind, sx, sy + planet.radius + 20);
  ctx.textAlign = 'left';
}

function drawPod(ctx, pod, toX, toY, tNow) {
  const sx = toX(pod.x);
  const sy = toY(pod.y) + Math.sin(tNow * 2 + pod.bob) * 3;
  if (sx < -30 || sy < -30 || sx > VIEW_WIDTH + 30 || sy > VIEW_HEIGHT + 30) return;
  ctx.fillStyle = 'rgba(255, 217, 77, 0.16)';
  ctx.beginPath();
  ctx.arc(sx, sy, 17 + Math.sin(tNow * 3 + pod.bob) * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8a91c';
  ctx.strokeStyle = '#ffe89a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(sx - 6, sy - 9, 12, 18, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5c3d05';
  ctx.fillRect(sx - 6, sy - 3, 12, 2.4);
  ctx.fillRect(sx - 6, sy + 2, 12, 2.4);
}

function drawKit(ctx, kit, toX, toY, tNow) {
  const sx = toX(kit.x);
  const sy = toY(kit.y) + Math.sin(tNow * 2 + kit.bob) * 3;
  if (sx < -30 || sy < -30 || sx > VIEW_WIDTH + 30 || sy > VIEW_HEIGHT + 30) return;
  ctx.fillStyle = 'rgba(143, 227, 174, 0.15)';
  ctx.beginPath();
  ctx.arc(sx, sy, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eef4ee';
  ctx.strokeStyle = '#8fe3ae';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(sx - 9, sy - 7, 18, 14, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#c22f2f';
  ctx.fillRect(sx - 2, sy - 5, 4, 10);
  ctx.fillRect(sx - 5, sy - 2, 10, 4);
}

function drawAsteroid(ctx, rock, toX, toY) {
  const sx = toX(rock.x);
  const sy = toY(rock.y);
  if (sx < -40 || sy < -40 || sx > VIEW_WIDTH + 40 || sy > VIEW_HEIGHT + 40) return;
  ctx.fillStyle = '#7d7264';
  ctx.strokeStyle = '#a89a83';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < rock.jag.length; i++) {
    const a = rock.spin + (i / rock.jag.length) * Math.PI * 2;
    const r = rock.radius * rock.jag[i];
    const px = sx + Math.cos(a) * r;
    const py = sy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawShip(ctx, state, toX, toY, tNow) {
  const ship = state.ship;
  const sx = toX(ship.x);
  const sy = toY(ship.y);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting > 0) {
    const flame = (14 + Math.random() * 9) * ship.thrusting;
    const g = ctx.createLinearGradient(-10, 0, -10 - flame, 0);
    g.addColorStop(0, 'rgba(255, 220, 150, 0.95)');
    g.addColorStop(0.4, 'rgba(255, 140, 60, 0.75)');
    g.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-9, -4.5);
    ctx.lineTo(-10 - flame, 0);
    ctx.lineTo(-9, 4.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#dfe7f2';
  ctx.strokeStyle = '#7fa6cc';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.lineTo(-9, -9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-9, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#57b6ff';
  ctx.beginPath();
  ctx.arc(4, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (state.hitCooldown > 0.25) {
    ctx.strokeStyle = `rgba(140, 230, 255, ${0.35 + 0.3 * Math.sin(tNow * 26)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sx, sy, 19, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawParticles(ctx, state, toX, toY) {
  for (const p of state.particles) {
    const frac = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = frac;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(toX(p.x), toY(p.y), p.size * frac + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, state, tNow) {
  bar(ctx, 18, 30, 210, 13, state.fuel / FUEL_MAX, state.fuel < 25 ? '#ff7a5c' : '#ffd94d',
    'FUEL', `${Math.round(state.fuel)} / ${FUEL_MAX}`);
  bar(ctx, 18, 74, 210, 13, state.hull / HULL_MAX, state.hull < 30 ? '#ff7a5c' : '#8fe3ae',
    'HULL', `${Math.round(state.hull)} / ${HULL_MAX}`);

  ctx.textAlign = 'center';
  ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#f2e9d8';
  ctx.fillText(`SURVEYED ${state.surveyedCount} / ${PLANET_COUNT}`, VIEW_WIDTH / 2, 34);
  ctx.font = FONT_SMALL;
  ctx.fillStyle = 'rgba(210,222,240,0.8)';
  ctx.fillText('Survey every world in the sector', VIEW_WIDTH / 2, 52);

  ctx.textAlign = 'right';
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#8ce6ff';
  ctx.fillText(`DATA ${state.data}`, VIEW_WIDTH - 18, 30);
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(`CREDITS ${state.credits}`, VIEW_WIDTH - 18, 52);
  ctx.fillStyle = '#f2e9d8';
  ctx.fillText(`SCORE ${liveScore(state)}`, VIEW_WIDTH - 18, 74);
  ctx.font = FONT_SMALL;
  ctx.fillStyle = 'rgba(210,222,240,0.8)';
  const mm = Math.floor(state.time / 60);
  const ss = Math.floor(state.time % 60).toString().padStart(2, '0');
  ctx.fillText(`T+ ${mm}:${ss}`, VIEW_WIDTH - 18, 92);
  ctx.textAlign = 'left';

  // Context prompt / warnings, bottom centre.
  ctx.textAlign = 'center';
  let prompt = '';
  let promptColor = '#8ce6ff';
  if (state.scanTarget) {
    const p = state.scanTarget;
    prompt = p.scanProgress > 0
      ? `SURVEYING ${p.name.toUpperCase()} — ${Math.round(p.scanProgress * 100)}%`
      : `Hold  E  to survey ${p.name}`;
  } else if (state.fuel <= 0.5 && state.strandedTimer > 0) {
    prompt = `OUT OF FUEL — ADRIFT IN ${Math.max(0, 4 - state.strandedTimer).toFixed(0)}…`;
    promptColor = '#ff7a5c';
  } else if (state.fuel < 22) {
    prompt = 'LOW FUEL — find a yellow fuel pod';
    promptColor = '#ffd94d';
  } else if (state.hull < 28) {
    prompt = 'HULL CRITICAL — find a repair kit';
    promptColor = '#ff7a5c';
  }
  if (prompt) {
    ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(8, 14, 26, 0.7)';
    const w = ctx.measureText(prompt).width + 30;
    ctx.fillRect(VIEW_WIDTH / 2 - w / 2, VIEW_HEIGHT - 58, w, 30);
    ctx.fillStyle = promptColor;
    if (promptColor !== '#ff7a5c' || Math.sin(tNow * 6) > -0.4) {
      ctx.fillText(prompt, VIEW_WIDTH / 2, VIEW_HEIGHT - 38);
    }
    if (state.scanTarget && state.scanTarget.scanProgress > 0) {
      ctx.fillStyle = '#8ce6ff';
      ctx.fillRect(VIEW_WIDTH / 2 - 110, VIEW_HEIGHT - 24, 220 * state.scanTarget.scanProgress, 4);
    }
  }
  ctx.font = FONT_SMALL;
  ctx.fillStyle = 'rgba(200, 214, 235, 0.65)';
  ctx.fillText('W / ↑ thrust · mouse steers · SHIFT boost · S brake · E survey · P pause · M sound', VIEW_WIDTH / 2, VIEW_HEIGHT - 8);
  ctx.textAlign = 'left';
}

function drawLogPanel(ctx, state) {
  const x = 946;
  const y = 108;
  const w = 318;
  const h = 348;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.78)';
  ctx.strokeStyle = 'rgba(140, 200, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.font = '700 12.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#8ce6ff';
  ctx.fillText('◈ SURVEY LOG', x + 12, y + 22);
  ctx.font = FONT_SMALL;
  let cy = y + 44;
  const colors = { find: '#e8f1ff', info: '#a9c6e8', bad: '#ff9d85', win: '#8fe3ae' };
  for (const entry of state.log) {
    if (cy > y + h - 14) break;
    ctx.fillStyle = colors[entry.kind] || '#e8f1ff';
    const lines = wrapText(ctx, entry.text, w - 24).slice(0, 3);
    for (const line of lines) {
      if (cy > y + h - 14) break;
      ctx.fillText(line, x + 12, cy);
      cy += 15;
    }
    cy += 5;
  }
}

function drawMinimap(ctx, state) {
  const w = 196;
  const h = 140;
  const x = VIEW_WIDTH - w - 14;
  const y = VIEW_HEIGHT - h - 26;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.78)';
  ctx.strokeStyle = 'rgba(140, 200, 255, 0.25)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  const mx = (wx) => x + (wx / WORLD_WIDTH) * w;
  const my = (wy) => y + (wy / WORLD_HEIGHT) * h;
  ctx.strokeStyle = 'rgba(255, 120, 60, 0.4)';
  ctx.beginPath();
  ctx.arc(mx(state.world.star.x), my(state.world.star.y), (state.world.star.radiation / WORLD_WIDTH) * w, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffc44d';
  ctx.beginPath();
  ctx.arc(mx(state.world.star.x), my(state.world.star.y), 4, 0, Math.PI * 2);
  ctx.fill();
  for (const pod of state.world.pods) {
    if (pod.taken) continue;
    ctx.fillStyle = 'rgba(255, 217, 77, 0.75)';
    ctx.fillRect(mx(pod.x) - 1, my(pod.y) - 1, 2, 2);
  }
  for (const planet of state.world.planets) {
    ctx.fillStyle = planet.surveyed ? '#8fe3ae' : '#ffb37e';
    ctx.beginPath();
    ctx.arc(mx(planet.x), my(planet.y), planet.surveyed ? 3 : 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(mx(state.ship.x), my(state.ship.y), 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(
    x + (state.camX / WORLD_WIDTH) * w, y + (state.camY / WORLD_HEIGHT) * h,
    (VIEW_WIDTH / WORLD_WIDTH) * w, (VIEW_HEIGHT / WORLD_HEIGHT) * h,
  );
  ctx.font = FONT_SMALL;
  ctx.fillStyle = 'rgba(210,222,240,0.8)';
  ctx.fillText('SECTOR MAP', x + 8, y + 14);
}

function drawPointers(ctx, state) {
  const ship = state.ship;
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  for (const planet of state.world.planets) {
    if (planet.surveyed) continue;
    const sx = planet.x - state.camX;
    const sy = planet.y - state.camY;
    if (sx > -20 && sx < VIEW_WIDTH + 20 && sy > -20 && sy < VIEW_HEIGHT + 20) continue;
    const cx = VIEW_WIDTH / 2;
    const cy = VIEW_HEIGHT / 2;
    const angle = Math.atan2(sy - cy, sx - cx);
    const px = Math.max(26, Math.min(VIEW_WIDTH - 26, sx));
    const py = Math.max(106, Math.min(VIEW_HEIGHT - 46, sy));
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(255, 179, 126, 0.9)';
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const dist = Math.round(Math.hypot(planet.x - ship.x, planet.y - ship.y));
    ctx.fillStyle = 'rgba(255, 217, 190, 0.85)';
    ctx.textAlign = 'center';
    ctx.fillText(`${dist}`, px, py + 20);
    ctx.textAlign = 'left';
  }
}

function drawTitleScreen(ctx, state, tNow) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8ce6ff';
  ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('D E E P - S P A C E   S U R V E Y   C H A R T E R', VIEW_WIDTH / 2, 168);
  ctx.fillStyle = '#f5efe0';
  ctx.font = FONT_TITLE;
  ctx.fillText('STARFALL SURVEY', VIEW_WIDTH / 2, 238);
  ctx.font = '500 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#c9d8ee';
  ctx.fillText('Pilot the Kestrel-9 across an uncharted sector. Survey all 9 worlds,', VIEW_WIDTH / 2, 292);
  ctx.fillText('keep her fuelled, keep her hull whole, and bring the data home.', VIEW_WIDTH / 2, 318);

  ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#a9c6e8';
  const lines = [
    'MOUSE — steer the ship        W / ↑ or CLICK — thrust',
    'SHIFT — boost (burns fuel)    S / ↓ — brake',
    'E — hold to survey a planet in range',
    'Yellow pods are fuel · white kits repair the hull',
    'Asteroids bite. The star Aether Prime cooks. Plan your route.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_WIDTH / 2, 392 + i * 27));

  if (Math.sin(tNow * 3.2) > -0.55) {
    ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffd94d';
    ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW_WIDTH / 2, 592);
  }
  ctx.font = FONT_SMALL;
  ctx.fillStyle = 'rgba(200,214,235,0.6)';
  ctx.fillText('An original game of exploration, drawn and sounded entirely in code.', VIEW_WIDTH / 2, 640);
  ctx.textAlign = 'left';
}

function drawEndScreen(ctx, state, won) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.68)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.font = '800 46px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = won ? '#8fe3ae' : '#ff9d85';
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'THE KESTREL-9 IS LOST', VIEW_WIDTH / 2, 208);
  ctx.font = '500 16.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#c9d8ee';
  const story = won
    ? 'Every world in the sector is charted. The charter pays out, and the log sails home.'
    : state.loseReason === 'destroyed'
      ? 'Her hull gave way among the rocks. The survey beacon will tell the story.'
      : 'Fuel gone, drifting silent. The beacon will tell the story.';
  ctx.fillText(story, VIEW_WIDTH / 2, 246);

  ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#f2e9d8';
  const rows = [
    `Worlds surveyed .......... ${state.surveyedCount} / ${PLANET_COUNT}`,
    `Data cores ............... ${state.data}`,
    `Salvage credits .......... ${state.credits}`,
  ];
  if (won) {
    rows.push(`Time bonus ............... ${state.timeBonus}`);
    rows.push(`Fuel & hull bonus ........ ${Math.round(state.fuel) * 4 + Math.round(state.hull) * 4}`);
  }
  rows.forEach((row, i) => ctx.fillText(row, VIEW_WIDTH / 2, 308 + i * 28));
  ctx.font = '800 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(`FINAL SCORE  ${state.finalScore}`, VIEW_WIDTH / 2, 308 + rows.length * 28 + 22);

  ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#8ce6ff';
  ctx.fillText('— WHAT THE LOG REMEMBERS —', VIEW_WIDTH / 2, 520);
  ctx.font = FONT_SMALL;
  ctx.fillStyle = '#c9d8ee';
  const finds = state.log.filter((e) => e.kind === 'find').slice(0, 4);
  finds.forEach((entry, i) => {
    const lines = wrapText(ctx, `${entry.text}`, 760).slice(0, 1);
    ctx.fillText(lines[0] || '', VIEW_WIDTH / 2, 546 + i * 19);
  });
  ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('PRESS R TO SURVEY A NEW SECTOR', VIEW_WIDTH / 2, 668);
  ctx.textAlign = 'left';
}
