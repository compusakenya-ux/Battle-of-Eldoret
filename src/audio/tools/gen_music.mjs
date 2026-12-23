#!/usr/bin/env node
/**
 * Battle of Eldoret: No Turning Back — Shaka Zulu War Drums, Chants & African Orchestra Composer
 * Synthesizes 9 original cues (title, intro, act1, act2, act3, boss, victory, defeat, results)
 * combining physical/formant African percussion (isigubhu bass war drums, ngoma, djembe,
 * cowhide shield stomps, gourd shakers, iron agogo), kudu war horns, highland kalimba/nyatiti,
 * savanna choir pads, orchestral strings/brass, AND real 5-voice isiZulu vocal chant WAV stems
 * from scratch/chants_raw/.
 * Automatically masters every cue to EBU R128 stereo 128 kbps MP3 in public/audio/music/.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SR = 44100;
const TWO_PI = Math.PI * 2;
const ROOT = String.raw`C:\Users\SUBI\.gemini\antigravity\scratch\Battle-of-Eldoret`;
const RAW_DIR = path.join(ROOT, 'scratch', 'music_raw');
const CHANT_DIR = path.join(ROOT, 'scratch', 'chants_raw');
const OUT_DIR = path.join(ROOT, 'public', 'audio', 'music');

fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = makeRng(0x454c4431);
const randS = () => rng() * 2 - 1;
const m2f = (m) => 440 * Math.pow(2, (m - 69) / 12);

const N = {
  D1: 26, F1: 29, G1: 31, A1: 33, Bb1: 34, C2: 36,
  D2: 38, E2: 40, F2: 41, G2: 43, A2: 45, Bb2: 46, C3: 48,
  D3: 50, E3: 52, F3: 53, G3: 55, A3: 57, Bb3: 58, C4: 60,
  D4: 62, E4: 64, F4: 65, G4: 67, A4: 69, Bb4: 70, C5: 72,
  D5: 74, E5: 76, F5: 77, G5: 79, A5: 81,
};

class Biquad {
  constructor() { this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0; this.z1 = 0; this.z2 = 0; }
  setLPF(f, Q = 0.707) {
    const fc = Math.max(20, Math.min(SR * 0.45, f));
    const w0 = TWO_PI * fc / SR, cw = Math.cos(w0), sw = Math.sin(w0), al = sw / (2 * Q), a0 = 1 + al;
    this.b0 = (1 - cw) / 2 / a0; this.b1 = (1 - cw) / a0; this.b2 = (1 - cw) / 2 / a0;
    this.a1 = -2 * cw / a0; this.a2 = (1 - al) / a0;
  }
  setBPF(f, Q = 2.0) {
    const fc = Math.max(20, Math.min(SR * 0.45, f));
    const w0 = TWO_PI * fc / SR, cw = Math.cos(w0), sw = Math.sin(w0), al = sw / (2 * Q), a0 = 1 + al;
    this.b0 = al / a0; this.b1 = 0; this.b2 = -al / a0;
    this.a1 = -2 * cw / a0; this.a2 = (1 - al) / a0;
  }
  setHPF(f, Q = 0.707) {
    const fc = Math.max(15, Math.min(SR * 0.45, f));
    const w0 = TWO_PI * fc / SR, cw = Math.cos(w0), sw = Math.sin(w0), al = sw / (2 * Q), a0 = 1 + al;
    this.b0 = (1 + cw) / 2 / a0; this.b1 = -(1 + cw) / a0; this.b2 = (1 + cw) / 2 / a0;
    this.a1 = -2 * cw / a0; this.a2 = (1 - al) / a0;
  }
  process(x) {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}

function loadStereoWav(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const buf = fs.readFileSync(filePath);
  let pos = 12;
  let channels = 2;
  while (pos < buf.length - 8) {
    const id = buf.toString('ascii', pos, pos + 4);
    const sz = buf.readUInt32LE(pos + 4);
    if (id === 'fmt ') {
      channels = buf.readUInt16LE(pos + 10);
    } else if (id === 'data') {
      const start = pos + 8;
      const samples = Math.floor(sz / 2 / channels);
      const L = new Float32Array(samples);
      const R = new Float32Array(samples);
      for (let i = 0; i < samples; i++) {
        const l = buf.readInt16LE(start + i * channels * 2) / 32768;
        const r = channels > 1 ? buf.readInt16LE(start + (i * channels + 1) * 2) / 32768 : l;
        L[i] = l;
        R[i] = r;
      }
      return { L, R, dur: samples / SR };
    }
    pos += 8 + sz + (sz & 1);
  }
  return null;
}

const CHANTS = {
  siyaya: loadStereoWav(path.join(CHANT_DIR, 'chant_siyaya.wav')),
  bayete: loadStereoWav(path.join(CHANT_DIR, 'chant_bayete.wav')),
  shield: loadStereoWav(path.join(CHANT_DIR, 'chant_shield.wav')),
  victory: loadStereoWav(path.join(CHANT_DIR, 'chant_victory.wav')),
  march: loadStereoWav(path.join(CHANT_DIR, 'chant_march.wav')),
  warcry: loadStereoWav(path.join(CHANT_DIR, 'chant_war_cry.wav')),
};

class MixBus {
  constructor(durSec, loop = false) {
    this.dur = durSec;
    this.loop = loop;
    this.n = Math.round(durSec * SR);
    this.L = new Float32Array(this.n);
    this.R = new Float32Array(this.n);
    this.revL = new Float32Array(this.n);
    this.revR = new Float32Array(this.n);
  }
  add(mono, startSec, gain = 1.0, pan = 0.0, revSend = 0.22) {
    const s0 = Math.round(startSec * SR);
    const p = Math.max(-1, Math.min(1, pan));
    const ang = (p + 1) * 0.25 * Math.PI;
    const gL = gain * Math.cos(ang), gR = gain * Math.sin(ang);
    const rL = gL * revSend, rR = gR * revSend;
    const n = this.n, L = this.L, R = this.R, revL = this.revL, revR = this.revR;
    for (let i = 0; i < mono.length; i++) {
      let idx = s0 + i;
      if (this.loop) {
        idx = idx >= n ? idx % n : idx < 0 ? ((idx % n) + n) % n : idx;
      } else {
        if (idx < 0) continue;
        if (idx >= n) break;
      }
      const s = mono[i];
      L[idx] += s * gL;
      R[idx] += s * gR;
      if (revSend > 0) {
        revL[idx] += s * rL;
        revR[idx] += s * rR;
      }
    }
  }
  addStereo(wav, startSec, gain = 0.85, revSend = 0.18) {
    if (!wav) return;
    const s0 = Math.round(startSec * SR);
    const n = this.n;
    for (let i = 0; i < wav.L.length; i++) {
      let idx = s0 + i;
      if (this.loop) {
        idx = idx >= n ? idx % n : idx < 0 ? ((idx % n) + n) % n : idx;
      } else {
        if (idx < 0) continue;
        if (idx >= n) break;
      }
      const sl = wav.L[i] * gain;
      const sr = wav.R[i] * gain;
      this.L[idx] += sl;
      this.R[idx] += sr;
      if (revSend > 0) {
        this.revL[idx] += sl * revSend;
        this.revR[idx] += sr * revSend;
      }
    }
  }
  applyReverb(wet = 0.28) {
    const tapsL = [1553, 2111, 2909, 3917];
    const tapsR = [1619, 2237, 3041, 4051];
    const dec = [0.58, 0.50, 0.42, 0.34];
    const n = this.n;
    const outL = new Float32Array(n);
    const outR = new Float32Array(n);
    const passes = this.loop ? 2 : 1;
    for (let t = 0; t < tapsL.length; t++) {
      const dL = tapsL[t], dR = tapsR[t], g = dec[t];
      const bufL = new Float32Array(dL), bufR = new Float32Array(dR);
      let pL = 0, pR = 0;
      for (let pass = 0; pass < passes; pass++) {
        for (let i = 0; i < n; i++) {
          const yL = bufL[pL];
          bufL[pL] = this.revL[i] + yL * g;
          pL = (pL + 1) % dL;
          const yR = bufR[pR];
          bufR[pR] = this.revR[i] + yR * g;
          pR = (pR + 1) % dR;
          if (pass === passes - 1) {
            outL[i] += yL * 0.26;
            outR[i] += yR * 0.26;
          }
        }
      }
    }
    const lpL = new Biquad(); lpL.setLPF(4200, 0.7);
    const lpR = new Biquad(); lpR.setLPF(4200, 0.7);
    for (let i = 0; i < n; i++) {
      this.L[i] = Math.tanh((this.L[i] + lpL.process(outL[i]) * wet) * 0.85);
      this.R[i] = Math.tanh((this.R[i] + lpR.process(outR[i]) * wet) * 0.85);
    }
  }
  writeWav(outPath) {
    const n = this.n;
    let peak = 0;
    for (let i = 0; i < n; i++) {
      peak = Math.max(peak, Math.abs(this.L[i]), Math.abs(this.R[i]));
    }
    const scale = peak > 0.001 ? Math.min(1.0, 0.90 / peak) : 1.0;
    const dataLen = n * 4;
    const buf = Buffer.alloc(44 + dataLen);
    buf.write('RIFF', 0);
    buf.writeUInt32LE(36 + dataLen, 4);
    buf.write('WAVE', 8);
    buf.write('fmt ', 12);
    buf.writeUInt32LE(16, 16);
    buf.writeUInt16LE(1, 20);
    buf.writeUInt16LE(2, 22);
    buf.writeUInt32LE(SR, 24);
    buf.writeUInt32LE(SR * 4, 28);
    buf.writeUInt16LE(4, 32);
    buf.writeUInt16LE(16, 34);
    buf.write('data', 36);
    buf.writeUInt32LE(dataLen, 40);
    let o = 44;
    for (let i = 0; i < n; i++) {
      const l = Math.max(-1, Math.min(1, this.L[i] * scale));
      const r = Math.max(-1, Math.min(1, this.R[i] * scale));
      buf.writeInt16LE(Math.round(l * 32767), o);
      buf.writeInt16LE(Math.round(r * 32767), o + 2);
      o += 4;
    }
    fs.writeFileSync(outPath, buf);
  }
}

// --- AUTHENTIC AFRICAN WAR INSTRUMENTS ---

// 1. Isigubhu (Massive double-headed Zulu war bass drum)
function synthIsigubhu(fBase = 62, dur = 0.65, accent = 1.0) {
  const n = Math.round(dur * SR);
  const out = new Float32Array(n);
  const lp = new Biquad(); lp.setLPF(340, 0.8);
  let ph = 0, ph2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = fBase * (1 + 1.55 * Math.exp(-t * 28));
    ph += TWO_PI * f / SR;
    ph2 += TWO_PI * (f * 1.58) / SR;
    const env = Math.exp(-t * 5.2) * (1 - Math.exp(-t * 320));
    const slap = randS() * Math.exp(-t * 68) * 0.42;
    const body = Math.sin(ph) * 0.85 + Math.sin(ph2) * 0.24 * Math.exp(-t * 14);
    out[i] = lp.process((body + slap) * env) * accent;
  }
  return out;
}

// 2. Ngoma / Djembe war drum (bass / tone / slap)
function synthDjembe(type = 'tone', pitchMul = 1.0, accent = 1.0) {
  const dur = type === 'bass' ? 0.38 : type === 'tone' ? 0.26 : 0.16;
  const n = Math.round(dur * SR);
  const out = new Float32Array(n);
  const bp = new Biquad();
  bp.setBPF(type === 'slap' ? 1250 : type === 'tone' ? 420 : 120, type === 'slap' ? 1.5 : 1.1);
  let ph = 0;
  const f0 = (type === 'bass' ? 98 : type === 'tone' ? 215 : 390) * pitchMul;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = f0 * (1 + (type === 'slap' ? 0.9 : 0.55) * Math.exp(-t * 42));
    ph += TWO_PI * f / SR;
    const env = Math.exp(-t * (type === 'bass' ? 9.5 : type === 'tone' ? 14 : 24));
    const skin = Math.sin(ph) * (type === 'slap' ? 0.35 : 0.78) + Math.sin(ph * 2.13) * 0.22;
    const hit = randS() * Math.exp(-t * (type === 'slap' ? 55 : 95)) * (type === 'slap' ? 0.95 : 0.32);
    out[i] = (skin * 0.7 + bp.process(hit + skin * 0.3)) * env * accent;
  }
  return out;
}

// 3. Zulu Cowhide Shield (Isihlangu) Stomp + Spear-Butt Thump!
function synthShieldStomp(accent = 1.0) {
  const n = Math.round(0.22 * SR);
  const out = new Float32Array(n);
  const bp = new Biquad(); bp.setBPF(320, 1.0);
  const hp = new Biquad(); hp.setHPF(900, 0.8);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += TWO_PI * (140 * (1 + 1.1 * Math.exp(-t * 50))) / SR;
    const thud = Math.sin(ph) * Math.exp(-t * 18) * 0.65;
    const hideCrack = (bp.process(randS()) * 0.7 + hp.process(randS()) * 0.35) * Math.exp(-t * 38);
    out[i] = (thud + hideCrack) * accent;
  }
  return out;
}

// 4. Ankle Rattle / Kayamba Gourd Shaker
function synthShaker(dur = 0.11, accent = 0.6) {
  const n = Math.round(dur * SR);
  const out = new Float32Array(n);
  const hp = new Biquad(); hp.setHPF(3400, 0.9);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.sin(Math.min(1, t / (dur * 0.35)) * Math.PI * 0.5) * Math.exp(-t * 28);
    out[i] = hp.process(randS()) * env * accent;
  }
  return out;
}

// 5. Iron Agogo Bell (high / low)
function synthAgogo(high = true, accent = 0.55) {
  const n = Math.round(0.28 * SR);
  const out = new Float32Array(n);
  const f = high ? 784 : 587;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.exp(-t * 14);
    out[i] = (Math.sin(TWO_PI * f * t) * 0.6 + Math.sin(TWO_PI * f * 2.76 * t) * 0.3 + Math.sin(TWO_PI * f * 5.4 * t) * 0.12) * env * accent;
  }
  return out;
}

// 6. African Kudu War Horn (raw, resonant brassy spiral horn!)
function synthKuduHorn(midi, dur = 1.8, accent = 0.9) {
  const n = Math.round(dur * SR);
  const out = new Float32Array(n);
  const f0 = m2f(midi);
  const lp = new Biquad(); lp.setLPF(1600, 1.3);
  const bp = new Biquad(); bp.setBPF(f0 * 2.2, 1.8);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const scoop = 1 - 0.08 * Math.exp(-t * 7.5);
    const vib = 1 + 0.011 * Math.sin(TWO_PI * 5.2 * t) * Math.min(1, t * 2.5);
    ph += TWO_PI * f0 * scoop * vib / SR;
    const att = Math.min(1, t / 0.14);
    const rel = t > dur - 0.35 ? Math.max(0, (dur - t) / 0.35) : 1;
    const env = att * rel;
    let raw = 0;
    for (let h = 1; h <= 7; h++) {
      raw += Math.sin(ph * h) / (h * 0.85);
    }
    const breath = randS() * 0.08;
    out[i] = (lp.process(raw * 0.45 + breath) + bp.process(raw) * 0.25) * env * accent;
  }
  return out;
}

// 7. Highland Nyatiti / Kalimba Plucked Resonance
function synthKalimba(midi, dur = 0.7, accent = 0.6) {
  const n = Math.round(dur * SR);
  const out = new Float32Array(n);
  const f0 = m2f(midi);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.exp(-t * 5.8) * (1 - Math.exp(-t * 400));
    const buzz = Math.sin(TWO_PI * f0 * 6.2 * t) * Math.exp(-t * 28) * 0.14;
    out[i] = (Math.sin(TWO_PI * f0 * t) * 0.72 + Math.sin(TWO_PI * f0 * 2 * t) * 0.24 * Math.exp(-t * 10) + buzz) * env * accent;
  }
  return out;
}

// 8. Warm Savanna Strings / Low War Brass Pad
function synthStrings(midis, dur = 2.5, accent = 0.5, bright = 1400) {
  const n = Math.round(dur * SR);
  const out = new Float32Array(n);
  const lp = new Biquad(); lp.setLPF(bright, 0.9);
  const freqs = midis.map(m2f);
  const phs = freqs.map(() => rng() * TWO_PI);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const att = Math.min(1, t / 0.45);
    const rel = t > dur - 0.55 ? Math.max(0, (dur - t) / 0.55) : 1;
    const env = att * rel;
    let s = 0;
    for (let k = 0; k < freqs.length; k++) {
      const vib = 1 + 0.004 * Math.sin(TWO_PI * (4.6 + k * 0.3) * t);
      phs[k] += TWO_PI * freqs[k] * vib / SR;
      const p = phs[k];
      s += (Math.sin(p) * 0.55 + Math.sin(p * 2) * 0.25 + Math.sin(p * 3) * 0.14 + Math.sin(p * 4) * 0.06);
    }
    out[i] = lp.process(s / Math.max(1, freqs.length)) * env * accent;
  }
  return out;
}

// --- RHYTHM GROOVE ENGINE (SHAKA ZULU WAR DRUMS) ---
function addZuluDrumGroove(bus, startBar, numBars, bpm, intensity = 1.0) {
  const beat = 60 / bpm;
  const barDur = beat * 4;
  const sub = beat / 4; // 16th note
  const bassHit = synthIsigubhu(58, 0.55, 1.0 * intensity);
  const bassLow = synthIsigubhu(50, 0.62, 1.08 * intensity);
  const djB = synthDjembe('bass', 1.0, 0.78 * intensity);
  const djT1 = synthDjembe('tone', 1.0, 0.70 * intensity);
  const djT2 = synthDjembe('tone', 1.15, 0.65 * intensity);
  const djS = synthDjembe('slap', 1.0, 0.72 * intensity);
  const stomp = synthShieldStomp(0.82 * intensity);
  const shk1 = synthShaker(0.10, 0.46 * intensity);
  const shk2 = synthShaker(0.08, 0.28 * intensity);
  const bellHi = synthAgogo(true, 0.36 * intensity);
  const bellLo = synthAgogo(false, 0.34 * intensity);

  for (let b = 0; b < numBars; b++) {
    const tBar = (startBar + b) * barDur;
    // Relentless Zulu war-drum foundation (beats 1, 2.5, 3, 4.5)
    bus.add(b % 2 === 0 ? bassLow : bassHit, tBar + 0 * beat, 0.95, 0.0, 0.22);
    bus.add(bassHit, tBar + 1.5 * beat, 0.78, -0.18, 0.20);
    bus.add(bassHit, tBar + 2.0 * beat, 0.88, 0.14, 0.22);
    bus.add(bassHit, tBar + 3.5 * beat, 0.74, -0.12, 0.18);

    // Cowhide shield stomp on 2 and 4 (classic Shaka Zulu marching cadence!)
    bus.add(stomp, tBar + 1.0 * beat, 0.85, -0.35, 0.24);
    bus.add(stomp, tBar + 3.0 * beat, 0.92, 0.35, 0.24);
    if (intensity > 0.85) {
      bus.add(stomp, tBar + 3.75 * beat, 0.58, 0.15, 0.20);
    }

    // Interlocking 16-step Djembe polyrhythm
    const pat = [
      [0, djB, -0.3], [2, djT1, 0.35], [3, djS, -0.45], [5, djT2, 0.4],
      [6, djT1, -0.25], [8, djB, 0.2], [10, djS, 0.45], [11, djT2, -0.35],
      [13, djT1, 0.3], [14, djS, -0.4], [15, djT2, 0.25],
    ];
    for (const [step, snd, pan] of pat) {
      bus.add(snd, tBar + step * sub, 0.65, pan, 0.18);
    }

    // 16th-note gourd shakers
    for (let s = 0; s < 16; s += 2) {
      bus.add(s % 4 === 0 ? shk1 : shk2, tBar + s * sub, 0.55, s % 4 === 0 ? -0.55 : 0.55, 0.10);
    }

    // Standard African 12/8-feel iron bell timeline
    if (intensity >= 0.7) {
      for (const [step, hi] of [[0, true], [3, false], [6, true], [8, false], [11, true], [14, false]]) {
        bus.add(hi ? bellHi : bellLo, tBar + step * sub, 0.48, hi ? 0.52 : -0.52, 0.14);
      }
    }
  }
}

function addKalimbaOstinato(bus, startBar, numBars, bpm, scale, gain = 0.45) {
  const beat = 60 / bpm;
  const barDur = beat * 4;
  const eighth = beat / 2;
  const idxPat = [0, 2, 4, 2, 5, 4, 2, 1];
  for (let b = 0; b < numBars; b++) {
    const tBar = (startBar + b) * barDur;
    for (let i = 0; i < 8; i++) {
      const note = scale[(idxPat[i] + (b % 2)) % scale.length];
      bus.add(synthKalimba(note, 0.55, 0.62), tBar + i * eighth, gain, i % 2 === 0 ? -0.42 : 0.42, 0.28);
    }
  }
}

// --- RENDER ALL 9 CUES ---

function renderCue(name, dur, loop, fn) {
  console.log(`Composing ${name} (${dur.toFixed(1)}s, loop=${loop})...`);
  const bus = new MixBus(dur, loop);
  fn(bus);
  bus.applyReverb(0.28);
  const rawWav = path.join(RAW_DIR, `${name}.wav`);
  const outMp3 = path.join(OUT_DIR, `${name}.mp3`);
  bus.writeWav(rawWav);
  execFileSync('ffmpeg', [
    '-y', '-v', 'error', '-i', rawWav,
    '-af', 'loudnorm=I=-15:TP=-1.5:LRA=8',
    '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '128k',
    outMp3,
  ]);
  const kb = Math.round(fs.statSync(outMp3).size / 1024);
  console.log(`  -> public/audio/music/${name}.mp3 (${kb} KB)`);
}

// D Dorian / African Pentatonic scale
const D_PENT = [N.D4, N.F4, N.G4, N.A4, N.C5, N.D5];
const D_WAR_CHORDS = [
  [N.D2, N.A2, N.D3, N.F3],
  [N.C2, N.G2, N.C3, N.E3],
  [N.Bb1, N.F2, N.Bb2, N.D3],
  [N.A1, N.E2, N.A2, N.C3],
];

// 1. TITLE — Noble Shaka Zulu War Anthem (16 bars @ 106 BPM = 36.23s seamless loop)
renderCue('title', (16 * 4 * 60) / 106, true, (bus) => {
  const bpm = 106;
  const bar = (4 * 60) / bpm;
  addZuluDrumGroove(bus, 0, 16, bpm, 0.88);
  addKalimbaOstinato(bus, 0, 16, bpm, D_PENT, 0.44);
  for (let i = 0; i < 16; i += 2) {
    const ch = D_WAR_CHORDS[(i / 2) % 4];
    bus.add(synthStrings(ch, bar * 2.1, 0.56, 1500), i * bar, 0.72, 0.0, 0.35);
  }
  // Kudu war horn hero motif
  bus.add(synthKuduHorn(N.D3, 2.2, 0.85), 0.2 * bar, 0.72, -0.25, 0.35);
  bus.add(synthKuduHorn(N.A3, 2.0, 0.85), 4.0 * bar, 0.70, 0.25, 0.35);
  bus.add(synthKuduHorn(N.F3, 2.4, 0.88), 8.0 * bar, 0.76, -0.20, 0.35);
  bus.add(synthKuduHorn(N.D3, 2.8, 0.90), 12.0 * bar, 0.78, 0.0, 0.38);
  // Real 5-voice isiZulu Warrior Chants!
  bus.addStereo(CHANTS.march, 2.0 * bar, 0.72, 0.22);
  bus.addStereo(CHANTS.siyaya, 6.0 * bar, 0.76, 0.22);
  bus.addStereo(CHANTS.bayete, 10.0 * bar, 0.76, 0.22);
  bus.addStereo(CHANTS.warcry, 13.5 * bar, 0.74, 0.22);
});

// 2. INTRO — Cinematic 1900 Eldoret Opening (~34 s non-loop)
renderCue('intro', 34.0, false, (bus) => {
  const bpm = 96;
  const bar = (4 * 60) / bpm;
  // Soft savanna highland opening (0-12s) -> rising tension (12-22s) -> full Zulu war drums (22-34s)
  addKalimbaOstinato(bus, 0, 8, bpm, D_PENT, 0.48);
  bus.add(synthStrings([N.D2, N.A2, N.D3, N.F3], 7.0, 0.58, 1200), 0.0, 0.72, 0, 0.40);
  bus.add(synthStrings([N.Bb1, N.F2, N.Bb2, N.D3], 7.0, 0.62, 1350), 6.5, 0.75, 0, 0.40);
  bus.add(synthStrings([N.G1, N.D2, N.G2, N.Bb2], 7.0, 0.68, 1500), 13.0, 0.78, 0, 0.40);
  bus.add(synthStrings([N.A1, N.E2, N.A2, N.D3], 7.0, 0.76, 1750), 19.5, 0.82, 0, 0.40);
  bus.add(synthStrings([N.D2, N.A2, N.D3, N.A3], 8.0, 0.82, 2000), 26.0, 0.85, 0, 0.42);
  addZuluDrumGroove(bus, 5, 8, bpm, 0.92);
  bus.add(synthKuduHorn(N.D3, 2.8, 0.85), 1.5, 0.62, -0.3, 0.40);
  bus.add(synthKuduHorn(N.A2, 3.0, 0.92), 14.5, 0.78, 0.3, 0.38);
  bus.add(synthKuduHorn(N.D3, 3.2, 0.95), 25.5, 0.86, 0.0, 0.40);
  bus.addStereo(CHANTS.march, 21.0, 0.58, 0.25);
  bus.addStereo(CHANTS.siyaya, 28.0, 0.80, 0.25);
});

// 3. ACT I — The Western Crossing (16 bars @ 116 BPM = 33.10s loop)
renderCue('act1', (16 * 4 * 60) / 116, true, (bus) => {
  const bpm = 116;
  const bar = (4 * 60) / bpm;
  addZuluDrumGroove(bus, 0, 16, bpm, 0.95);
  addKalimbaOstinato(bus, 0, 16, bpm, D_PENT, 0.42);
  for (let i = 0; i < 16; i += 2) {
    bus.add(synthStrings(D_WAR_CHORDS[(i / 2) % 4], bar * 2.05, 0.54, 1550), i * bar, 0.70, 0, 0.30);
  }
  bus.add(synthKuduHorn(N.D3, 1.8, 0.86), 0.0, 0.74, -0.25, 0.32);
  bus.add(synthKuduHorn(N.G3, 1.8, 0.86), 8.0 * bar, 0.74, 0.25, 0.32);
  bus.addStereo(CHANTS.siyaya, 1.5 * bar, 0.82, 0.22);
  bus.addStereo(CHANTS.march, 6.0 * bar, 0.78, 0.22);
  bus.addStereo(CHANTS.bayete, 10.0 * bar, 0.82, 0.22);
  bus.addStereo(CHANTS.warcry, 13.5 * bar, 0.80, 0.22);
});

// 4. ACT II — Homesteads & Cattle Kraals (16 bars @ 124 BPM = 30.97s loop)
renderCue('act2', (16 * 4 * 60) / 124, true, (bus) => {
  const bpm = 124;
  const bar = (4 * 60) / bpm;
  addZuluDrumGroove(bus, 0, 16, bpm, 1.02);
  addKalimbaOstinato(bus, 0, 16, bpm, [N.D4, N.F4, N.G4, N.A4, N.Bb4, N.D5], 0.40);
  for (let i = 0; i < 16; i += 2) {
    bus.add(synthStrings(D_WAR_CHORDS[(i / 2) % 4], bar * 2.05, 0.58, 1750), i * bar, 0.74, 0, 0.30);
  }
  bus.add(synthKuduHorn(N.F3, 1.6, 0.90), 0.0, 0.78, 0.28, 0.30);
  bus.add(synthKuduHorn(N.A3, 1.7, 0.92), 4.0 * bar, 0.78, -0.28, 0.30);
  bus.add(synthKuduHorn(N.D3, 1.8, 0.94), 8.0 * bar, 0.80, 0.0, 0.32);
  bus.addStereo(CHANTS.bayete, 1.0 * bar, 0.86, 0.22);
  bus.addStereo(CHANTS.warcry, 5.5 * bar, 0.86, 0.22);
  bus.addStereo(CHANTS.siyaya, 9.5 * bar, 0.88, 0.22);
  bus.addStereo(CHANTS.shield, 13.0 * bar, 0.82, 0.22);
});

// 5. ACT III — The Royal Kraal (16 bars @ 130 BPM = 29.54s loop)
renderCue('act3', (16 * 4 * 60) / 130, true, (bus) => {
  const bpm = 130;
  const bar = (4 * 60) / bpm;
  addZuluDrumGroove(bus, 0, 16, bpm, 1.08);
  for (let i = 0; i < 16; i += 2) {
    const ch = [
      [N.D2, N.A2, N.D3, N.F3],
      [N.Bb1, N.F2, N.Bb2, N.D3],
      [N.G1, N.D2, N.G2, N.Bb2],
      [N.A1, N.E2, N.A2, N.Cs3 || 49],
    ][(i / 2) % 4];
    bus.add(synthStrings(ch, bar * 2.05, 0.65, 1950), i * bar, 0.78, 0, 0.32);
  }
  bus.add(synthKuduHorn(N.D2, 2.2, 0.95), 0.0, 0.86, -0.2, 0.35);
  bus.add(synthKuduHorn(N.A2, 2.0, 0.95), 4.0 * bar, 0.84, 0.2, 0.35);
  bus.add(synthKuduHorn(N.D3, 2.2, 0.98), 8.0 * bar, 0.88, 0.0, 0.35);
  bus.addStereo(CHANTS.warcry, 1.0 * bar, 0.88, 0.22);
  bus.addStereo(CHANTS.siyaya, 5.0 * bar, 0.90, 0.22);
  bus.addStereo(CHANTS.bayete, 9.5 * bar, 0.90, 0.22);
  bus.addStereo(CHANTS.warcry, 13.0 * bar, 0.90, 0.22);
});

// 6. BOSS / ACT IV — Across The Eastern River Bank (16 bars @ 136 BPM = 28.24s loop)
renderCue('boss', (16 * 4 * 60) / 136, true, (bus) => {
  const bpm = 136;
  const bar = (4 * 60) / bpm;
  addZuluDrumGroove(bus, 0, 16, bpm, 1.15);
  for (let i = 0; i < 16; i += 2) {
    bus.add(synthStrings(D_WAR_CHORDS[(i / 2) % 4], bar * 2.05, 0.72, 2200), i * bar, 0.82, 0, 0.34);
  }
  for (let b = 0; b < 16; b += 4) {
    bus.add(synthKuduHorn(b % 8 === 0 ? N.D2 : N.A2, 2.0, 1.0), b * bar, 0.90, 0, 0.36);
    bus.add(synthKuduHorn(b % 8 === 0 ? N.D3 : N.F3, 1.8, 0.92), (b + 2) * bar, 0.84, b % 8 === 0 ? -0.3 : 0.3, 0.34);
  }
  bus.addStereo(CHANTS.siyaya, 0.5 * bar, 0.92, 0.22);
  bus.addStereo(CHANTS.warcry, 4.5 * bar, 0.94, 0.22);
  bus.addStereo(CHANTS.bayete, 8.5 * bar, 0.94, 0.22);
  bus.addStereo(CHANTS.siyaya, 12.5 * bar, 0.94, 0.22);
});

// 7. VICTORY — Eldoret Liberated Sunrise & Zulu Celebration Song (~25s non-loop)
renderCue('victory', 25.0, false, (bus) => {
  const bpm = 104;
  addZuluDrumGroove(bus, 1, 9, bpm, 0.84);
  addKalimbaOstinato(bus, 0, 10, bpm, [N.D4, N.E4, N.G4, N.A4, N.D5, N.E5], 0.52);
  bus.add(synthStrings([N.D2, N.A2, N.D3, N.F3 || 54], 6.5, 0.70, 2000), 0.0, 0.80, 0, 0.42);
  bus.add(synthStrings([N.G2, N.D3, N.G3, N.A3], 6.5, 0.74, 2100), 6.0, 0.82, 0, 0.42);
  bus.add(synthStrings([N.A2, N.E3, N.A3, N.D4], 6.5, 0.78, 2200), 12.0, 0.84, 0, 0.42);
  bus.add(synthStrings([N.D2, N.A2, N.D3, N.A3, N.D4], 7.0, 0.85, 2400), 18.0, 0.88, 0, 0.45);
  bus.add(synthKuduHorn(N.D3, 2.8, 0.88), 1.0, 0.76, -0.25, 0.40);
  bus.add(synthKuduHorn(N.A3, 3.2, 0.92), 11.5, 0.82, 0.25, 0.40);
  bus.addStereo(CHANTS.victory, 4.5, 0.88, 0.28);
  bus.addStereo(CHANTS.victory, 15.0, 0.92, 0.30);
});

// 8. DEFEAT — Solemn War Drum Toll (~9s)
renderCue('defeat', 9.0, false, (bus) => {
  const lowDrum = synthIsigubhu(48, 0.95, 0.95);
  bus.add(lowDrum, 0.2, 0.95, 0, 0.40);
  bus.add(lowDrum, 2.2, 0.85, 0, 0.40);
  bus.add(lowDrum, 4.4, 0.78, 0, 0.40);
  bus.add(synthStrings([N.D2, N.A2, N.F3], 4.8, 0.65, 950), 0.0, 0.76, 0, 0.45);
  bus.add(synthStrings([N.Bb1, N.F2, N.D3], 4.8, 0.62, 850), 4.2, 0.72, 0, 0.45);
  bus.add(synthKuduHorn(N.D2, 3.8, 0.82), 0.8, 0.70, 0, 0.45);
});

// 9. RESULTS — Celebratory Highland Hearth Drums & Kalimba (8 bars @ 108 BPM = 17.78s loop)
renderCue('results', (8 * 4 * 60) / 108, true, (bus) => {
  const bpm = 108;
  const bar = (4 * 60) / bpm;
  addZuluDrumGroove(bus, 0, 8, bpm, 0.76);
  addKalimbaOstinato(bus, 0, 8, bpm, D_PENT, 0.56);
  for (let i = 0; i < 8; i += 2) {
    bus.add(synthStrings(D_WAR_CHORDS[(i / 2) % 4], bar * 2.1, 0.56, 1700), i * bar, 0.70, 0, 0.35);
  }
  bus.addStereo(CHANTS.victory, 1.0 * bar, 0.76, 0.26);
  bus.addStereo(CHANTS.bayete, 5.0 * bar, 0.72, 0.24);
});

console.log('All 9 Zulu war drum & chant music cues rendered and mastered!');
