// STARFALL SURVEY — deterministic randomness.
// A mulberry32 generator: the same seed always builds the same sector, which
// is what makes the screenshot scenes (and any re-run of a survey) identical.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, min, max) {
  return min + rng() * (max - min);
}

export function rangeInt(rng, min, max) {
  return Math.floor(range(rng, min, max + 1));
}

export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

export function chance(rng, probability) {
  return rng() < probability;
}

// Planet naming: two halves joined, so a sector's worlds sound surveyed
// rather than numbered — "Kessa Prime", "Vorath Minor" and so on.
const NAME_FIRST = [
  'Kessa', 'Vorath', 'Ilyra', 'Thren', 'Osmo', 'Belka', 'Ruven', 'Ashar',
  'Nymia', 'Corvath', 'Selune', 'Draxis', 'Yonder', 'Halcy', 'Mireth', 'Ostara',
];
const NAME_SECOND = [
  'Prime', 'Minor', 'Major', 'Reach', 'Verge', 'Crown', 'Deep', 'Gate',
  'Haven', 'Drift', 'Spire', 'Shore',
];

export function planetName(rng, used) {
  for (let tries = 0; tries < 60; tries++) {
    const name = `${pick(rng, NAME_FIRST)} ${pick(rng, NAME_SECOND)}`;
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
  }
  const fallback = `Survey-${used.size + 1}`;
  used.add(fallback);
  return fallback;
}
