// STARFALL SURVEY — sector generation.
// Builds one whole sector from a seed: the central star and its radiation
// shell, the planets worth surveying (each with a type, a yield and a line
// for the discovery log), drifting fuel pods and repair kits, an asteroid
// field, and the background starfield the camera moves over.

import {
  ASTEROID_COUNT, FUEL_POD_COUNT, PLANET_COUNT, RADIATION_RADIUS,
  REPAIR_KIT_COUNT, STAR_COUNT, WORLD_HEIGHT, WORLD_WIDTH,
} from './config.js';
import { chance, mulberry32, planetName, range, rangeInt } from './random.js';

export const PLANET_TYPES = [
  {
    kind: 'Verdant', base: '#3fae6a', shade: '#1d5c38', glow: '#8fe3ae',
    data: [3, 5], credits: [20, 60],
    finds: [
      'Canopy continents under a breathable sky. Samples logged.',
      'River deltas glitter with microbial mats. Rich survey.',
      'A forest that hums at 40 Hz. The log keeps the recording.',
    ],
  },
  {
    kind: 'Oceanic', base: '#2f7fd0', shade: '#174a80', glow: '#8fc6f5',
    data: [3, 5], credits: [10, 40],
    finds: [
      'One world-ocean, storms the size of continents.',
      'Thermal vents below: something down there is warm and moving.',
      'Ice shelves calve bergs that sing as they crack.',
    ],
  },
  {
    kind: 'Barren', base: '#9a8d7a', shade: '#5b5344', glow: '#d8cdb4',
    data: [2, 4], credits: [30, 80],
    finds: [
      'Dry seas and honest rock. Ore veins read strong.',
      'Ancient riverbeds, long empty. Core samples archived.',
      'Dust, craters, and a vein of pure copper at the pole.',
    ],
  },
  {
    kind: 'Volcanic', base: '#c8542e', shade: '#6e2413', glow: '#ffb37e',
    data: [3, 6], credits: [40, 90],
    finds: [
      'Lava lakes under a sulphur sky. Hull thermometer approves, barely.',
      'Obsidian fields still cooling. Geothermal yield is enormous.',
      'A caldera the size of a sea, breathing slow and hot.',
    ],
  },
  {
    kind: 'Frozen', base: '#bcd9e8', shade: '#6d93a8', glow: '#ffffff',
    data: [2, 4], credits: [15, 45],
    finds: [
      'A locked ocean under two kilometres of ice.',
      'Aurora over endless white. The ice remembers old impacts.',
      'Frozen methane dunes, sharp as glass.',
    ],
  },
  {
    kind: 'Gas Giant', base: '#c9a35f', shade: '#7d5f2e', glow: '#f2ddab',
    data: [4, 6], credits: [25, 55],
    finds: [
      'Banded storms older than the survey charter itself.',
      'A shepherd moon keeps the rings in perfect order.',
      'Helium-3 skims clean off the upper cloud deck.',
    ],
  },
  {
    kind: 'Crystal', base: '#8f7fd6', shade: '#4a3a8f', glow: '#cfc2ff',
    data: [4, 7], credits: [50, 110],
    finds: [
      'Crystal spires that resonate with the scanner. Extraordinary data.',
      'The whole crust rings like a bell when the wind crosses it.',
      'Lattice caves, perfectly regular. Nature, apparently. Logged twice.',
    ],
  },
  {
    kind: 'Desert', base: '#d9a45b', shade: '#8a5f27', glow: '#ffd9a0',
    data: [2, 4], credits: [20, 50],
    finds: [
      'Dunes a hundred metres tall, marching with the wind.',
      'A buried river delta, fossil-rich. Samples secured.',
      'Glass plains where an old impact melted the sand.',
    ],
  },
  {
    kind: 'Jungle', base: '#2e8f57', shade: '#14532d', glow: '#7fe0a8',
    data: [3, 5], credits: [15, 45],
    finds: [
      'Bioluminescent canopy, visible from orbit at night.',
      'Rain that has not stopped in the whole telemetry record.',
      'Something large moved through the canopy below. Logged, not chased.',
    ],
  },
];

