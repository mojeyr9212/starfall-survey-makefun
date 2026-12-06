// STARFALL SURVEY — the simulation.
// Owns the game state and advances it one frame at a time: ship physics,
// fuel and hull, planet scanning, asteroid impacts, radiation, pickups,
// particles, the discovery log and the win/lose calls. Drawing lives in
// render.js; this file never touches the canvas.

import {
  ASTEROID_HIT_COOLDOWN, FUEL_BOOST_DRAIN, FUEL_MAX, FUEL_POD_AMOUNT,
  FUEL_THRUST_DRAIN, HULL_MAX, PLANET_COUNT, REPAIR_KIT_AMOUNT,
  SCAN_RANGE_BONUS, SCORE_PER_DATA, SCORE_PER_SURVEY, SHIP_BOOST_THRUST,
  SHIP_DRAG, SHIP_MAX_SPEED, SHIP_RADIUS, SHIP_THRUST, SHIP_TURN_RATE,
  STRANDED_SECONDS, VIEW_HEIGHT, VIEW_WIDTH, WIN_TIME_BONUS_PER_SECOND,
  WIN_TIME_BONUS_WINDOW, WORLD_HEIGHT, WORLD_WIDTH,
} from './config.js';
import { generateWorld } from './world.js';

export function createGame(seed) {
  const world = generateWorld(seed);
  const state = {
    mode: 'title', // title | playing | won | lost
    world,
    ship: {
      x: world.start.x, y: world.start.y,
      vx: 0, vy: 0, angle: -Math.PI / 4, thrusting: 0,
    },
    camX: 0, camY: 0,
    fuel: FUEL_MAX,
    hull: HULL_MAX,
    data: 0,
    credits: 0,
    surveyedCount: 0,
    time: 0,
    scanTarget: null,
    scanPingStep: 0,
    particles: [],
    log: [],
    shake: 0,
    hitCooldown: 0,
    strandedTimer: 0,
    radiationWarned: 0,
    loseReason: '',
    finalScore: 0,
    timeBonus: 0,
  };
  addLog(state, 'Survey ship Kestrel-9 enters the sector.', 'info');
  addLog(state, `${PLANET_COUNT} worlds await survey. Fuel and hull at full.`, 'info');
  updateCamera(state, 1);
  return state;
}

export function addLog(state, text, kind = 'find') {
  state.log.unshift({ t: state.time, text, kind });
  if (state.log.length > 40) state.log.pop();
}

export function liveScore(state) {
  return state.data * SCORE_PER_DATA + state.credits + state.surveyedCount * SCORE_PER_SURVEY;
}

export function scanRangeOf(planet) {
  return planet.radius + SCAN_RANGE_BONUS;
}

function shortestAngle(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function burst(state, x, y, color, count, speed, life = 0.7, size = 2.4) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    state.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: life * (0.5 + Math.random() * 0.8), maxLife: life,
      color, size: size * (0.6 + Math.random() * 0.8),
    });
  }
}

function updateCamera(state, dt) {
  const ship = state.ship;
  const targetX = ship.x - VIEW_WIDTH / 2;
  const targetY = ship.y - VIEW_HEIGHT / 2;
  const blend = Math.min(1, dt * 6);
  state.camX += (targetX - state.camX) * blend;
  state.camY += (targetY - state.camY) * blend;
  state.camX = Math.max(0, Math.min(WORLD_WIDTH - VIEW_WIDTH, state.camX));
  state.camY = Math.max(0, Math.min(WORLD_HEIGHT - VIEW_HEIGHT, state.camY));
}

function nearestScannable(state) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of state.world.planets) {
    if (planet.surveyed) continue;
    const d = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y) - planet.radius;
    if (d < SCAN_RANGE_BONUS && d < bestDist) {
      best = planet;
      bestDist = d;
    }
  }
  return best;
}

export function snapCamera(state) {
  state.camX = Math.max(0, Math.min(WORLD_WIDTH - VIEW_WIDTH, state.ship.x - VIEW_WIDTH / 2));
  state.camY = Math.max(0, Math.min(WORLD_HEIGHT - VIEW_HEIGHT, state.ship.y - VIEW_HEIGHT / 2));
}

