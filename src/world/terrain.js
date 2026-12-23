// Battle of Eldoret — 1900 Highland Savannah Terrain & Two Crossing Rivers (West & East)
// West River (Sosiani West): x ≈ -108  (Crossing of No Turning Back, with wooden log bridge & ford)
// East River (River of Exile): x ≈ +112 (Eastern River Bank across which King Kaunda is driven out!)

export const WATER_LEVEL = -0.36;

// Organic sinusoidal river centerlines along the North-South axis (z)
export function getWestRiverCenterX(z) {
  return -108 + Math.sin(z * 0.022) * 7.5 + Math.cos(z * 0.048) * 2.4;
}

export function getEastRiverCenterX(z) {
  return 112 + Math.sin(z * 0.020 + 1.1) * 8.5 + Math.cos(z * 0.042) * 2.8;
}

export const WEST_RIVER_HALF_W = 9.5;
export const EAST_RIVER_HALF_W = 11.5;

export function isInWater(x, z) {
  const dw = Math.abs(x - getWestRiverCenterX(z));
  const de = Math.abs(x - getEastRiverCenterX(z));
  // On the Western timber bridge, player stays dry above water!
  if (dw < WEST_RIVER_HALF_W && Math.abs(z) < 4.2) return false;
  return dw < WEST_RIVER_HALF_W - 0.8 || de < EAST_RIVER_HALF_W - 0.8;
}

// Smooth heightfield for 1900 Eldoret valley, two carved riverbeds, fords, and forested ridges
export function getTerrainHeight(x, z) {
  // Base gently rolling Rift Valley savannah
  let h =
    Math.sin(x * 0.024) * Math.cos(z * 0.028) * 0.42 +
    Math.sin(x * 0.06 + z * 0.04) * 0.16;

  // Keep the central village road & Royal Kraal plateau comfortable for combat
  const roadBlend = Math.exp(-(z * z) / (16 * 16));
  h *= 1 - 0.55 * roadBlend;

  // Subtle rise on the Royal Kraal dais (x ∈ [34, 68], z ∈ [-18, 18])
  const dxK = (x - 54) / 22;
  const dzK = z / 20;
  const kraalBump = Math.max(0, 1 - (dxK * dxK + dzK * dzK));
  h += kraalBump * kraalBump * 0.75;

  // North & South forested highland ridges (framing the valley)
  const edgeZ = Math.max(0, Math.abs(z) - 48);
  h += Math.min(12, edgeZ * edgeZ * 0.0055);

  // Far Western & Far Eastern hills beyond the two rivers
  if (x < -136) {
    const d = -136 - x;
    h += Math.min(9, d * 0.085);
  } else if (x > 138) {
    const d = x - 138;
    h += Math.min(10, d * 0.09);
  }

  // Carve WESTERN RIVER channel (x ≈ -108)
  const dw = Math.abs(x - getWestRiverCenterX(z));
  if (dw < WEST_RIVER_HALF_W + 6) {
    const u = Math.max(0, 1 - dw / (WEST_RIVER_HALF_W + 6));
    const depth = u * u * (3 - 2 * u);
    // Shallower ford near z ∈ [-10, 10]
    const ford = Math.exp(-(z * z) / 140);
    h -= depth * (1.75 - ford * 0.88);
  }

  // Carve EASTERN RIVER channel (x ≈ +112)
  const de = Math.abs(x - getEastRiverCenterX(z));
  if (de < EAST_RIVER_HALF_W + 7) {
    const u = Math.max(0, 1 - de / (EAST_RIVER_HALF_W + 7));
    const depth = u * u * (3 - 2 * u);
    // Shallow river bank ford near z ∈ [-14, 14] where King Kaunda is driven across!
    const ford = Math.exp(-(z * z) / 190);
    h -= depth * (1.85 - ford * 0.92);
  }

  return h;
}

