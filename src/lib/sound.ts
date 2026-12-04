"use client";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let reverb: ConvolverNode | null = null;
let enabled = true;
let drone: { stop: () => void } | null = null;

const PENTATONIC = [0, 3, 5, 7, 10, 12, 15];

function audio() {
  if (!enabled) return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    // Small synthetic hall reverb: decaying noise impulse.
    reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.6;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    reverb.connect(wet).connect(master);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function out(c: AudioContext, gain: number) {
  const g = c.createGain();
  g.gain.value = gain;
  g.connect(master!);
  g.connect(reverb!);
  return g;
}

function tone(freq: number, { dur = 1.2, gain = 0.15, type = "sine" as OscillatorType, delay = 0, detune = 0 } = {}) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = detune;
  const env = c.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(gain, t + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(env).connect(out(c, 1));
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise({ dur = 0.6, gain = 0.2, freq = 2400, q = 0.8, delay = 0 } = {}) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + delay;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(freq * 0.4, t + dur);
  f.Q.value = q;
  const env = c.createGain();
  env.gain.setValueAtTime(gain, t);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(env).connect(out(c, 1));
  src.start(t);
}

const note = (base: number, step: number) => base * Math.pow(2, step / 12);

export const sound = {
  setEnabled(on: boolean) {
    enabled = on;
    if (!on) {
      drone?.stop();
      drone = null;
      if (ctx && ctx.state === "running") void ctx.suspend();
    } else if (ctx?.state === "suspended") void ctx.resume();
  },
  launch() {
    noise({ dur: 0.5, gain: 0.07, freq: 900, q: 0.6 });
    tone(392, { dur: 0.9, gain: 0.05 });
  },
  wall() {
    tone(note(220, PENTATONIC[Math.floor(Math.random() * 3)]), { dur: 0.35, gain: 0.03, type: "triangle" });
  },
  hit(strength: number) {
    const step = PENTATONIC[Math.min(PENTATONIC.length - 1, Math.floor(strength * 3) + Math.floor(Math.random() * 3))];
    const f = note(523.25, step);
    tone(f, { dur: 1.6, gain: 0.09 });
    tone(f * 2.76, { dur: 0.7, gain: 0.03 }); // glass partial
    noise({ dur: 0.12, gain: 0.05, freq: 5000, q: 2 });
  },
  shatter() {
    noise({ dur: 1.4, gain: 0.16, freq: 4200, q: 0.7 });
    noise({ dur: 0.5, gain: 0.12, freq: 900, q: 0.9 });
    [0, 5, 7, 12, 15, 19].forEach((s, i) => tone(note(659.25, s), { dur: 2.2, gain: 0.045, delay: 0.05 + i * 0.07 }));
    tone(65.4, { dur: 2.5, gain: 0.12 }); // low bronze resonance
  },
  land() {
    tone(note(1046.5, PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)]), { dur: 0.8, gain: 0.025 });
  },
  enter() {
    tone(98, { dur: 3, gain: 0.12 });
    tone(196, { dur: 2.6, gain: 0.06, delay: 0.05 });
    tone(587.33, { dur: 2.2, gain: 0.04, delay: 0.2 });
    noise({ dur: 1.8, gain: 0.06, freq: 700, q: 0.5 });
  },
  restore() {
    [0, 7, 12].forEach((s, i) => tone(note(783.99, s), { dur: 2, gain: 0.035, delay: i * 0.12 }));
  },
  keeper(offset: number) {
    tone(note(196, 7 + Math.round(offset * 5)), { dur: 0.5, gain: 0.07, type: "triangle" });
    noise({ dur: 0.08, gain: 0.04, freq: 1800, q: 1.5 });
  },
  power() {
    [0, 4, 7, 12, 16].forEach((s, i) => tone(note(523.25, s), { dur: 0.9, gain: 0.04, delay: i * 0.05, type: "triangle" }));
  },
  collect() {
    tone(note(880, PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)]), { dur: 1.2, gain: 0.05 });
    tone(1760, { dur: 0.5, gain: 0.015 });
  },
  lost() {
    tone(220, { dur: 1.4, gain: 0.08 });
    tone(207.65, { dur: 1.6, gain: 0.06, delay: 0.18 });
    noise({ dur: 1, gain: 0.05, freq: 500, q: 0.6 });
  },
  heal() {
    tone(note(392, 12), { dur: 1.2, gain: 0.03, type: "sine" });
    tone(note(392, 7), { dur: 1.4, gain: 0.03, delay: 0.15 });
  },
  smash(strength = 1) {
    noise({ dur: 0.35 + strength * 0.3, gain: 0.11 * strength, freq: 2600 + Math.random() * 1800, q: 0.8 });
    tone(note(130.8, PENTATONIC[Math.floor(Math.random() * 4)]), { dur: 0.7, gain: 0.06 * strength, type: "triangle" });
  },
  remember() {
    [0, 7, 12, 16, 19, 24].forEach((s, i) => tone(note(261.63, s), { dur: 4, gain: 0.05, delay: i * 0.18 }));
    tone(65.4, { dur: 5, gain: 0.12 });
    noise({ dur: 3, gain: 0.05, freq: 6000, q: 0.4 });
  },
  tick(speed = 1) {
    noise({ dur: 0.05, gain: 0.05 + 0.04 * Math.min(1, speed), freq: 4200, q: 3 });
  },
  chip() {
    noise({ dur: 0.09, gain: 0.08, freq: 3200, q: 2 });
    tone(note(523.25, 7), { dur: 0.25, gain: 0.025, type: "triangle" });
  },
  settle() {
    [0, 7, 12].forEach((s, i) => tone(note(220, s), { dur: 2.4, gain: 0.05, delay: i * 0.12 }));
  },
  reveal() {
    [0, 4, 7, 11, 14].forEach((s, i) => tone(note(329.6, s), { dur: 3, gain: 0.035, delay: i * 0.1 }));
    noise({ dur: 1.6, gain: 0.03, freq: 7000, q: 0.5 });
  },
  earth() {
    tone(55, { dur: 7, gain: 0.1 });
    [0, 7, 12].forEach((s, i) => tone(note(110, s), { dur: 6, gain: 0.03, delay: 0.6 + i * 0.5 }));
  },
  startDrone() {
    const c = audio();
    if (!c || drone) return;
    const g = c.createGain();
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime(0.05, c.currentTime + 3);
    g.connect(master!);
    const oscs = [55, 82.4, 110.3].map((f, i) => {
      const o = c.createOscillator();
      o.type = i === 0 ? "sine" : "triangle";
      o.frequency.value = f;
      const lfo = c.createOscillator();
      lfo.frequency.value = 0.05 + i * 0.03;
      const lg = c.createGain();
      lg.gain.value = 1.5;
      lfo.connect(lg).connect(o.detune);
      const f2 = c.createBiquadFilter();
      f2.type = "lowpass";
      f2.frequency.value = 420;
      o.connect(f2).connect(g);
      o.start();
      lfo.start();
      return [o, lfo];
    });
    drone = {
      stop: () => {
        const t = c.currentTime;
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(g.gain.value, t);
        g.gain.linearRampToValueAtTime(0, t + 1.2);
        oscs.flat().forEach((o) => o.stop(t + 1.3));
      },
    };
  },
  stopDrone() {
    drone?.stop();
    drone = null;
  },
};
