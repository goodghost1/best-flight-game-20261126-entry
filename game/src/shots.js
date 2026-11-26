// Screenshot staging: each named shot plays the real rules forward from a
// fresh world for a fixed number of steps, steered by the autopilot, so the
// frame is what a real run looks like at that moment and the same seed
// always gives the same frame. The cover is a busy mid-flight state —
// rings threaded, score on the board, fuel burning, runway ahead —
// never minute zero.
import { STEP } from './config.js';
import { createAutopilot } from './autopilot.js';
import { stepAircraft } from './flightModel.js';
import { stepCourse, judgeLanding, landingScore } from './ringCourse.js';

// Steps to fly for each shot (at 60 steps a second).
const SHOT_STEPS = {
  cover: 76 * 60, // courier run, 5 of 6 rings down, strip ahead
  rings: 48 * 60, // ring run, threading ring 4 of 8
  landing: 118 * 60, // courier final approach, gear down, flare
  cockpit: 66 * 60, // storm ridge inside a cell, panel lit
};

// Mission each shot stages.
const SHOT_MISSION = {
  cover: 'courier',
  rings: 'ring-run',
  landing: 'courier',
  cockpit: 'storm-ridge',
};

export function shotMission(name) {
  return SHOT_MISSION[name] || 'courier';
}

// Play `world` forward and return the frame to paint: the screen, the
// score so far, and whether the cockpit panel should be drawn.
export function stageShot(name, world) {
  const steps = SHOT_STEPS[name] ?? SHOT_STEPS.cover;
  // Reset FIRST: the pilot must hold the course that actually flies,
  // or it steers at a stale copy and misses every ring after the first.
  world.reset();
  const pilot = createAutopilot(world.mission, world.terrain, world.course);
  let score = 0;
  let message = '';
  let messageAt = -99;
  for (let i = 0; i < steps; i += 1) {
    const t = i * STEP;
    const ctl = pilot.control(world.ac, STEP);
    const storm = world.terrain.inStorm(world.ac.s);
    stepAircraft(world.ac, ctl, STEP, world.terrain, storm, { runway: world.course.runway });
    const res = stepCourse(world.course, world.ac, STEP);
    score += res.gained;
    if (res.message) {
      message = res.message;
      messageAt = t;
    }
    if (world.mission.runway && world.course.passed >= world.mission.rings) {
      world.ac.gearDown = true;
      const q = judgeLanding(world.course, world.ac);
      if (q) {
        if (q === 'clean' || q === 'hard') {
          score += landingScore(world.ac, q);
          world.ac.landed = true;
          message = q === 'clean' ? 'LANDED AT KALIURANG — CARGO SAFE' : 'DOWN HARD — CARGO INTACT';
          messageAt = t;
        }
        break;
      }
    }
    if (world.ac.crashed) break;
  }
  return {
    screen: 'shot',
    score,
    message,
    messageAt,
    time: steps * STEP,
    cockpitMode: name === 'cockpit',
  };
}
