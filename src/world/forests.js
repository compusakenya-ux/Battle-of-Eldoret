// Battle of Eldoret — 1900 African Highland Forests (Umbrella Acacias, Highland Cedars,
// Ancient Baobabs, Yellow Fever Trees) & Swaying Golden Savannah Grass

import { getTerrainHeight, getWestRiverCenterX, getEastRiverCenterX, WEST_RIVER_HALF_W, EAST_RIVER_HALF_W } from './terrain.js';

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createSavannahForests(THREE, scene, mats, villageObstacles, quality = 'high') {
  const group = new THREE.Group();
  group.name = 'EldoretForests';
  const rnd = makeRng(190099);

  // 1. Collect valid tree positions:
  //    - Dense Western Forest Bank (x ∈ [-185, -122])
  //    - Dense Eastern Exile Forest (x ∈ [+128, +190])
  //    - Lush Northern & Southern Highland Forest Ridges (|z| ∈ [40, 118])
  //    - Scattered iconic Umbrella Acacias & Baobabs dotting the savannah & riverbanks!
  const acacias = [];
  const cedars = [];
  const baobabs = [];

  function isClearForTree(x, z, minClear = 5.5) {
    // Never block river water channel
    if (Math.abs(x - getWestRiverCenterX(z)) < WEST_RIVER_HALF_W + 2.2) return false;
    if (Math.abs(x - getEastRiverCenterX(z)) < EAST_RIVER_HALF_W + 2.5) return false;
    // Never block central battle road
    const roadZ = Math.sin(x * 0.032) * 5.5;
    if (Math.abs(z - roadZ) < 10.5 && x > -135 && x < 130) return false;
    // Never overlap Royal Kraal interior
    if (Math.hypot(x - 52, z) < 28.5) return false;
    // Never overlap village huts/kraals
    for (const o of villageObstacles) {
      if (Math.hypot(x - o.x, z - o.z) < o.r + minClear) return false;
    }
    return true;
  }

  // Western & Eastern dense riverbank forests
  for (let i = 0; i < 190; i++) {
    const isWest = i < 95;
    const x = isWest ? -122 - rnd() * 70 : 128 + rnd() * 68;
    const z = (rnd() - 0.5) * 195;
    if (!isClearForTree(x, z, 3.5)) continue;
    const entry = { x, y: getTerrainHeight(x, z), z, s: 0.85 + rnd() * 0.75, rot: rnd() * Math.PI * 2 };
    if (rnd() > 0.42) cedars.push(entry);
    else acacias.push(entry);
  }

  // Northern & Southern Highland Forest Ridges
  for (let i = 0; i < 230; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const x = (rnd() - 0.5) * 320;
    const z = side * (42 + rnd() * 72);
    if (!isClearForTree(x, z, 4.0)) continue;
    const entry = { x, y: getTerrainHeight(x, z), z, s: 0.9 + rnd() * 0.85, rot: rnd() * Math.PI * 2 };
    const r = rnd();
    if (r < 0.55) cedars.push(entry);
    else if (r < 0.93) acacias.push(entry);
    else baobabs.push(entry);
  }

  // Iconic Savannah Umbrella Acacias & Giant Baobabs inside the Eldoret valley
  for (let i = 0; i < 42; i++) {
    const x = -94 + rnd() * 194;
    const z = (rnd() - 0.5) * 76;
    if (!isClearForTree(x, z, 6.2)) continue;
    const entry = { x, y: getTerrainHeight(x, z), z, s: 0.9 + rnd() * 0.55, rot: rnd() * Math.PI * 2 };
    if (i < 6) baobabs.push(entry);
    else acacias.push(entry);
  }

  const dummy = new THREE.Object3D();

  // --- Instanced Umbrella Acacias (flat wide iconic East African canopy!) ---
  const acaTrunkGeo = new THREE.CylinderGeometry(0.22, 0.42, 4.6, 7);
  acaTrunkGeo.translate(0, 2.3, 0);
  const acaCanopyGeo = new THREE.CylinderGeometry(3.6, 1.5, 1.25, 10);
  acaCanopyGeo.translate(0, 5.1, 0);
  const acaTopGeo = new THREE.SphereGeometry(2.8, 9, 6);
  acaTopGeo.scale(1.25, 0.34, 1.25);
  acaTopGeo.translate(0, 5.7, 0);

  if (acacias.length > 0) {
    const tInst = new THREE.InstancedMesh(acaTrunkGeo, mats.wood, acacias.length);
    const cInst = new THREE.InstancedMesh(acaCanopyGeo, mats.acaciaLeaf, acacias.length);
    const topInst = new THREE.InstancedMesh(acaTopGeo, mats.feverLeaf, acacias.length);
    tInst.castShadow = true;
    cInst.castShadow = true;
    acacias.forEach((tr, i) => {
      dummy.position.set(tr.x, tr.y - 0.15, tr.z);
      dummy.rotation.set(0, tr.rot, 0);
      dummy.scale.setScalar(tr.s);
      dummy.updateMatrix();
      tInst.setMatrixAt(i, dummy.matrix);
      cInst.setMatrixAt(i, dummy.matrix);
      topInst.setMatrixAt(i, dummy.matrix);
    });
    tInst.instanceMatrix.needsUpdate = true;
    cInst.instanceMatrix.needsUpdate = true;
    topInst.instanceMatrix.needsUpdate = true;
    group.add(tInst, cInst, topInst);
  }

  // --- Instanced Tall Highland Cedars / Podocarpus Forest Trees ---
  const cedTrunkGeo = new THREE.CylinderGeometry(0.24, 0.45, 5.4, 7);
  cedTrunkGeo.translate(0, 2.7, 0);
  const cedLowGeo = new THREE.ConeGeometry(2.6, 4.8, 8);
  cedLowGeo.translate(0, 5.4, 0);
  const cedHiGeo = new THREE.ConeGeometry(1.9, 4.2, 8);
  cedHiGeo.translate(0, 8.2, 0);

  if (cedars.length > 0) {
    const tInst = new THREE.InstancedMesh(cedTrunkGeo, mats.darkWood, cedars.length);
    const lInst = new THREE.InstancedMesh(cedLowGeo, mats.cedarLeaf, cedars.length);
    const hInst = new THREE.InstancedMesh(cedHiGeo, mats.cedarLeaf, cedars.length);
    tInst.castShadow = true;
    lInst.castShadow = true;
    cedars.forEach((tr, i) => {
      dummy.position.set(tr.x, tr.y - 0.2, tr.z);
      dummy.rotation.set(0, tr.rot, 0);
      dummy.scale.setScalar(tr.s);
      dummy.updateMatrix();
      tInst.setMatrixAt(i, dummy.matrix);
      lInst.setMatrixAt(i, dummy.matrix);
      hInst.setMatrixAt(i, dummy.matrix);
    });
    tInst.instanceMatrix.needsUpdate = true;
    lInst.instanceMatrix.needsUpdate = true;
    hInst.instanceMatrix.needsUpdate = true;
    group.add(tInst, lInst, hInst);
  }

  // --- Monumental Ancient Baobab Trees ---
  for (const b of baobabs) {
    const bg = new THREE.Group();
    bg.position.set(b.x, b.y - 0.2, b.z);
    bg.rotation.y = b.rot;
    bg.scale.setScalar(b.s * 1.15);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.75, 5.8, 10), mats.wood);
    trunk.position.y = 2.9;
    trunk.castShadow = true;
    bg.add(trunk);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.48, 3.2, 7), mats.wood);
      limb.position.set(Math.cos(a) * 1.3, 6.2, Math.sin(a) * 1.3);
      limb.rotation.z = -Math.cos(a) * 0.65;
      limb.rotation.x = Math.sin(a) * 0.65;
      bg.add(limb);
      const crown = new THREE.Mesh(new THREE.SphereGeometry(2.1, 8, 6), mats.acaciaLeaf);
      crown.scale.set(1.25, 0.55, 1.25);
      crown.position.set(Math.cos(a) * 2.4, 7.6, Math.sin(a) * 2.4);
      crown.castShadow = true;
      bg.add(crown);
    }
    group.add(bg);
  }

  // --- Swaying Golden Savannah Multi-Blade Grass Tufts (crossed slender blades, zero pointy cones!) ---
  const grassCount = quality === 'low' ? 900 : quality === 'medium' ? 1600 : 2400;
  function createGrassTuftGeometry() {
    const pos = [];
    const norm = [];
    const idx = [];
    const blades = 5;
    for (let b = 0; b < blades; b++) {
      const a = (b / blades) * Math.PI * 2 + (b % 2) * 0.25;
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = -sa, pz = ca;
      const ox = ca * 0.10, oz = sa * 0.10;
      const w = 0.045;
      const h = 0.42 + (b % 3) * 0.14;
      const lean = 0.16;
      const base = pos.length / 3;
      // 3-vertex slender blade leaning outward from tuft center
      pos.push(
        ox - px * w, 0, oz - pz * w,
        ox + px * w, 0, oz + pz * w,
        ox + ca * lean, h, oz + sa * lean
      );
      for (let k = 0; k < 3; k++) norm.push(0, 1, 0);
      idx.push(base, base + 1, base + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    g.setIndex(idx);
    return g;
  }
  const grassGeo = createGrassTuftGeometry();
  const grassInst = new THREE.InstancedMesh(grassGeo, mats.grass, grassCount);
  let placed = 0;
  for (let i = 0; i < grassCount * 2 && placed < grassCount; i++) {
    const x = -135 + rnd() * 275;
    const z = (rnd() - 0.5) * 124;
    if (Math.abs(x - getWestRiverCenterX(z)) < WEST_RIVER_HALF_W + 1.2) continue;
    if (Math.abs(x - getEastRiverCenterX(z)) < EAST_RIVER_HALF_W + 1.2) continue;
    const roadZ = Math.sin(x * 0.032) * 5.5;
    if (Math.abs(z - roadZ) < 7.5) continue;
    const y = getTerrainHeight(x, z);
    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
    const sc = 0.75 + rnd() * 0.85;
    dummy.scale.set(sc, sc * (0.8 + rnd() * 0.5), sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placed++, dummy.matrix);
  }
  grassInst.count = placed;
  grassInst.instanceMatrix.needsUpdate = true;
  group.add(grassInst);

  scene.add(group);

  return {
    group,
    update(dt, elapsed) {
      // Gentle savannah breeze shimmer on grass
      grassInst.rotation.z = Math.sin(elapsed * 1.4) * 0.0025;
    },
    dispose() {
      acaTrunkGeo.dispose();
      acaCanopyGeo.dispose();
      acaTopGeo.dispose();
      cedTrunkGeo.dispose();
      cedLowGeo.dispose();
      cedHiGeo.dispose();
      grassGeo.dispose();
    },
  };
}
