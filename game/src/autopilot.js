// The staging pilot: flies the real rules forward so a screenshot shows a
// genuine mid-run state, never a posed frame. It steers toward the next
// ring's centre, holds a target speed, saves fuel on the courier run and
// flares for the landing — the same decisions a good player makes.
import { FLIGHT } from './config.js';

export function createAutopilot(mission, terrain, course) {
  return {
    landingSlope: null,
    // Control vector for the current aircraft state.
    control(ac, dt) {
      const ring = course.rings[course.nextIndex];
      let pitch = 0;
      let bank = 0;
      let throttle = 0;
      const landing = mission.runway && course.passed >= mission.rings;
      if (landing) {
        // Final: follow a gentle glidepath computed from the altitude the
        // aircraft actually has when the last ring falls, so it descends
        // steadily instead of diving. Never touch down before the strip.
        const d = course.runway.s - ac.s;
        if (this.landingSlope == null) {
          this.landingSlope = clamp(ac.h / Math.max(d, 1), 0.18, 0.55);
        }
        const wantH = clamp(d * this.landingSlope, 8, 1200);
        pitch = clamp((wantH - ac.h) / 320, -0.35, 0.65);
        if (ac.h < 70 && d > 320) pitch = Math.max(pitch, 0.5);
        if (d < 320) pitch = Math.max(pitch, 0.15);
        if (ac.sinkRate > 160) pitch = Math.max(pitch, 0.3);
        bank = clamp((0 - ac.x) * 1.6, -1, 1);
        throttle = ac.speed > 140 ? -0.5 : ac.speed < 122 ? 0.6 : 0.15;
      } else if (ring) {
        // Steer laterally and vertically onto the ring centre.
        const dx = ring.x - ac.x;
        const dh = ring.h - ac.h;
        bank = clamp(dx * 1.8, -1, 1);
        pitch = clamp(dh / 320, -1, 1);
        const wantSpeed = mission.storm ? 150 : 185;
        throttle = ac.speed < wantSpeed - 6 ? 1 : ac.speed > wantSpeed + 6 ? -0.6 : 0;
        // Ease off the throttle early on the courier run to save fuel.
        if (mission.id === 'courier' && ac.fuel < 45) throttle = Math.min(throttle, 0);
      } else {
        throttle = ac.speed < 150 ? 0.5 : 0;
      }
      // Stall guard: never pull up slow.
      if (ac.speed < FLIGHT.stallSpeed + 12 && pitch > 0) pitch = -0.4;
      return { throttle, pitch, bank };
    },
  };
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}
