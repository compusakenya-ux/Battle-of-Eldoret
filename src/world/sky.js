// Battle of Eldoret — 1900 Highland Savannah Sky, Sun, Clouds & Nandi Hills Escarpment
// Smoothly interpolates time-of-day across the 4 Acts:
//   t = 0.00 : Golden late afternoon (Act I: Western River Crossing)
//   t = 0.35 : Fiery savannah dusk (Act II: Homesteads & Cattle Kraals)
//   t = 0.68 : Torchlit crimson twilight (Act III: Royal Kraal & Act IV: Eastern River Stand)
//   t = 1.00 : Glorious Kenyan highland sunrise (Victory Cinematic!)

export function createSavannahSky(THREE, scene) {
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x284e82) },
    uMidColor: { value: new THREE.Color(0xd98038) },
    uHorizonColor: { value: new THREE.Color(0xf7c268) },
    uSunDir: { value: new THREE.Vector3(0.65, 0.28, -0.35).normalize() },
    uSunColor: { value: new THREE.Color(0xffe19c) },
    uTime: { value: 0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uTime;
      varying vec3 vWorldDir;

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.24, h));
        col = mix(col, uTopColor, smoothstep(0.20, 0.78, h));

        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunDot, 12.0) * 0.45;
        col += vec3(1.0, 0.96, 0.85) * smoothstep(0.9965, 0.9992, sunDot) * 1.4;

        // Subtle warm horizon haze bands
        float band = sin(d.x * 9.0 + uTime * 0.04) * cos(d.z * 7.0 - uTime * 0.03);
        col += uHorizonColor * smoothstep(0.32, 0.05, abs(h - 0.14)) * (0.06 + 0.04 * band);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(720, 32, 20), skyMat);
  skyDome.frustumCulled = false;
  scene.add(skyDome);

  // Lights
  const hemi = new THREE.HemisphereLight(0xffdca8, 0x4c3720, 0.95);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffcf88, 2.35);
  sun.position.set(110, 82, -55);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 420;
  const d = 145;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  scene.add(sun.target);

  // Atmospheric savannah fog
  scene.fog = new THREE.FogExp2(0xc7894c, 0.0030);

  // Distant Nandi Escarpment & Rift Valley Mountain Ring
  const ridgeGeo = new THREE.CylinderGeometry(470, 510, 72, 64, 1, true);
  const pos = ridgeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > 0) {
      const a = Math.atan2(pos.getZ(i), pos.getX(i));
      const h = 18 + Math.sin(a * 5) * 14 + Math.cos(a * 11 + 0.8) * 10 + Math.sin(a * 19) * 5;
      pos.setY(i, h);
    } else {
      pos.setY(i, -16);
    }
  }
  ridgeGeo.computeVertexNormals();
  const ridgeMat = new THREE.MeshBasicMaterial({
    color: 0x5c3e32,
    side: THREE.BackSide,
    fog: true,
  });
  const ridge = new THREE.Mesh(ridgeGeo, ridgeMat);
  ridge.position.y = 6;
  scene.add(ridge);

  // Stylized drifting savannah clouds
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffe4bd,
    roughness: 0.95,
    metalness: 0,
    transparent: true,
    opacity: 0.72,
    fog: false,
  });
  const puffs = [];
  for (let i = 0; i < 18; i++) {
    const g = new THREE.Group();
    const ang = (i / 18) * Math.PI * 2;
    const rad = 210 + (i % 4) * 55;
    g.position.set(Math.cos(ang) * rad, 85 + (i % 3) * 18, Math.sin(ang) * rad);
    for (let p = 0; p < 4; p++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(10 + (p % 2) * 5, 10, 8), cloudMat);
      m.position.set((p - 1.5) * 11, (p % 2) * 3, (p % 3 - 1) * 4);
      m.scale.set(1.6, 0.52, 1.0);
      g.add(m);
    }
    cloudGroup.add(g);
    puffs.push({ g, ang, rad, speed: 0.003 + (i % 3) * 0.0012 });
  }
  scene.add(cloudGroup);

  // Circling Highland Fish Eagles
  const eagleGroup = new THREE.Group();
  const eagleMat = new THREE.MeshBasicMaterial({ color: 0x22160f, side: THREE.DoubleSide });
  const eagles = [];
  for (let i = 0; i < 6; i++) {
    const bird = new THREE.Group();
    const wingGeo = new THREE.PlaneGeometry(1.5, 0.42);
    const lWing = new THREE.Mesh(wingGeo, eagleMat);
    lWing.position.x = -0.75;
    lWing.rotation.x = Math.PI / 2;
    const rWing = new THREE.Mesh(wingGeo, eagleMat);
    rWing.position.x = 0.75;
    rWing.rotation.x = Math.PI / 2;
    bird.add(lWing, rWing);
    eagleGroup.add(bird);
    eagles.push({
      bird, lWing, rWing,
      cx: (i - 2.5) * 44,
      cz: ((i % 2) * 2 - 1) * 28,
      rad: 26 + (i % 3) * 12,
      y: 32 + (i % 3) * 8,
      phase: i * 1.1,
    });
  }
  scene.add(eagleGroup);

  // Keyframe palettes across t in [0, 1]
  const KEYS = [
    { // 0.0: Golden 1900 Afternoon (Act I)
      t: 0.0,
      top: new THREE.Color(0x234c80),
      mid: new THREE.Color(0xd58a42),
      hor: new THREE.Color(0xf8cc76),
      sun: new THREE.Color(0xffe4a0),
      fog: new THREE.Color(0xcfa062),
      ridge: new THREE.Color(0x695042),
      cloud: new THREE.Color(0xffe8c2),
      sunPos: new THREE.Vector3(105, 86, -65),
      sunInt: 2.45,
      hemiSky: new THREE.Color(0xffe4b8),
      hemiGnd: new THREE.Color(0x5a4224),
      hemiInt: 1.05,
    },
    { // 0.35: Burning Dusk (Act II)
      t: 0.35,
      top: new THREE.Color(0x281e46),
      mid: new THREE.Color(0xc64928),
      hor: new THREE.Color(0xff963a),
      sun: new THREE.Color(0xffad52),
      fog: new THREE.Color(0x9b4e2d),
      ridge: new THREE.Color(0x4a2724),
      cloud: new THREE.Color(0xffaa68),
      sunPos: new THREE.Vector3(135, 42, -55),
      sunInt: 2.1,
      hemiSky: new THREE.Color(0xffa76c),
      hemiGnd: new THREE.Color(0x3a2016),
      hemiInt: 0.85,
    },
    { // 0.68: Torchlit War Twilight (Act III / Act IV)
      t: 0.68,
      top: new THREE.Color(0x161b3a),
      mid: new THREE.Color(0x6b282b),
      hor: new THREE.Color(0xd85d32),
      sun: new THREE.Color(0xff9452),
      fog: new THREE.Color(0x4c2824),
      ridge: new THREE.Color(0x2b181b),
      cloud: new THREE.Color(0xc86a4c),
      sunPos: new THREE.Vector3(150, 26, -30),
      sunInt: 1.85,
      hemiSky: new THREE.Color(0xe6986e),
      hemiGnd: new THREE.Color(0x3a2418),
      hemiInt: 1.18,
    },
    { // 1.0: Golden Sunrise over Free Eldoret (Victory)
      t: 1.0,
      top: new THREE.Color(0x2c639e),
      mid: new THREE.Color(0xe89b44),
      hor: new THREE.Color(0xffe28f),
      sun: new THREE.Color(0xfff0b2),
      fog: new THREE.Color(0xdfa763),
      ridge: new THREE.Color(0x6d5244),
      cloud: new THREE.Color(0xfff0cc),
      sunPos: new THREE.Vector3(145, 52, -25),
      sunInt: 2.65,
      hemiSky: new THREE.Color(0xfff0c8),
      hemiGnd: new THREE.Color(0x5e4728),
      hemiInt: 1.15,
    },
  ];

  const tmpVec = new THREE.Vector3();
  let curT = 0;

  function setTimeOfDay(t) {
    curT = Math.max(0, Math.min(1, t));
    let a = KEYS[0], b = KEYS[KEYS.length - 1];
    for (let i = 0; i < KEYS.length - 1; i++) {
      if (curT >= KEYS[i].t && curT <= KEYS[i + 1].t) {
        a = KEYS[i];
        b = KEYS[i + 1];
        break;
      }
    }
    const f = b.t > a.t ? (curT - a.t) / (b.t - a.t) : 0;
    skyUniforms.uTopColor.value.copy(a.top).lerp(b.top, f);
    skyUniforms.uMidColor.value.copy(a.mid).lerp(b.mid, f);
    skyUniforms.uHorizonColor.value.copy(a.hor).lerp(b.hor, f);
    skyUniforms.uSunColor.value.copy(a.sun).lerp(b.sun, f);
    scene.fog.color.copy(a.fog).lerp(b.fog, f);
    ridgeMat.color.copy(a.ridge).lerp(b.ridge, f);
    cloudMat.color.copy(a.cloud).lerp(b.cloud, f);

    tmpVec.copy(a.sunPos).lerp(b.sunPos, f);
    sun.position.copy(tmpVec);
    skyUniforms.uSunDir.value.copy(tmpVec).normalize();
    sun.color.copy(a.sun).lerp(b.sun, f);
    sun.intensity = a.sunInt + (b.sunInt - a.sunInt) * f;

    hemi.color.copy(a.hemiSky).lerp(b.hemiSky, f);
    hemi.groundColor.copy(a.hemiGnd).lerp(b.hemiGnd, f);
    hemi.intensity = a.hemiInt + (b.hemiInt - a.hemiInt) * f;
  }

  setTimeOfDay(0);

  function update(dt, elapsed) {
    skyUniforms.uTime.value = elapsed;
    for (const p of puffs) {
      p.ang += p.speed * dt;
      p.g.position.x = Math.cos(p.ang) * p.rad;
      p.g.position.z = Math.sin(p.ang) * p.rad;
      p.g.lookAt(0, p.g.position.y, 0);
    }
    for (const e of eagles) {
      const a = elapsed * 0.32 + e.phase;
      const nx = e.cx + Math.cos(a) * e.rad;
      const nz = e.cz + Math.sin(a) * e.rad;
      e.bird.position.set(nx, e.y + Math.sin(elapsed * 0.7 + e.phase) * 1.4, nz);
      e.bird.rotation.y = -a;
      const flap = Math.sin(elapsed * 5.2 + e.phase) * 0.25;
      e.lWing.rotation.z = flap;
      e.rWing.rotation.z = -flap;
    }
  }

  return {
    sun,
    hemi,
    setTimeOfDay,
    update,
    dispose() {
      skyDome.geometry.dispose();
      skyMat.dispose();
      ridgeGeo.dispose();
      ridgeMat.dispose();
      cloudMat.dispose();
      eagleMat.dispose();
    },
  };
}
