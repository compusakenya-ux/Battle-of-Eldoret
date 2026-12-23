// Battle of Kanairo — Cinematic VFX & Post-Processing System (vfx module)
// Satisfies CONTRACT.md createFX(ctx) API + timeScale getter, setDOF, pulseAberration, setQuality.
// Family-friendly (sparks, dust poofs, gold bursts, shockwaves, fire/smoke, embers, confetti — zero blood).
// Zero per-frame heap allocations across update() and render().

import { createParticleAtlas } from './textures.js';
import { createParticleSystem } from './particles.js';
import { createTrailSystem } from './trails.js';
import { createShockwaveSystem } from './shockwave.js';
import { createConfettiSystem } from './confetti.js';
import { createTimingController } from './timing.js';
import { createPostPipeline } from './post.js';

export function createFX(ctx) {
  const { THREE, scene, renderer, camera, isTouch = false } = ctx;
  const initialQuality = ctx.quality || (isTouch ? 'low' : 'high');

  const atlas = createParticleAtlas(THREE);
  const particles = createParticleSystem(THREE, scene, atlas, initialQuality);
  const trails = createTrailSystem(THREE, scene, particles);
  const shockwaves = createShockwaveSystem(THREE, scene, particles);
  const confetti = createConfettiSystem(THREE, scene, initialQuality);
  const timing = createTimingController(THREE);
  const post = createPostPipeline(THREE, { renderer, scene, camera, quality: initialQuality });

  let elapsed = 0;
  let manualAmbientOverride = false;

  // Reusable stats object (zero allocations)
  const _stats = {
    particles: 0,
    trails: 0,
    shockwaves: 0,
    confetti: 0,
    grade: 'dusk',
    quality: initialQuality,
    timeScale: 1,
    trauma: 0,
    dofEnabled: false,
  };

  function spawn(name, position, opts) {
    switch (name) {
      case 'hitSparks':
        particles.emitHitSparks(position, opts);
        break;
      case 'dustPoof':
        particles.emitDustPoof(position, opts);
        break;
      case 'goldBurst':
        particles.emitGoldBurst(position, opts);
        post.pulseAberration(0.007, 0.18);
        break;
      case 'arrowTrail': {
        const target = opts && (opts.target || opts.object3D);
        if (target) return trails.attach(target, opts);
        particles.emitMuzzleFlash(position, opts);
        break;
      }
      case 'shockwave':
        shockwaves.spawn(position, opts);
        post.pulseAberration(0.012, 0.28);
        break;
      case 'explosion': {
        particles.emitExplosion(position, opts);
        const s = (opts && opts.scale) || 1.0;
        shockwaves.spawn(position, {
          startRadius: 0.8 * s,
          maxRadius: 9.5 * s,
          duration: 0.45,
          height: 1.05 * s,
          color: 0xff8822,
          emitDust: false,
        });
        post.pulseAberration(0.015, 0.30);
        break;
      }
      case 'fireBurst':
        particles.emitFireBurst(position, opts);
        break;
      case 'smoke':
        particles.emitSmoke(position, opts);
        break;
      case 'confetti':
        confetti.spawn(position, opts);
        break;
      case 'embers':
        particles.emitEmbers(position, opts);
        break;
      case 'muzzleFlash':
        particles.emitMuzzleFlash(position, opts);
        break;
      default:
        break;
    }
    return null;
  }

  function attachTrail(object3D, opts) {
    return trails.attach(object3D, opts);
  }

  function detach(handle) {
    trails.detach(handle);
  }

  function shake(intensity = 0.5, seconds = 0.45) {
    timing.shake(intensity, seconds);
    if (intensity >= 0.4) {
      post.pulseAberration(Math.min(0.022, intensity * 0.018), Math.min(0.35, seconds || 0.25));
    }
  }

  function hitStop(seconds = 0.06) {
    timing.hitStop(seconds);
  }

  function slowMo(scale = 0.3, seconds = 0.8) {
    timing.slowMo(scale, seconds);
  }

  function setGrade(name, opts) {
    const instant = !!(opts && opts.instant);
    post.setGrade(name, instant);
    if (!manualAmbientOverride) {
      if (name === 'night') {
        particles.setAmbient(true, 0.85);
      } else if (name === 'boss') {
        particles.setAmbient(true, 1.15);
      } else {
        particles.setAmbient(false, 0);
      }
    }
  }

  function setAmbientEmbers(enabled, intensity = 1.0) {
    manualAmbientOverride = true;
    particles.setAmbient(enabled, intensity);
  }

  function setDOF(opts) {
    post.setDOF(opts);
  }

  function pulseAberration(amount = 0.012, seconds = 0.28) {
    post.pulseAberration(amount, seconds);
  }

  function setQuality(q) {
    post.setQuality(q);
    particles.setQuality(q);
    confetti.setQuality(q);
  }

  function update(realDt = 0.016) {
    const dt = Math.min(Math.max(realDt, 0), 0.1);
    timing.update(dt);
    post.update(dt);

    const ts = timing.timeScale;
    const fxDt = Math.min(dt * ts, 0.06);
    if (fxDt > 0) {
      elapsed += fxDt;
      particles.update(fxDt, elapsed, camera);
      trails.update(fxDt, camera);
      shockwaves.update(fxDt, elapsed);
      confetti.update(fxDt, elapsed);
    }
  }

  function render(realDt = 0.016) {
    timing.beginCameraShake(camera);
    try {
      post.render(realDt);
    } finally {
      timing.endCameraShake(camera);
    }
  }

  function resize(w, h) {
    post.resize(w, h);
  }

  function clear() {
    particles.clear();
    trails.clear();
    shockwaves.clear();
    confetti.clear();
    timing.reset();
  }

  function getStats() {
    _stats.particles = particles.activeCount;
    _stats.trails = trails.activeCount;
    _stats.shockwaves = shockwaves.activeCount;
    _stats.confetti = confetti.activeCount;
    _stats.grade = post.grade;
    _stats.quality = post.quality;
    _stats.timeScale = timing.timeScale;
    _stats.trauma = timing.trauma;
    _stats.dofEnabled = post.dofEnabled;
    return _stats;
  }

  function dispose() {
    post.dispose();
    particles.dispose();
    trails.dispose();
    shockwaves.dispose();
    confetti.dispose();
    atlas.dispose();
  }

  return {
    get timeScale() {
      return timing.timeScale;
    },
    render,
    spawn,
    attachTrail,
    detach,
    shake,
    hitStop,
    slowMo,
    setGrade,
    setDOF,
    pulseAberration,
    setQuality,
    setAmbientEmbers,
    update,
    resize,
    clear,
    getStats,
    dispose,
  };
}

export default createFX;