export function finishGame(state, audio, won, reason) {
  state.mode = won ? 'won' : 'lost';
  state.loseReason = reason;
  state.timeBonus = won ? Math.max(0, WIN_TIME_BONUS_WINDOW - Math.floor(state.time)) * WIN_TIME_BONUS_PER_SECOND : 0;
  state.finalScore = liveScore(state)
    + (won ? state.timeBonus + Math.round(state.fuel) * 4 + Math.round(state.hull) * 4 : 0);
  if (won) {
    addLog(state, 'Sector survey complete. The Kestrel-9 turns for home.', 'win');
    audio.win();
  } else {
    addLog(state, reason === 'destroyed' ? 'Hull breach. The Kestrel-9 is lost.' : 'Out of fuel and adrift. The beacon fades.', 'bad');
    burst(state, state.ship.x, state.ship.y, '#ffb37e', 46, 190, 1.1, 3);
    audio.lose();
  }
  audio.setEngine(0);
}

export function updateGame(state, input, audio, dt) {
  const ship = state.ship;
  state.time += state.mode === 'playing' ? dt : 0;
  for (const planet of state.world.planets) planet.spin += dt * 0.05;
  updateParticles(state, dt);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);

  if (state.mode === 'title') {
    if (input.justPressed('Enter', 'Space') || input.clicked) {
      audio.unlock();
      state.mode = 'playing';
    }
    input.endFrame();
    return;
  }
  if (state.mode === 'won' || state.mode === 'lost') {
    audio.setEngine(0);
    if (input.justPressed('KeyR', 'Enter')) {
      const fresh = createGame((Math.random() * 1e9) | 0);
      fresh.mode = 'playing';
      Object.assign(state, fresh);
    }
    input.endFrame();
    return;
  }

  // --- steering: the nose follows the mouse, or A/D and the arrow keys ---
  const mouseWorldX = state.camX + input.mouseX;
  const mouseWorldY = state.camY + input.mouseY;
  let desired = ship.angle;
  if (input.mouseX !== 0 || input.mouseY !== 0) {
    desired = Math.atan2(mouseWorldY - ship.y, mouseWorldX - ship.x);
  }
  if (input.held('KeyA', 'ArrowLeft')) desired = ship.angle - 0.9;
  if (input.held('KeyD', 'ArrowRight')) desired = ship.angle + 0.9;
  const turn = shortestAngle(ship.angle, desired);
  const maxTurn = SHIP_TURN_RATE * dt;
  ship.angle += Math.max(-maxTurn, Math.min(maxTurn, turn));

  // --- thrust and fuel ---
  const boosting = input.held('ShiftLeft', 'ShiftRight');
  const wantsThrust = input.held('KeyW', 'ArrowUp') || input.mouseDown;
  ship.thrusting = 0;
  if (wantsThrust && state.fuel > 0) {
    const accel = boosting ? SHIP_BOOST_THRUST : SHIP_THRUST;
    ship.vx += Math.cos(ship.angle) * accel * dt;
    ship.vy += Math.sin(ship.angle) * accel * dt;
    state.fuel = Math.max(0, state.fuel - (boosting ? FUEL_BOOST_DRAIN : FUEL_THRUST_DRAIN) * dt);
    ship.thrusting = boosting ? 1.6 : 1;
    if (Math.random() < 0.75) {
      state.particles.push({
        x: ship.x - Math.cos(ship.angle) * SHIP_RADIUS,
        y: ship.y - Math.sin(ship.angle) * SHIP_RADIUS,
        vx: -Math.cos(ship.angle) * 90 + ship.vx * 0.4 + (Math.random() - 0.5) * 24,
        vy: -Math.sin(ship.angle) * 90 + ship.vy * 0.4 + (Math.random() - 0.5) * 24,
        life: 0.34, maxLife: 0.34, color: boosting ? '#8fc6f5' : '#ffb37e', size: 2.2,
      });
    }
  }
  if (input.held('KeyS', 'ArrowDown')) {
    const brake = Math.max(0, 1 - 2.6 * dt);
    ship.vx *= brake;
    ship.vy *= brake;
  }
  audio.setEngine(ship.thrusting > 0 ? (boosting ? 1 : 0.55) : 0);

  // --- integrate, drag, bounds ---
  const drag = Math.exp(-SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < SHIP_RADIUS) { ship.x = SHIP_RADIUS; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.y < SHIP_RADIUS) { ship.y = SHIP_RADIUS; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.x > WORLD_WIDTH - SHIP_RADIUS) { ship.x = WORLD_WIDTH - SHIP_RADIUS; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y > WORLD_HEIGHT - SHIP_RADIUS) { ship.y = WORLD_HEIGHT - SHIP_RADIUS; ship.vy = -Math.abs(ship.vy) * 0.5; }
  updateCamera(state, dt);

  // --- asteroids drift and spin ---
  for (const rock of state.world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.spin += rock.spinRate * dt;
    if (rock.x < 30 || rock.x > WORLD_WIDTH - 30) rock.vx *= -1;
    if (rock.y < 30 || rock.y > WORLD_HEIGHT - 30) rock.vy *= -1;
  }

  // --- collisions with asteroids ---
  state.hitCooldown = Math.max(0, state.hitCooldown - dt);
  if (state.hitCooldown <= 0) {
    for (const rock of state.world.asteroids) {
      const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (d < rock.radius + SHIP_RADIUS) {
        const impact = Math.hypot(ship.vx - rock.vx, ship.vy - rock.vy);
        const damage = Math.min(26, 4 + impact * 0.055);
        state.hull -= damage;
        state.shake = 9;
        state.hitCooldown = ASTEROID_HIT_COOLDOWN;
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.vx = nx * Math.max(120, impact * 0.6);
        ship.vy = ny * Math.max(120, impact * 0.6);
        burst(state, ship.x, ship.y, '#d8cdb4', 16, 130, 0.6, 2.6);
        addLog(state, `Asteroid impact — hull −${damage.toFixed(0)}.`, 'bad');
        audio.hit();
        break;
      }
    }
  }

  // --- radiation near the star ---
  const starDist = Math.hypot(state.world.star.x - ship.x, state.world.star.y - ship.y);
  if (starDist < state.world.star.radiation) {
    const closeness = 1 - starDist / state.world.star.radiation;
    state.hull -= (2 + closeness * 9) * dt;
    state.radiationWarned -= dt;
    if (state.radiationWarned <= 0) {
      addLog(state, 'Radiation shell of Aether Prime — hull is cooking. Pull away.', 'bad');
      audio.alarm();
      state.radiationWarned = 6;
    }
  }

  // --- pickups ---
  for (const pod of state.world.pods) {
    if (pod.taken) continue;
    if (Math.hypot(pod.x - ship.x, pod.y - ship.y) < 30) {
      pod.taken = true;
      const before = state.fuel;
      state.fuel = Math.min(FUEL_MAX, state.fuel + FUEL_POD_AMOUNT);
      addLog(state, `Fuel pod recovered (+${(state.fuel - before).toFixed(0)} fuel).`, 'info');
      burst(state, pod.x, pod.y, '#ffd94d', 12, 80, 0.5, 2.2);
      audio.pickup();
    }
  }
  for (const kit of state.world.kits) {
    if (kit.taken) continue;
    if (Math.hypot(kit.x - ship.x, kit.y - ship.y) < 30) {
      kit.taken = true;
      const before = state.hull;
      state.hull = Math.min(HULL_MAX, state.hull + REPAIR_KIT_AMOUNT);
      addLog(state, `Repair kit fitted (+${(state.hull - before).toFixed(0)} hull).`, 'info');
      burst(state, kit.x, kit.y, '#8fe3ae', 12, 80, 0.5, 2.2);
      audio.pickup();
    }
  }

  // --- scanning ---
  const target = nearestScannable(state);
  state.scanTarget = target;
  if (target) {
    if (input.held('KeyE', 'Space')) {
      const before = Math.floor(target.scanProgress * 4);
      target.scanProgress = Math.min(1, target.scanProgress + dt / target.surveyTime);
      const after = Math.floor(target.scanProgress * 4);
      if (after > before) {
        state.scanPingStep++;
        audio.scanPing(state.scanPingStep % 5);
        burst(state, target.x, target.y, target.glow, 5, 60, 0.5, 2);
      }
      if (target.scanProgress >= 1 && !target.surveyed) {
        target.surveyed = true;
        state.surveyedCount++;
        state.data += target.dataValue;
        state.credits += target.creditValue;
        addLog(state, `${target.name} (${target.kind}) surveyed: +${target.dataValue} data, +${target.creditValue} cr. ${target.find}`, 'find');
        burst(state, target.x, target.y, target.glow, 30, 120, 0.9, 2.6);
        audio.surveyed();
      }
    } else if (target.scanProgress > 0) {
      target.scanProgress = Math.max(0, target.scanProgress - dt * 0.5);
    }
  }

  // --- endings ---
  if (state.hull <= 0) {
    state.hull = 0;
    finishGame(state, audio, false, 'destroyed');
  } else if (state.surveyedCount >= PLANET_COUNT) {
    finishGame(state, audio, true, '');
  } else if (state.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 10) {
    state.strandedTimer += dt;
    if (state.strandedTimer > STRANDED_SECONDS) finishGame(state, audio, false, 'adrift');
  } else {
    state.strandedTimer = Math.max(0, state.strandedTimer - dt);
  }

  input.endFrame();
}

function updateParticles(state, dt) {
  const kept = [];
  for (const p of state.particles) {
    p.life -= dt;
    if (p.life <= 0) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    kept.push(p);
  }
  state.particles = kept;
}
