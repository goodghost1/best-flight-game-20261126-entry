// The canyon itself: a seeded stretch of the Merapi valley with a river,
// villages, rice terraces, a volcano on the horizon and, for the storm
// mission, storm cells. All geometry is a pure function of course distance
// `s` (metres) and the seed, so the world never changes under the player.
import { CANYON } from './config.js';

const VILLAGE_NAMES = [
  'Kaliurang', 'Selo', 'Boyolali', 'Mungkid', 'Sawangan', 'Dukun', 'Srumbung', 'Turi',
];

export function createTerrain(seed, mission) {
  const rngBase = seed * 2654435761;
  // Deterministic hash of a course position, for placing one-off features.
  function hashAt(s) {
    let h = (rngBase ^ Math.imul(Math.floor(s / 250), 40503)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 2246822519) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise(s) {
    return (
      0.5 +
      0.32 * Math.sin(s * 0.00042 + seed * 0.11) +
      0.13 * Math.sin(s * 0.0013 + seed * 0.37) +
      0.05 * Math.sin(s * 0.0041 + seed * 0.71)
    );
  }

  // Canyon half-width at course distance s (lateral units, walls at +/- this).
  function halfWidthAt(s) {
    return CANYON.halfWidth * (0.78 + 0.34 * noise(s * 0.7 + 900));
  }
  // Wall-top height in feet at course distance s.
  function wallHeightAt(s) {
    return CANYON.wallBase + CANYON.wallVar * noise(s * 0.5 + 400);
  }
  // River centre (lateral units) at course distance s.
  function riverAt(s) {
    return 0.55 * Math.sin(s * 0.0009 + seed * 0.05);
  }

  // Villages: one every ~1400 m, each with a name, side and house count.
  const villages = [];
  for (let s = 1200; s < mission.length; s += 1400) {
    const h = hashAt(s);
    villages.push({
      s,
      name: VILLAGE_NAMES[Math.floor(h * VILLAGE_NAMES.length) % VILLAGE_NAMES.length],
      side: h > 0.5 ? 1 : -1,
      houses: 4 + Math.floor(h * 7),
    });
  }

  // Storm cells for the monsoon mission: [startS, endS] bands.
  const stormCells = [];
  if (mission.storm) {
    for (let s = 2200; s < mission.length - 1500; s += 2600) {
      stormCells.push({ start: s, end: s + 1300 + hashAt(s) * 500 });
    }
  }

  // Clouds: seeded puffs with a course position, lateral slot and depth.
  const clouds = [];
  for (let i = 0; i < 46; i += 1) {
    const s = hashAt(i * 733) * mission.length;
    clouds.push({
      s,
      x: hashAt(i * 733 + 7) * 2 - 1,
      y: 1500 + hashAt(i * 733 + 13) * 1400,
      r: 90 + hashAt(i * 733 + 29) * 190,
      shade: hashAt(i * 733 + 41) * 0.25,
    });
  }

  function inStorm(s) {
    for (const cell of stormCells) if (s >= cell.start && s <= cell.end) return cell;
    return null;
  }

  return {
    mission,
    halfWidthAt,
    wallHeightAt,
    riverAt,
    villages,
    stormCells,
    clouds,
    inStorm,
    hashAt,
    // Merapi sits far ahead and slightly left, always on the horizon.
    volcano: { x: -0.34, height: 2350 },
  };
}
