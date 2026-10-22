// Original 30 s soundtrack for the promo, synthesised from scratch
// (no samples, no third-party audio). Writes a 48 kHz stereo 16-bit WAV.
// Timings mirror the scene timeline in promo.html.
import { writeFileSync } from "node:fs";

const SR = 48000;
const DUR = 30;
const N = SR * DUR;
const music = [new Float32Array(N), new Float32Array(N)];
const sfx = [new Float32Array(N), new Float32Array(N)];

const midi = (m) => 440 * 2 ** ((m - 69) / 12);
const TAU = Math.PI * 2;
let seed = 7;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

function add(bus, t0, samples, pan = 0) {
  const i0 = Math.round(t0 * SR);
  const gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < samples.length; i++) {
    const k = i0 + i;
    if (k < 0 || k >= N) continue;
    bus[0][k] += samples[i] * gl;
    bus[1][k] += samples[i] * gr;
  }
}

/* ------------------------------------------------------------ music */

// Chord changes follow the scenes. Voicings are open, airy maj9/min9.
const CHORDS = [
  [0, [48, 55, 59, 62, 64]],    // Cmaj9
  [4, [45, 52, 55, 59, 60]],    // Am9 (no 9 low)
  [6.75, [41, 48, 52, 55, 57]], // Fmaj7add6
  [9.5, [43, 50, 55, 57, 62]],  // G6/9
  [12.25, [48, 55, 59, 62, 64]],
  [15, [45, 52, 55, 59, 64]],
  [17.25, [41, 48, 53, 57, 60]],
  [19.5, [43, 50, 53, 57, 62]], // G9sus feel
  [21.75, [40, 47, 52, 55, 59]],// Em7
  [24, [41, 48, 52, 57, 60]],   // Fmaj7
  [25.75, [43, 50, 55, 59, 62]],// G
  [27.5, [48, 55, 59, 64, 67]], // Cmaj7 resolve
];
const chordAt = (t) => { let c = CHORDS[0][1]; for (const [s, n] of CHORDS) if (t >= s) c = n; return c; };

// Warm pad: detuned additive "soft saw" with gentle high-frequency rolloff.
for (let ci = 0; ci < CHORDS.length; ci++) {
  const [start, notes] = CHORDS[ci];
  const end = ci + 1 < CHORDS.length ? CHORDS[ci + 1][0] : DUR;
  const len = end - start + 1.6; // overlap into the next chord (release)
  const n = Math.round(len * SR);
  for (const [vi, m] of notes.entries()) {
    const buf = new Float32Array(n);
    const voices = [-6, 0, 6].map((cents) => midi(m + (vi === 0 ? 0 : 12 * 0)) * 2 ** (cents / 1200));
    const phases = voices.map(() => rand() * TAU);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const att = Math.min(1, t / 0.9);
      const rel = t > end - start ? Math.max(0, 1 - (t - (end - start)) / 1.6) : 1;
      let v = 0;
      for (let k = 0; k < voices.length; k++) {
        const ph = phases[k] + TAU * voices[k] * t;
        for (let h = 1; h <= 5; h++) v += Math.sin(ph * h) / (h * h * 0.9 + 0.1);
      }
      // slow shimmer
      buf[i] = v * att * att * rel * (0.85 + 0.15 * Math.sin(TAU * 0.25 * t + vi)) * 0.018 * (vi === 0 ? 0.45 : 1);
    }
    add(music, start, buf, (vi / (notes.length - 1)) * 1.2 - 0.6);
  }
}

// Sub bass: root note, soft sine, enters after the logo.
for (let ci = 1; ci < CHORDS.length; ci++) {
  const [start, notes] = CHORDS[ci];
  const end = ci + 1 < CHORDS.length ? CHORDS[ci + 1][0] : DUR;
  const n = Math.round((end - start + 0.3) * SR);
  const f = midi(notes[0] - 12);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.08) * Math.max(0, Math.min(1, (end - start + 0.3 - t) / 0.3));
    buf[i] = (Math.sin(TAU * f * t) + 0.4 * Math.sin(TAU * 2 * f * t)) * env * 0.06;
  }
  add(music, start, buf, 0);
}

