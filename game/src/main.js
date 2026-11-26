// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, play, paused, game-over and mission-complete screens.
//
// ?seed=N fixes the canyon. ?shot=cover|rings|landing|cockpit (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP, BEST_KEY, MISSIONS } from './config.js';
import { createRandom } from './random.js';
import { createTerrain } from './terrain.js';
import { createAircraft, stepAircraft } from './flightModel.js';
import { createCourse, stepCourse, judgeLanding, landingScore } from './ringCourse.js';
import { missionById, timeBonus, debriefLine } from './missions.js';
import { createRenderer } from './renderer.js';
import { createHud, drawScreenOverlay } from './cockpitHud.js';
import { createAudio } from './audio.js';
import {
  ACTION_CONFIRM, ACTION_PAUSE, ACTION_GEAR, ACTION_COCKPIT, ACTION_MUTE,
  ACTION_MENU, createInput,
} from './input.js';
import { stageShot, shotMission } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  // Fixed 1280x800 backing store: the renderer draws in that space and CSS
  // scales it to the window, so screenshots at 1280x800 are exact.
  canvas.width = 1280;
  canvas.height = 800;
}
fitCanvas();

// The world: terrain, aircraft, course and mission, rebuilt per mission.
// reset() rebuilds the aircraft and course so a staged shot can replay
// the same mission from a fresh start.
function createWorld(missionId) {
  const mission = missionById(missionId);
  const terrain = createTerrain(seed, mission);
  const world = {
    mission, terrain, ac: null, course: null,
    score: 0, time: 0, message: '', messageAt: -99, debrief: '',
  };
  world.reset = () => {
    world.ac = createAircraft(mission);
    world.course = createCourse(mission, terrain);
    world.score = 0;
    world.time = 0;
    world.message = '';
    world.messageAt = -99;
  };
  world.reset();
  return world;
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const mission = missionById(shotMission(name));
  const world = createWorld(mission.id);
  const scene = stageShot(name, world);
  const renderer = createRenderer(canvas);
  const hud = createHud(canvas);
  let painted = 0;
  function paint() {
    const storm = world.terrain.inStorm(world.ac.s);
    renderer.draw(world, 'shot', {
      mission: world.mission,
      terrain: world.terrain,
      course: world.course,
      ac: world.ac,
      time: scene.time,
      lightning: 0,
      cockpitMode: scene.cockpitMode,
    });
    hud.draw({
      mission: world.mission,
      course: world.course,
      ac: world.ac,
      score: scene.score,
      time: scene.time,
      best: Math.max(readBest(), scene.score),
      message: scene.message,
      screen: 'shot',
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  const renderer = createRenderer(canvas);
  const hud = createHud(canvas);
  let world = createWorld('ring-run');
  let screen = 'title';
  let best = readBest();
  let cockpitMode = false;
  let accumulator = 0;
  let last = performance.now();
  let lightning = 0;
  let lightningAt = -99;
  let warned = false;

  function announce(message) {
    status.textContent = message;
  }

  function startMission(id) {
    world = createWorld(id);
    accumulator = 0;
    screen = 'play';
    warned = false;
    audio.unlock();
    announce(`Flying ${world.mission.name}. ${world.mission.brief}`);
  }

  function endRun(crashed, quality) {
    if (world.score > best) {
      best = world.score;
      saveBest(best);
    }
    const result = {
      score: world.score,
      rings: world.course.passed,
      time: world.time,
      fuel: world.ac.fuel,
      damage: world.ac.damage,
      quality,
      crashed,
    };
    screen = crashed ? 'over' : 'complete';
    world.debrief = debriefLine(world.mission, result);
    announce(crashed ? `Crashed. Score ${world.score}.` : `Mission complete. Score ${world.score}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const pick = input.takeMissionPick();
    if (pick && screen === 'title') startMission(pick);
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_COCKPIT && screen === 'play') cockpitMode = !cockpitMode;
    if (actions & ACTION_GEAR && screen === 'play') {
      world.ac.gearDown = !world.ac.gearDown;
      announce(world.ac.gearDown ? 'Gear down.' : 'Gear up.');
    }
    if (actions & ACTION_MENU && (screen === 'over' || screen === 'complete' || screen === 'paused')) {
      screen = 'title';
      announce('Pick a mission.');
    }
    if (actions & ACTION_CONFIRM && screen === 'title') {
      // Clicking a mission row starts it; any other confirm starts mission 1.
      startMission('ring-run');
    } else if (actions & ACTION_CONFIRM && (screen === 'over' || screen === 'complete')) {
      startMission(world.mission.id);
    } else if (actions & ACTION_PAUSE && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === 'paused') {
      screen = 'play';
      announce('Flying.');
    }
  }

  function step() {
    const ctl = input.control();
    const storm = world.terrain.inStorm(world.ac.s);
    const events = stepAircraft(world.ac, ctl, STEP, world.terrain, storm, { runway: world.course.runway });
    const res = stepCourse(world.course, world.ac, STEP);
    world.score += res.gained;
    if (res.message) {
      world.message = res.message;
      world.messageAt = world.time;
      if (res.gained > 0) audio.ring(res.message.includes('CENTRE'));
      else audio.miss();
    }
    if (events & 1) {
      world.message = 'WALL CLIP — EASE OFF THE BANK';
      world.messageAt = world.time;
    }
    if (world.ac.stalled && !warned) {
      audio.warn();
      warned = true;
    }
    if (!world.ac.stalled) warned = false;
    // Lightning: a flash and a delayed rumble inside a storm cell.
    if (storm && world.time - lightningAt > 7) {
      lightningAt = world.time;
      lightning = 1;
      setTimeout(() => audio.thunder(), 700);
    }
    if (lightning > 0) lightning = Math.max(0, lightning - STEP * 2.4);
    // Landing judgement on the courier run.
    if (world.mission.runway && world.course.passed >= world.mission.rings) {
      const q = judgeLanding(world.course, world.ac);
      if (q === 'clean' || q === 'hard') {
        world.score += landingScore(world.ac, q);
        world.ac.landed = true;
        world.message = q === 'clean' ? 'LANDED AT KALIURANG — CARGO SAFE' : 'DOWN HARD — CARGO INTACT';
        world.messageAt = world.time;
        endRun(false, q);
        return;
      }
      if (q === 'crash') {
        world.ac.crashed = true;
        endRun(true, null);
        return;
      }
    }
    if (world.course.finished && !world.mission.runway) {
      world.score += timeBonus(world.mission, world.time);
      endRun(false, null);
      return;
    }
    if (world.mission.runway && world.ac.s > world.mission.length + 1500 && !world.ac.landed) {
      // Flew past the strip without landing: out of valley, out of fuel.
      world.ac.crashed = true;
      world.message = 'OVERSHOT THE STRIP — OUT OF VALLEY';
      world.messageAt = world.time;
      endRun(true, null);
      return;
    }
    if (world.ac.crashed) {
      endRun(true, null);
      return;
    }
    world.time += STEP;
    audio.update(world.ac, STEP);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === 'play') {
      while (accumulator >= STEP && screen === 'play') {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const storm = world.terrain.inStorm(world.ac.s);
    renderer.draw(world, screen === 'play' ? 'play' : screen, {
      mission: world.mission,
      terrain: world.terrain,
      course: world.course,
      ac: world.ac,
      time: world.time,
      lightning,
      cockpitMode,
    });
    if (screen === 'play') {
      hud.draw({
        mission: world.mission,
        course: world.course,
        ac: world.ac,
        score: world.score,
        time: world.time,
        best,
        message: world.time - world.messageAt < 4 ? world.message : '',
        screen: 'play',
      });
    } else if (screen === 'title') {
      drawScreenOverlay(ctx, 'title', { missions: MISSIONS, best });
    } else if (screen === 'paused') {
      drawScreenOverlay(ctx, 'paused', {});
    } else if (screen === 'over') {
      drawScreenOverlay(ctx, 'over', { line: world.debrief, score: world.score });
    } else if (screen === 'complete') {
      drawScreenOverlay(ctx, 'complete', { line: world.debrief, score: world.score });
    }
  }

  // Clicking a mission row on the title screen starts that mission.
  canvas.addEventListener('mousedown', (e) => {
    if (screen !== 'title') return;
    const rect = canvas.getBoundingClientRect();
    const y = ((e.clientY - rect.top) / rect.height) * 800;
    const pick = input.clickMission(y);
    if (pick) startMission(pick);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    }
  });

  announce('Merapi Sky Run. Press 1, 2 or 3 to fly a mission.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