// Effective walkable Y (accounts for the Western River timber log bridge!)
export function getWalkHeight(x, z) {
  const dw = Math.abs(x - getWestRiverCenterX(z));
  if (dw < WEST_RIVER_HALF_W + 2.2 && Math.abs(z) < 4.1) {
    // Arched lashed-timber bridge over Western River
    const arch = Math.cos((dw / (WEST_RIVER_HALF_W + 2.2)) * Math.PI * 0.5) * 0.55;
    return Math.max(getTerrainHeight(x, z), 0.18 + arch);
  }
  return getTerrainHeight(x, z);
}

export function createTerrainAndRivers(THREE, scene, mats) {
  const group = new THREE.Group();
  group.name = 'EldoretTerrainAndRivers';
  const colliders = [];

  // 1. High-resolution Vertex-Colored Terrain Mesh (480m x 280m)
  const W = 480;
  const D = 280;
  const segX = 160;
  const segZ = 96;
  const geo = new THREE.PlaneGeometry(W, D, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cSavannah = new THREE.Color(0x9a8941);  // Golden highland savannah grass
  const cLush = new THREE.Color(0x577531);      // Lush green near rivers & forests
  const cRedEarth = new THREE.Color(0x9a5933);  // Warm Kenyan red-earth village paths & kraals
  const cMudBank = new THREE.Color(0x6a4b32);   // Damp river bank mud/silt
  const cForestFloor = new THREE.Color(0x3f5425);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    const dw = Math.abs(x - getWestRiverCenterX(z));
    const de = Math.abs(x - getEastRiverCenterX(z));
    const riverDist = Math.min(dw - WEST_RIVER_HALF_W, de - EAST_RIVER_HALF_W);

    // Base savannah gold-green mix
    const patch = 0.5 + 0.5 * Math.sin(x * 0.055) * Math.cos(z * 0.055);
    tmp.copy(cSavannah).lerp(cLush, patch * 0.45);

    // Red-earth village main trail (winding gently west-to-east through Eldoret)
    const trailZ = Math.sin(x * 0.032) * 5.5;
    const distRoad = Math.abs(z - trailZ);
    if (distRoad < 8.5 && x > -135 && x < 125) {
      const f = Math.max(0, 1 - distRoad / 8.5);
      tmp.lerp(cRedEarth, f * f * 0.85);
    }

    // Village homesteads & Royal Kraal worn red earth plazas
    if (x > -84 && x < 76 && Math.abs(z) < 34) {
      const kDist = Math.hypot(x - 52, z);
      if (kDist < 24) {
        tmp.lerp(cRedEarth, Math.max(0, 1 - kDist / 24) * 0.72);
      }
    }

    // Lush emerald riverbank verge & dark silt riverbed
    if (riverDist < 9.5) {
      const f = Math.max(0, 1 - Math.max(0, riverDist) / 9.5);
      tmp.lerp(cLush, f * 0.65);
    }
    if (riverDist < 1.2) {
      const f = Math.max(0, Math.min(1, (1.2 - riverDist) / 3.5));
      tmp.lerp(cMudBank, f * 0.9);
    }

    // Forest floor darkening on North/South ridges and West/East forest banks
    if (Math.abs(z) > 40 || x < -124 || x > 130) {
      const ff = Math.min(1, Math.max(Math.abs(z) - 40, Math.max(-124 - x, x - 130)) / 24);
      tmp.lerp(cForestFloor, ff * 0.62);
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMesh = new THREE.Mesh(geo, mats.ground);
  terrainMesh.receiveShadow = true;
  terrainMesh.name = 'SavannahTerrain';
  group.add(terrainMesh);
  colliders.push(terrainMesh);

  // 2. Animated Flowing Water Shader for BOTH Western & Eastern Rivers!
  const waterUniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: new THREE.Color(0x164a5e) },
    uShallowColor: { value: new THREE.Color(0x3a8490) },
    uSunColor: { value: new THREE.Color(0xffd78a) },
  };

  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: waterUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.y += sin(p.z * 0.35 + uTime * 2.4) * 0.045 + cos(p.x * 0.55 - uTime * 1.9) * 0.03;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSunColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        float edge = abs(vUv.x - 0.5) * 2.0; // 0 center, 1 bank
        float flow1 = sin(vWorldPos.z * 0.45 - uTime * 2.6 + sin(vWorldPos.x * 0.5) * 1.4);
        float flow2 = cos(vWorldPos.z * 0.85 - uTime * 3.8 + vWorldPos.x * 0.7);
        float ripple = 0.5 + 0.25 * flow1 + 0.25 * flow2;

        vec3 col = mix(uDeepColor, uShallowColor, smoothstep(0.15, 0.92, edge) * 0.7 + ripple * 0.22);

        // Sparkling sun highlights on flowing river ripples
        float sparkle = pow(max(0.0, ripple), 5.0);
        col += uSunColor * sparkle * 0.38;

        // Whitewater foam along riverbanks and shallow central ford rocks
        float bankFoam = smoothstep(0.76, 0.98, edge) * (0.55 + 0.45 * sin(vWorldPos.z * 1.4 - uTime * 3.2));
        float fordFoam = exp(-vWorldPos.z * vWorldPos.z / 95.0) * smoothstep(0.58, 0.88, ripple) * 0.55;
        col = mix(col, vec3(0.95, 0.93, 0.86), clamp(bankFoam * 0.52 + fordFoam, 0.0, 0.75));

        float alpha = mix(0.84, 0.48, smoothstep(0.78, 1.0, edge));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  function buildRiverRibbon(centerFn, halfWidth, name) {
    const segLen = 90;
    const zMin = -155, zMax = 155;
    const rGeo = new THREE.PlaneGeometry(halfWidth * 2.35, zMax - zMin, 14, segLen);
    rGeo.rotateX(-Math.PI / 2);
    const rPos = rGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const lx = rPos.getX(i);
      const lz = rPos.getZ(i);
      rPos.setX(i, centerFn(lz) + lx);
      rPos.setY(i, WATER_LEVEL);
    }
    rGeo.computeVertexNormals();
    const mesh = new THREE.Mesh(rGeo, waterMat);
    mesh.name = name;
    group.add(mesh);
    return mesh;
  }

  const westRiver = buildRiverRibbon(getWestRiverCenterX, WEST_RIVER_HALF_W, 'WesternRiver');
  const eastRiver = buildRiverRibbon(getEastRiverCenterX, EAST_RIVER_HALF_W, 'EasternRiver');

  // 3. 1900 Lashed-Timber Log Bridge over Western River (Crossing of No Turning Back!)
  const bridgeGroup = new THREE.Group();
  bridgeGroup.name = 'WesternLogBridge';
  const bxCenter = getWestRiverCenterX(0);
  const plankGeo = new THREE.CylinderGeometry(0.24, 0.24, 7.6, 8);
  plankGeo.rotateX(Math.PI / 2);
  for (let x = -11.5; x <= 11.5; x += 0.58) {
    const arch = Math.cos((Math.abs(x) / 12.2) * Math.PI * 0.5) * 0.55;
    const plank = new THREE.Mesh(plankGeo, mats.wood);
    plank.position.set(bxCenter + x, 0.06 + arch, 0);
    plank.castShadow = true;
    plank.receiveShadow = true;
    bridgeGroup.add(plank);
  }
  // Timber support pilings & rope-lashed side guard posts
  const postGeo = new THREE.CylinderGeometry(0.16, 0.20, 2.8, 8);
  const railGeo = new THREE.CylinderGeometry(0.08, 0.08, 24.0, 6);
  railGeo.rotateZ(Math.PI / 2);
  for (const side of [-3.7, 3.7]) {
    for (let x = -10.5; x <= 10.5; x += 3.5) {
      const post = new THREE.Mesh(postGeo, mats.darkWood);
      post.position.set(bxCenter + x, 0.35, side);
      post.castShadow = true;
      bridgeGroup.add(post);
    }
    const rail = new THREE.Mesh(railGeo, mats.wood);
    rail.position.set(bxCenter, 1.35, side);
    bridgeGroup.add(rail);
  }
  group.add(bridgeGroup);
  colliders.push(bridgeGroup);

  // 4. Riverbank Stepping Stones, Boulders & Papyrus Reed Clusters along BOTH Rivers!
  const rockGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const rockDummy = new THREE.Object3D();
  const rockList = [];
  let s = 4201;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (const [cFn, hw] of [[getWestRiverCenterX, WEST_RIVER_HALF_W], [getEastRiverCenterX, EAST_RIVER_HALF_W]]) {
    for (let z = -115; z <= 115; z += 5.5) {
      for (const side of [-1, 1]) {
        if (Math.abs(z) < 9 && side < 0) continue; // Keep ford approach clear
        const rx = cFn(z) + side * (hw + 0.8 + rnd() * 3.8);
        const rz = z + (rnd() - 0.5) * 3.5;
        const ry = getTerrainHeight(rx, rz);
        rockList.push({
          x: rx, y: ry - 0.15, z: rz,
          sx: 0.65 + rnd() * 1.4,
          sy: 0.45 + rnd() * 0.9,
          sz: 0.65 + rnd() * 1.3,
          ryRot: rnd() * Math.PI * 2,
        });
      }
    }
  }
  // Stepping stones in the Eastern River ford
  for (let i = 0; i < 16; i++) {
    const z = -9 + (i / 15) * 18;
    const x = getEastRiverCenterX(z) + (rnd() - 0.5) * 12;
    rockList.push({ x, y: WATER_LEVEL - 0.08, z, sx: 1.1, sy: 0.35, sz: 0.9, ryRot: rnd() * 6 });
  }

  const rockInst = new THREE.InstancedMesh(rockGeo, mats.rock, rockList.length);
  rockInst.receiveShadow = true;
  rockInst.castShadow = true;
  rockList.forEach((r, idx) => {
    rockDummy.position.set(r.x, r.y, r.z);
    rockDummy.scale.set(r.sx, r.sy, r.sz);
    rockDummy.rotation.set(0, r.ryRot, 0);
    rockDummy.updateMatrix();
    rockInst.setMatrixAt(idx, rockDummy.matrix);
  });
  rockInst.instanceMatrix.needsUpdate = true;
  group.add(rockInst);

  // Riverbank Papyrus & Reeds (instanced blades)
  const reedGeo = new THREE.ConeGeometry(0.11, 2.3, 4);
  reedGeo.translate(0, 1.15, 0);
  const reedPositions = [];
  for (const [cFn, hw] of [[getWestRiverCenterX, WEST_RIVER_HALF_W], [getEastRiverCenterX, EAST_RIVER_HALF_W]]) {
    for (let i = 0; i < 240; i++) {
      const z = (rnd() - 0.5) * 230;
      if (Math.abs(z) < 6.5) continue;
      const side = rnd() > 0.5 ? 1 : -1;
      const x = cFn(z) + side * (hw - 0.8 + rnd() * 3.2);
      const y = getTerrainHeight(x, z);
      reedPositions.push({ x, y: y - 0.1, z, s: 0.7 + rnd() * 0.8, rx: (rnd() - 0.5) * 0.25, rz: (rnd() - 0.5) * 0.25 });
    }
  }
  const reedInst = new THREE.InstancedMesh(reedGeo, mats.reed, reedPositions.length);
  reedPositions.forEach((r, i) => {
    rockDummy.position.set(r.x, r.y, r.z);
    rockDummy.scale.set(r.s, r.s, r.s);
    rockDummy.rotation.set(r.rx, i * 0.7, r.rz);
    rockDummy.updateMatrix();
    reedInst.setMatrixAt(i, rockDummy.matrix);
  });
  reedInst.instanceMatrix.needsUpdate = true;
  group.add(reedInst);

  scene.add(group);

  function update(dt, elapsed) {
    waterUniforms.uTime.value = elapsed;
  }

  function setSunColor(col) {
    waterUniforms.uSunColor.value.copy(col);
  }

  return {
    group,
    colliders,
    westRiver,
    eastRiver,
    update,
    setSunColor,
    dispose() {
      geo.dispose();
      waterMat.dispose();
      westRiver.geometry.dispose();
      eastRiver.geometry.dispose();
      plankGeo.dispose();
      postGeo.dispose();
      railGeo.dispose();
      rockGeo.dispose();
      reedGeo.dispose();
    },
  };
}