// Plucked arpeggio (bell/marimba-like), 100 BPM eighths, from 4 s.
const STEP = 60 / 100 / 2;
const PATTERN = [2, 3, 4, 3, 1, 3, 4, 2];
function pluck(f, len = 0.9, amp = 0.07) {
  const n = Math.round(len * SR);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.004) * Math.exp(-t * 5.5);
    buf[i] = (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * 2 * f * t) * Math.exp(-t * 9) + 0.12 * Math.sin(TAU * 3.01 * f * t) * Math.exp(-t * 14)) * env * amp;
  }
  return buf;
}
for (let k = 0, t = 4; t < 27.4; k++, t += STEP) {
  const notes = chordAt(t);
  const m = notes[PATTERN[k % PATTERN.length]] + 12;
  const accent = k % 4 === 0 ? 1 : 0.7;
  add(music, t, pluck(midi(m), 0.9, 0.06 * accent), k % 2 ? 0.35 : -0.35);
}

// Soft pulse: gentle kick on beats 1 and 3, airy shaker on off-beats.
const BEAT = 60 / 100;
for (let t = 4; t < 27.3; t += BEAT) {
  const beatIdx = Math.round((t - 4) / BEAT);
  if (beatIdx % 2 === 0) {
    const n = Math.round(0.35 * SR), buf = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const tt = i / SR;
      const f = 58 + 70 * Math.exp(-tt * 28);
      ph += TAU * f / SR;
      buf[i] = Math.sin(ph) * Math.exp(-tt * 11) * 0.2;
    }
    add(music, t, buf, 0);
  }
  // shaker
  const n = Math.round(0.09 * SR), buf = new Float32Array(n);
  let lp = 0, prev = 0;
  for (let i = 0; i < n; i++) {
    const tt = i / SR, w = rand() * 2 - 1;
    const hp = w - prev; prev = w; lp = lp * 0.4 + hp * 0.6;
    buf[i] = lp * Math.min(1, tt / 0.01) * Math.exp(-tt * 45) * 0.05;
  }
  add(music, t + BEAT / 2, buf, 0.25);
}

/* -------------------------------------------------------------- sfx */

function whoosh(dur = 0.9, amp = 0.22) {
  const n = Math.round(dur * SR), buf = new Float32Array(n);
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, x = t / dur;
    const env = Math.sin(Math.PI * Math.pow(x, 0.7)) ** 2;
    const cutoff = 0.02 + 0.25 * Math.sin(Math.PI * x); // sweeping one-pole
    const w = rand() * 2 - 1;
    a += cutoff * (w - a); b += cutoff * (a - b);
    buf[i] = (a - b * 0.6) * env * amp * 3;
  }
  return buf;
}
function pop(amp = 0.35) {
  const n = Math.round(0.22 * SR), buf = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, f = 300 + 900 * Math.exp(-t * 40);
    ph += TAU * f / SR;
    buf[i] = Math.sin(ph) * Math.min(1, t / 0.002) * Math.exp(-t * 22) * amp;
  }
  return buf;
}
function chime(m, amp = 0.12, len = 1.4) {
  const f = midi(m), n = Math.round(len * SR), buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR, env = Math.min(1, t / 0.003) * Math.exp(-t * 3.2);
    buf[i] = (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * f * 2.756 * t) * Math.exp(-t * 6) + 0.25 * Math.sin(TAU * f * 5.404 * t) * Math.exp(-t * 10)) * env * amp;
  }
  return buf;
}

// ---- Phone-audible effect voices (energy kept above ~150 Hz) ----

