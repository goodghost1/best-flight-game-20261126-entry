// Tuning constants and the three missions of Merapi Sky Run.
// Everything is arcade-simple on purpose: throttle trades fuel for speed,
// pitch trades speed for altitude, banking turns and bleeds speed.
// One fixed step is 1/60 s; the world is seeded, so the same seed
// always builds the same canyon, rings and weather.
export const STEP = 1 / 60;
export const BEST_KEY = 'merapi-sky-run-best';

// Speed in knots, altitude in feet, course distance in metres.
export const FLIGHT = {
  minSpeed: 55,
  maxSpeed: 265,
  stallSpeed: 70,
  cruiseSpeed: 150,
  climbRate: 260, // ft/s at full power, level
  sinkRate: 320, // ft/s at idle, nose down
  turnRate: 0.55, // lateral units per second at full bank
  bankBleed: 26, // kt/s lost while banked hard
  climbBleed: 34, // kt/s lost while climbing hard
  diveGain: 30, // kt/s gained while diving
  fuelBurnBase: 0.055, // %/s at cruise throttle
  fuelBurnFull: 0.16, // %/s at full throttle
  wallDamage: 34, // damage per wall clip
  ringEdgeDamage: 12, // damage for clipping a ring rim
  stormDamage: 9, // damage per second inside a storm cell too fast
  hardLandingSpeed: 175, // kt: faster than this on touchdown is a crash
  softLandingSpeed: 145, // kt: at or below this is a clean landing
};

// Canvas the game draws into (screenshots are taken at 1280 x 800).
export const VIEW = { width: 1280, height: 800 };

// The canyon: half-width in lateral units, wall height in feet.
export const CANYON = {
  halfWidth: 1.25,
  wallBase: 900,
  wallVar: 700,
  floorMin: 0,
  ceiling: 3000,
};

export const MISSIONS = [
  {
    id: 'ring-run',
    key: '1',
    name: 'Ring Run',
    subtitle: 'Merapi Dawn — thread 8 sky rings over the canyon',
    sky: ['#1d2b52', '#4a5f8f', '#e8915a', '#ffd9a0'],
    ground: ['#3f6b4f', '#5d7d46', '#7a6a58'],
    rings: 8,
    length: 9000, // metres of course
    fuelStart: 100,
    storm: false,
    runway: false,
    timePar: 150, // seconds for full time bonus
    brief:
      'Dawn over Merapi. Eight gold rings hang over the canyon — thread every one. ' +
      'Centre passes pay double. Mind your speed: banking bleeds it, climbing bleeds it more.',
  },
  {
    id: 'courier',
    key: '2',
    name: 'Canyon Courier',
    subtitle: 'Cargo to Kaliurang — land the mail plane on the mountain strip',
    sky: ['#274b7a', '#5f97c4', '#bcd9ea', '#fff3c4'],
    ground: ['#4a7a45', '#6f8f3e', '#8a7a5a'],
    rings: 6,
    length: 11000,
    fuelStart: 100,
    storm: false,
    runway: true,
    timePar: 190,
    brief:
      'Six rings, then the strip at Kaliurang. Fuel is the boss here: full throttle drinks it, ' +
      'so cruise, glide, and flare gentle. Land under 145 kt with the gear down and the cargo pays.',
  },
  {
    id: 'storm-ridge',
    key: '3',
    name: 'Storm Ridge',
    subtitle: 'Monsoon Crossing — ten rings through the storm wall',
    sky: ['#232338', '#3d3d5c', '#6b5a7a', '#c9a86a'],
    ground: ['#2f4a3a', '#46543a', '#5d5346'],
    rings: 10,
    length: 12000,
    fuelStart: 100,
    storm: true,
    runway: false,
    timePar: 210,
    brief:
      'The monsoon sits on the ridge and ten rings run straight through it. ' +
      'Turbulence shakes the airframe — slow down inside a cell or the wings take damage. ' +
      'Reach the far ridge and the storm is behind you.',
  },
];

export const RING_SCORE = 500;
export const RING_CENTRE_BONUS = 250;
export const LANDING_FUEL_BONUS = 10; // points per % fuel left on a clean landing
export const CARGO_BONUS = 1500;
