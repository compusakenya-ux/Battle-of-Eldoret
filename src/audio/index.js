// Battle of Eldoret: No Turning Back — Web Audio API Runtime
// Handles Zulu war drums/chants music cues, positional 3D combat SFX, river/savannah ambience,
// and automatic voice ducking for Morgan Freeman / James Earl Jones style voiceovers.

import { LINES } from './lines.js';

export const MUSIC_CUES = {
  title:   { url: './audio/music/title.mp3',   loop: true,  gain: 0.90 },
  intro:   { url: './audio/music/intro.mp3',   loop: false, gain: 0.92 },
  act1:    { url: './audio/music/act1.mp3',    loop: true,  gain: 0.90 },
  act2:    { url: './audio/music/act2.mp3',    loop: true,  gain: 0.92 },
  act3:    { url: './audio/music/act3.mp3',    loop: true,  gain: 0.94 },
  boss:    { url: './audio/music/boss.mp3',    loop: true,  gain: 0.96 },
  victory: { url: './audio/music/victory.mp3', loop: false, gain: 0.95 },
  defeat:  { url: './audio/music/defeat.mp3',  loop: false, gain: 0.90 },
  results: { url: './audio/music/results.mp3', loop: true,  gain: 0.88 },
};

export const SFX_LIST = [
  'bowDraw', 'bowRelease', 'arrowWhoosh',
  'spearSlash', 'spearThrow', 'shieldClash',
  'hitFlesh', 'hitShield', 'hitWood', 'hitStone',
  'bullseye', 'comboUp',
  'kingRoar', 'kingStomp', 'kingSlam', 'kingHurt', 'kingRout',
  'soldierShout', 'soldierDown', 'enemyArrow',
  'playerHurt', 'playerDodge', 'footstep', 'waterSplash',
  'warHorn', 'crowdCheer', 'fireBurst',
  'zuluChantCharge', 'zuluChantFlank', 'zuluChantHold', 'zuluVictorySong',
  'uiClick', 'uiHover', 'uiScore', 'uiRating',
  'heartbeat', 'victoryStinger', 'defeatStinger',
  'savannahAmbience', 'riverLoop', 'fireLoop', 'cattleMoo',
];

const LOOPING_SFX = new Set(['savannahAmbience', 'riverLoop', 'fireLoop']);

const JITTER_SFX = new Map([
  ['footstep', 0.10],
  ['waterSplash', 0.12],
  ['arrowWhoosh', 0.07],
  ['bowRelease', 0.05],
  ['spearSlash', 0.09],
  ['spearThrow', 0.07],
  ['shieldClash', 0.09],
  ['hitFlesh', 0.08],
  ['hitShield', 0.08],
  ['hitWood', 0.09],
  ['hitStone', 0.09],
  ['enemyArrow', 0.07],
  ['soldierShout', 0.12],
  ['soldierDown', 0.09],
  ['cattleMoo', 0.10],
]);

const SFX_TRIM = {
  savannahAmbience: 0.44,
  riverLoop: 0.42,
  fireLoop: 0.42,
  footstep: 0.52,
  waterSplash: 0.72,
  uiHover: 0.52,
  uiClick: 0.72,
  bowDraw: 0.70,
  arrowWhoosh: 0.78,
  spearSlash: 0.86,
  shieldClash: 0.88,
  kingRoar: 1.08,
  kingSlam: 1.10,
  kingStomp: 1.02,
  warHorn: 1.02,
  zuluChantCharge: 0.96,
  zuluChantFlank: 0.96,
  zuluChantHold: 0.96,
  zuluVictorySong: 0.98,
  bullseye: 1.04,
  cattleMoo: 0.58,
};

function clamp01(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1;
}

function fetchArrayBuffer(url) {
  return fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return res.arrayBuffer();
    })
    .catch(() => new Promise((resolve, reject) => {
      try {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', url, true);
        xhr.responseType = 'arraybuffer';
        xhr.onload = () => {
          if (xhr.status === 0 || (xhr.status >= 200 && xhr.status < 300)) resolve(xhr.response);
          else reject(new Error(`XHR ${xhr.status} for ${url}`));
        };
        xhr.onerror = () => reject(new Error(`XHR error for ${url}`));
        xhr.send();
      } catch (err) {
        reject(err);
      }
    }));
}

