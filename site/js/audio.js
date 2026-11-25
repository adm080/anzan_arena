// Sounds are synthesised with the Web Audio API, so there are no audio files to load.
// Flash cues are scheduled on the audio clock, which keeps them in step with the numbers.

let ctx = null;
let master = null;
let noise = null;
let muted = false;

export const setMuted = m => { muted = !!m; };
export const isMuted = () => muted;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.03), ctx.sampleRate);
    const ch = noise.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** Call from a click or key press: browsers only start audio after the viewer interacts. */
export const unlock = () => { ensure(); };
export const clock = () => (ensure() ? ctx.currentTime : 0);
export const latency = () => (ctx ? (ctx.outputLatency || ctx.baseLatency || 0) : 0);

/** A separate output that can be cut at once, used to cancel cues scheduled for a run. */
export function bus() {
  const c = ensure();
  if (!c) return null;
  const g = c.createGain();
  g.connect(master);
  return { node: g, stop() { try { g.disconnect(); } catch { /* already gone */ } } };
}

function env(param, t, peak, attack, decay) {
  param.setValueAtTime(0.0001, t);
  param.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
  param.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function tone(c, out, t, { type = 'sine', f0, f1 = f0, peak, attack = 0.003, decay = 0.08, len = decay + attack }) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len);
  const g = c.createGain();
  env(g.gain, t, peak, attack, decay);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + attack + decay + 0.02);
}

const VOICES = {
  // A bright pluck: a short burst of filtered noise on top of a falling triangle tone.
  pick(c, out, t, v) {
    tone(c, out, t, { type: 'triangle', f0: 2600, f1: 1500, peak: v * 0.5, attack: 0.0015, decay: 0.055, len: 0.035 });
    const src = c.createBufferSource();
    src.buffer = noise;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3500;
    const g = c.createGain();
    env(g.gain, t, v * 0.35, 0.0008, 0.018);
    src.connect(hp).connect(g).connect(out);
    src.start(t);
    src.stop(t + 0.03);
  },
  // A hollow knock, like a wooden block.
  wood(c, out, t, v) {
    tone(c, out, t, { f0: 820, f1: 760, peak: v * 0.6, attack: 0.002, decay: 0.09 });
    tone(c, out, t, { f0: 1640, f1: 1500, peak: v * 0.22, attack: 0.002, decay: 0.05 });
  },
  beep(c, out, t, v) {
    tone(c, out, t, { f0: 1320, peak: v * 0.35, attack: 0.004, decay: 0.06 });
  },
  tick(c, out, t, v) {
    tone(c, out, t, { f0: 660, peak: v * 0.35, attack: 0.004, decay: 0.09 });
  },
  signal(c, out, t, v) {
    tone(c, out, t, { f0: 880, peak: v * 0.4, attack: 0.01, decay: 0.25 });
    tone(c, out, t + 0.3, { f0: 880, peak: v * 0.4, attack: 0.01, decay: 0.25 });
  },
  good(c, out, t, v) {
    tone(c, out, t, { f0: 880, peak: v * 0.3, attack: 0.005, decay: 0.12 });
    tone(c, out, t + 0.09, { f0: 1320, peak: v * 0.3, attack: 0.005, decay: 0.18 });
  },
  streak(c, out, t, v) {
    [1047, 1319, 1568, 2093].forEach((f, i) => tone(c, out, t + i * 0.07, { f0: f, peak: v * 0.22, attack: 0.004, decay: 0.16 }));
  },
  bad(c, out, t, v) {
    tone(c, out, t, { type: 'triangle', f0: 240, f1: 200, peak: v * 0.45, attack: 0.006, decay: 0.22 });
  },
  // Tug of war: the rope pulled one step (a low thump and a quick rising chirp).
  heave(c, out, t, v) {
    tone(c, out, t, { f0: 150, f1: 62, peak: v * 0.7, attack: 0.004, decay: 0.17 });
    tone(c, out, t + 0.03, { type: 'triangle', f0: 620, f1: 1240, peak: v * 0.2, attack: 0.004, decay: 0.1, len: 0.08 });
  },
  // Tug of war: the losing player lands in the mud.
  splat(c, out, t, v) {
    tone(c, out, t, { f0: 120, f1: 50, peak: v * 0.6, attack: 0.005, decay: 0.24 });
    const src = c.createBufferSource();
    src.buffer = noise;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const g = c.createGain();
    env(g.gain, t, v * 0.55, 0.002, 0.03);
    src.connect(lp).connect(g).connect(out);
    src.start(t);
    src.stop(t + 0.03);
  },
};

export const CUES = { pick: 'Pick', wood: 'Wood block', beep: 'Beep' };

/** Play a sound now, or at a time on the audio clock (`at`), optionally through a bus. */
export function play(kind, { at = 0, volume = 0.7, out = null } = {}) {
  if (muted || volume <= 0) return;
  const c = ensure();
  if (!c || !VOICES[kind]) return;
  const t = Math.max(at || c.currentTime, c.currentTime);
  VOICES[kind](c, out ? out.node : master, t, volume);
}
