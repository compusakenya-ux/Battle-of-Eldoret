// Pooled King-Kaunda scepter slam & blast shockwave rings.
// Designed for instant gameplay telegraph readability (jump/dodge over the approaching crest)
// with dual-layer ground energy wave + raised 3D glowing crest wall + rim dust/spark shedding.
// Zero per-frame heap allocations.

const MAX_WAVES = 8;

const DISC_VERT = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vPos = position.xy; // RingGeometry lies in XY before mesh rotation
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DISC_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uCoreColor;
  uniform float uProgress;
  uniform float uTime;

  varying vec2 vPos;

  void main() {
    float r = length(vPos);
    float ang = atan(vPos.y, vPos.x);

    // Subtle organic angular wave modulation (stylized energy cracks)
    float jag = sin(ang * 14.0 + uTime * 7.0) * 0.015 + sin(ang * 29.0 - uTime * 11.0) * 0.008;
    float rr = r + jag;

    // Crisp leading rim + soft inner trailing band
    float leading = smoothstep(0.84, 0.96, rr) * (1.0 - smoothstep(0.96, 1.0, rr));
    float innerRipple = pow(max(0.0, 0.5 + 0.5 * sin((rr - 0.65) * 28.0 - uTime * 12.0)), 2.5)
                        * smoothstep(0.62, 0.78, rr) * (1.0 - smoothstep(0.90, 0.98, rr));
    float body = smoothstep(0.62, 0.94, rr) * (1.0 - smoothstep(0.95, 1.0, rr));

    float fade = (1.0 - uProgress);
    fade = smoothstep(0.0, 0.08, uProgress) * pow(fade, 0.72);

    float intensity = body * 0.30 + innerRipple * 0.44 + leading * 1.10;
    float alpha = clamp(intensity * fade, 0.0, 0.92);
    if (alpha < 0.005) discard;

    // Blend fiery outer color into hot HDR white-gold core on the leading crest
    vec3 col = mix(uColor, uCoreColor, clamp(leading * 0.85 + innerRipple * 0.30, 0.0, 1.0));
    gl_FragColor = vec4(col * (0.85 + leading * 0.65), alpha);
  }
`;

const WALL_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WALL_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uCoreColor;
  uniform float uProgress;
  uniform float uTime;

  varying vec2 vUv;

  void main() {
    // vUv.y: 0 at deck surface, 1 at top of crest
    float ang = vUv.x * 6.2831853;
    float streak = 0.72 + 0.28 * sin(ang * 18.0 + uTime * 8.0) * cos(ang * 9.0 - uTime * 5.0);

    // Brightest near the ground deck, feathering upward into translucent flame/energy crest
    float vertGrad = pow(1.0 - vUv.y, 1.85) * smoothstep(0.0, 0.14, vUv.y);
    float baseRim = smoothstep(0.28, 0.04, vUv.y);

    float fade = smoothstep(0.0, 0.08, uProgress) * pow(1.0 - uProgress, 0.85);
    float alpha = clamp((vertGrad * streak * 0.65 + baseRim * 0.68) * fade, 0.0, 0.88);
    if (alpha < 0.005) discard;

    vec3 col = mix(uColor, uCoreColor, baseRim * 0.72);
    gl_FragColor = vec4(col * (0.80 + baseRim * 0.60), alpha);
  }
`;

