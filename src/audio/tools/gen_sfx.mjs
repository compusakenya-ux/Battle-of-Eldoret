#!/usr/bin/env node
/**
 * Battle of Eldoret: No Turning Back — Custom 1900 African War & Savannah SFX Generator
 * Synthesizes 38 bespoke SFX (archery, iklwa spear, cowhide shields, war horns, river water,
 * savannah birds/wind, campfire, cattle kraal, water splashes, King Kaunda roars/slams, UI)
 * into public/audio/sfx/*.mp3.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SR = 44100;
const TWO_PI = Math.PI * 2;
const ROOT = String.raw`C:\Users\SUBI\.gemini\antigravity\scratch\Battle-of-Eldoret`;
const RAW_DIR = path.join(ROOT, 'scratch', 'sfx_raw');
const OUT_DIR = path.join(ROOT, 'public', 'audio', 'sfx');

fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

let seed = 0x5A554C55;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const randS = () => rand() * 2 - 1;

class Biquad {
  constructor() { this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0; this.z1 = 0; this.z2 = 0; }
  setLPF(f, Q = 0.707) {
    const fc = Math.max(20, Math.min(SR * 0.45, f));
    const w0 = TWO_PI * fc / SR, cw = Math.cos(w0), sw = Math.sin(w0), al = sw / (2 * Q), a0 = 1 + al;
    this.b0 = (1 - cw) / 2 / a0; this.b1 = (1 - cw) / a0; this.b2 = (1 - cw) / 2 / a0;
    this.a1 = -2 * cw / a0; this.a2 = (1 - al) / a0;
  }
  setBPF(f, Q = 1.8) {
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

function saveSfx(name, dur, fillFn) {
  const n = Math.round(dur * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  fillFn(L, R, n);
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const sc = peak > 0.001 ? Math.min(1.0, 0.88 / peak) : 1.0;

  const dataLen = n * 4;
  const buf = Buffer.alloc(44 + dataLen);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + dataLen, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(dataLen, 40);
  let o = 44;
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * sc)) * 32767), o);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * sc)) * 32767), o + 2);
    o += 4;
  }
  const wavPath = path.join(RAW_DIR, `${name}.wav`);
  const mp3Path = path.join(OUT_DIR, `${name}.mp3`);
  fs.writeFileSync(wavPath, buf);
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', wavPath, '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '112k', mp3Path]);
}

// Bow Draw (wooden creak + leather tension)
saveSfx('bowDraw', 0.45, (L, R, n) => {
  const bp = new Biquad(); bp.setBPF(380, 2.5);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.sin(Math.min(1, t / 0.45) * Math.PI);
    const creak = Math.sin(TWO_PI * (120 + t * 180) * t) * (0.5 + 0.5 * Math.sin(TWO_PI * 24 * t));
    const s = (bp.process(randS()) * 0.55 + creak * 0.25) * env;
    L[i] = s; R[i] = s * 0.95;
  }
});

// Bow Release (crisp bowstring twang)
saveSfx('bowRelease', 0.28, (L, R, n) => {
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = 185 + 90 * Math.exp(-t * 30);
    ph += TWO_PI * f / SR;
    const env = Math.exp(-t * 16);
    const s = (Math.sin(ph) * 0.65 + Math.sin(ph * 2.02) * 0.35 + randS() * Math.exp(-t * 55) * 0.5) * env;
    L[i] = s; R[i] = s;
  }
});

// Arrow Whoosh
saveSfx('arrowWhoosh', 0.34, (L, R, n) => {
  const bp = new Biquad();
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    bp.setBPF(1800 - t * 2800, 1.8);
    const env = Math.sin((t / 0.34) * Math.PI);
    const s = bp.process(randS()) * env;
    L[i] = s * (1 - t * 0.8); R[i] = s * (0.4 + t * 1.4);
  }
});

// Iklwa Spear Slash (visceral close-quarters blade swoosh + iron ring)
saveSfx('spearSlash', 0.32, (L, R, n) => {
  const bp = new Biquad();
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    bp.setBPF(2600 - t * 5200, 1.6);
    const env = Math.sin(Math.min(1, t / 0.26) * Math.PI) * Math.exp(-t * 4);
    const ring = (Math.sin(TWO_PI * 1920 * t) + Math.sin(TWO_PI * 2840 * t) * 0.5) * Math.exp(-t * 22) * 0.24;
    const s = bp.process(randS()) * env + ring;
    L[i] = s; R[i] = s * 0.92;
  }
});

// Spear Throw
saveSfx('spearThrow', 0.38, (L, R, n) => {
  const bp = new Biquad();
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    bp.setBPF(1100 - t * 1500, 1.4);
    const env = Math.sin((t / 0.38) * Math.PI);
    const s = bp.process(randS()) * env;
    L[i] = s; R[i] = s;
  }
});

// Cowhide Shield Clash (Zulu battle impact!)
saveSfx('shieldClash', 0.36, (L, R, n) => {
  const bp = new Biquad(); bp.setBPF(480, 1.2);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += TWO_PI * (145 * (1 + 0.8 * Math.exp(-t * 45))) / SR;
    const thump = Math.sin(ph) * Math.exp(-t * 16) * 0.75;
    const wood = bp.process(randS()) * Math.exp(-t * 24) * 0.8;
    const iron = Math.sin(TWO_PI * 1680 * t) * Math.exp(-t * 32) * 0.25;
    const s = thump + wood + iron;
    L[i] = s; R[i] = s * 0.96;
  }
});

// Hit Flesh / Impact
saveSfx('hitFlesh', 0.22, (L, R, n) => {
  const lp = new Biquad(); lp.setLPF(420, 0.9);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const s = (Math.sin(TWO_PI * (120 * Math.exp(-t * 16)) * t) * 0.8 + lp.process(randS()) * 0.5) * Math.exp(-t * 22);
    L[i] = s; R[i] = s;
  }
});

saveSfx('hitShield', 0.26, (L, R, n) => {
  const bp = new Biquad(); bp.setBPF(620, 1.5);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const s = (Math.sin(TWO_PI * 220 * t) * 0.5 + bp.process(randS()) * 0.85) * Math.exp(-t * 19);
    L[i] = s; R[i] = s;
  }
});

saveSfx('hitWood', 0.24, (L, R, n) => {
  const bp = new Biquad(); bp.setBPF(840, 2.2);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const s = (Math.sin(TWO_PI * 310 * t) * 0.4 + bp.process(randS()) * 0.9) * Math.exp(-t * 24);
    L[i] = s; R[i] = s;
  }
});

saveSfx('hitStone', 0.25, (L, R, n) => {
  const hp = new Biquad(); hp.setHPF(1400, 1.0);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const s = (Math.sin(TWO_PI * 1950 * t) * 0.35 + hp.process(randS()) * 0.8) * Math.exp(-t * 25);
    L[i] = s; R[i] = s;
  }
});

// Bullseye / Golden chime
saveSfx('bullseye', 0.52, (L, R, n) => {
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const s = (Math.sin(TWO_PI * 880 * t) * 0.45 + Math.sin(TWO_PI * 1318.5 * t) * 0.4 + Math.sin(TWO_PI * 1760 * t) * 0.35) * Math.exp(-t * 7.5);
    L[i] = s; R[i] = s;
  }
});

saveSfx('comboUp', 0.44, (L, R, n) => {
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = t < 0.14 ? 587.3 : t < 0.28 ? 784.0 : 1174.6;
    const s = (Math.sin(TWO_PI * f * t) * 0.65 + Math.sin(TWO_PI * f * 2 * t) * 0.25) * Math.exp(-t * 5.2);
    L[i] = s; R[i] = s;
  }
});

// King Kaunda Roar, Stomp, Slam, Hurt, Rout
saveSfx('kingRoar', 1.55, (L, R, n) => {
  const lp = new Biquad(); lp.setLPF(780, 1.2);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = 92 - 22 * (t / 1.55) + 9 * Math.sin(TWO_PI * 7 * t);
    ph += TWO_PI * f / SR;
    const env = Math.min(1, t / 0.12) * Math.exp(-Math.max(0, t - 0.35) * 2.2);
    const growl = Math.tanh((Math.sin(ph) + Math.sin(ph * 2) * 0.5 + randS() * 0.45) * 2.2);
    const s = lp.process(growl) * env;
    L[i] = s; R[i] = s * 0.98;
  }
});

saveSfx('kingStomp', 0.55, (L, R, n) => {
  const lp = new Biquad(); lp.setLPF(210, 0.8);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += TWO_PI * (65 * (1 + 1.8 * Math.exp(-t * 26))) / SR;
    const s = lp.process(Math.sin(ph) * 0.9 + randS() * 0.45 * Math.exp(-t * 18)) * Math.exp(-t * 6.5);
    L[i] = s; R[i] = s;
  }
});

saveSfx('kingSlam', 0.95, (L, R, n) => {
  const lp = new Biquad(); lp.setLPF(420, 0.9);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += TWO_PI * (78 * (1 + 2.2 * Math.exp(-t * 22))) / SR;
    const boom = Math.sin(ph) * Math.exp(-t * 4.5);
    const crack = randS() * Math.exp(-t * 16) * 0.8;
    const s = Math.tanh(lp.process(boom + crack) * 1.6);
    L[i] = s; R[i] = s;
  }
});

saveSfx('kingHurt', 0.58, (L, R, n) => {
  const bp = new Biquad(); bp.setBPF(280, 1.4);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += TWO_PI * (125 - t * 55) / SR;
    const s = bp.process(Math.tanh((Math.sin(ph) + randS() * 0.35) * 2.0)) * Math.exp(-t * 4.8);
    L[i] = s; R[i] = s;
  }
});

saveSfx('kingRout', 1.8, (L, R, n) => {
  const lp = new Biquad(); lp.setLPF(650, 1.0);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += TWO_PI * (115 * Math.exp(-t * 0.45)) / SR;
    const env = Math.min(1, t / 0.1) * Math.exp(-t * 1.4);
    const s = lp.process(Math.sin(ph) * 0.7 + randS() * 0.35) * env;
    L[i] = s; R[i] = s;
  }
});

// Warrior Shout / Down / Enemy Arrow / Player Hurt / Dodge / Footstep / Water Splash
saveSfx('soldierShout', 0.42, (L, R, n) => {
  const bp = new Biquad(); bp.setBPF(620, 2.2);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += TWO_PI * (210 + 40 * Math.sin(t * 18)) / SR;
    const s = bp.process(Math.tanh(Math.sin(ph) * 2.4 + randS() * 0.25)) * Math.sin((t / 0.42) * Math.PI);
    L[i] = s; R[i] = s;
  }
});

saveSfx('soldierDown', 0.38, (L, R, n) => {
  const lp = new Biquad(); lp.setLPF(520, 1.0);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += TWO_PI * (175 - t * 180) / SR;
    const s = lp.process(Math.sin(ph) * 0.65 + randS() * 0.4) * Math.exp(-t * 8.5);
    L[i] = s; R[i] = s;
  }
});

saveSfx('enemyArrow', 0.26, (L, R, n) => {
  const bp = new Biquad(); bp.setBPF(1450, 2.0);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const s = bp.process(randS()) * Math.sin((t / 0.26) * Math.PI);
    L[i] = s; R[i] = s;
  }
});

saveSfx('playerHurt', 0.32, (L, R, n) => {
  const lp = new Biquad(); lp.setLPF(420, 1.0);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const s = (Math.sin(TWO_PI * (150 - t * 140) * t) * 0.7 + lp.process(randS()) * 0.5) * Math.exp(-t * 12);
    L[i] = s; R[i] = s;
  }
});

saveSfx('playerDodge', 0.26, (L, R, n) => {
  const bp = new Biquad();
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    bp.setBPF(750 + t * 1400, 1.4);
    const s = bp.process(randS()) * Math.sin((t / 0.26) * Math.PI);
    L[i] = s; R[i] = s;
  }
});

saveSfx('footstep', 0.14, (L, R, n) => {
  const lp = new Biquad(); lp.setLPF(380, 0.9);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const s = lp.process(randS()) * Math.exp(-t * 32);
    L[i] = s; R[i] = s;
  }
});

saveSfx('waterSplash', 0.52, (L, R, n) => {
  const bp = new Biquad(); bp.setBPF(1150, 0.9);
  const lp = new Biquad(); lp.setLPF(320, 0.8);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.03) * Math.exp(-t * 5.8);
    const s = (bp.process(randS()) * 0.75 + lp.process(randS()) * 0.55) * env;
    L[i] = s; R[i] = s * 0.94;
  }
});

// African Kudu War Horn Blast!
saveSfx('warHorn', 1.65, (L, R, n) => {
  const lp = new Biquad(); lp.setLPF(1650, 1.3);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = 146.8 * (1 - 0.1 * Math.exp(-t * 8)) * (1 + 0.012 * Math.sin(TWO_PI * 5.4 * t));
    ph += TWO_PI * f / SR;
    const env = Math.min(1, t / 0.12) * (t > 1.25 ? Math.max(0, (1.65 - t) / 0.4) : 1);
    let raw = 0;
    for (let h = 1; h <= 7; h++) raw += Math.sin(ph * h) / (h * 0.85);
    const s = lp.process(raw * 0.48 + randS() * 0.06) * env;
    L[i] = s; R[i] = s;
  }
});

saveSfx('crowdCheer', 2.2, (L, R, n) => {
  const bp1 = new Biquad(); bp1.setBPF(680, 1.2);
  const bp2 = new Biquad(); bp2.setBPF(1420, 1.5);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.25) * (t > 1.5 ? Math.max(0, (2.2 - t) / 0.7) : 1);
    const mod = 0.75 + 0.25 * Math.sin(TWO_PI * 4.2 * t);
    L[i] = (bp1.process(randS()) * 0.65 + bp2.process(randS()) * 0.45) * env * mod;
    R[i] = (bp1.process(randS()) * 0.55 + bp2.process(randS()) * 0.55) * env * mod;
  }
});

saveSfx('fireBurst', 0.65, (L, R, n) => {
  const lp = new Biquad(); lp.setLPF(680, 0.8);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const s = lp.process(randS()) * Math.exp(-t * 5.2);
    L[i] = s; R[i] = s;
  }
});

// Authentic Ankole Cattle Lowing (for the 1900 village cattle kraals!)
saveSfx('cattleMoo', 1.45, (L, R, n) => {
  const bp = new Biquad(); bp.setBPF(340, 2.4);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = 108 + 18 * Math.sin(Math.PI * (t / 1.45)) - 14 * (t / 1.45);
    ph += TWO_PI * f / SR;
    const env = Math.sin(Math.PI * (t / 1.45)) * Math.min(1, t / 0.15);
    const raw = Math.sin(ph) * 0.5 + Math.sin(ph * 2) * 0.35 + Math.sin(ph * 3) * 0.25 + Math.sin(ph * 4) * 0.15;
    const s = bp.process(raw) * env;
    L[i] = s; R[i] = s;
  }
});

// UI & Stingers
saveSfx('uiClick', 0.09, (L, R, n) => {
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const s = (Math.sin(TWO_PI * 520 * t) + Math.sin(TWO_PI * 1040 * t) * 0.4) * Math.exp(-t * 48);
    L[i] = s; R[i] = s;
  }
});

saveSfx('uiHover', 0.07, (L, R, n) => {
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const s = Math.sin(TWO_PI * 760 * t) * Math.exp(-t * 62);
    L[i] = s; R[i] = s;
  }
});

saveSfx('uiScore', 0.24, (L, R, n) => {
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const s = (Math.sin(TWO_PI * 660 * t) + Math.sin(TWO_PI * 990 * t) * 0.5) * Math.exp(-t * 14);
    L[i] = s; R[i] = s;
  }
});

saveSfx('uiRating', 0.55, (L, R, n) => {
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const s = (Math.sin(TWO_PI * 587.3 * t) + Math.sin(TWO_PI * 880 * t) * 0.6 + Math.sin(TWO_PI * 1174.6 * t) * 0.4) * Math.exp(-t * 6.0);
    L[i] = s; R[i] = s;
  }
});

saveSfx('heartbeat', 0.58, (L, R, n) => {
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const b1 = Math.sin(TWO_PI * 58 * t) * Math.exp(-t * 22);
    const b2 = t > 0.18 ? Math.sin(TWO_PI * 52 * (t - 0.18)) * Math.exp(-(t - 0.18) * 20) * 0.78 : 0;
    L[i] = b1 + b2; R[i] = b1 + b2;
  }
});

saveSfx('victoryStinger', 2.0, (L, R, n) => {
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const s = (Math.sin(TWO_PI * 293.66 * t) * 0.4 + Math.sin(TWO_PI * 440 * t) * 0.35 + Math.sin(TWO_PI * 587.3 * t) * 0.35 + Math.sin(TWO_PI * 739.99 * t) * 0.25) * Math.min(1, t / 0.08) * Math.exp(-t * 1.4);
    L[i] = s; R[i] = s;
  }
});

saveSfx('defeatStinger', 1.8, (L, R, n) => {
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const s = (Math.sin(TWO_PI * 146.8 * t) * 0.5 + Math.sin(TWO_PI * 174.6 * t) * 0.4 + Math.sin(TWO_PI * 220 * t) * 0.3) * Math.min(1, t / 0.1) * Math.exp(-t * 1.6);
    L[i] = s; R[i] = s;
  }
});

// Looping Ambiences: Savannah Wind & Highland Birds, Rushing River, Hearth Fire
saveSfx('savannahAmbience', 8.0, (L, R, n) => {
  const lpL = new Biquad(); lpL.setLPF(380, 0.7);
  const lpR = new Biquad(); lpR.setLPF(420, 0.7);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const swell = 0.65 + 0.35 * Math.sin(TWO_PI * (t / 8.0));
    let wL = lpL.process(randS()) * 0.32 * swell;
    let wR = lpR.process(randS()) * 0.32 * swell;
    // Distant highland bird trills
    if ((t > 1.4 && t < 1.85) || (t > 5.2 && t < 5.65)) {
      const bt = t < 3 ? t - 1.4 : t - 5.2;
      const chirp = Math.sin(TWO_PI * (2450 + 480 * Math.sin(TWO_PI * 14 * bt)) * bt) * Math.sin((bt / 0.45) * Math.PI) * 0.08;
      wL += chirp * (t < 3 ? 0.9 : 0.3);
      wR += chirp * (t < 3 ? 0.3 : 0.9);
    }
    L[i] = wL; R[i] = wR;
  }
});

saveSfx('riverLoop', 6.0, (L, R, n) => {
  const bpL = new Biquad(); bpL.setBPF(620, 0.65);
  const bpR = new Biquad(); bpR.setBPF(740, 0.65);
  const lp = new Biquad(); lp.setLPF(240, 0.7);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const flow = 0.8 + 0.2 * Math.sin(TWO_PI * (t / 3.0));
    const rumble = lp.process(randS()) * 0.35;
    L[i] = (bpL.process(randS()) * 0.55 + rumble) * flow;
    R[i] = (bpR.process(randS()) * 0.55 + rumble) * flow;
  }
});

saveSfx('fireLoop', 6.0, (L, R, n) => {
  const lp = new Biquad(); lp.setLPF(280, 0.8);
  const hp = new Biquad(); hp.setHPF(2800, 1.0);
  for (let i = 0; i < n; i++) {
    const crackle = rand() > 0.996 ? randS() * 0.9 : 0;
    const base = lp.process(randS()) * 0.42 + hp.process(crackle) * 0.7;
    L[i] = base; R[i] = base * 0.92;
  }
});

console.log('All 38 Eldoret SFX generated and mastered!');
