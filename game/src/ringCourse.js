// The course: gold rings to thread, the finish, and (for the courier) the
// mountain airstrip. Rings are seeded along the course inside the canyon
// walls; a pass is judged as the aircraft crosses the ring's distance.
import { RING_SCORE, RING_CENTRE_BONUS, LANDING_FUEL_BONUS, CARGO_BONUS, FLIGHT } from './config.js';

export function createCourse(mission, terrain) {
  const rings = [];
  const span = mission.runway ? mission.length - 2200 : mission.length - 800;
  for (let i = 0; i < mission.rings; i += 1) {
    const s = 900 + (span - 900) * ((i + 1) / (mission.rings + 0.5));
    const t = terrain.hashAt(Math.floor(s));
    rings.push({
      index: i,
      s,
      x: (t - 0.5) * 1.1, // lateral slot inside the walls
      h: 700 + terrain.hashAt(Math.floor(s) + 3) * 1100,
      radius: 150, // feet of clearance
      passed: false,
      centre: false,
    });
  }
  const runway = mission.runway
    ? { s: mission.length - 600, x: 0, length: 900 }
    : null;
  return {
    mission,
    rings,
    runway,
    nextIndex: 0,
    passed: 0,
    combo: 0,
    bestCombo: 0,
    finished: false,
  };
}

// Advance the course by one step. Returns { score, message } deltas.
export function stepCourse(course, ac, dt) {
  let gained = 0;
  let message = '';
  const ring = course.rings[course.nextIndex];
  if (ring && ac.s >= ring.s && !ring.passed) {
    ring.passed = true;
    const dx = Math.abs(ac.x * 900 - ring.x * 900);
    const dh = Math.abs(ac.h - ring.h);
    const dist = Math.hypot(dx, dh);
    if (dist <= ring.radius) {
      const centre = dist <= ring.radius * 0.45;
      ring.centre = centre;
      course.passed += 1;
      course.combo += 1;
      course.bestCombo = Math.max(course.bestCombo, course.combo);
      gained = RING_SCORE + (centre ? RING_CENTRE_BONUS : 0);
      message = centre
        ? `RING ${course.passed}/${course.mission.rings} — DEAD CENTRE +${gained}`
        : `RING ${course.passed}/${course.mission.rings} +${gained}`;
    } else {
      course.combo = 0;
      message = `RING ${course.passed + 1}/${course.mission.rings} MISSED`;
      if (dist <= ring.radius + 260) ac.damage += FLIGHT.ringEdgeDamage;
    }
    course.nextIndex += 1;
  }

  // Finish line: end of course, or the runway for the courier.
  if (!course.finished && ac.s >= course.mission.length) {
    course.finished = true;
    if (!course.runway) {
      gained += 1000;
      message = 'COURSE COMPLETE +1000';
    }
  }
  return { gained, message };
}

// Landing judgement for the courier mission. Call when the aircraft is low
// over the runway. Returns 'clean' | 'hard' | 'crash' | null.
export function judgeLanding(course, ac) {
  const runway = course.runway;
  if (!runway || ac.landed || ac.crashed) return null;
  if (ac.s < runway.s - 300 || ac.s > runway.s + runway.length) return null;
  if (ac.h > 60) return null;
  const onStrip = Math.abs(ac.x) < 0.28;
  if (!onStrip || !ac.gearDown) return 'crash';
  if (ac.speed > FLIGHT.hardLandingSpeed) return 'crash';
  if (ac.speed > FLIGHT.softLandingSpeed || ac.sinkRate > 420) return 'hard';
  return 'clean';
}

export function landingScore(ac, quality) {
  if (quality === 'clean') return Math.round(ac.fuel) * LANDING_FUEL_BONUS + CARGO_BONUS;
  if (quality === 'hard') return 400;
  return 0;
}
