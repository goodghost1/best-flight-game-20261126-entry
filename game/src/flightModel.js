// The aircraft: throttle, pitch, bank, speed, altitude, heading, fuel and
// damage. Arcade physics with real trade-offs: banking and climbing bleed
// speed, diving buys it back, flying slow with the nose up stalls, and
// full throttle drinks fuel. Fixed 1/60 s steps only.
import { FLIGHT, CANYON } from './config.js';

export function createAircraft(mission) {
  return {
    s: 0, // course distance, metres
    x: 0, // lateral position, -1..1 (walls near +/- halfWidth)
    h: 900, // altitude, feet
    speed: 130, // knots
    heading: 0, // degrees, 0 = up the canyon
    pitch: 0, // degrees, + = nose up
    bank: 0, // degrees, + = right wing down
    throttle: 55, // 0..100
    fuel: mission.fuelStart,
    damage: 0,
    gearDown: false,
    crashed: false,
    landed: false,
    stalled: false,
    sinkRate: 0, // ft/s, for the landing flare judgement
  };
}

// `ctl` is { throttle, pitch, bank } each in -1..1 (pitch + = pull up).
// Returns event flags: bit 0 = wall clip, bit 1 = stall warning.
export function stepAircraft(ac, ctl, dt, terrain, storm, opts) {
  if (ac.crashed || ac.landed) return 0;
  let events = 0;

  ac.throttle = clamp(ac.throttle + ctl.throttle * 55 * dt, 0, 100);
  const targetBank = ctl.bank * 42;
  ac.bank += (targetBank - ac.bank) * Math.min(1, dt * 6);
  const targetPitch = ctl.pitch * 14;
  ac.pitch += (targetPitch - ac.pitch) * Math.min(1, dt * 5);

  // Speed: throttle pushes toward its speed, climb/bank/dive trade it away.
  const speedTarget = FLIGHT.minSpeed + (ac.throttle / 100) * (FLIGHT.maxSpeed - FLIGHT.minSpeed);
  let speed = ac.speed + (speedTarget - ac.speed) * Math.min(1, dt * 0.55);
  speed -= (Math.abs(ac.bank) / 42) * FLIGHT.bankBleed * dt;
  if (ac.pitch > 4) speed -= ((ac.pitch - 4) / 10) * FLIGHT.climbBleed * dt;
  if (ac.pitch < -4) speed += ((-ac.pitch - 4) / 10) * FLIGHT.diveGain * dt;
  if (ac.fuel <= 0) speed -= 26 * dt; // gliding: speed decays
  ac.speed = clamp(speed, 0, FLIGHT.maxSpeed + 20);

  // Stall: slow and nose-up means the wing quits and the nose drops.
  ac.stalled = ac.speed < FLIGHT.stallSpeed && ac.pitch > 2;
  if (ac.stalled) {
    ac.pitch -= 22 * dt;
    ac.h -= 260 * dt;
    if (ac.speed < 40) events |= 2;
  }

  // Turn: bank swings heading and carries the aircraft sideways.
  const turn = (ac.bank / 42) * FLIGHT.turnRate;
  ac.heading = wrapAngle(ac.heading + turn * dt * 38);
  ac.x += Math.sin((ac.heading * Math.PI) / 180) * (ac.speed * 0.514) * dt * 0.0016;
  ac.x += turn * dt * 0.55;
  ac.x = clamp(ac.x, -1.45, 1.45);

  // Altitude: pitch sets climb/sink, throttle feeds it.
  const climb =
    (ac.pitch / 14) * FLIGHT.climbRate * (0.35 + (ac.throttle / 100) * 0.65) -
    (1 - ac.throttle / 100) * FLIGHT.sinkRate * 0.35;
  ac.sinkRate = -climb;
  ac.h += climb * dt;
  ac.h = clamp(ac.h, 0, CANYON.ceiling);

  // Forward motion.
  ac.s += ac.speed * 0.514 * dt;

  // Fuel: throttle-squared burn, faster in a storm headwind.
  const burn =
    FLIGHT.fuelBurnBase + (ac.throttle / 100) * (ac.throttle / 100) * FLIGHT.fuelBurnFull;
  ac.fuel = Math.max(0, ac.fuel - burn * dt * (storm ? 1.15 : 1));

  // Storm turbulence shakes the airframe and punishes speed inside a cell.
  if (storm) {
    const shake = 0.35 + (ac.speed / FLIGHT.maxSpeed) * 0.9;
    ac.x += Math.sin(ac.s * 0.11) * shake * dt * 0.35;
    ac.h += Math.sin(ac.s * 0.17 + 2) * shake * dt * 22;
    if (ac.speed > 170) ac.damage += FLIGHT.stormDamage * dt;
  }

  // Canyon walls: flying into the rock clips the wing.
  const wall = terrain.halfWidthAt(ac.s);
  if (Math.abs(ac.x) > wall && ac.h < terrain.wallHeightAt(ac.s)) {
    ac.damage += FLIGHT.wallDamage * dt * 3;
    ac.x = Math.sign(ac.x) * wall;
    events |= 1;
  }

  if (ac.damage >= 100) ac.crashed = true;
  if (ac.h <= 0) {
    // Ground contact: rolling out on the strip is fine (the landing
    // judgement in ringCourse decides clean / hard / crash); anywhere
    // else it is a crash.
    const runway = opts && opts.runway;
    const overStrip =
      runway &&
      ac.s >= runway.s - 300 &&
      ac.s <= runway.s + runway.length &&
      Math.abs(ac.x) < 0.28;
    if (overStrip) {
      ac.h = 0;
      ac.speed = Math.max(0, ac.speed - 60 * dt);
    } else if (ac.speed > 10) {
      ac.crashed = true;
    }
  }
  return events;
}

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function wrapAngle(a) {
  while (a > 180) a -= 360;
  while (a < -180) a += 360;
  return a;
}
