// Pooled dynamic GPU ribbon trail system for flying arrows (1 draw call for all trails).
// Brighter, wider, HDR bloom-reactive molten-gold ribbon + spark shedding at full draw.
// Zero per-frame heap allocations; graceful fade-out on detach().

const MAX_TRAILS = 48;
const POINTS_PER_TRAIL = 16; // 15 quad segments per ribbon

const TRAIL_VERT = /* glsl */ `
  attribute vec4 aColor;
  attribute vec2 aTrailUv; // x: 0 (head) .. 1 (tail), y: 0 (edge) .. 1 (edge)
  varying vec4 vColor;
  varying vec2 vUv;

  void main() {
    vColor = aColor;
    vUv = aTrailUv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const TRAIL_FRAG = /* glsl */ `
  varying vec4 vColor;
  varying vec2 vUv;

  void main() {
    // Soft cross-ribbon glow core (brightest at center vUv.y == 0.5)
    float edge = 1.0 - abs(vUv.y * 2.0 - 1.0);
    float core = pow(max(0.0, edge), 1.45);
    float hotCore = pow(max(0.0, edge), 4.0);

    // Smooth fade along length from head (0) to tail (1), with soft leading tip
    float headFade = smoothstep(0.0, 0.08, vUv.x);
    float tailFade = pow(max(0.0, 1.0 - vUv.x), 1.55);

    float alpha = vColor.a * core * headFade * tailFade;
    if (alpha < 0.004) discard;

    // Brighten the center core line for crisp stylized wind/gold streak readability
    vec3 col = vColor.rgb * (0.75 + 0.85 * hotCore);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createTrailSystem(THREE, scene, particles) {
  const vertsPerTrail = POINTS_PER_TRAIL * 2;
  const totalVerts = MAX_TRAILS * vertsPerTrail;
  const quadsPerTrail = POINTS_PER_TRAIL - 1;
  const totalIndices = MAX_TRAILS * quadsPerTrail * 6;

  const positions = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 4);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint16Array(totalIndices);

  // Pre-build static UV + index layout once
  let idxPtr = 0;
  for (let t = 0; t < MAX_TRAILS; t++) {
    const vBase = t * vertsPerTrail;
    for (let s = 0; s < POINTS_PER_TRAIL; s++) {
      const u = s / (POINTS_PER_TRAIL - 1);
      const vi = (vBase + s * 2) * 2;
      uvs[vi] = u;
      uvs[vi + 1] = 0;
      uvs[vi + 2] = u;
      uvs[vi + 3] = 1;
    }
    for (let s = 0; s < quadsPerTrail; s++) {
      const a = vBase + s * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices[idxPtr++] = a;
      indices[idxPtr++] = b;
      indices[idxPtr++] = c;
      indices[idxPtr++] = b;
      indices[idxPtr++] = d;
      indices[idxPtr++] = c;
    }
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  const colAttr = new THREE.BufferAttribute(colors, 4);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  colAttr.setUsage(THREE.DynamicDrawUsage);

  geo.setAttribute('position', posAttr);
  geo.setAttribute('aColor', colAttr);
  geo.setAttribute('aTrailUv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const mat = new THREE.ShaderMaterial({
    vertexShader: TRAIL_VERT,
    fragmentShader: TRAIL_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.name = 'FX_ArrowTrails';
  scene.add(mesh);

  // Pre-allocated trail slots
  const slots = new Array(MAX_TRAILS);
  for (let i = 0; i < MAX_TRAILS; i++) {
    slots[i] = {
      id: i,
      gen: 0,
      active: false,
      fading: false,
      fadeTimer: 0,
      fadeDuration: 0.28,
      target: null,
      power: 0.5,
      width: 0.12,
      r: 1.4, g: 1.25, b: 0.9,
      alpha: 0.85,
      sampleAccum: 0,
      sparkAccum: 0,
      pts: new Float32Array(POINTS_PER_TRAIL * 3),
      initialized: false,
    };
  }

  const _worldPos = new THREE.Vector3();
  const _tmpColor = new THREE.Color();

  function collapseSlotVerts(slotIndex) {
    const vBase = slotIndex * vertsPerTrail;
    const pStart = vBase * 3;
    const pEnd = (vBase + vertsPerTrail) * 3;
    for (let i = pStart; i < pEnd; i++) positions[i] = 0;
    const cStart = vBase * 4;
    const cEnd = (vBase + vertsPerTrail) * 4;
    for (let i = cStart; i < cEnd; i++) colors[i] = 0;
  }

  function attach(object3D, opts = {}) {
    if (!object3D) return { id: -1, gen: -1 };

    // Find free slot, or recycle oldest fading slot, or slot 0
    let slot = null;
    for (let i = 0; i < MAX_TRAILS; i++) {
      if (!slots[i].active) {
        slot = slots[i];
        break;
      }
    }
    if (!slot) {
      for (let i = 0; i < MAX_TRAILS; i++) {
        if (slots[i].fading) {
          slot = slots[i];
          break;
        }
      }
    }
    if (!slot) slot = slots[0];

    slot.gen++;
    slot.active = true;
    slot.fading = false;
    slot.fadeTimer = 0;
    slot.fadeDuration = opts.fadeDuration || 0.28;
    slot.target = object3D;

    const power = opts.fullDraw ? 1.0 : (opts.power != null ? Math.max(0, Math.min(1, opts.power)) : 0.65);
    slot.power = power;

    // Full draw = wide blazing HDR molten-gold; quick draw = crisp pale ivory-amber wind streak
    const isFull = power >= 0.75;
    slot.width = (opts.width || (0.085 + 0.115 * power)) * (isFull ? 1.18 : 1.0);
    slot.alpha = 0.55 + 0.42 * power;

    if (opts.color !== undefined && opts.color !== null) {
      _tmpColor.set(opts.color);
      const boost = 1.1 + 1.4 * power;
      slot.r = _tmpColor.r * boost;
      slot.g = _tmpColor.g * boost;
      slot.b = _tmpColor.b * boost;
    } else if (isFull) {
      // HDR golden-amber glow that pops in UnrealBloomPass!
      slot.r = 3.0;
      slot.g = 2.05;
      slot.b = 0.58;
    } else {
      // Clean stylized warm ivory-gold wind ribbon
      slot.r = 1.25 + 0.9 * power;
      slot.g = 1.15 + 0.6 * power;
      slot.b = 0.85 - 0.15 * power;
    }

    slot.sampleAccum = 0;
    slot.sparkAccum = 0;

    // Seed all trail points at current world position so ribbon never stretches from origin
    object3D.updateMatrixWorld(true);
    object3D.getWorldPosition(_worldPos);
    const pts = slot.pts;
    for (let s = 0; s < POINTS_PER_TRAIL; s++) {
      pts[s * 3] = _worldPos.x;
      pts[s * 3 + 1] = _worldPos.y;
      pts[s * 3 + 2] = _worldPos.z;
    }
    slot.initialized = true;

    return { id: slot.id, gen: slot.gen };
  }

  function detach(handle) {
    if (!handle || handle.id < 0 || handle.id >= MAX_TRAILS) return;
    const slot = slots[handle.id];
    if (!slot.active || slot.gen !== handle.gen) return;
    slot.target = null;
    slot.fading = true;
    slot.fadeTimer = 0;
  }

  function update(dt, camera) {
    const camX = camera ? camera.position.x : 0;
    const camY = camera ? camera.position.y : 4;
    const camZ = camera ? camera.position.z : 10;

    let anyActive = false;

    for (let t = 0; t < MAX_TRAILS; t++) {
      const slot = slots[t];
      if (!slot.active) continue;
      anyActive = true;

      const pts = slot.pts;

      // Check if attached object is still live in scene
      if (!slot.fading) {
        const obj = slot.target;
        if (!obj || !obj.parent) {
          slot.target = null;
          slot.fading = true;
          slot.fadeTimer = 0;
        } else {
          obj.getWorldPosition(_worldPos);

          // Sample at ~60 Hz cadence so trail length stays consistent across framerates
          slot.sampleAccum += dt;
          const stepDt = 0.015;
          if (slot.sampleAccum >= stepDt) {
            // Shift history down by 1 (max 2 shifts per frame to prevent collapse on hitches)
            const shifts = Math.min(2, Math.floor(slot.sampleAccum / stepDt));
            slot.sampleAccum -= shifts * stepDt;
            for (let sh = 0; sh < shifts; sh++) {
              for (let s = POINTS_PER_TRAIL - 1; s > 0; s--) {
                const dst = s * 3;
                const src = (s - 1) * 3;
                pts[dst] = pts[src];
                pts[dst + 1] = pts[src + 1];
                pts[dst + 2] = pts[src + 2];
              }
            }
          }
          // Head always tracks exact live world position
          pts[0] = _worldPos.x;
          pts[1] = _worldPos.y;
          pts[2] = _worldPos.z;

          // Shed golden spark motes along full-draw arrows!
          if (particles && slot.power >= 0.72) {
            slot.sparkAccum += dt * (24 + 28 * slot.power);
            while (slot.sparkAccum >= 1.0) {
              slot.sparkAccum -= 1.0;
              particles.emitTrailSpark(_worldPos.x, _worldPos.y, _worldPos.z, slot.power);
            }
          }
        }
      }

      // Fade timer when detached
      let fadeMul = 1.0;
      if (slot.fading) {
        slot.fadeTimer += dt;
        if (slot.fadeTimer >= slot.fadeDuration) {
          slot.active = false;
          slot.fading = false;
          slot.target = null;
          collapseSlotVerts(t);
          continue;
        }
        fadeMul = 1.0 - slot.fadeTimer / slot.fadeDuration;
        fadeMul = fadeMul * fadeMul;
      }

      // Build camera-facing tapered ribbon vertices directly into Float32Arrays
      const vBase = t * vertsPerTrail;
      const alpha = slot.alpha * fadeMul;
      const r = slot.r;
      const g = slot.g;
      const b = slot.b;

      for (let s = 0; s < POINTS_PER_TRAIL; s++) {
        const frac = s / (POINTS_PER_TRAIL - 1);
        const i3 = s * 3;
        const px = pts[i3];
        const py = pts[i3 + 1];
        const pz = pts[i3 + 2];

        // Segment tangent
        let tx, ty, tz;
        if (s === 0) {
          tx = px - pts[3];
          ty = py - pts[4];
          tz = pz - pts[5];
        } else if (s === POINTS_PER_TRAIL - 1) {
          tx = pts[i3 - 3] - px;
          ty = pts[i3 - 2] - py;
          tz = pts[i3 - 1] - pz;
        } else {
          tx = pts[i3 - 3] - pts[i3 + 3];
          ty = pts[i3 - 2] - pts[i3 + 4];
          tz = pts[i3 - 1] - pts[i3 + 5];
        }

        // Vector to camera
        const vx = camX - px;
        const vy = camY - py;
        const vz = camZ - pz;

        // Side = normalize(tangent x toCam)
        let sx = ty * vz - tz * vy;
        let sy = tz * vx - tx * vz;
        let sz = tx * vy - ty * vx;
        const sLen = Math.hypot(sx, sy, sz);
        if (sLen > 1e-5) {
          const inv = 1.0 / sLen;
          sx *= inv;
          sy *= inv;
          sz *= inv;
        } else {
          sx = 0; sy = 1; sz = 0;
        }

        // Taper width smoothly toward tail (slightly narrow at very tip for sleek arrow profile)
        const taper = (s === 0 ? 0.55 : 1.0) * (1.0 - frac * 0.88);
        const halfW = slot.width * 0.5 * taper;

        const pIdx = (vBase + s * 2) * 3;
        positions[pIdx] = px - sx * halfW;
        positions[pIdx + 1] = py - sy * halfW;
        positions[pIdx + 2] = pz - sz * halfW;
        positions[pIdx + 3] = px + sx * halfW;
        positions[pIdx + 4] = py + sy * halfW;
        positions[pIdx + 5] = pz + sz * halfW;

        const cIdx = (vBase + s * 2) * 4;
        // Slightly warmer ember tint toward the tail
        const cr = r;
        const cg = g * (1.0 - frac * 0.35);
        const cb = b * (1.0 - frac * 0.65);

        colors[cIdx] = cr;
        colors[cIdx + 1] = cg;
        colors[cIdx + 2] = cb;
        colors[cIdx + 3] = alpha;

        colors[cIdx + 4] = cr;
        colors[cIdx + 5] = cg;
        colors[cIdx + 6] = cb;
        colors[cIdx + 7] = alpha;
      }
    }

    if (anyActive) {
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }
    mesh.visible = anyActive;
  }

  function clear() {
    for (let i = 0; i < MAX_TRAILS; i++) {
      slots[i].active = false;
      slots[i].fading = false;
      slots[i].target = null;
      collapseSlotVerts(i);
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    mesh.visible = false;
  }

  return {
    attach,
    detach,
    update,
    clear,
    get activeCount() {
      let c = 0;
      for (let i = 0; i < MAX_TRAILS; i++) if (slots[i].active) c++;
      return c;
    },
    dispose() {
      scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    },
  };
}
