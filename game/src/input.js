// Keyboard + mouse input. Arrows/WASD fly the plane, G drops the gear,
// C toggles the cockpit panel, P pauses, M mutes, Space confirms, 1/2/3
// pick a mission, R returns to the mission list. The mouse steers too:
// hold the button and the plane banks toward the pointer.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GEAR = 4;
export const ACTION_COCKPIT = 8;
export const ACTION_MUTE = 16;
export const ACTION_MENU = 32;

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouse = { down: false, x: 0, y: 0 };
  let missionPick = null;

  function onKeyDown(e) {
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space' || e.code === 'Enter') actions |= ACTION_CONFIRM;
    if (e.code === 'KeyP' || e.code === 'Escape') actions |= ACTION_PAUSE;
    if (e.code === 'KeyG') actions |= ACTION_GEAR;
    if (e.code === 'KeyC') actions |= ACTION_COCKPIT;
    if (e.code === 'KeyM') actions |= ACTION_MUTE;
    if (e.code === 'KeyR') actions |= ACTION_MENU;
    if (e.code === 'Digit1') missionPick = 'ring-run';
    if (e.code === 'Digit2') missionPick = 'courier';
    if (e.code === 'Digit3') missionPick = 'storm-ridge';
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  function onMouse(e, down) {
    const rect = canvas.getBoundingClientRect();
    mouse = { down, x: e.clientX - rect.left, y: e.clientY - rect.top };
    if (down) actions |= ACTION_CONFIRM;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', (e) => onMouse(e, true));
  window.addEventListener('mouseup', (e) => onMouse(e, false));
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse = { down: mouse.down, x: e.clientX - rect.left, y: e.clientY - rect.top };
  });

  // Control vector for this frame: throttle/pitch/bank each in -1..1.
  function control() {
    let throttle = 0;
    let pitch = 0;
    let bank = 0;
    // W/S are the throttle pair; arrows fly the plane (up/down pitch,
    // left/right bank). I/K are a pitch alternative for two-hand flying.
    if (keys.has('KeyW')) throttle += 1;
    if (keys.has('KeyS')) throttle -= 1;
    if (keys.has('KeyI')) pitch += 1;
    if (keys.has('KeyK')) pitch -= 1;
    if (keys.has('ArrowUp')) pitch += 1;
    if (keys.has('ArrowDown')) pitch -= 1;
    if (mouse.down) {
      const cx = canvas.width / 2;
      bank += Math.max(-1, Math.min(1, (mouse.x - cx) / 320));
      pitch += Math.max(-1, Math.min(1, (canvas.height * 0.62 - mouse.y) / 220));
    }
    return {
      throttle: Math.max(-1, Math.min(1, throttle)),
      pitch: Math.max(-1, Math.min(1, pitch)),
      bank: Math.max(-1, Math.min(1, bank)),
    };
  }

  return {
    control,
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    takeMissionPick() {
      const p = missionPick;
      missionPick = null;
      return p;
    },
    clickMission(y) {
      // Title screen rows: mission i occupies y in [246+i*92, 322+i*92].
      if (y >= 246 && y < 322) return 'ring-run';
      if (y >= 338 && y < 414) return 'courier';
      if (y >= 430 && y < 506) return 'storm-ridge';
      return null;
    },
  };
}