function farFromAll(x, y, placed, minDist) {
  for (const p of placed) {
    const dx = p.x - x;
    const dy = p.y - y;
    if (dx * dx + dy * dy < minDist * minDist) return false;
  }
  return true;
}

export function generateWorld(seed) {
  const rng = mulberry32(seed);
  const star = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2, radius: 74, radiation: RADIATION_RADIUS };

  const usedNames = new Set();
  const planets = [];
  const types = [...PLANET_TYPES];
  // Shuffle the types so every sector surveys a different mix of worlds.
  for (let i = types.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [types[i], types[j]] = [types[j], types[i]];
  }
  for (let i = 0; i < PLANET_COUNT; i++) {
    const type = types[i % types.length];
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 400; tries++) {
      x = range(rng, 260, WORLD_WIDTH - 260);
      y = range(rng, 260, WORLD_HEIGHT - 260);
      const fromStar = Math.hypot(x - star.x, y - star.y);
      if (fromStar < star.radiation + 260) continue;
      if (!farFromAll(x, y, planets, 560)) continue;
      break;
    }
    const isGiant = type.kind === 'Gas Giant';
    planets.push({
      id: i,
      name: planetName(rng, usedNames),
      kind: type.kind,
      x, y,
      radius: isGiant ? range(rng, 58, 70) : range(rng, 26, 44),
      base: type.base, shade: type.shade, glow: type.glow,
      rings: isGiant || chance(rng, 0.25),
      dataValue: rangeInt(rng, type.data[0], type.data[1]),
      creditValue: rangeInt(rng, type.credits[0], type.credits[1]),
      find: type.finds[Math.floor(rng() * type.finds.length)],
      surveyTime: range(rng, 2.0, 3.4),
      surveyed: false,
      scanProgress: 0,
      spin: range(rng, 0, Math.PI * 2),
      beltCount: chance(rng, 0.45) ? rangeInt(rng, 4, 8) : 0,
    });
  }

  const pods = [];
  for (let i = 0; i < FUEL_POD_COUNT; i++) {
    pods.push({
      x: range(rng, 140, WORLD_WIDTH - 140),
      y: range(rng, 140, WORLD_HEIGHT - 140),
      taken: false, bob: range(rng, 0, Math.PI * 2),
    });
  }
  const kits = [];
  for (let i = 0; i < REPAIR_KIT_COUNT; i++) {
    kits.push({
      x: range(rng, 140, WORLD_WIDTH - 140),
      y: range(rng, 140, WORLD_HEIGHT - 140),
      taken: false, bob: range(rng, 0, Math.PI * 2),
    });
  }

  const asteroids = [];
  for (let i = 0; i < ASTEROID_COUNT; i++) {
    asteroids.push({
      x: range(rng, 60, WORLD_WIDTH - 60),
      y: range(rng, 60, WORLD_HEIGHT - 60),
      vx: range(rng, -14, 14), vy: range(rng, -14, 14),
      radius: range(rng, 8, 26),
      spin: range(rng, 0, Math.PI * 2),
      spinRate: range(rng, -0.7, 0.7),
      jag: Array.from({ length: 9 }, () => range(rng, 0.72, 1.18)),
    });
  }

  const starfield = [];
  for (let i = 0; i < STAR_COUNT; i++) {
    starfield.push({
      x: range(rng, 0, WORLD_WIDTH), y: range(rng, 0, WORLD_HEIGHT),
      r: range(rng, 0.6, 1.9), tw: range(rng, 0, Math.PI * 2),
      depth: range(rng, 0.25, 1),
    });
  }

  // The ship starts at the sector's rim, clear of the star and the planets.
  const start = { x: 240, y: WORLD_HEIGHT - 240 };
  return { seed, star, planets, pods, kits, asteroids, starfield, start };
}