let ctx = null;
let masterGain = null;
let musicBus = null;
let musicDuckGain = null;
let sfxBus = null;
let voiceBus = null;
let limiter = null;

const volumes = { master: 0.92, music: 0.74, sfx: 0.92, voice: 1.0 };
const bufferCache = new Map();
const loadingCache = new Map();
const activeLoops = new Map();

let initPromise = null;
let unlockListenersAttached = false;
let cameraRef = null;
let currentCue = null;
let currentMusicNode = null;
let pendingMusic = null;
let musicRequestSeq = 0;
let duckDepth = 1.0;
let duckReleaseTimer = null;
let voiceActiveCount = 0;
let activeVoice = null;

function ensureContext() {
  if (ctx) return ctx;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  ctx = new AudioCtx({ latencyHint: 'interactive' });
  limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -2.5;
  limiter.knee.value = 6;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.14;

  masterGain = ctx.createGain();
  masterGain.gain.value = volumes.master;

  musicBus = ctx.createGain();
  musicBus.gain.value = volumes.music;
  musicDuckGain = ctx.createGain();
  musicDuckGain.gain.value = 1.0;

  sfxBus = ctx.createGain();
  sfxBus.gain.value = volumes.sfx;

  voiceBus = ctx.createGain();
  voiceBus.gain.value = volumes.voice;

  musicBus.connect(musicDuckGain);
  musicDuckGain.connect(limiter);
  sfxBus.connect(limiter);
  voiceBus.connect(limiter);
  limiter.connect(masterGain);
  masterGain.connect(ctx.destination);

  return ctx;
}

function attachUnlockListeners() {
  if (unlockListenersAttached || typeof window === 'undefined') return;
  unlockListenersAttached = true;
  const unlock = () => {
    const c = ensureContext();
    if (c && c.state === 'suspended') {
      c.resume().then(() => {
        if (pendingMusic && !currentMusicNode) {
          const pm = pendingMusic;
          pendingMusic = null;
          audio.playMusic(pm.cue, { fade: pm.fade, loop: pm.loop });
        }
      }).catch(() => {});
    }
  };
  ['pointerdown', 'keydown', 'touchstart', 'click'].forEach((ev) => {
    window.addEventListener(ev, unlock, { passive: true });
  });
}

async function loadBuffer(key, url) {
  if (bufferCache.has(key)) return bufferCache.get(key);
  if (loadingCache.has(key)) return loadingCache.get(key);
  const c = ensureContext();
  if (!c) return null;

  const p = fetchArrayBuffer(url)
    .then((ab) => c.decodeAudioData(ab.slice(0)))
    .then((buf) => {
      bufferCache.set(key, buf);
      loadingCache.delete(key);
      return buf;
    })
    .catch(() => {
      loadingCache.delete(key);
      return null;
    });
  loadingCache.set(key, p);
  return p;
}

function updateDuckTarget() {
  if (!ctx || !musicDuckGain) return;
  const target = voiceActiveCount > 0 ? Math.min(duckDepth, 0.34) : duckDepth;
  const now = ctx.currentTime;
  musicDuckGain.gain.cancelScheduledValues(now);
  musicDuckGain.gain.setTargetAtTime(target, now, 0.08);
}

function syncListenerToCamera() {
  if (!ctx || !cameraRef) return;
  const listener = ctx.listener;
  const pos = cameraRef.position;
  try {
    if (listener.positionX) {
      listener.positionX.value = pos.x;
      listener.positionY.value = pos.y;
      listener.positionZ.value = pos.z;
    } else if (listener.setPosition) {
      listener.setPosition(pos.x, pos.y, pos.z);
    }
    const fwd = cameraRef.getWorldDirection ? cameraRef.getWorldDirection(cameraRef._audioFwd || (cameraRef._audioFwd = pos.clone())) : null;
    if (fwd && listener.forwardX) {
      listener.forwardX.value = fwd.x;
      listener.forwardY.value = fwd.y;
      listener.forwardZ.value = fwd.z;
      listener.upX.value = 0;
      listener.upY.value = 1;
      listener.upZ.value = 0;
    }
  } catch {
    // Ignore listener update issues
  }
}

