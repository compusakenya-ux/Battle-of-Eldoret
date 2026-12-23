// Smooth Procedural Animation & State Machine Controller for Battle of Kanairo
// Supports hierarchical joint pose cross-fading, event triggers, and secondary motion.

export function createEmitter() {
  const listeners = new Map();
  return {
    on(event, cb) {
      let arr = listeners.get(event);
      if (!arr) {
        arr = [];
        listeners.set(event, arr);
      }
      arr.push(cb);
      return () => {
        const list = listeners.get(event);
        if (!list) return;
        const idx = list.indexOf(cb);
        if (idx >= 0) list.splice(idx, 1);
      };
    },
    emit(event, payload) {
      const arr = listeners.get(event);
      if (!arr || arr.length === 0) return;
      for (let i = 0; i < arr.length; i++) {
        try {
          arr[i](payload);
        } catch (err) {
          console.error(`[characters] listener error on '${event}':`, err);
        }
      }
    },
    clear() {
      listeners.clear();
    },
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Hierarchical pose rig with smooth cross-fading between procedural states.
 * Each state function receives (t, ctx) and writes offsets into a pose map:
 *   pose[jointName] = { rx, ry, rz, px, py, pz, sx, sy, sz }
 * Omitted fields default to 0 (or 1 for scale), i.e., the joint's rest transform.
 */
export function createRigAnimator(states, defaultState = 'idle') {
  const joints = new Map();
  let curState = defaultState;
  let prevState = null;
  let curTime = 0;
  let prevTime = 0;
  let blendElapsed = 1;
  let blendDur = 0.16;
  let stateOpts = {};
  let firedMarks = new Set();

  // Reusable pose buffers to avoid per-frame allocations
  const poseCur = Object.create(null);
  const posePrev = Object.create(null);

  function ensureSlot(map, name) {
    let slot = map[name];
    if (!slot) {
      slot = { rx: 0, ry: 0, rz: 0, px: 0, py: 0, pz: 0, sx: 1, sy: 1, sz: 1 };
      map[name] = slot;
    } else {
      slot.rx = 0; slot.ry = 0; slot.rz = 0;
      slot.px = 0; slot.py = 0; slot.pz = 0;
      slot.sx = 1; slot.sy = 1; slot.sz = 1;
    }
    return slot;
  }

  function clearPose(map) {
    for (const k in map) {
      const s = map[k];
      s.rx = 0; s.ry = 0; s.rz = 0;
      s.px = 0; s.py = 0; s.pz = 0;
      s.sx = 1; s.sy = 1; s.sz = 1;
    }
  }

  function register(name, obj) {
    joints.set(name, {
      obj,
      restPos: obj.position.clone(),
      restRot: obj.rotation.clone(),
      restScale: obj.scale.clone(),
    });
    ensureSlot(poseCur, name);
    ensureSlot(posePrev, name);
  }

  function setState(name, opts = {}) {
    if (!states[name]) return;
    if (name === curState && !opts.restart) {
      stateOpts = { ...stateOpts, ...opts };
      return;
    }
    prevState = curState;
    prevTime = curTime;
    curState = name;
    curTime = 0;
    blendElapsed = 0;
    blendDur = opts.blend ?? (name === 'hit' || name === 'release' ? 0.06 : 0.16);
    stateOpts = opts;
    firedMarks.clear();
  }

  function fireOnce(markKey, condition, fn) {
    if (condition && !firedMarks.has(markKey)) {
      firedMarks.add(markKey);
      fn();
    }
  }

  function fireCycle(prefix, cycleIndex, condition, fn) {
    const key = `${prefix}_${cycleIndex}`;
    if (condition && !firedMarks.has(key)) {
      firedMarks.add(key);
      fn();
    }
  }

  function update(dt, extraCtx = {}) {
    const clampedDt = Math.min(dt, 0.05);
    const speed = stateOpts.speed ?? 1;
    curTime += clampedDt * speed;
    if (prevState) {
      prevTime += clampedDt;
      blendElapsed += clampedDt;
    }

    const alpha = prevState && blendDur > 0 ? smoothstep(0, 1, blendElapsed / blendDur) : 1;
    if (alpha >= 1) prevState = null;

    clearPose(poseCur);
    const curFn = states[curState];
    if (curFn) {
      curFn(curTime, {
        pose: poseCur,
        set(name, vals) {
          const s = ensureSlot(poseCur, name);
          if (vals.rx !== undefined) s.rx = vals.rx;
          if (vals.ry !== undefined) s.ry = vals.ry;
          if (vals.rz !== undefined) s.rz = vals.rz;
          if (vals.px !== undefined) s.px = vals.px;
          if (vals.py !== undefined) s.py = vals.py;
          if (vals.pz !== undefined) s.pz = vals.pz;
          if (vals.sx !== undefined) s.sx = vals.sx;
          if (vals.sy !== undefined) s.sy = vals.sy;
          if (vals.sz !== undefined) s.sz = vals.sz;
        },
        add(name, vals) {
          const s = poseCur[name] || ensureSlot(poseCur, name);
          if (vals.rx !== undefined) s.rx += vals.rx;
          if (vals.ry !== undefined) s.ry += vals.ry;
          if (vals.rz !== undefined) s.rz += vals.rz;
          if (vals.px !== undefined) s.px += vals.px;
          if (vals.py !== undefined) s.py += vals.py;
          if (vals.pz !== undefined) s.pz += vals.pz;
        },
        opts: stateOpts,
        fireOnce,
        fireCycle,
        isPrimary: true,
        ...extraCtx,
      });
    }

    if (prevState && states[prevState]) {
      clearPose(posePrev);
      states[prevState](prevTime, {
        pose: posePrev,
        set(name, vals) {
          const s = ensureSlot(posePrev, name);
          if (vals.rx !== undefined) s.rx = vals.rx;
          if (vals.ry !== undefined) s.ry = vals.ry;
          if (vals.rz !== undefined) s.rz = vals.rz;
          if (vals.px !== undefined) s.px = vals.px;
          if (vals.py !== undefined) s.py = vals.py;
          if (vals.pz !== undefined) s.pz = vals.pz;
          if (vals.sx !== undefined) s.sx = vals.sx;
          if (vals.sy !== undefined) s.sy = vals.sy;
          if (vals.sz !== undefined) s.sz = vals.sz;
        },
        add(name, vals) {
          const s = posePrev[name] || ensureSlot(posePrev, name);
          if (vals.rx !== undefined) s.rx += vals.rx;
          if (vals.ry !== undefined) s.ry += vals.ry;
          if (vals.rz !== undefined) s.rz += vals.rz;
          if (vals.px !== undefined) s.px += vals.px;
          if (vals.py !== undefined) s.py += vals.py;
          if (vals.pz !== undefined) s.pz += vals.pz;
        },
        opts: {},
        fireOnce: () => {},
        fireCycle: () => {},
        isPrimary: false,
        ...extraCtx,
      });
    }

    // Apply blended pose to every registered joint
    for (const [name, j] of joints) {
      const c = poseCur[name];
      if (!c) continue;
      if (prevState && posePrev[name]) {
        const p = posePrev[name];
        j.obj.rotation.set(
          j.restRot.x + lerp(p.rx, c.rx, alpha),
          j.restRot.y + lerp(p.ry, c.ry, alpha),
          j.restRot.z + lerp(p.rz, c.rz, alpha)
        );
        j.obj.position.set(
          j.restPos.x + lerp(p.px, c.px, alpha),
          j.restPos.y + lerp(p.py, c.py, alpha),
          j.restPos.z + lerp(p.pz, c.pz, alpha)
        );
        j.obj.scale.set(
          j.restScale.x * lerp(p.sx, c.sx, alpha),
          j.restScale.y * lerp(p.sy, c.sy, alpha),
          j.restScale.z * lerp(p.sz, c.sz, alpha)
        );
      } else {
        j.obj.rotation.set(j.restRot.x + c.rx, j.restRot.y + c.ry, j.restRot.z + c.rz);
        j.obj.position.set(j.restPos.x + c.px, j.restPos.y + c.py, j.restPos.z + c.pz);
        j.obj.scale.set(j.restScale.x * c.sx, j.restScale.y * c.sy, j.restScale.z * c.sz);
      }
    }

    return { state: curState, stateTime: curTime, blendAlpha: alpha };
  }

  return {
    register,
    setState,
    update,
    get state() {
      return curState;
    },
    get stateTime() {
      return curTime;
    },
  };
}