// Bubbly pop: fast pitch drop with a bright click on top.
function bubblePop(amp = 0.5) {
  const n = Math.round(0.18 * SR), buf = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, f = 380 + 1500 * Math.exp(-t * 38);
    ph += TAU * f / SR;
    const click = (rand() * 2 - 1) * Math.exp(-t * 900) * 0.6;
    buf[i] = (Math.sin(ph) * Math.exp(-t * 24) + click) * amp;
  }
  return buf;
}
// Heartbeat "lub": low body plus a 160 Hz knock so small speakers hear it.
function heartbeat(amp = 0.55) {
  const n = Math.round(0.28 * SR), buf = new Float32Array(n);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    p1 += TAU * (85 + 50 * Math.exp(-t * 30)) / SR;
    p2 += TAU * (170 + 90 * Math.exp(-t * 40)) / SR;
    const env = Math.min(1, t / 0.003) * Math.exp(-t * 15);
    buf[i] = (Math.sin(p1) * 0.7 + Math.sin(p2) * 0.6) * env * amp;
  }
  return buf;
}
// Crisp UI tick: short filtered noise burst + 2.4 kHz ping.
function tick(amp = 0.35) {
  const n = Math.round(0.07 * SR), buf = new Float32Array(n);
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, w = rand() * 2 - 1, hp = w - prev; prev = w;
    buf[i] = (hp * Math.exp(-t * 260) * 0.7 + Math.sin(TAU * 2400 * t) * Math.exp(-t * 90) * 0.5) * amp;
  }
  return buf;
}
// Brighter swish: band-passed noise sweeping up then down, plus an airy tone.
function swish(dur = 0.75, amp = 0.5, up = true) {
  const n = Math.round(dur * SR), buf = new Float32Array(n);
  let lp1 = 0, lp2 = 0, ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, x = t / dur;
    const env = Math.pow(Math.sin(Math.PI * Math.pow(x, up ? 0.55 : 1.5)), 2);
    const fc = up ? 600 + 5000 * x : 5600 - 5000 * x;
    const a = 1 - Math.exp(-TAU * fc / SR);
    const w = rand() * 2 - 1;
    lp1 += a * (w - lp1); lp2 += a * 0.35 * (lp1 - lp2);
    ph += TAU * (up ? 400 + 900 * x : 1300 - 900 * x) / SR;
    buf[i] = ((lp1 - lp2) * 1.8 + Math.sin(ph) * 0.08) * env * amp;
  }
  return buf;
}
// Keyboard: soft plastic key clicks.
function keyClick(amp = 0.28) {
  const n = Math.round(0.045 * SR), buf = new Float32Array(n);
  const f = 1800 + rand() * 900;
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, w = rand() * 2 - 1, hp = w - prev; prev = w;
    buf[i] = (hp * 0.6 * Math.exp(-t * 300) + Math.sin(TAU * f * t) * 0.35 * Math.exp(-t * 160) + Math.sin(TAU * 420 * t) * 0.25 * Math.exp(-t * 120)) * amp;
  }
  return buf;
}
// Pen on paper: scratchy band noise modulated by stroke rhythm.
function scribble(dur = 1.2, amp = 0.32) {
  const n = Math.round(dur * SR), buf = new Float32Array(n);
  let lp = 0, prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, w = rand() * 2 - 1;
    lp += 0.35 * (w - lp); const bp = lp - prev * 0.92; prev = lp;
    const strokes = 0.55 + 0.45 * Math.sin(TAU * 7.3 * t) * Math.sin(TAU * 2.1 * t + 1);
    const env = Math.min(1, t / 0.05) * Math.min(1, (dur - t) / 0.15);
    buf[i] = bp * Math.max(0, strokes) * env * amp * 2.2;
  }
  return buf;
}

// Logo (start + end): bubbly pop, then two heartbeats in time with the visual.
for (const a of [0.35, 27.8]) {
  add(sfx, a + 0.04, bubblePop(0.3));
  add(sfx, a + 0.06, chime(76, 0.12, 1.2), 0.1);
  add(sfx, a + 0.7, heartbeat(0.42));
  add(sfx, a + 1.1, heartbeat(0.3));
}
// Tagline + handwriting line: sparkles.
add(sfx, 1.3, chime(83, 0.09, 1.6), 0.4);
add(sfx, 2.0, chime(88, 0.08, 1.6), -0.4);
add(sfx, 2.0, scribble(0.8, 0.22), -0.2);

// Scene transitions: bright swishes.
for (const t of [3.7, 9.2, 14.7, 19.2, 23.7, 27.2]) add(sfx, t, swish(0.75, 0.32), rand() * 0.6 - 0.3);
// Scene 2: typing as the text "pastes" in.
for (let t = 4.5, k = 0; t < 6.3; k++, t += 0.07 + rand() * 0.08) add(sfx, t, keyClick(2.6 + rand() * 0.4), rand() * 0.6 - 0.3);
add(sfx, 6.45, tick(0.45), 0.2); // "paste" confirm
// Scene 3: each handwriting card lands with a tick and a pen scribble.
for (const t of [10.45, 10.8, 11.15]) { add(sfx, t + 0.2, tick(0.42), rand() - 0.5); }
add(sfx, 10.6, scribble(1.6, 0.5), 0);
// Scene 4: table card tick, then rising chimes per ink swatch.
add(sfx, 15.4, tick(0.4), -0.2);
[72, 74, 76, 79, 81, 84, 86].forEach((m, i) => add(sfx, 16.45 + i * 0.09, chime(m, 0.13, 0.8), -0.6 + i * 0.2));
// Scene 5: phones slide up.
add(sfx, 20.0, swish(0.55, 0.3, true), -0.3);
add(sfx, 20.35, swish(0.55, 0.3, true), 0.3);
add(sfx, 20.75, tick(0.35), 0.3);
// Scene 6: dialog pops, file card slides in, success chime.
add(sfx, 24.65, bubblePop(0.35), 0);
add(sfx, 25.2, swish(0.45, 0.35, false), 0.2);
add(sfx, 25.35, chime(79, 0.11, 1.5), -0.1);
add(sfx, 25.5, chime(84, 0.11, 1.8), 0.1);
// End card: button sparkle.
add(sfx, 28.95, chime(88, 0.12, 1.5), 0.2);
add(sfx, 28.95, tick(0.35), 0);

