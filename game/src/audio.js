// Procedural sound, no audio files: an engine hum that follows throttle, wind
// that follows speed, a chime when a ring is threaded, and warning beeps.
// Everything is built from oscillators and filtered noise at run time, so
// the game ships no sound assets at all. Silent until the first gesture.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windSrc = null;
  let windGain = null;
  let windFilter = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      // Engine: two detuned saws through a low-pass, pitch follows throttle.
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 62;
      const osc2 = ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.value = 93;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      engineOsc.connect(lp);
      osc2.connect(lp);
      lp.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      osc2.start();
      // Wind: looped noise buffer through a band-pass.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      windSrc = ctx.createBufferSource();
      windSrc.buffer = buf;
      windSrc.loop = true;
      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 700;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(ctx.destination);
      windSrc.start();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    try {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, ctx.currentTime + when);
      g.gain.linearRampToValueAtTime(vol, ctx.currentTime + when + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(ctx.currentTime + when);
      o.stop(ctx.currentTime + when + dur + 0.05);
    } catch {
      // Audio is decoration; never let it break the game.
    }
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    update(ac, dt) {
      if (!ctx || muted) return;
      try {
        const t = ac.throttle / 100;
        engineOsc.frequency.setTargetAtTime(52 + t * 66, ctx.currentTime, 0.1);
        engineGain.gain.setTargetAtTime(0.045 + t * 0.05, ctx.currentTime, 0.15);
        windFilter.frequency.setTargetAtTime(500 + (ac.speed / 265) * 900, ctx.currentTime, 0.2);
        windGain.gain.setTargetAtTime(0.02 + (ac.speed / 265) * 0.06, ctx.currentTime, 0.2);
      } catch {
        // Ignore audio errors mid-flight.
      }
    },
    ring(centre) {
      tone(660, 0.18, 'sine', 0.16);
      tone(880, 0.22, 'sine', 0.14, 0.07);
      if (centre) tone(1320, 0.3, 'sine', 0.12, 0.14);
    },
    miss() {
      tone(220, 0.25, 'square', 0.07);
    },
    warn() {
      tone(980, 0.09, 'square', 0.06);
      tone(980, 0.09, 'square', 0.06, 0.14);
    },
    thunder() {
      if (!ctx || muted) return;
      try {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(90, ctx.currentTime);
        o.frequency.exponentialRampToValueAtTime(32, ctx.currentTime + 0.9);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.22, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.1);
        o.connect(g);
        g.connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + 1.2);
      } catch {
        // Ignore.
      }
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
