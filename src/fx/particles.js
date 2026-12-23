// Dual-pool GPU-friendly soft-sprite particle system (Additive + Alpha InstancedMesh).
// Zero per-frame heap allocations; O(1) swap-remove active slots; 2 draw calls total.
// Supports velocity-stretched sparks, rotating Pixar-style dust/smoke puffs, star glints,
// HDR fire bursts, explosions, muzzle flashes, and ambient burning-CBD embers & smoke.

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 aPos;
  attribute vec3 aVel;
  attribute vec4 aSizeRotTex;   // x: size, y: rot, z: tile (0..3), w: stretch
  attribute vec4 aColorAlpha;   // rgb: HDR color, a: alpha

  varying vec2 vUv;
  varying vec4 vColor;

  void main() {
    float size = aSizeRotTex.x;
    float rot = aSizeRotTex.y;
    float tile = floor(aSizeRotTex.z + 0.5);
    float stretch = aSizeRotTex.w;

    vec4 mvCenter = viewMatrix * vec4(aPos, 1.0);
    vec2 offset;

    if (stretch > 0.001) {
      vec3 vView = (viewMatrix * vec4(aVel, 0.0)).xyz;
      float speed2 = length(vView.xy);
      if (speed2 > 0.001) {
        vec2 dir = vView.xy / speed2;
        vec2 perp = vec2(-dir.y, dir.x);
        float len = size * (1.0 + min(speed2 * stretch, 7.0));
        float wid = size * 0.38;
        offset = dir * (position.x * len) + perp * (position.y * wid);
      } else {
        float c = cos(rot);
        float s = sin(rot);
        offset = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * size;
      }
    } else {
      float c = cos(rot);
      float s = sin(rot);
      offset = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * size;
    }

    mvCenter.xy += offset;
    gl_Position = projectionMatrix * mvCenter;

    float col = mod(tile, 2.0);
    float row = floor(tile * 0.5);
    // Tiny inset prevents atlas tile bleeding across mip levels
    vUv = vec2(
      uv.x * 0.48 + 0.01 + col * 0.5,
      uv.y * 0.48 + 0.01 + (1.0 - row) * 0.5
    );
    vColor = aColorAlpha;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uAtlas;
  varying vec2 vUv;
  varying vec4 vColor;

  void main() {
    vec4 tex = texture2D(uAtlas, vUv);
    float a = tex.a * vColor.a;
    if (a < 0.004) discard;
    gl_FragColor = vec4(tex.rgb * vColor.rgb, a);
  }
`;

// Fast deterministic-free LCG / Math.random helpers (zero alloc)
function randRange(a, b) {
  return a + Math.random() * (b - a);
}

class SpritePool {
  constructor(THREE, maxCount, atlas, additive, renderOrder) {
    this.maxCount = maxCount;
    this.active = 0;

    // CPU simulation state (flat typed arrays — zero GC)
    this.px = new Float32Array(maxCount);
    this.py = new Float32Array(maxCount);
    this.pz = new Float32Array(maxCount);
    this.vx = new Float32Array(maxCount);
    this.vy = new Float32Array(maxCount);
    this.vz = new Float32Array(maxCount);

    this.age = new Float32Array(maxCount);
    this.life = new Float32Array(maxCount);
    this.size0 = new Float32Array(maxCount);
    this.size1 = new Float32Array(maxCount);

    this.r0 = new Float32Array(maxCount);
    this.g0 = new Float32Array(maxCount);
    this.b0 = new Float32Array(maxCount);
    this.r1 = new Float32Array(maxCount);
    this.g1 = new Float32Array(maxCount);
    this.b1 = new Float32Array(maxCount);

    this.alpha0 = new Float32Array(maxCount);
    this.rot = new Float32Array(maxCount);
    this.rotSpd = new Float32Array(maxCount);
    this.gravity = new Float32Array(maxCount);
    this.drag = new Float32Array(maxCount);
    this.tile = new Float32Array(maxCount);
    this.stretch = new Float32Array(maxCount);
    this.turbulence = new Float32Array(maxCount);
    this.floorBounce = new Float32Array(maxCount);
    this.fadeInFrac = new Float32Array(maxCount);

    // GPU instanced buffers
    this.posArr = new Float32Array(maxCount * 3);
    this.velArr = new Float32Array(maxCount * 3);
    this.srtArr = new Float32Array(maxCount * 4);
    this.colArr = new Float32Array(maxCount * 4);

    this.posAttr = new THREE.InstancedBufferAttribute(this.posArr, 3);
    this.velAttr = new THREE.InstancedBufferAttribute(this.velArr, 3);
    this.srtAttr = new THREE.InstancedBufferAttribute(this.srtArr, 4);
    this.colAttr = new THREE.InstancedBufferAttribute(this.colArr, 4);

    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.velAttr.setUsage(THREE.DynamicDrawUsage);
    this.srtAttr.setUsage(THREE.DynamicDrawUsage);
    this.colAttr.setUsage(THREE.DynamicDrawUsage);

    const baseGeo = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = baseGeo.index;
    geo.attributes.position = baseGeo.attributes.position;
    geo.attributes.uv = baseGeo.attributes.uv;
    baseGeo.dispose();

    geo.setAttribute('aPos', this.posAttr);
    geo.setAttribute('aVel', this.velAttr);
    geo.setAttribute('aSizeRotTex', this.srtAttr);
    geo.setAttribute('aColorAlpha', this.colAttr);
    geo.instanceCount = 0;

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uAtlas: { value: atlas },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      side: THREE.DoubleSide,
    });

    this.geometry = geo;
    this.material = mat;
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.name = additive ? 'FX_AdditiveParticles' : 'FX_AlphaParticles';
  }

  emit(
    px, py, pz,
    vx, vy, vz,
    life,
    size0, size1,
    r0, g0, b0,
    r1, g1, b1,
    alpha0,
    rot, rotSpd,
    gravity, drag,
    tile, stretch,
    turbulence = 0,
    floorBounce = 0,
    fadeInFrac = 0.08
  ) {
    let i = this.active;
    if (i >= this.maxCount) {
      // Recycle oldest-feeling slot (index 0) so bursts never silently fail under heavy load
      i = (Math.random() * this.maxCount) | 0;
    } else {
      this.active = i + 1;
    }

    this.px[i] = px;
    this.py[i] = py;
    this.pz[i] = pz;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;

    this.age[i] = 0;
    this.life[i] = life;
    this.size0[i] = size0;
    this.size1[i] = size1;

    this.r0[i] = r0;
    this.g0[i] = g0;
    this.b0[i] = b0;
    this.r1[i] = r1;
    this.g1[i] = g1;
    this.b1[i] = b1;

    this.alpha0[i] = alpha0;
    this.rot[i] = rot;
    this.rotSpd[i] = rotSpd;
    this.gravity[i] = gravity;
    this.drag[i] = drag;
    this.tile[i] = tile;
    this.stretch[i] = stretch;
    this.turbulence[i] = turbulence;
    this.floorBounce[i] = floorBounce;
    this.fadeInFrac[i] = fadeInFrac;
  }

  _swapRemove(i) {
    const last = this.active - 1;
    if (i !== last) {
      this.px[i] = this.px[last];
      this.py[i] = this.py[last];
      this.pz[i] = this.pz[last];
      this.vx[i] = this.vx[last];
      this.vy[i] = this.vy[last];
      this.vz[i] = this.vz[last];

      this.age[i] = this.age[last];
      this.life[i] = this.life[last];
      this.size0[i] = this.size0[last];
      this.size1[i] = this.size1[last];

      this.r0[i] = this.r0[last];
      this.g0[i] = this.g0[last];
      this.b0[i] = this.b0[last];
      this.r1[i] = this.r1[last];
      this.g1[i] = this.g1[last];
      this.b1[i] = this.b1[last];

      this.alpha0[i] = this.alpha0[last];
      this.rot[i] = this.rot[last];
      this.rotSpd[i] = this.rotSpd[last];
      this.gravity[i] = this.gravity[last];
      this.drag[i] = this.drag[last];
      this.tile[i] = this.tile[last];
      this.stretch[i] = this.stretch[last];
      this.turbulence[i] = this.turbulence[last];
      this.floorBounce[i] = this.floorBounce[last];
      this.fadeInFrac[i] = this.fadeInFrac[last];
    }
    this.active = last;
  }

  update(dt, elapsed) {
    let i = 0;
    while (i < this.active) {
      const a = this.age[i] + dt;
      const l = this.life[i];
      if (a >= l) {
        this._swapRemove(i);
        continue;
      }
      this.age[i] = a;

      // Drag + gravity + optional wind turbulence
      const dragFactor = Math.max(0, 1.0 - this.drag[i] * dt);
      let vx = this.vx[i] * dragFactor;
      let vy = (this.vy[i] + this.gravity[i] * dt) * dragFactor;
      let vz = this.vz[i] * dragFactor;

      const turb = this.turbulence[i];
      if (turb > 0.001) {
        const phase = elapsed * 2.1 + i * 1.73;
        vx += Math.sin(phase) * turb * dt;
        vz += Math.cos(phase * 0.83) * turb * dt;
      }

      let px = this.px[i] + vx * dt;
      let py = this.py[i] + vy * dt;
      let pz = this.pz[i] + vz * dt;

      // Optional Expressway deck floor bounce (y = 0.04)
      const bounce = this.floorBounce[i];
      if (bounce > 0.0 && py < 0.04 && vy < 0.0) {
        py = 0.04;
        vy = -vy * bounce;
        vx *= 0.76;
        vz *= 0.76;
      }

      this.px[i] = px;
      this.py[i] = py;
      this.pz[i] = pz;
      this.vx[i] = vx;
      this.vy[i] = vy;
      this.vz[i] = vz;
      this.rot[i] += this.rotSpd[i] * dt;

      // Compute interpolated GPU attributes
      const t = a / l;
      const easeOut = 1.0 - (1.0 - t) * (1.0 - t);
      const size = this.size0[i] + (this.size1[i] - this.size0[i]) * easeOut;

      // Smooth fade-in then quadratic fade-out
      const fi = this.fadeInFrac[i];
      let alphaCurve = 1.0;
      if (fi > 0.001 && t < fi) {
        alphaCurve = t / fi;
      } else {
        const outT = (t - fi) / Math.max(0.001, 1.0 - fi);
        alphaCurve = 1.0 - outT * outT;
      }
      const alpha = this.alpha0[i] * Math.max(0.0, alphaCurve);

      const i3 = i * 3;
      const i4 = i * 4;

      this.posArr[i3] = px;
      this.posArr[i3 + 1] = py;
      this.posArr[i3 + 2] = pz;

      this.velArr[i3] = vx;
      this.velArr[i3 + 1] = vy;
      this.velArr[i3 + 2] = vz;

      this.srtArr[i4] = size;
      this.srtArr[i4 + 1] = this.rot[i];
      this.srtArr[i4 + 2] = this.tile[i];
      this.srtArr[i4 + 3] = this.stretch[i];

      this.colArr[i4] = this.r0[i] + (this.r1[i] - this.r0[i]) * t;
      this.colArr[i4 + 1] = this.g0[i] + (this.g1[i] - this.g0[i]) * t;
      this.colArr[i4 + 2] = this.b0[i] + (this.b1[i] - this.b0[i]) * t;
      this.colArr[i4 + 3] = alpha;

      i++;
    }

    this.geometry.instanceCount = this.active;
    if (this.active > 0) {
      this.posAttr.needsUpdate = true;
      this.velAttr.needsUpdate = true;
      this.srtAttr.needsUpdate = true;
      this.colAttr.needsUpdate = true;
    }
  }

  clear() {
    this.active = 0;
    this.geometry.instanceCount = 0;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}

export function createParticleSystem(THREE, scene, atlas, quality = 'high') {
  // Max capacities pre-allocated once (~260 KB total RAM); countScale tunes runtime density by quality
  const addPool = new SpritePool(THREE, 2200, atlas, true, 3);
  const alphaPool = new SpritePool(THREE, 1000, atlas, false, 2);

  scene.add(alphaPool.mesh);
  scene.add(addPool.mesh);

  let countScale = quality === 'low' ? 0.42 : quality === 'medium' ? 0.72 : 1.0;

  // Ambient burning-CBD embers & drifting smoke state
  let ambientEnabled = false;
  let ambientIntensity = 0.0;
  let ambientTarget = 0.0;
  let emberAccum = 0;
  let smokeAccum = 0;

  // Scratch color to parse optional opts.color with zero allocations
  const _tmpColor = new THREE.Color();

  function scaledCount(base, optsCount) {
    const raw = optsCount != null ? optsCount : base;
    return Math.max(1, Math.round(raw * countScale));
  }

  function readPos(pos, out) {
    if (!pos) {
      out[0] = 0; out[1] = 1; out[2] = 0;
      return;
    }
    out[0] = pos.x !== undefined ? pos.x : pos[0] || 0;
    out[1] = pos.y !== undefined ? pos.y : pos[1] || 0;
    out[2] = pos.z !== undefined ? pos.z : pos[2] || 0;
  }

  const _p = new Float32Array(3);
  const _d = new Float32Array(3);

  function readDir(dir) {
    if (!dir) {
      _d[0] = 0; _d[1] = 1; _d[2] = 0;
      return false;
    }
    const dx = dir.x !== undefined ? dir.x : dir[0] || 0;
    const dy = dir.y !== undefined ? dir.y : dir[1] || 0;
    const dz = dir.z !== undefined ? dir.z : dir[2] || 0;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) {
      _d[0] = 0; _d[1] = 1; _d[2] = 0;
      return false;
    }
    _d[0] = dx / len;
    _d[1] = dy / len;
    _d[2] = dz / len;
    return true;
  }

  // Random unit vector helper into _r
  const _r = new Float32Array(3);
  function randSphere() {
    const u = Math.random() * 2 - 1;
    const theta = Math.random() * Math.PI * 2;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    _r[0] = s * Math.cos(theta);
    _r[1] = u;
    _r[2] = s * Math.sin(theta);
  }

  function resolveColor(optColor, defR, defG, defB) {
    if (optColor !== undefined && optColor !== null) {
      _tmpColor.set(optColor);
      return true;
    }
    _tmpColor.setRGB(defR, defG, defB);
    return false;
  }

  // ---------------------------------------------------------------------------
  // 1. hitSparks — bright gold/amber/white streaks + brief warm core flash
  // ---------------------------------------------------------------------------
  function emitHitSparks(pos, opts = {}) {
    readPos(pos, _p);
    const hasDir = readDir(opts.dir);
    const scale = opts.scale || 1.0;
    const count = scaledCount(22, opts.count);
    const customCol = resolveColor(opts.color, 1.0, 0.78, 0.28);
    const cr = customCol ? _tmpColor.r : 1.0;
    const cg = customCol ? _tmpColor.g : 0.78;
    const cb = customCol ? _tmpColor.b : 0.28;

    // Crisp hot flash core
    addPool.emit(
      _p[0], _p[1], _p[2],
      0, 0, 0,
      0.13,
      0.75 * scale, 1.45 * scale,
      2.6 * cr, 2.3 * cg, 1.8 * cb,
      1.2 * cr, 0.6 * cg, 0.15 * cb,
      0.95,
      randRange(0, 6.28), 0,
      0, 0,
      2, 0, 0, 0, 0.05
    );

    // Velocity-stretched sparks
    for (let i = 0; i < count; i++) {
      randSphere();
      let vx = _r[0];
      let vy = _r[1];
      let vz = _r[2];
      if (hasDir) {
        vx = vx * 0.65 + _d[0] * 0.95;
        vy = vy * 0.65 + _d[1] * 0.95 + 0.25;
        vz = vz * 0.65 + _d[2] * 0.95;
      } else {
        vy = Math.abs(vy) * 0.85 + 0.25;
      }
      const spd = randRange(5.0, 14.5) * scale;
      const hot = Math.random() < 0.35 ? 1.4 : 1.0;
      addPool.emit(
        _p[0] + _r[0] * 0.08 * scale,
        _p[1] + _r[1] * 0.08 * scale,
        _p[2] + _r[2] * 0.08 * scale,
        vx * spd, vy * spd, vz * spd,
        randRange(0.22, 0.48),
        randRange(0.14, 0.26) * scale, randRange(0.03, 0.07) * scale,
        2.5 * cr * hot, 2.0 * cg * hot, 1.2 * cb * hot,
        1.4 * cr, 0.45 * cg, 0.08 * cb,
        1.0,
        0, 0,
        -18.0, 2.2,
        0, 0.14, 0, 0.45, 0.03
      );
    }

    // Small pinch of warm dust so hits feel grounded & tactile (family-friendly)
    const dustN = Math.max(2, Math.round(4 * countScale));
    for (let i = 0; i < dustN; i++) {
      randSphere();
      const spd = randRange(1.0, 2.8) * scale;
      alphaPool.emit(
        _p[0], _p[1], _p[2],
        _r[0] * spd, Math.abs(_r[1]) * spd + 0.6, _r[2] * spd,
        randRange(0.32, 0.55),
        0.35 * scale, 1.15 * scale,
        0.86, 0.72, 0.56,
        0.62, 0.50, 0.40,
        0.55,
        randRange(0, 6.28), randRange(-2.0, 2.0),
        0.5, 2.8,
        1, 0, 0.3, 0, 0.10
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 2. dustPoof — stylized Pixar cartoon cloud burst (enemy defeat / footstep)
  // ---------------------------------------------------------------------------
  function emitDustPoof(pos, opts = {}) {
    readPos(pos, _p);
    const scale = opts.scale || 1.0;
    const count = scaledCount(18, opts.count);
    const customCol = resolveColor(opts.color, 0.92, 0.80, 0.65);
    const cr = customCol ? _tmpColor.r : 0.92;
    const cg = customCol ? _tmpColor.g : 0.80;
    const cb = customCol ? _tmpColor.b : 0.65;

    // Expanding horizontal ring + rising central stylized billows
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + randRange(-0.22, 0.22);
      const isRing = i < count * 0.65;
      const radSpd = isRing ? randRange(2.4, 5.2) * scale : randRange(0.4, 1.8) * scale;
      const upSpd = isRing ? randRange(0.6, 2.0) * scale : randRange(2.2, 4.4) * scale;
      const shade = randRange(0.86, 1.08);
      alphaPool.emit(
        _p[0] + Math.cos(ang) * 0.22 * scale,
        _p[1] + randRange(0.05, 0.55) * scale,
        _p[2] + Math.sin(ang) * 0.22 * scale,
        Math.cos(ang) * radSpd, upSpd, Math.sin(ang) * radSpd,
        randRange(0.55, 1.05),
        randRange(0.65, 1.15) * scale, randRange(1.85, 2.95) * scale,
        cr * shade, cg * shade, cb * shade,
        cr * 0.72, cg * 0.64, cb * 0.58,
        randRange(0.65, 0.88),
        randRange(0, 6.28), randRange(-1.8, 1.8),
        0.8, 2.6,
        1, 0, 0.6, 0, 0.08
      );
    }

    // Playful magical golden-ivory motes on defeat poof (100% family-friendly)
    const moteCount = Math.max(3, Math.round(9 * countScale));
    for (let i = 0; i < moteCount; i++) {
      randSphere();
      const spd = randRange(2.5, 5.8) * scale;
      addPool.emit(
        _p[0], _p[1] + 0.4 * scale, _p[2],
        _r[0] * spd, Math.abs(_r[1]) * spd + 1.4 * scale, _r[2] * spd,
        randRange(0.35, 0.72),
        randRange(0.24, 0.46) * scale, 0.04 * scale,
        2.1, 1.8, 1.15,
        1.2, 0.75, 0.2,
        0.95,
        randRange(0, 6.28), randRange(-4, 4),
        -3.5, 1.8,
        2, 0, 0.5, 0, 0.06
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 3. goldBurst — radiant bullseye / weak-point celebration burst!
  // ---------------------------------------------------------------------------
  function emitGoldBurst(pos, opts = {}) {
    readPos(pos, _p);
    const scale = opts.scale || 1.0;
    const count = scaledCount(34, opts.count);

    // Blinding radiant HDR gold-white star core
    addPool.emit(
      _p[0], _p[1], _p[2],
      0, 0, 0,
      0.32,
      1.35 * scale, 2.9 * scale,
      2.1, 1.65, 0.78,
      1.3, 0.65, 0.10,
      0.85,
      0, 2.4,
      0, 0,
      2, 0, 0, 0, 0.04
    );

    // Secondary soft golden aura bloom
    addPool.emit(
      _p[0], _p[1], _p[2],
      0, 0, 0,
      0.38,
      1.0 * scale, 3.0 * scale,
      1.35, 0.85, 0.18,
      0.95, 0.35, 0.03,
      0.52,
      0, 0,
      0, 0,
      0, 0, 0, 0, 0.05
    );

    // Fast velocity-stretched golden rays bursting spherically
    const rayCount = Math.round(count * 0.65);
    for (let i = 0; i < rayCount; i++) {
      randSphere();
      const spd = randRange(7.0, 16.5) * scale;
      addPool.emit(
        _p[0], _p[1], _p[2],
        _r[0] * spd, _r[1] * spd + 1.5 * scale, _r[2] * spd,
        randRange(0.28, 0.62),
        randRange(0.20, 0.36) * scale, 0.04 * scale,
        3.2, 2.5, 1.1,
        2.2, 0.95, 0.10,
        1.0,
        0, 0,
        -11.0, 2.6,
        0, 0.16, 0, 0.4, 0.03
      );
    }

    // Floating twinkling 4-point gold stars lingering after the hit
    const starCount = Math.max(4, count - rayCount);
    for (let i = 0; i < starCount; i++) {
      randSphere();
      const spd = randRange(2.0, 6.2) * scale;
      addPool.emit(
        _p[0] + _r[0] * 0.25 * scale,
        _p[1] + _r[1] * 0.25 * scale,
        _p[2] + _r[2] * 0.25 * scale,
        _r[0] * spd, _r[1] * spd + 1.8 * scale, _r[2] * spd,
        randRange(0.45, 0.92),
        randRange(0.35, 0.72) * scale, 0.06 * scale,
        3.0, 2.35, 0.85,
        1.8, 0.95, 0.12,
        1.0,
        randRange(0, 6.28), randRange(-5.0, 5.0),
        -2.2, 2.4,
        2, 0, 1.1, 0, 0.07
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 4. fireBurst — intense upward-licking HDR flames + sparks (matatu / enrage)
  // ---------------------------------------------------------------------------
  function emitFireBurst(pos, opts = {}) {
    readPos(pos, _p);
    const scale = opts.scale || 1.0;
    const count = scaledCount(20, opts.count);

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = randRange(0, 0.7) * scale;
      const spdOut = randRange(0.8, 3.4) * scale;
      const spdUp = randRange(3.2, 8.4) * scale;
      addPool.emit(
        _p[0] + Math.cos(ang) * rad,
        _p[1] + randRange(0, 0.35) * scale,
        _p[2] + Math.sin(ang) * rad,
        Math.cos(ang) * spdOut, spdUp, Math.sin(ang) * spdOut,
        randRange(0.35, 0.80),
        randRange(0.75, 1.35) * scale, randRange(1.5, 2.6) * scale,
        1.45, 0.72, 0.16,
        0.95, 0.14, 0.02,
        0.48,
        randRange(-0.5, 0.5), randRange(-1.8, 1.8),
        3.2, 1.9,
        3, 0, 1.6, 0, 0.08
      );
    }

    // Rising embers from fire
    const embN = Math.max(4, Math.round(count * 0.45));
    for (let i = 0; i < embN; i++) {
      randSphere();
      addPool.emit(
        _p[0] + _r[0] * 0.5 * scale,
        _p[1] + randRange(0.1, 0.6) * scale,
        _p[2] + _r[2] * 0.5 * scale,
        _r[0] * 3.5 * scale, randRange(4.0, 10.5) * scale, _r[2] * 3.5 * scale,
        randRange(0.55, 1.25),
        randRange(0.14, 0.28) * scale, 0.03 * scale,
        3.0, 1.7, 0.4,
        1.6, 0.35, 0.04,
        1.0,
        0, 0,
        -2.5, 0.9,
        0, 0.09, 2.2, 0, 0.05
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 5. smoke — billowing stylized smoke plume (burning CBD / wreckage)
  // ---------------------------------------------------------------------------
  function emitSmoke(pos, opts = {}) {
    readPos(pos, _p);
    const scale = opts.scale || 1.0;
    const count = scaledCount(14, opts.count);
    const customCol = resolveColor(opts.color, 0.22, 0.20, 0.23);
    const cr = customCol ? _tmpColor.r : 0.22;
    const cg = customCol ? _tmpColor.g : 0.20;
    const cb = customCol ? _tmpColor.b : 0.23;

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = randRange(0.1, 0.8) * scale;
      const shade = randRange(0.75, 1.25);
      alphaPool.emit(
        _p[0] + Math.cos(ang) * rad,
        _p[1] + randRange(0.1, 0.6) * scale,
        _p[2] + Math.sin(ang) * rad,
        Math.cos(ang) * randRange(0.4, 1.8) * scale + 0.6,
        randRange(1.8, 4.4) * scale,
        Math.sin(ang) * randRange(0.4, 1.8) * scale,
        randRange(1.1, 2.3),
        randRange(1.1, 1.9) * scale, randRange(3.4, 5.6) * scale,
        cr * shade, cg * shade, cb * shade,
        cr * 0.65, cg * 0.65, cb * 0.72,
        randRange(0.55, 0.78),
        randRange(0, 6.28), randRange(-0.9, 0.9),
        0.9, 0.75,
        1, 0, 1.2, 0, 0.14
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 6. explosion — cinematic multi-layered matatu crash / mid-air blast
  // ---------------------------------------------------------------------------
  function emitExplosion(pos, opts = {}) {
    readPos(pos, _p);
    const scale = opts.scale || 1.0;

    // 1) Punchy HDR white-gold flash star core (brief, avoids prolonged white-out)
    addPool.emit(
      _p[0], _p[1] + 0.4 * scale, _p[2],
      0, 0, 0,
      0.16,
      1.8 * scale, 4.4 * scale,
      2.2, 1.65, 0.85,
      1.3, 0.45, 0.06,
      0.85,
      0, 1.8,
      0, 0,
      2, 0, 0, 0, 0.03
    );

    // 2) Sculpted expanding fireball (balanced additive density for rich orange-crimson flames)
    const fireN = scaledCount(24, opts.count ? Math.round(opts.count * 0.4) : undefined);
    for (let i = 0; i < fireN; i++) {
      randSphere();
      const spd = randRange(3.2, 10.5) * scale;
      addPool.emit(
        _p[0] + _r[0] * 0.55 * scale,
        _p[1] + Math.abs(_r[1]) * 0.55 * scale + 0.3,
        _p[2] + _r[2] * 0.55 * scale,
        _r[0] * spd, Math.abs(_r[1]) * spd + 2.0 * scale, _r[2] * spd,
        randRange(0.38, 0.85),
        randRange(1.1, 1.9) * scale, randRange(2.4, 4.0) * scale,
        1.55, 0.78, 0.18,
        0.92, 0.14, 0.02,
        0.46,
        randRange(0, 6.28), randRange(-2.5, 2.5),
        2.5, 2.3,
        3, 0, 1.5, 0, 0.06
      );
    }

    // 3) Dark billowing smoke plume (bold silhouette contrast around the fireball)
    const smokeN = scaledCount(24, opts.count ? Math.round(opts.count * 0.35) : undefined);
    for (let i = 0; i < smokeN; i++) {
      randSphere();
      const spd = randRange(2.4, 7.6) * scale;
      alphaPool.emit(
        _p[0] + _r[0] * 0.85 * scale,
        _p[1] + Math.abs(_r[1]) * 0.7 * scale + 0.55,
        _p[2] + _r[2] * 0.85 * scale,
        _r[0] * spd, Math.abs(_r[1]) * spd + 3.4 * scale, _r[2] * spd,
        randRange(1.2, 2.4),
        randRange(1.4, 2.3) * scale, randRange(4.0, 6.6) * scale,
        0.26, 0.20, 0.19,
        0.10, 0.09, 0.12,
        0.88,
        randRange(0, 6.28), randRange(-1.3, 1.3),
        1.4, 1.5,
        1, 0, 1.4, 0, 0.12
      );
    }

    // 4) Shower of bright arcing hot sparks + colorful matatu neon-paint sparks!
    const sparkN = scaledCount(42, opts.count ? Math.round(opts.count * 0.6) : undefined);
    for (let i = 0; i < sparkN; i++) {
      randSphere();
      const spd = randRange(8.5, 22.0) * scale;
      // Occasional vivid neon cyan/magenta matatu spark mixed into golden fire sparks
      const neonRoll = Math.random();
      let r0 = 3.2, g0 = 2.0, b0 = 0.6, r1 = 1.6, g1 = 0.35, b1 = 0.05;
      if (neonRoll < 0.14) {
        r0 = 0.4; g0 = 2.8; b0 = 3.2; r1 = 0.1; g1 = 0.9; b1 = 1.6;
      } else if (neonRoll < 0.24) {
        r0 = 3.2; g0 = 0.6; b0 = 2.4; r1 = 1.4; g1 = 0.15; b1 = 0.9;
      }
      addPool.emit(
        _p[0], _p[1] + 0.5 * scale, _p[2],
        _r[0] * spd, Math.abs(_r[1]) * spd + 3.2 * scale, _r[2] * spd,
        randRange(0.45, 1.1),
        randRange(0.20, 0.38) * scale, 0.05 * scale,
        r0, g0, b0,
        r1, g1, b1,
        1.0,
        0, 0,
        -19.5, 1.4,
        0, 0.15, 0.4, 0.5, 0.03
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 7. muzzleFlash — crisp stylized bowstring snap / full-draw release burst
  // ---------------------------------------------------------------------------
  function emitMuzzleFlash(pos, opts = {}) {
    readPos(pos, _p);
    const hasDir = readDir(opts.dir);
    const power = opts.power != null ? opts.power : 0.8;
    const scale = (opts.scale || 1.0) * (0.65 + 0.65 * power);

    // Star flash at bow release point
    addPool.emit(
      _p[0], _p[1], _p[2],
      hasDir ? _d[0] * 1.5 : 0, hasDir ? _d[1] * 1.5 : 0, hasDir ? _d[2] * 1.5 : 0,
      0.16,
      0.45 * scale, 1.35 * scale,
      2.6 + power * 1.0, 2.2 + power * 0.6, 1.3 + (1.0 - power) * 0.8,
      1.6, 0.85, 0.15,
      0.95,
      randRange(0, 3.14), 3.0,
      0, 3.0,
      2, 0, 0, 0, 0.05
    );

    const n = scaledCount(10, opts.count);
    for (let i = 0; i < n; i++) {
      randSphere();
      const vx = hasDir ? _d[0] * 6.5 + _r[0] * 2.8 : _r[0] * 4.0;
      const vy = hasDir ? _d[1] * 6.5 + _r[1] * 2.8 : _r[1] * 4.0;
      const vz = hasDir ? _d[2] * 6.5 + _r[2] * 2.8 : _r[2] * 4.0;
      addPool.emit(
        _p[0], _p[1], _p[2],
        vx * scale, vy * scale, vz * scale,
        randRange(0.14, 0.28),
        0.14 * scale, 0.03 * scale,
        2.8, 2.2, 1.1,
        1.5, 0.65, 0.12,
        0.95,
        0, 0,
        -4.0, 4.5,
        0, 0.16, 0, 0, 0.04
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 8. embers — drifting glowing embers (on-demand burst or CBD night ambiance)
  // ---------------------------------------------------------------------------
  function emitEmbers(pos, opts = {}) {
    readPos(pos, _p);
    const scale = opts.scale || 1.0;
    const spread = opts.spread != null ? opts.spread : 6.0 * scale;
    const count = scaledCount(26, opts.count);

    for (let i = 0; i < count; i++) {
      const ox = randRange(-spread, spread);
      const oy = randRange(-spread * 0.25, spread * 0.65);
      const oz = randRange(-spread, spread);
      const hot = randRange(0.75, 1.35);
      addPool.emit(
        _p[0] + ox, Math.max(0.2, _p[1] + oy), _p[2] + oz,
        randRange(0.8, 2.6), randRange(1.2, 3.6), randRange(-1.2, 1.4),
        randRange(1.6, 3.6),
        randRange(0.12, 0.28) * scale, 0.03 * scale,
        3.0 * hot, 1.35 * hot, 0.28 * hot,
        1.4, 0.25, 0.02,
        0.95,
        0, 0,
        0.35, 0.22,
        0, 0.07, 2.8, 0, 0.15
      );
    }
  }

  // Called by trails.js when full-draw arrow sheds golden sparks
  function emitTrailSpark(x, y, z, power) {
    if (countScale < 0.5 && Math.random() > 0.5) return;
    addPool.emit(
      x + randRange(-0.08, 0.08),
      y + randRange(-0.08, 0.08),
      z + randRange(-0.08, 0.08),
      randRange(-1.2, 1.2), randRange(-0.6, 1.4), randRange(-1.2, 1.2),
      randRange(0.18, 0.36),
      randRange(0.14, 0.24) * (0.7 + 0.5 * power), 0.02,
      3.0, 2.15, 0.75,
      1.6, 0.55, 0.08,
      0.92,
      randRange(0, 6.28), randRange(-5, 5),
      -4.5, 2.2,
      Math.random() < 0.35 ? 2 : 0, 0.08, 0.5, 0, 0.05
    );
  }

  // Called by shockwave.js to shed dust & sparks around expanding ring rim
  function emitShockwaveRim(x, y, z, dirX, dirZ, scale = 1.0) {
    alphaPool.emit(
      x, y + 0.18, z,
      dirX * randRange(1.2, 3.2), randRange(1.4, 3.6) * scale, dirZ * randRange(1.2, 3.2),
      randRange(0.45, 0.85),
      0.55 * scale, 1.95 * scale,
      0.86, 0.70, 0.52,
      0.42, 0.34, 0.28,
      0.62,
      randRange(0, 6.28), randRange(-2.2, 2.2),
      0.6, 2.4,
      1, 0, 0.5, 0, 0.08
    );
    if (Math.random() < 0.55 * countScale) {
      addPool.emit(
        x, y + 0.22, z,
        dirX * randRange(2.5, 6.0), randRange(2.5, 6.5) * scale, dirZ * randRange(2.5, 6.0),
        randRange(0.25, 0.52),
        0.18 * scale, 0.04 * scale,
        3.0, 1.85, 0.45,
        1.6, 0.4, 0.05,
        0.95,
        0, 0,
        -12.0, 1.8,
        0, 0.12, 0.4, 0.35, 0.04
      );
    }
  }

  // Continuous burning-CBD embers + drifting background smoke during night/boss acts
  function updateAmbient(dt, camera) {
    ambientIntensity += (ambientTarget - ambientIntensity) * Math.min(1, dt * 1.8);
    if (ambientIntensity < 0.02 || !camera) return;

    const cx = camera.position.x;
    const cy = camera.position.y;
    const cz = camera.position.z;

    // Rate scaled by quality & intensity
    const emberRate = 28 * ambientIntensity * countScale;
    emberAccum += emberRate * dt;
    while (emberAccum >= 1.0) {
      emberAccum -= 1.0;
      const hot = randRange(0.8, 1.35);
      addPool.emit(
        cx + randRange(-24, 24),
        Math.max(0.2, cy + randRange(-4, 14)),
        cz + randRange(-48, 8),
        randRange(1.4, 3.8), randRange(1.0, 2.8), randRange(-1.0, 1.8),
        randRange(2.0, 4.2),
        randRange(0.10, 0.24), 0.03,
        3.1 * hot, 1.3 * hot, 0.22 * hot,
        1.4, 0.22, 0.02,
        0.88 * ambientIntensity,
        0, 0,
        0.2, 0.15,
        0, 0.06, 3.0, 0, 0.18
      );
    }

    const smokeRate = 3.2 * ambientIntensity * countScale;
    smokeAccum += smokeRate * dt;
    while (smokeAccum >= 1.0) {
      smokeAccum -= 1.0;
      alphaPool.emit(
        cx + randRange(-26, 26),
        Math.max(0.5, cy + randRange(-2, 7)),
        cz + randRange(-55, -10),
        randRange(1.0, 2.8), randRange(0.7, 1.8), randRange(-0.5, 0.8),
        randRange(3.2, 5.8),
        randRange(2.6, 4.4), randRange(6.5, 10.5),
        0.24, 0.15, 0.14,
        0.10, 0.10, 0.13,
        0.24 * ambientIntensity,
        randRange(0, 6.28), randRange(-0.35, 0.35),
        0.15, 0.2,
        1, 0, 0.9, 0, 0.22
      );
    }
  }

  return {
    emitHitSparks,
    emitDustPoof,
    emitGoldBurst,
    emitFireBurst,
    emitSmoke,
    emitExplosion,
    emitMuzzleFlash,
    emitEmbers,
    emitTrailSpark,
    emitShockwaveRim,
    setAmbient(enabled, intensity = 1.0) {
      ambientEnabled = !!enabled;
      ambientTarget = ambientEnabled ? Math.max(0, Math.min(1.5, intensity)) : 0;
    },
    setQuality(q) {
      countScale = q === 'low' ? 0.42 : q === 'medium' ? 0.72 : 1.0;
    },
    update(dt, elapsed, camera) {
      updateAmbient(dt, camera);
      addPool.update(dt, elapsed);
      alphaPool.update(dt, elapsed);
    },
    get activeCount() {
      return addPool.active + alphaPool.active;
    },
    clear() {
      addPool.clear();
      alphaPool.clear();
    },
    dispose() {
      scene.remove(alphaPool.mesh);
      scene.remove(addPool.mesh);
      addPool.dispose();
      alphaPool.dispose();
    },
  };
}
