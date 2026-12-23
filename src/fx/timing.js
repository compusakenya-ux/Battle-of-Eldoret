// Trauma-based camera shake, hitStop, slowMo, and timeScale controller.
// Camera shake uses non-destructive save -> apply -> render -> restore so it never
// fights engine's follow-camera, OrbitControls, or cinematic camera paths.
// Zero per-frame heap allocations.

// Fast smooth multi-octave pseudo-noise (continuous, zero allocations)
function smoothNoise(t, seed) {
  return (
    Math.sin(t * 17.3 + seed * 1.1) * 0.50 +
    Math.sin(t * 31.7 + seed * 2.7) * 0.30 +
    Math.sin(t * 53.1 + seed * 4.3) * 0.20
  );
}

export function createTimingController(THREE) {
  let trauma = 0;
  let traumaDecayRate = 1.85;
  let noiseClock = 0;

  // HitStop & SlowMo (countdown in real/unscaled seconds)
  let hitStopRemaining = 0;
  let slowMoRemaining = 0;
  let slowMoTarget = 1.0;
  let slowMoCurrent = 1.0;

  // Pre-allocated scratch for zero-drift camera shake around render()
  const _savedPos = new THREE.Vector3();
  const _savedQuat = new THREE.Quaternion();
  const _shakeEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const _shakeQuat = new THREE.Quaternion();
  const _localOffset = new THREE.Vector3();
  let _shakeApplied = false;

  // Max shake amplitudes at trauma = 1.0 (quadratic curve: shake = trauma^2)
  const MAX_OFFSET_XY = 0.42; // meters
  const MAX_ROLL = 0.048;     // ~2.75 deg
  const MAX_PITCH_YAW = 0.024;// ~1.35 deg

  function shake(intensity = 0.5, seconds = 0.45) {
    const clamped = Math.max(0, Math.min(1.0, intensity));
    // Trauma stacks smoothly up to 1.0
    trauma = Math.min(1.0, Math.max(trauma, clamped) + Math.min(trauma, clamped) * 0.35);
    const dur = Math.max(0.08, seconds || 0.45);
    // Decay rate so current trauma reaches 0 cleanly in ~dur seconds
    const desiredRate = trauma / dur;
    traumaDecayRate = Math.min(Math.max(desiredRate, 0.55), 8.0);
  }

  function hitStop(seconds = 0.06) {
    if (seconds > 0) {
      hitStopRemaining = Math.max(hitStopRemaining, Math.min(seconds, 0.5));
    }
  }

  function slowMo(scale = 0.3, seconds = 0.8) {
    const s = Math.max(0.05, Math.min(1.0, scale));
    if (seconds > 0) {
      slowMoTarget = s;
      slowMoCurrent = s;
      slowMoRemaining = Math.max(slowMoRemaining, Math.min(seconds, 6.0));
    }
  }

  function update(realDt) {
    const dt = Math.min(realDt, 0.1);
    noiseClock += dt;

    // Trauma decay
    if (trauma > 0) {
      trauma = Math.max(0, trauma - traumaDecayRate * dt);
    }

    // HitStop timer
    if (hitStopRemaining > 0) {
      hitStopRemaining = Math.max(0, hitStopRemaining - dt);
    }

    // SlowMo timer + smooth ease-out recovery over final ~0.25s
    if (slowMoRemaining > 0) {
      slowMoRemaining = Math.max(0, slowMoRemaining - dt);
      if (slowMoRemaining < 0.25) {
        const recoverT = 1.0 - slowMoRemaining / 0.25;
        slowMoCurrent = slowMoTarget + (1.0 - slowMoTarget) * (recoverT * recoverT);
      } else {
        slowMoCurrent = slowMoTarget;
      }
      if (slowMoRemaining === 0) {
        slowMoTarget = 1.0;
        slowMoCurrent = 1.0;
      }
    } else {
      slowMoCurrent = 1.0;
    }
  }

  function getTimeScale() {
    if (hitStopRemaining > 0) return 0.0;
    return slowMoCurrent;
  }

  // Called right before render() — saves camera transform and applies temporary trauma offset
  function beginCameraShake(camera) {
    _shakeApplied = false;
    if (!camera || trauma <= 0.001) return;

    const power = trauma * trauma;
    _savedPos.copy(camera.position);
    _savedQuat.copy(camera.quaternion);

    const ox = smoothNoise(noiseClock, 1.3) * MAX_OFFSET_XY * power;
    const oy = smoothNoise(noiseClock, 5.7) * MAX_OFFSET_XY * power;
    const pitch = smoothNoise(noiseClock, 9.2) * MAX_PITCH_YAW * power;
    const yaw = smoothNoise(noiseClock, 13.8) * MAX_PITCH_YAW * power;
    const roll = smoothNoise(noiseClock, 19.4) * MAX_ROLL * power;

    // Apply offset in camera-local axes so shake looks consistent from any facing direction
    _localOffset.set(ox, oy, 0).applyQuaternion(_savedQuat);
    camera.position.add(_localOffset);

    _shakeEuler.set(pitch, yaw, roll, 'YXZ');
    _shakeQuat.setFromEuler(_shakeEuler);
    camera.quaternion.multiply(_shakeQuat);
    camera.updateMatrixWorld(true);
    _shakeApplied = true;
  }

  // Called right after render() — restores exact original camera transform (zero drift)
  function endCameraShake(camera) {
    if (!_shakeApplied || !camera) return;
    camera.position.copy(_savedPos);
    camera.quaternion.copy(_savedQuat);
    camera.updateMatrixWorld(true);
    _shakeApplied = false;
  }

  function reset() {
    trauma = 0;
    hitStopRemaining = 0;
    slowMoRemaining = 0;
    slowMoTarget = 1.0;
    slowMoCurrent = 1.0;
  }

  return {
    shake,
    hitStop,
    slowMo,
    update,
    beginCameraShake,
    endCameraShake,
    reset,
    get timeScale() {
      return getTimeScale();
    },
    get trauma() {
      return trauma;
    },
  };
}