/* ------------------------------------------------------- reverb + mix */

// Small Schroeder reverb (parallel combs -> series allpasses) per channel.
function reverb(x, wet, seedOff) {
  const combs = [1557, 1617, 1491, 1422].map((d) => Math.round((d + seedOff) * SR / 44100));
  const out = new Float32Array(x.length);
  for (const d of combs) {
    const buf = new Float32Array(d); let idx = 0, lp = 0;
    for (let i = 0; i < x.length; i++) {
      const y = buf[idx];
      lp = y * 0.7 + lp * 0.3; // damping
      buf[idx] = x[i] + lp * 0.84;
      idx = (idx + 1) % d;
      out[i] += y * 0.25;
    }
  }
  for (const d of [225, 556].map((d) => Math.round(d * SR / 44100))) {
    const buf = new Float32Array(d); let idx = 0;
    for (let i = 0; i < out.length; i++) {
      const b = buf[idx], v = out[i];
      buf[idx] = v + b * 0.5;
      out[i] = b - v * 0.5;
      idx = (idx + 1) % d;
    }
  }
  return out.map((v, i) => x[i] + v * wet);
}

// Effects bus level relative to the music.
const SFX_GAIN = 1.0;
// Smoothed effect envelope (fast attack, ~250 ms release) for ducking.
const duckEnv = new Float32Array(N);
{
  let e = 0;
  const att = 1 - Math.exp(-1 / (0.005 * SR)), rel = 1 - Math.exp(-1 / (0.25 * SR));
  for (let i = 0; i < N; i++) {
    const x = Math.min(1, (Math.abs(sfx[0][i]) + Math.abs(sfx[1][i])) * 2.5);
    e += (x > e ? att : rel) * (x - e);
    duckEnv[i] = e;
  }
}

const mix = [0, 1].map((c) => {
  const m = reverb(music[c], 0.35, c * 23);
  const s = reverb(sfx[c], 0.25, c * 31 + 7);
  const o = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const fadeIn = Math.min(1, t / 0.6), fadeOut = Math.min(1, (DUR - t) / 1.8);
      const stem = process.env.STEM;
    const mGain = stem === "sfx" ? 0 : 1.7, sGain = stem === "music" ? 0 : 1;
    // Sidechain: the music dips (up to ~6 dB) while an effect is sounding.
    const duck = 1 / (1 + 1.0 * duckEnv[i]);
    o[i] = m[i] * mGain * fadeIn * fadeOut * duck + s[i] * sGain * SFX_GAIN * Math.min(1, (DUR - t) / 0.4);
  }
  return o;
});

// Master high-pass: two one-pole stages at ~45 Hz.
const hpA = Math.exp(-TAU * 45 / SR);
for (const ch of mix) for (let pass = 0; pass < 2; pass++) {
  let px = 0, py = 0;
  for (let i = 0; i < N; i++) { const y = hpA * (py + ch[i] - px); px = ch[i]; py = y; ch[i] = y; }
}

// Soft-clip, normalise to -1 dBFS, write WAV.
let peak = 0;
for (const ch of mix) for (let i = 0; i < N; i++) { ch[i] = Math.tanh(ch[i] * 1.2) / 1.2; peak = Math.max(peak, Math.abs(ch[i])); }
const gain = process.env.STEM ? 1 : 0.89 / peak; // stems keep true relative level
const data = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) for (let c = 0; c < 2; c++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mix[c][i] * gain)) * 32767), (i * 2 + c) * 2);
const header = Buffer.alloc(44);
header.write("RIFF", 0); header.writeUInt32LE(36 + data.length, 4); header.write("WAVE", 8);
header.write("fmt ", 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(2, 22);
header.writeUInt32LE(SR, 24); header.writeUInt32LE(SR * 4, 28); header.writeUInt16LE(4, 32); header.writeUInt16LE(16, 34);
header.write("data", 36); header.writeUInt32LE(data.length, 40);
writeFileSync(process.argv[2] ?? "soundtrack.wav", Buffer.concat([header, data]));
console.log("wrote soundtrack, peak before gain", peak.toFixed(3));
