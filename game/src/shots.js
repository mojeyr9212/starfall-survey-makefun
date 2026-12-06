// STARFALL SURVEY — staged scenes for the entry's screenshots.
// The kit's shots.json names scenes (?shot=start|play|play2|end&seed=N);
// each one puts the real game into a real state — title, mid-survey, a rough
// moment in the asteroid field, and the completed survey — so the pictures
// are renders of the game itself, never mock-ups.

import { FUEL_MAX, HULL_MAX } from './config.js';
import { addLog, finishGame, snapCamera } from './game.js';

function surveyPlanet(state, planet) {
  planet.surveyed = true;
  planet.scanProgress = 1;
  state.surveyedCount++;
  state.data += planet.dataValue;
  state.credits += planet.creditValue;
  addLog(state, `${planet.name} (${planet.kind}) surveyed: +${planet.dataValue} data, +${planet.creditValue} cr. ${planet.find}`, 'find');
}

export function applyShotMode(state, shot, audio) {
  const planets = state.world.planets;
  if (shot === 'start') {
    state.mode = 'title';
    return;
  }
  state.mode = 'playing';

  if (shot === 'play') {
    // Three worlds charted; the ship is mid-scan on the fourth.
    for (let i = 0; i < 3; i++) surveyPlanet(state, planets[i]);
    const target = planets[3];
    state.ship.x = target.x - target.radius - 52;
    state.ship.y = target.y + 26;
    state.ship.angle = 0.2;
    target.scanProgress = 0.55;
    state.fuel = FUEL_MAX - 37;
    state.hull = HULL_MAX - 22;
    state.time = 134;
    addLog(state, 'Fuel pod recovered (+24 fuel).', 'info');
    snapCamera(state);
    return;
  }

  if (shot === 'play2') {
    // Five worlds charted; low on everything, threading the asteroid field
    // toward a fuel pod with the star's radiation shell behind.
    for (let i = 0; i < 5; i++) surveyPlanet(state, planets[i]);
    const giant = planets.reduce((a, b) => (a.radius > b.radius ? a : b));
    state.ship.x = giant.x - giant.radius - 235;
    state.ship.y = giant.y + 150;
    state.ship.angle = -0.4;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.fuel = 31;
    state.hull = 46;
    state.time = 287;
    state.hitCooldown = 0.6;
    addLog(state, 'Asteroid impact — hull −11.', 'bad');
    addLog(state, 'LOW FUEL — find a yellow fuel pod', 'bad');
    snapCamera(state);
    return;
  }

  if (shot === 'end') {
    for (const planet of planets) {
      if (!planet.surveyed) surveyPlanet(state, planet);
    }
    state.fuel = 42;
    state.hull = 68;
    state.time = 512;
    finishGame(state, audio, true, '');
    snapCamera(state);
  }
}