export function createShockwaveSystem(THREE, scene, particles) {
  const discGeo = new THREE.RingGeometry(0.60, 1.0, 72, 1);
  // Cylinder base sits at y = 0, top at y = 1
  const wallGeo = new THREE.CylinderGeometry(1.02, 0.96, 1.0, 64, 1, true);
  wallGeo.translate(0, 0.5, 0);

  const slots = new Array(MAX_WAVES);
  const _tmpColor = new THREE.Color();

  for (let i = 0; i < MAX_WAVES; i++) {
    const discMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(1.0, 0.45, 0.08) },
        uCoreColor: { value: new THREE.Color(2.8, 2.2, 1.0) },
        uProgress: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: DISC_VERT,
      fragmentShader: DISC_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const wallMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(1.0, 0.48, 0.10) },
        uCoreColor: { value: new THREE.Color(2.6, 2.1, 0.95) },
        uProgress: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: WALL_VERT,
      fragmentShader: WALL_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const group = new THREE.Group();
    group.visible = false;
    group.name = `FX_Shockwave_${i}`;

    const disc = new THREE.Mesh(discGeo, discMat);
    disc.rotation.x = -Math.PI * 0.5;
    disc.position.y = 0.08;
    disc.renderOrder = 3;
    group.add(disc);

    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.y = 0.05;
    wall.renderOrder = 4;
    group.add(wall);

    scene.add(group);

    slots[i] = {
      active: false,
      group,
      disc,
      wall,
      discMat,
      wallMat,
      age: 0,
      duration: 1.35,
      startRadius: 1.4,
      maxRadius: 34,
      maxHeight: 1.55,
      emitDust: true,
      dustAccum: 0,
      originX: 0,
      originY: 0,
      originZ: 0,
    };
  }

  function spawn(pos, opts = {}) {
    let slot = null;
    for (let i = 0; i < MAX_WAVES; i++) {
      if (!slots[i].active) {
        slot = slots[i];
        break;
      }
    }
    if (!slot) {
      // Recycle oldest wave
      let oldest = slots[0];
      for (let i = 1; i < MAX_WAVES; i++) {
        if (slots[i].age > oldest.age) oldest = slots[i];
      }
      slot = oldest;
    }

    const px = pos ? (pos.x !== undefined ? pos.x : pos[0] || 0) : 0;
    const py = pos ? (pos.y !== undefined ? pos.y : pos[1] || 0) : 0;
    const pz = pos ? (pos.z !== undefined ? pos.z : pos[2] || 0) : 0;

    const scale = opts.scale || 1.0;
    slot.active = true;
    slot.age = 0;
    slot.duration = opts.duration || 1.35;
    slot.startRadius = (opts.startRadius || 1.5) * scale;
    slot.maxRadius = (opts.maxRadius || opts.radius || 32.0) * scale;
    slot.maxHeight = (opts.height != null ? opts.height : 1.55) * scale;
    slot.emitDust = opts.emitDust !== false;
    slot.dustAccum = 0;
    slot.originX = px;
    slot.originY = py;
    slot.originZ = pz;

    if (opts.color !== undefined && opts.color !== null) {
      _tmpColor.set(opts.color);
      slot.discMat.uniforms.uColor.value.copy(_tmpColor).multiplyScalar(1.3);
      slot.wallMat.uniforms.uColor.value.copy(_tmpColor).multiplyScalar(1.3);
      slot.discMat.uniforms.uCoreColor.value.set(
        Math.min(3.0, _tmpColor.r * 1.8 + 1.1),
        Math.min(3.0, _tmpColor.g * 1.8 + 1.0),
        Math.min(3.0, _tmpColor.b * 1.8 + 0.6)
      );
      slot.wallMat.uniforms.uCoreColor.value.copy(slot.discMat.uniforms.uCoreColor.value);
    } else {
      // Iconic golden-amber King slam shockwave (high visibility against dark asphalt, zero white-out)
      slot.discMat.uniforms.uColor.value.setRGB(1.10, 0.36, 0.05);
      slot.wallMat.uniforms.uColor.value.setRGB(1.15, 0.40, 0.06);
      slot.discMat.uniforms.uCoreColor.value.setRGB(1.95, 1.45, 0.55);
      slot.wallMat.uniforms.uCoreColor.value.setRGB(1.85, 1.35, 0.48);
    }

    slot.group.position.set(px, py, pz);
    slot.disc.scale.set(slot.startRadius, slot.startRadius, 1);
    slot.wall.scale.set(slot.startRadius, slot.maxHeight, slot.startRadius);
    slot.discMat.uniforms.uProgress.value = 0;
    slot.wallMat.uniforms.uProgress.value = 0;
    slot.group.visible = true;
  }

  function update(dt, elapsed) {
    for (let i = 0; i < MAX_WAVES; i++) {
      const s = slots[i];
      if (!s.active) continue;

      s.age += dt;
      if (s.age >= s.duration) {
        s.active = false;
        s.group.visible = false;
        continue;
      }

      const p = s.age / s.duration;
      // Slightly decelerating expansion for punchy impact feel while staying predictable to jump
      const ease = 1.0 - Math.pow(1.0 - p, 1.45);
      const radius = s.startRadius + (s.maxRadius - s.startRadius) * ease;
      // Crest rises sharply then gently settles
      const hCurve = Math.sin(Math.min(1, p * 3.5) * Math.PI * 0.5) * (1.0 - p * 0.45);
      const height = Math.max(0.15, s.maxHeight * hCurve);

      s.disc.scale.set(radius, radius, 1);
      s.wall.scale.set(radius, height, radius);

      s.discMat.uniforms.uProgress.value = p;
      s.discMat.uniforms.uTime.value = elapsed;
      s.wallMat.uniforms.uProgress.value = p;
      s.wallMat.uniforms.uTime.value = elapsed;

      // Kick up rolling dust & golden sparks along the expanding rim
      if (s.emitDust && particles && p < 0.85) {
        s.dustAccum += dt * 42;
        while (s.dustAccum >= 1.0) {
          s.dustAccum -= 1.0;
          const ang = Math.random() * Math.PI * 2;
          const dx = Math.cos(ang);
          const dz = Math.sin(ang);
          particles.emitShockwaveRim(
            s.originX + dx * radius * 0.96,
            s.originY,
            s.originZ + dz * radius * 0.96,
            dx, dz,
            Math.max(0.5, 1.0 - p * 0.5)
          );
        }
      }
    }
  }

  function clear() {
    for (let i = 0; i < MAX_WAVES; i++) {
      slots[i].active = false;
      slots[i].group.visible = false;
    }
  }

  return {
    spawn,
    update,
    clear,
    get activeCount() {
      let c = 0;
      for (let i = 0; i < MAX_WAVES; i++) if (slots[i].active) c++;
      return c;
    },
    dispose() {
      for (let i = 0; i < MAX_WAVES; i++) {
        scene.remove(slots[i].group);
        slots[i].discMat.dispose();
        slots[i].wallMat.dispose();
      }
      discGeo.dispose();
      wallGeo.dispose();
    },
  };
}
