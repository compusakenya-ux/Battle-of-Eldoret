// Battle of Eldoret — 1900 Bustling Homesteads of Huts, Timber Animal Barns,
// Cattle Kraals (Bomas) with animated 3D Ankole Cattle & Goats, and King Kaunda's Royal Kraal!

import { getTerrainHeight } from './terrain.js';

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createEldoretVillage(THREE, scene, mats) {
  const group = new THREE.Group();
  group.name = 'EldoretVillage1900';
  const colliders = [];
  const obstacles = []; // { x, z, r } for clean unit & player obstacle avoidance
  const hearthLights = [];
  const flames = [];
  const banners = [];
  const animals = [];
  const rnd = makeRng(190055);

  // Shared geometries for high FPS
  const potGeo = new THREE.SphereGeometry(0.32, 10, 8);
  const logGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.4, 6);
  const flameGeo = new THREE.ConeGeometry(0.32, 0.95, 6);
  const fencePostGeo = new THREE.CylinderGeometry(0.10, 0.13, 1.55, 6);
  const railGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.0, 5);
  railGeo.rotateZ(Math.PI / 2);

  // --- 1. TRADITIONAL 1900 AFRICAN ROUND MUD-AND-WATTLE THATCHED HUT ---
  function buildHut(x, z, radius = 3.1, wallH = 2.65, faceAngle = 0, isRoyal = false) {
    const y = getTerrainHeight(x, z);
    const hut = new THREE.Group();
    hut.position.set(x, y, z);
    hut.rotation.y = faceAngle;

    // Earthen foundation plinth
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(radius + 0.35, radius + 0.55, 0.45, 18),
      mats.mudWall
    );
    plinth.position.y = 0.15;
    plinth.receiveShadow = true;
    hut.add(plinth);

    // Cylindrical mud-and-wattle wall
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 1.04, wallH, 18),
      isRoyal ? mats.royalWall : mats.mudWall
    );
    wall.position.y = wallH * 0.5 + 0.2;
    wall.castShadow = true;
    wall.receiveShadow = true;
    hut.add(wall);

    // Overhanging conical woven grass-thatch roof
    const roofH = radius * (isRoyal ? 1.15 : 0.95);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(radius + 1.05, roofH, 20),
      mats.thatch
    );
    roof.position.y = wallH + 0.15 + roofH * 0.42;
    roof.castShadow = true;
    roof.receiveShadow = true;
    hut.add(roof);

    // Roof crown wooden finial & thatched ring
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.35, 0.55, 10), mats.darkWood);
    cap.position.y = wallH + 0.15 + roofH * 0.92;
    hut.add(cap);
    if (isRoyal) {
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 1), mats.gold);
      orb.position.y = wallH + 0.15 + roofH * 1.02;
      hut.add(orb);
    }

    // Timber porch posts framing recessed woven doorway
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.85, 0.35), mats.darkWood);
    doorFrame.position.set(0, 1.12, radius - 0.08);
    hut.add(doorFrame);
    const doorVoid = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.65, 0.25), mats.doorDark);
    doorVoid.position.set(0, 1.05, radius + 0.02);
    hut.add(doorVoid);

    // Porch eaves posts
    for (const sx of [-1.25, 1.25]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, wallH + 0.1, 6), mats.wood);
      p.position.set(sx, wallH * 0.5 + 0.2, radius + 0.45);
      p.castShadow = true;
      hut.add(p);
    }

    // Clay water pots & grain baskets beside hut
    for (let i = 0; i < 2; i++) {
      const pot = new THREE.Mesh(potGeo, mats.clayPot);
      const a = 0.55 + i * 0.45;
      pot.position.set(Math.sin(a) * (radius + 0.55), 0.42, Math.cos(a) * (radius + 0.55));
      pot.scale.set(0.9 + rnd() * 0.35, 1.1, 0.9 + rnd() * 0.35);
      hut.add(pot);
    }

    group.add(hut);
    colliders.push(wall, roof);
    obstacles.push({ x, z, r: radius + 0.7 });
    return hut;
  }

  // --- 2. RAISED WOVEN GRAIN GRANARY ---
  function buildGranary(x, z) {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    for (const sx of [-0.7, 0.7]) {
      for (const sz of [-0.7, 0.7]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.1, 6), mats.darkWood);
        leg.position.set(sx, 0.55, sz);
        g.add(leg);
      }
    }
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.95, 1.4, 12), mats.hay);
    basket.position.y = 1.65;
    basket.castShadow = true;
    g.add(basket);
    const lid = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.1, 12), mats.thatch);
    lid.position.y = 2.8;
    lid.castShadow = true;
    g.add(lid);
    group.add(g);
    colliders.push(basket);
    obstacles.push({ x, z, r: 1.5 });
  }

  // --- 3. TIMBER ANIMAL BARN + CIRCULAR CATTLE KRAAL (BOMA) WITH ANIMATED ANKOLE CATTLE & GOATS ---
  function buildAnkoleCow(x, z, rotY, isGoat = false) {
    const y = getTerrainHeight(x, z);
    const animal = new THREE.Group();
    animal.position.set(x, y, z);
    animal.rotation.y = rotY;

    const scale = isGoat ? 0.48 : 0.95 + rnd() * 0.16;
    const coatMats = [mats.cattleBrown, mats.cattleTan, mats.cattleWhite, mats.cattleDark];
    const coat = coatMats[Math.floor(rnd() * coatMats.length)];

    // Sculpted body & hump (Zebu/Ankole shoulder hump!)
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42 * scale, 0.92 * scale, 6, 10), coat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 1.02 * scale;
    body.castShadow = true;
    animal.add(body);

    if (!isGoat) {
      const hump = new THREE.Mesh(new THREE.SphereGeometry(0.28 * scale, 8, 6), coat);
      hump.position.set(0, 1.38 * scale, 0.25 * scale);
      animal.add(hump);
    }

    // Legs
    const legGeo = new THREE.CylinderGeometry(0.08 * scale, 0.06 * scale, 0.92 * scale, 6);
    for (const lx of [-0.24 * scale, 0.24 * scale]) {
      for (const lz of [-0.46 * scale, 0.42 * scale]) {
        const leg = new THREE.Mesh(legGeo, coat);
        leg.position.set(lx, 0.46 * scale, lz);
        animal.add(leg);
      }
    }

    // Neck & Head pivot (animated grazing / looking around!)
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.15 * scale, 0.68 * scale);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.24 * scale, 0.42 * scale, 8), coat);
    neck.rotation.x = 0.65;
    neck.position.set(0, 0.12 * scale, 0.14 * scale);
    headPivot.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32 * scale, 0.28 * scale, 0.48 * scale), coat);
    head.position.set(0, 0.22 * scale, 0.36 * scale);
    headPivot.add(head);

    // Sweeping iconic African Ankole long curved horns (or short goat horns)!
    const hornLen = isGoat ? 0.22 : 0.72 * scale;
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.045 * scale, hornLen, 6), mats.horn);
      horn.position.set(s * (isGoat ? 0.12 : 0.34) * scale, (0.44 + (isGoat ? 0 : 0.18)) * scale, 0.28 * scale);
      horn.rotation.z = -s * (isGoat ? 0.3 : 0.62);
      horn.rotation.x = -0.18;
      headPivot.add(horn);
    }
    animal.add(headPivot);

    // Swishing tail
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.025 * scale, 0.02 * scale, 0.65 * scale, 5), coat);
    tail.position.set(0, 0.85 * scale, -0.78 * scale);
    tail.rotation.x = -0.25;
    animal.add(tail);

    group.add(animal);
    animals.push({
      animal,
      headPivot,
      tail,
      phase: rnd() * Math.PI * 2,
      baseRotY: rotY,
      grazing: rnd() > 0.35,
    });
  }

  function buildAnimalBarnAndKraal(x, z, kraalRadius = 8.2, barnSide = 0) {
    const y = getTerrainHeight(x, z);
    const boma = new THREE.Group();
    boma.position.set(x, y, z);

    // Open-sided thatched Timber Animal Barn shelter on one side of the kraal
    const barn = new THREE.Group();
    const bAngle = barnSide;
    barn.position.set(Math.cos(bAngle) * (kraalRadius - 1.2), 0, Math.sin(bAngle) * (kraalRadius - 1.2));
    barn.rotation.y = -bAngle + Math.PI / 2;

    const bw = 6.2, bd = 4.2, bh = 2.75;
    for (const px of [-bw * 0.45, 0, bw * 0.45]) {
      for (const pz of [-bd * 0.45, bd * 0.45]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, bh, 7), mats.wood);
        post.position.set(px, bh * 0.5, pz);
        post.castShadow = true;
        barn.add(post);
      }
    }
    // Pitched thatched barn roof
    const barnRoof = new THREE.Mesh(new THREE.ConeGeometry(4.5, 2.35, 4), mats.thatch);
    barnRoof.rotation.y = Math.PI / 4;
    barnRoof.scale.set(1.25, 1.0, 0.88);
    barnRoof.position.y = bh + 1.0;
    barnRoof.castShadow = true;
    barnRoof.receiveShadow = true;
    barn.add(barnRoof);

    // Golden hay bales & timber feeding trough inside barn
    for (let h = 0; h < 3; h++) {
      const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.58, 0.95, 10), mats.hay);
      bale.rotation.z = Math.PI / 2;
      bale.position.set(-1.6 + h * 1.5, 0.52, -0.5 + (h % 2) * 0.7);
      bale.castShadow = true;
      barn.add(bale);
    }
    const trough = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.52, 0.75), mats.darkWood);
    trough.position.set(0, 0.28, 1.1);
    barn.add(trough);

    boma.add(barn);
    colliders.push(barnRoof, trough);

    // Circular timber-post & lashed-rail Kraal enclosure (leaving a 3m gate gap)
    const numPosts = Math.round(kraalRadius * 2.4);
    for (let i = 0; i < numPosts; i++) {
      const a0 = (i / numPosts) * Math.PI * 2;
      const a1 = ((i + 1) / numPosts) * Math.PI * 2;
      // Leave gate gap facing road
      if (Math.abs(Math.sin(a0 - barnSide - Math.PI)) < 0.22 && Math.cos(a0 - barnSide - Math.PI) > 0) continue;
      const px = Math.cos(a0) * kraalRadius;
      const pz = Math.sin(a0) * kraalRadius;
      const post = new THREE.Mesh(fencePostGeo, mats.wood);
      post.position.set(px, 0.75, pz);
      post.castShadow = true;
      boma.add(post);

      // Two horizontal rails linking posts
      const mx = (px + Math.cos(a1) * kraalRadius) * 0.5;
      const mz = (pz + Math.sin(a1) * kraalRadius) * 0.5;
      const segLen = Math.hypot(Math.cos(a1) - Math.cos(a0), Math.sin(a1) - Math.sin(a0)) * kraalRadius;
      const rot = -Math.atan2(Math.sin(a1) - Math.sin(a0), Math.cos(a1) - Math.cos(a0));
      for (const ry of [0.55, 1.12]) {
        const rail = new THREE.Mesh(railGeo, mats.wood);
        rail.scale.x = segLen;
        rail.position.set(mx, ry, mz);
        rail.rotation.y = rot;
        boma.add(rail);
      }
    }

    group.add(boma);
    obstacles.push({ x, z, r: kraalRadius + 0.4 });

    // Populate with 4-6 animated Ankole Cattle & Village Goats inside the kraal!
    const count = 4 + Math.floor(rnd() * 3);
    for (let k = 0; k < count; k++) {
      const ka = rnd() * Math.PI * 2;
      const kr = 1.6 + rnd() * (kraalRadius - 3.6);
      buildAnkoleCow(x + Math.cos(ka) * kr, z + Math.sin(ka) * kr, rnd() * Math.PI * 2, k >= count - 2);
    }
  }

  // --- 4. COOKING HEARTH / WAR BRAZIER ---
  function buildHearth(x, z, bright = 1.0, addPointLight = false) {
    const y = getTerrainHeight(x, z);
    const h = new THREE.Group();
    h.position.set(x, y, z);

    // Ring of hearth stones
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), mats.rock);
      st.position.set(Math.cos(a) * 0.72, 0.14, Math.sin(a) * 0.72);
      h.add(st);
    }
    // Crossed firewood logs
    for (let i = 0; i < 3; i++) {
      const lg = new THREE.Mesh(logGeo, mats.darkWood);
      lg.rotation.z = Math.PI / 2;
      lg.rotation.y = (i / 3) * Math.PI;
      lg.position.y = 0.16;
      h.add(lg);
    }
    const fl = new THREE.Mesh(flameGeo, mats.ember);
    fl.position.y = 0.56;
    fl.scale.setScalar(bright);
    h.add(fl);
    flames.push({ mesh: fl, baseScale: bright, phase: rnd() * 6.28 });

    if (addPointLight) {
      const pl = new THREE.PointLight(0xff842b, 4.5 * bright, 22, 1.5);
      pl.position.set(0, 1.6, 0);
      h.add(pl);
      hearthLights.push({ light: pl, baseInt: 4.5 * bright, phase: rnd() * 6.28 });
    }
    group.add(h);
  }

  // --- 5. WAR BANNER POLE ---
  function buildBanner(x, z, isKing = true) {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.4, 7), mats.darkWood);
    pole.position.y = 2.7;
    pole.castShadow = true;
    g.add(pole);
    const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.45, 6), mats.wood);
    cross.rotation.z = Math.PI / 2;
    cross.position.set(0.65, 4.85, 0);
    g.add(cross);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 2.5, 4, 6), isKing ? mats.royalBanner : mats.zambawiBanner);
    cloth.position.set(0.65, 3.6, 0);
    g.add(cloth);
    banners.push({ mesh: cloth, phase: rnd() * 6.28 });
    group.add(g);
  }

  // =========================================================================
  // PLACE THE BUSTLING 1900 ELDORET VILLAGE LAYOUT (West -> East)
  // =========================================================================

  // Sector 1: Western Crossing Outpost & Outer Homesteads (x ∈ [-86, -42])
  const outerHuts = [
    [-76, -18, 2.9, 2.5, 0.4],
    [-68, -26, 3.2, 2.6, 0.9],
    [-80, 18, 3.0, 2.5, 2.6],
    [-64, 22, 3.3, 2.7, 2.8],
    [-54, -20, 3.1, 2.6, 0.2],
    [-46, 20, 2.9, 2.5, 3.0],
  ];
  for (const [x, z, r, h, a] of outerHuts) buildHut(x, z, r, h, a);
  buildGranary(-72, -12);
  buildGranary(-58, 28);
  buildAnimalBarnAndKraal(-66, -34, 7.6, -Math.PI * 0.5);
  buildAnimalBarnAndKraal(-56, 33, 7.8, Math.PI * 0.5);
  buildHearth(-70, -16, 1.0, true);
  buildHearth(-60, 16, 1.0, false);

  // Sector 2: Bustling Central Savannah Homesteads & Major Cattle Kraals (x ∈ [-38, +18])
  const centralHuts = [
    [-34, -22, 3.4, 2.8, 0.3],
    [-22, -30, 3.0, 2.6, 0.5],
    [-12, -19, 3.2, 2.7, 0.1],
    [-30, 19, 3.3, 2.7, 2.9],
    [-16, 27, 3.1, 2.6, 2.7],
    [-2, 21, 3.5, 2.9, 3.1],
    [6, -24, 3.3, 2.7, -0.3],
    [14, 24, 3.0, 2.6, 2.9],
    [-8, -36, 2.9, 2.5, 0.4],
    [8, -37, 3.1, 2.6, -0.2],
    [-24, 36, 2.9, 2.5, 2.8],
    [12, 36, 3.2, 2.6, 3.0],
  ];
  for (const [x, z, r, h, a] of centralHuts) buildHut(x, z, r, h, a);
  buildGranary(-26, -16);
  buildGranary(-6, 15);
  buildGranary(10, -18);
  buildGranary(-36, 27);

  // Major Animal Barns & Cattle Kraals forming the heart of the savannah!
  buildAnimalBarnAndKraal(-24, 3, 7.5, -Math.PI * 0.5);   // Central West Kraal (acts as tactical cover!)
  buildAnimalBarnAndKraal(-2, -31, 8.6, -Math.PI * 0.5);  // North Savannah Barn & Boma
  buildAnimalBarnAndKraal(2, 32, 8.4, Math.PI * 0.5);     // South Savannah Barn & Boma
  buildAnimalBarnAndKraal(20, -34, 7.8, -Math.PI * 0.5);

  // Central Village Hearths (warm dusk & night-fire glow!)
  buildHearth(-18, -11, 1.15, true);
  buildHearth(-10, 13, 1.15, true);
  buildHearth(6, -10, 1.2, true);
  buildHearth(14, 12, 1.1, false);

  // Sector 3: KING KAUNDA'S ROYAL KRAAL PALISADE & PALACE COMPOUND (x ∈ [+26, +76])
  const palisadePostGeo = new THREE.CylinderGeometry(0.20, 0.24, 3.6, 7);
  const palisadeTipGeo = new THREE.ConeGeometry(0.20, 0.55, 7);
  const palPoints = [];
  // Semi-circular fortified wooden palisade enclosing Royal Kraal with wide West war-gate (z ∈ [-9, 9]) & East exit (z ∈ [-10, 10])
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const px = 52 + Math.cos(a) * 26;
    const pz = Math.sin(a) * 24;
    // West entrance gate (facing Zambawi)
    if (px < 30 && Math.abs(pz) < 9.5) continue;
    // East exit gate (leading to the Eastern River Bank!)
    if (px > 73 && Math.abs(pz) < 10.5) continue;
    palPoints.push({ x: px, z: pz, y: getTerrainHeight(px, pz) });
  }
  const palPostInst = new THREE.InstancedMesh(palisadePostGeo, mats.darkWood, palPoints.length);
  const palTipInst = new THREE.InstancedMesh(palisadeTipGeo, mats.wood, palPoints.length);
  palPostInst.castShadow = true;
  palPostInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  palPoints.forEach((p, idx) => {
    dummy.position.set(p.x, p.y + 1.8, p.z);
    dummy.rotation.set(0, idx * 0.5, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    palPostInst.setMatrixAt(idx, dummy.matrix);
    dummy.position.set(p.x, p.y + 3.85, p.z);
    dummy.updateMatrix();
    palTipInst.setMatrixAt(idx, dummy.matrix);
    if (idx % 3 === 0) obstacles.push({ x: p.x, z: p.z, r: 1.4 });
  });
  palPostInst.instanceMatrix.needsUpdate = true;
  palTipInst.instanceMatrix.needsUpdate = true;
  group.add(palPostInst, palTipInst);
  colliders.push(palPostInst);

  // Grand Royal Thatched Palace Hut of King Kaunda (centered at x=60, z=-11) & Treasury Hut (x=60, z=11)
  buildHut(61, -13, 5.2, 4.1, -Math.PI * 0.65, true);
  buildHut(61, 13, 4.0, 3.2, -Math.PI * 0.35, true);
  buildHut(44, -18, 3.2, 2.7, -Math.PI * 0.1, false);
  buildHut(44, 18, 3.2, 2.7, Math.PI * 1.1, false);

  // Overflowing Gold & Ivory Tribute Piles beside Royal Lodge (matching King Kaunda's art sheet!)
  const goldPile = new THREE.Group();
  goldPile.position.set(54, getTerrainHeight(54, -9), -9);
  for (let i = 0; i < 9; i++) {
    const mound = new THREE.Mesh(new THREE.ConeGeometry(0.55 + rnd() * 0.35, 0.5 + rnd() * 0.35, 8), mats.gold);
    mound.position.set((rnd() - 0.5) * 2.2, 0.25, (rnd() - 0.5) * 2.2);
    goldPile.add(mound);
  }
  group.add(goldPile);

  // Royal War Braziers & Maroon-Gold King Kaunda Banners
  buildHearth(29, -9.5, 1.45, true);
  buildHearth(29, 9.5, 1.45, true);
  buildHearth(52, 0, 1.55, true);
  buildHearth(88, -10, 1.4, true);
  buildHearth(88, 10, 1.4, true);

  buildBanner(28, -11.5, true);
  buildBanner(28, 11.5, true);
  buildBanner(55, -7.5, true);
  buildBanner(55, 7.5, true);
  buildBanner(92, -13, true);
  buildBanner(92, 13, true);

  // Zambawi's Invasion War Banners planted at the Western River Crossing!
  buildBanner(-120, -6.5, false);
  buildBanner(-120, 6.5, false);

  // Extra livestock grazing near the outer Eastern savannah before the river
  buildAnimalBarnAndKraal(78, 32, 7.4, Math.PI * 0.5);

  scene.add(group);

  function update(dt, elapsed) {
    // Flickering village cooking hearths & war braziers
    for (const f of flames) {
      const flick = 0.86 + Math.sin(elapsed * 11 + f.phase) * 0.14 + Math.cos(elapsed * 19 + f.phase) * 0.08;
      f.mesh.scale.set(f.baseScale * (0.9 + flick * 0.15), f.baseScale * flick * 1.15, f.baseScale * (0.9 + flick * 0.15));
    }
    for (const hl of hearthLights) {
      hl.light.intensity = hl.baseInt * (0.88 + 0.16 * Math.sin(elapsed * 9.5 + hl.phase));
    }
    // Swaying royal & impi war banners in the highland breeze
    for (const b of banners) {
      b.mesh.rotation.y = Math.sin(elapsed * 2.6 + b.phase) * 0.22;
      b.mesh.rotation.z = Math.cos(elapsed * 1.9 + b.phase) * 0.06;
    }
    // Living grazing Ankole cattle & village goats!
    for (const a of animals) {
      const g = Math.sin(elapsed * 0.85 + a.phase);
      a.headPivot.rotation.x = a.grazing ? 0.45 + g * 0.28 : g * 0.15;
      a.headPivot.rotation.y = Math.sin(elapsed * 0.5 + a.phase * 1.3) * 0.25;
      a.tail.rotation.z = Math.sin(elapsed * 3.8 + a.phase) * 0.28;
    }
  }

  return {
    group,
    colliders,
    obstacles,
    update,
    dispose() {
      potGeo.dispose();
      logGeo.dispose();
      flameGeo.dispose();
      fencePostGeo.dispose();
      railGeo.dispose();
      palisadePostGeo.dispose();
      palisadeTipGeo.dispose();
    },
  };
}
