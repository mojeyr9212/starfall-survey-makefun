// STARFALL SURVEY — tuning constants for the whole game.
// Every number the rest of the code balances against lives here, so the feel
// of the ship, the economy of fuel and the danger of the sector can be tuned
// in one place.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;

export const WORLD_WIDTH = 4200;
export const WORLD_HEIGHT = 3000;

export const PLANET_COUNT = 9;
export const FUEL_POD_COUNT = 16;
export const REPAIR_KIT_COUNT = 5;
export const ASTEROID_COUNT = 110;
export const STAR_COUNT = 340;

export const SHIP_RADIUS = 11;
export const SHIP_THRUST = 150; // px per second^2
export const SHIP_BOOST_THRUST = 300;
export const SHIP_TURN_RATE = 3.4; // radians per second toward the mouse
export const SHIP_DRAG = 0.42; // exponential velocity damping per second
export const SHIP_MAX_SPEED = 430;

export const FUEL_MAX = 100;
export const FUEL_THRUST_DRAIN = 2.1; // per second while thrusting
export const FUEL_BOOST_DRAIN = 5.2;
export const FUEL_POD_AMOUNT = 24;

export const HULL_MAX = 100;
export const REPAIR_KIT_AMOUNT = 26;
export const ASTEROID_HIT_COOLDOWN = 0.8; // seconds of grace after a hit
export const RADIATION_RADIUS = 330; // around the sector's star
export const RADIATION_DPS = 7; // hull per second at the star's edge, worse closer in

export const SCAN_RANGE_BONUS = 95; // scan from planet radius + this
export const STRANDED_SECONDS = 4; // out of fuel and nearly stopped for this long = adrift

export const SCORE_PER_DATA = 120;
export const SCORE_PER_SURVEY = 150;
export const WIN_TIME_BONUS_PER_SECOND = 2;
export const WIN_TIME_BONUS_WINDOW = 900; // seconds