export const audio = {
  LINES,

  async init() {
    attachUnlockListeners();
    const c = ensureContext();
    if (!c) return;
    if (c.state === 'suspended') {
      c.resume().catch(() => {});
    }
    if (initPromise) return initPromise;
    initPromise = (async () => {
      // Preload critical SFX & title music first, then stream rest quietly
      const priority = [
        ...SFX_LIST.map((n) => [`sfx:${n}`, `./audio/sfx/${n}.mp3`]),
        ['music:title', MUSIC_CUES.title.url],
        ['music:intro', MUSIC_CUES.intro.url],
        ['music:act1', MUSIC_CUES.act1.url],
      ];
      await Promise.all(priority.map(([k, u]) => loadBuffer(k, u)));

      // Warm remaining music & voices in background
      Promise.all([
        ...Object.entries(MUSIC_CUES).map(([k, m]) => loadBuffer(`music:${k}`, m.url)),
        ...Object.values(LINES).map((l) => loadBuffer(`voice:${l.id}`, l.url)),
      ]).catch(() => {});
    })();
    return initPromise;
  },

  setListener(camera) {
    cameraRef = camera;
    syncListenerToCamera();
  },

  update() {
    syncListenerToCamera();
  },

  setVolumes(v = {}) {
    if (v.master !== undefined) volumes.master = clamp01(v.master);
    if (v.music !== undefined) volumes.music = clamp01(v.music);
    if (v.sfx !== undefined) volumes.sfx = clamp01(v.sfx);
    if (v.voice !== undefined) volumes.voice = clamp01(v.voice);
    if (!ctx) return;
    const now = ctx.currentTime;
    if (masterGain) masterGain.gain.setTargetAtTime(volumes.master, now, 0.04);
    if (musicBus) musicBus.gain.setTargetAtTime(volumes.music, now, 0.04);
    if (sfxBus) sfxBus.gain.setTargetAtTime(volumes.sfx, now, 0.04);
    if (voiceBus) voiceBus.gain.setTargetAtTime(volumes.voice, now, 0.04);
  },

  getVolumes() {
    return { ...volumes };
  },

  duck(amount = 0.35, seconds = 2.5) {
    duckDepth = Math.max(0.12, Math.min(1, Number(amount) || 0.35));
    updateDuckTarget();
    if (duckReleaseTimer) clearTimeout(duckReleaseTimer);
    if (seconds > 0) {
      duckReleaseTimer = setTimeout(() => {
        duckDepth = 1.0;
        updateDuckTarget();
      }, seconds * 1000);
    }
  },

  async playMusic(cue, { fade = 1.8, loop } = {}) {
    const spec = MUSIC_CUES[cue];
    if (!spec) return;
    attachUnlockListeners();
    const c = ensureContext();
    if (!c) return;
    if (c.state === 'suspended') {
      pendingMusic = { cue, fade, loop };
      c.resume().catch(() => {});
    }
    if (currentCue === cue && currentMusicNode) return;
    const seq = ++musicRequestSeq;
    const buf = await loadBuffer(`music:${cue}`, spec.url);
    if (!buf || seq !== musicRequestSeq) return;

    const now = c.currentTime;
    const fadeSec = Math.max(0.05, Number(fade) || 1.5);

    if (currentMusicNode) {
      const old = currentMusicNode;
      currentMusicNode = null;
      try {
        old.gain.gain.cancelScheduledValues(now);
        old.gain.gain.setValueAtTime(old.gain.gain.value, now);
        old.gain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
        old.source.stop(now + fadeSec + 0.06);
      } catch {
        // Already stopped
      }
    }

    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = loop !== undefined ? Boolean(loop) : spec.loop;

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(spec.gain, now + fadeSec);

    src.connect(g);
    g.connect(musicBus);
    src.start(now);

    currentCue = cue;
    currentMusicNode = { cue, source: src, gain: g };
    src.onended = () => {
      if (currentMusicNode && currentMusicNode.source === src) {
        currentMusicNode = null;
        if (!src.loop) currentCue = null;
      }
    };
  },

  stopMusic(fade = 1.0) {
    musicRequestSeq++;
    pendingMusic = null;
    currentCue = null;
    if (!ctx || !currentMusicNode) return;
    const old = currentMusicNode;
    currentMusicNode = null;
    const now = ctx.currentTime;
    const f = Math.max(0.05, Number(fade) || 0.8);
    try {
      old.gain.gain.cancelScheduledValues(now);
      old.gain.gain.setValueAtTime(old.gain.gain.value, now);
      old.gain.gain.linearRampToValueAtTime(0.0001, now + f);
      old.source.stop(now + f + 0.05);
    } catch {
      // Ignore
    }
  },

  sfx(name, { position, volume = 1.0, rate, loop } = {}) {
    const c = ensureContext();
    if (!c || c.state === 'suspended') return null;

    const isLoop = loop !== undefined ? Boolean(loop) : LOOPING_SFX.has(name);
    if (isLoop && activeLoops.has(name)) {
      return activeLoops.get(name);
    }

    const key = `sfx:${name}`;
    const buf = bufferCache.get(key);
    if (!buf) {
      loadBuffer(key, `./audio/sfx/${name}.mp3`).then((loaded) => {
        if (loaded && isLoop && !activeLoops.has(name)) {
          audio.sfx(name, { position, volume, rate, loop: true });
        }
      });
      return null;
    }

    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = isLoop;

    let playbackRate = Number(rate);
    if (!Number.isFinite(playbackRate)) {
      const jit = JITTER_SFX.get(name) || 0;
      playbackRate = jit > 0 ? 1 + (Math.random() * 2 - 1) * jit : 1;
    }
    src.playbackRate.value = Math.max(0.5, Math.min(2.0, playbackRate));

    const gain = c.createGain();
    const trim = SFX_TRIM[name] ?? 0.9;
    gain.gain.value = Math.max(0, Math.min(2.5, volume * trim));

    if (position && c.createPanner) {
      syncListenerToCamera();
      const panner = c.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 10;
      panner.maxDistance = 160;
      panner.rolloffFactor = 1.1;
      if (panner.positionX) {
        panner.positionX.value = position.x || 0;
        panner.positionY.value = position.y || 0;
        panner.positionZ.value = position.z || 0;
      }
      src.connect(gain);
      gain.connect(panner);
      panner.connect(sfxBus);
    } else {
      src.connect(gain);
      gain.connect(sfxBus);
    }

    src.start();

    const handle = {
      name,
      setVolume(v) {
        if (ctx) gain.gain.setTargetAtTime(Math.max(0, v * trim), ctx.currentTime, 0.05);
      },
      stop(fadeSec = 0.25) {
        activeLoops.delete(name);
        if (!ctx) return;
        const now = ctx.currentTime;
        try {
          gain.gain.cancelScheduledValues(now);
          gain.gain.setValueAtTime(gain.gain.value, now);
          gain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
          src.stop(now + fadeSec + 0.04);
        } catch {
          // Ignore
        }
      },
    };

    if (isLoop) activeLoops.set(name, handle);
    return handle;
  },

  stopLoop(name, fadeSec = 0.4) {
    const h = activeLoops.get(name);
    if (h) h.stop(fadeSec);
  },

  stopAllLoops(fadeSec = 0.4) {
    for (const h of [...activeLoops.values()]) h.stop(fadeSec);
    activeLoops.clear();
  },

  stopVoice() {
    if (!activeVoice) return;
    const old = activeVoice;
    activeVoice = null;
    try {
      old.source.onended = null;
      old.source.stop();
    } catch {
      // Ignore
    }
    voiceActiveCount = Math.max(0, voiceActiveCount - 1);
    updateDuckTarget();
    old.resolve();
  },

  async playVoice(id) {
    const line = LINES[id];
    if (!line) return;
    const c = ensureContext();
    if (!c) return;
    if (c.state === 'suspended') {
      await c.resume().catch(() => {});
    }
    this.stopVoice();
    const buf = await loadBuffer(`voice:${id}`, line.url);
    if (!buf) return;

    return new Promise((resolve) => {
      const src = c.createBufferSource();
      src.buffer = buf;
      const g = c.createGain();
      g.gain.value = 1.05;
      src.connect(g);
      g.connect(voiceBus);

      voiceActiveCount++;
      updateDuckTarget();

      const entry = { id, source: src, gain: g, resolve };
      activeVoice = entry;

      src.onended = () => {
        if (activeVoice === entry) activeVoice = null;
        voiceActiveCount = Math.max(0, voiceActiveCount - 1);
        updateDuckTarget();
        resolve();
      };
      src.start();
    });
  },
};

export default audio;
