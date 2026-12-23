// Giant Boss Character: KING-KAUNDA (~14 m tall)
// Faithful to refs/king_kaunda_villain_sheet.jpg & refs/king_kaunda_turnaround.png
// Local forward = +Z, +Y up, height = 14.0 m.

import { getCharacterLibrary } from './textures.js';
import {
  createSculptedLoft,
  createLimbGeo,
  createSculptedHeadGeo,
  createHandGroup,
  createEyeUnit,
  createSandalFoot,
  createGoldChainMesh,
} from './geom.js';
import { createEmitter, createRigAnimator, clamp, lerp, smoothstep } from './anim.js';

function createWeakPointBeacon(THREE, colorHex, coreRadius, ringRadius) {
  const g = new THREE.Group();
  const coreMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 1.5,
    roughness: 0.12,
    metalness: 0.25,
  });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(coreRadius, 1), coreMat);
  g.add(core);

  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xffe47a,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(ringRadius * 0.86, ringRadius, 28), haloMat);
  g.add(ring);

  return { group: g, core, ring, coreMat, haloMat };
}

function buildJeweledCrown(THREE, lib, trackGeo) {
  const crown = new THREE.Group();
  crown.name = 'KingCrown';

  // Flared royal gold circlet band
  const bandGeo = trackGeo(
    createSculptedLoft(
      THREE,
      [
        { y: 0.0, rx: 1.24, rz: 1.24 },
        { y: 0.28, rx: 1.28, rz: 1.28 },
        { y: 0.62, rx: 1.38, rz: 1.38 },
        { y: 0.84, rx: 1.44, rz: 1.44 },
      ],
      32,
      { capBottom: false, capTop: false }
    )
  );
  const band = new THREE.Mesh(bandGeo, lib.materials.gold);
  band.castShadow = true;
  crown.add(band);

  // Dark velvet inner cap inside crown
  const innerCap = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(1.22, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    lib.materials.velvet
  );
  innerCap.position.y = 0.08;
  innerCap.scale.set(1, 0.72, 1);
  crown.add(innerCap);

  // Top & bottom beaded gold rims
  const botRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.25, 0.095, 8, 32)), lib.materials.gold);
  botRim.rotation.x = Math.PI / 2;
  botRim.position.y = 0.06;
  crown.add(botRim);

  const topRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.42, 0.075, 8, 32)), lib.materials.gold);
  topRim.rotation.x = Math.PI / 2;
  topRim.position.y = 0.82;
  crown.add(topRim);

  // 5 ornate pointed fleur-de-lis spires around crown (tallest front-center at +Z!)
  const spireCount = 5;
  for (let i = 0; i < spireCount; i++) {
    const a = (i / spireCount) * Math.PI * 2; // i=0 -> +Z (front center!)
    const isFront = i === 0;
    const h = isFront ? 1.08 : 0.76;
    const spire = new THREE.Group();
    spire.position.set(Math.sin(a) * 1.42, 0.82, Math.cos(a) * 1.42);
    spire.rotation.y = a;

    // Central fleur petal
    const petal = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(isFront ? 0.28 : 0.21, h, 6)), lib.materials.gold);
    petal.scale.set(1.0, 1.0, 0.45);
    petal.position.y = h * 0.46;
    petal.castShadow = true;
    spire.add(petal);

    // Side fleur curls
    for (const s of [-1, 1]) {
      const curl = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(isFront ? 0.17 : 0.12, 10, 8)), lib.materials.gold);
      curl.scale.set(1.15, 0.8, 0.5);
      curl.position.set(s * (isFront ? 0.26 : 0.19), h * 0.34, 0);
      spire.add(curl);
    }

    // Gold orb finial at tip
    const orb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(isFront ? 0.13 : 0.095, 10, 8)), lib.materials.gold);
    orb.position.y = h * 0.96;
    spire.add(orb);

    // Embedded diamond/ruby jewel on band below spire
    const gemMat = i % 2 === 0 ? lib.materials.diamond : lib.materials.ruby;
    const gem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(isFront ? 0.18 : 0.13, 0)), gemMat);
    gem.position.set(0, -0.36, 0.06);
    gem.scale.set(1, 1.15, 0.55);
    spire.add(gem);

    crown.add(spire);
  }

  // Secondary pearls/diamonds around band
  const beadGeo = trackGeo(new THREE.SphereGeometry(0.085, 8, 6));
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) / 10) * Math.PI * 2;
    const b = new THREE.Mesh(beadGeo, i % 2 === 0 ? lib.materials.diamond : lib.materials.gold);
    b.position.set(Math.sin(a) * 1.36, 0.46, Math.cos(a) * 1.36);
    crown.add(b);
  }

  return crown;
}

function buildOpenMantleGeo(THREE, sections, openHalfAngle, radialSegs = 28, uvU = 2.0, uvV = 1.0) {
  const rings = sections.length;
  const cols = radialSegs + 1;
  const pos = [];
  const uv = [];
  const idx = [];
  const yMin = sections[0].y;
  const ySpan = Math.max(0.001, sections[rings - 1].y - yMin);

  for (let i = 0; i < rings; i++) {
    const s = sections[i];
    const v = ((s.y - yMin) / ySpan) * uvV;
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = openHalfAngle + u * (Math.PI * 2 - openHalfAngle * 2);
      // Smoothly taper thickness inward near the open front edges
      const edgeT = Math.min(u, 1 - u) * 7;
      const edgeScale = Math.min(1, 0.88 + 0.12 * edgeT);
      const x = Math.sin(theta) * s.rx * edgeScale;
      const z = Math.cos(theta) * s.rz * edgeScale + (s.zOff || 0);
      pos.push(x, s.y, z);
      uv.push(u * uvU, v);
    }
  }
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j;
      const d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function buildLionFurCollar(THREE, lib, trackGeo, isLow) {
  const collar = new THREE.Group();
  collar.name = 'LionFurCollar';

  // 1. Thick sculpted U-shaped open-front royal lion-fur mantle (frames cheeks, shoulders & back; leaves face & gold chains 100% open!)
  const mantleGeo = trackGeo(
    buildOpenMantleGeo(
      THREE,
      [
        { y: -1.15, rx: 3.35, rz: 2.52, zOff: -0.18 },
        { y: -0.45, rx: 3.62, rz: 2.72, zOff: -0.18 },
        { y: 0.25, rx: 3.42, rz: 2.58, zOff: -0.2 },
        { y: 0.88, rx: 2.75, rz: 2.15, zOff: -0.22 },
        { y: 1.25, rx: 1.95, rz: 1.72, zOff: -0.22 },
      ],
      0.66, // wide open U-front so chin, roaring mouth & stacked gold chains shine cleanly!
      32,
      3.0,
      1.0
    )
  );
  const mantle = new THREE.Mesh(mantleGeo, lib.materials.lionFurBase);
  mantle.material.side = THREE.DoubleSide;
  mantle.castShadow = true;
  mantle.receiveShadow = true;
  collar.add(mantle);

  // 2. Sculpted organic tapered fur-tuft shells radiating cleanly around the U-collar (zero flat edges!)
  const cardGeo = trackGeo(new THREE.PlaneGeometry(1.32, 1.85, 2, 4));
  const pos = cardGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = (0.925 - y) / 1.85;
    const zBend = Math.sin(t * Math.PI * 0.8) * 0.38 - x * x * 0.16;
    pos.setZ(i, zBend);
  }
  cardGeo.computeVertexNormals();

  const tiers = isLow
    ? [
        { count: 14, y: 0.65, rx: 2.65, rz: 2.15, scale: 1.15, tilt: -0.52 },
        { count: 16, y: -0.2, rx: 3.35, rz: 2.55, scale: 1.32, tilt: -0.34 },
      ]
    : [
        { count: 18, y: 0.92, rx: 2.25, rz: 1.88, scale: 1.05, tilt: -0.68 },
        { count: 22, y: 0.35, rx: 3.05, rz: 2.38, scale: 1.26, tilt: -0.46 },
        { count: 24, y: -0.38, rx: 3.55, rz: 2.72, scale: 1.38, tilt: -0.28 },
      ];

  for (let ti = 0; ti < tiers.length; ti++) {
    const tier = tiers[ti];
    for (let i = 0; i < tier.count; i++) {
      // Sweep ONLY around the open U-collar (from +0.62 to 2*PI - 0.62), never blocking front face/chains!
      const u = i / Math.max(1, tier.count - 1);
      const a = 0.64 + u * (Math.PI * 2 - 1.28) + (ti % 2) * 0.06;

      const tuft = new THREE.Mesh(cardGeo, lib.materials.lionFurTuft);
      const jitter = ((i * 7 + ti * 13) % 5) * 0.05;
      tuft.position.set(
        Math.sin(a) * tier.rx,
        tier.y + (jitter - 0.1),
        Math.cos(a) * tier.rz - 0.18
      );
      tuft.rotation.order = 'YXZ';
      tuft.rotation.y = a;
      tuft.rotation.x = tier.tilt - jitter * 0.32;
      tuft.scale.setScalar(tier.scale * (0.92 + jitter));
      collar.add(tuft);
    }
  }

  // Open-front Leopard-print shoulder yoke below the lion-fur collar (clean unstretched UVs!)
  const yokeGeo = trackGeo(
    buildOpenMantleGeo(
      THREE,
      [
        { y: -1.85, rx: 3.42, rz: 2.52, zOff: -0.14 },
        { y: -1.32, rx: 3.48, rz: 2.58, zOff: -0.16 },
        { y: -0.82, rx: 3.24, rz: 2.42, zOff: -0.16 },
      ],
      0.62,
      28,
      3.8,
      0.42
    )
  );
  const yoke = new THREE.Mesh(yokeGeo, lib.materials.leopard);
  yoke.castShadow = true;
  collar.add(yoke);

  return collar;
}

function buildRoyalScepter(THREE, lib, trackGeo) {
  const scepter = new THREE.Group();
  scepter.name = 'KingScepter';

  // Tall carved wooden shaft (~10.2 m total length; grip around y = 0!)
  // Bottom extends to y = -5.6 (rests near ground in front stance), top to y = +4.6!
  const shaft = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.16, 8.8, 14)),
    lib.materials.wood
  );
  shaft.position.y = -1.2;
  shaft.castShadow = true;
  scepter.add(shaft);

  // Brass bottom ferrule
  const ferrule = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.18, 0.55, 10)), lib.materials.gold);
  ferrule.rotation.x = Math.PI;
  ferrule.position.y = -5.85;
  scepter.add(ferrule);

  // Carved knotwork gold collars along upper shaft
  for (const ry of [0.85, 1.55, 2.35, 3.05]) {
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.28, 0.075, 8, 16)), lib.materials.gold);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    scepter.add(ring);
  }

  // Ornate carved wooden & gold fleur-de-lis finial head (y = 3.1 to 4.8)
  const finial = new THREE.Group();
  finial.position.y = 3.35;
  scepter.add(finial);

  const chalice = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.28, 0.65, 14)), lib.materials.gold);
  chalice.castShadow = true;
  finial.add(chalice);

  // Sculpted fleur-de-lis outer curls
  for (const s of [-1, 1]) {
    const scroll = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.46, 0.13, 8, 16, Math.PI * 1.45)), lib.materials.gold);
    scroll.position.set(s * 0.58, 0.68, 0);
    scroll.rotation.z = s > 0 ? -0.55 : Math.PI + 0.55;
    scroll.castShadow = true;
    finial.add(scroll);
  }
  const crownPeak = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 0.95, 8)), lib.materials.gold);
  crownPeak.position.y = 1.48;
  crownPeak.castShadow = true;
  finial.add(crownPeak);

  // Glowing Scepter Weak-Point Gem right in the heart of the fleur-de-lis!
  const gemBeacon = createWeakPointBeacon(THREE, 0xffaa1d, 0.38, 0.68);
  gemBeacon.group.position.set(0, 0.72, 0);
  finial.add(gemBeacon.group);

  // Ground impact marker at base of scepter
  const slamTip = new THREE.Object3D();
  slamTip.position.set(0, -5.8, 0);
  scepter.add(slamTip);

  return { scepter, gemBeacon, slamTip };
}

export async function createKing(ctx) {
  const { THREE, quality = 'high' } = ctx;
  const isLow = quality === 'low';
  const lib = getCharacterLibrary(ctx);
  const ev = createEmitter();

  // Cloned skin & velvet materials for this boss instance (enables enrage green glow & hit flash)
  const skinMat = lib.materials.kingSkin.clone();
  const velvetMat = lib.materials.velvet.clone();
  const furBaseMat = lib.materials.lionFurBase.clone();
  const eyeIrisMat = lib.materials.iris.clone();
  const ownedMaterials = [skinMat, velvetMat, furBaseMat, eyeIrisMat];
  const ownedGeometries = [];
  const trackGeo = (geo) => {
    ownedGeometries.push(geo);
    return geo;
  };

  const root = new THREE.Group();
  root.name = 'KingKaunda';

  // Pelvis / Center of mass pivot at y = 3.2 m (total height 14.0 m)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 3.2, 0);
  root.add(pelvis);

  // --- TORSO / ROYAL BARREL-CHESTED TUNIC + OPEN MAROON VELVET ROBE ---
  const spine = new THREE.Group();
  spine.position.set(0, 0.2, 0);
  pelvis.add(spine);

  // Inner dark brown tunic with gold embroidered hem (sweeps from y=-2.2 to y=+5.8 in spine local => world y=1.2..9.2)
  const tunicGeo = trackGeo(
    createSculptedLoft(
      THREE,
      [
        { y: -2.2, rx: 2.32, rz: 1.98, zOff: 0.1 }, // embroidered bottom hem
        { y: -0.6, rx: 2.48, rz: 2.15, zOff: 0.18 }, // full lower robe
        { y: 1.2, rx: 2.68, rz: 2.38, zOff: 0.26, frontBulge: 0.25 }, // imposing royal belly
        { y: 3.1, rx: 2.75, rz: 2.25, zOff: 0.16, frontBulge: 0.18 }, // broad barrel chest
        { y: 4.8, rx: 2.62, rz: 1.98, zOff: 0.02 }, // upper chest
        { y: 5.75, rx: 1.65, rz: 1.45, zOff: -0.05 }, // embroidered collar neckline
      ],
      32
    )
  );
  const tunicMesh = new THREE.Mesh(tunicGeo, lib.materials.kingTunic);
  tunicMesh.castShadow = true;
  tunicMesh.receiveShadow = true;
  spine.add(tunicMesh);

  // Outer Open-Front Maroon Velvet Robe (sweeping generously around belly so BOTH maroon flanks & thick leopard lapels frame the front tunic!)
  const robeSegs = 28;
  const robeRings = 8;
  const robePos = [];
  const robeUv = [];
  const robeIdx = [];
  const robeSections = [
    { y: -2.38, rx: 3.45, rz: 2.95 },
    { y: -1.1, rx: 3.30, rz: 2.86 },
    { y: 0.4, rx: 3.22, rz: 2.88 },
    { y: 1.9, rx: 3.18, rz: 2.86 },
    { y: 3.4, rx: 3.14, rz: 2.74 },
    { y: 4.7, rx: 3.10, rz: 2.55 },
    { y: 5.5, rx: 2.82, rz: 2.24 },
    { y: 5.95, rx: 2.25, rz: 1.85 },
  ];
  const openHalfAngle = 0.50; // clean open front frame exposing gold chains & embroidered tunic!
  for (let i = 0; i < robeRings; i++) {
    const s = robeSections[i];
    const v = i / (robeRings - 1);
    for (let j = 0; j <= robeSegs; j++) {
      const u = j / robeSegs;
      const theta = openHalfAngle + u * (Math.PI * 2 - openHalfAngle * 2);
      const ripple = Math.sin(theta * 5) * 0.08 * (1 - v);
      const x = Math.sin(theta) * (s.rx + ripple);
      const z = Math.cos(theta) * (s.rz + ripple) + 0.06;
      robePos.push(x, s.y, z);
      robeUv.push(u * 2, v * 2);
    }
  }
  for (let i = 0; i < robeRings - 1; i++) {
    for (let j = 0; j < robeSegs; j++) {
      const a = i * (robeSegs + 1) + j;
      const b = a + 1;
      const c = (i + 1) * (robeSegs + 1) + j;
      const d = c + 1;
      robeIdx.push(a, b, d, a, d, c);
    }
  }
  const robeGeo = trackGeo(new THREE.BufferGeometry());
  robeGeo.setAttribute('position', new THREE.Float32BufferAttribute(robePos, 3));
  robeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(robeUv, 2));
  robeGeo.setIndex(robeIdx);
  robeGeo.computeVertexNormals();
  const robeMesh = new THREE.Mesh(robeGeo, velvetMat);
  robeMesh.castShadow = true;
  robeMesh.receiveShadow = true;
  spine.add(robeMesh);

  // Thick Plush LEOPARD-PRINT ROBE TRIM: iconic bold vertical lapels down BOTH front edges + full bottom hem!
  const scaleTubeUV = (geo, scaleU, scaleV) => {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * scaleU, uv.getY(i) * scaleV);
    }
    uv.needsUpdate = true;
    return geo;
  };
  const makeLapelTrim = (side) => {
    const pts = [];
    for (let i = 0; i < robeRings - 1; i++) {
      const s = robeSections[i];
      const theta = side * (openHalfAngle + 0.03);
      // Wrap proudly OVER the front open edge of BOTH maroon velvet flanks from lion-fur collar to bottom hem!
      const lx = Math.sin(theta) * (s.rx + 0.20);
      const lz = Math.cos(theta) * (s.rz + 0.28) + 0.32;
      pts.push(new THREE.Vector3(lx, s.y, lz));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = scaleTubeUV(trackGeo(new THREE.TubeGeometry(curve, 28, 0.62, 12, false)), 3.4, 0.72);
    const tube = new THREE.Mesh(tubeGeo, lib.materials.leopard);
    tube.scale.set(1.08, 1.0, 0.68);
    tube.castShadow = true;
    tube.receiveShadow = true;
    return tube;
  };
  spine.add(makeLapelTrim(1));
  spine.add(makeLapelTrim(-1));

  // Plush leopard bottom hem sweeping cleanly from left lapel around entire back to right lapel!
  const hemPts = [];
  for (let j = 0; j <= 26; j++) {
    const u = j / 26;
    const theta = openHalfAngle + u * (Math.PI * 2 - openHalfAngle * 2);
    const ripple = Math.sin(theta * 5) * 0.08;
    hemPts.push(new THREE.Vector3(Math.sin(theta) * (3.52 + ripple), -2.35, Math.cos(theta) * (3.02 + ripple) + 0.12));
  }
  const hemCurve = new THREE.CatmullRomCurve3(hemPts);
  const hemGeo = scaleTubeUV(trackGeo(new THREE.TubeGeometry(hemCurve, 38, 0.48, 10, false)), 5.4, 0.68);
  const hemTrim = new THREE.Mesh(hemGeo, lib.materials.leopard);
  hemTrim.castShadow = true;
  spine.add(hemTrim);

  // HUGE TAWNY LION-FUR COLLAR (signature silhouette — positioned to frame cheeks & expose chains!)
  const furCollar = buildLionFurCollar(THREE, lib, trackGeo, isLow);
  furCollar.position.set(0, 5.25, -0.02);
  // Swap mantle material to our cloned furBaseMat so enrage green light / flash works cleanly
  furCollar.children[0].material = furBaseMat;
  furBaseMat.side = THREE.DoubleSide;
  spine.add(furCollar);

  // STACKED HEAVY GOLD CHAINS + GLOWING HEART MEDALLION WEAK POINT ('heartChain')
  const chainsGroup = new THREE.Group();
  chainsGroup.position.set(0, 5.65, 0.25);
  chainsGroup.add(createGoldChainMesh(THREE, 1.42, 0.85, 2.02, 0.13, lib.materials.gold, { beads: 22 }));
  chainsGroup.add(createGoldChainMesh(THREE, 1.56, 1.42, 2.16, 0.14, lib.materials.gold, { beads: 26 }));
  chainsGroup.add(createGoldChainMesh(THREE, 1.68, 2.05, 2.26, 0.15, lib.materials.gold, { beads: 28 }));
  spine.add(chainsGroup);

  const heartBeacon = createWeakPointBeacon(THREE, 0xffc824, 0.36, 0.72);
  heartBeacon.group.position.set(0, 3.65, 2.55);
  spine.add(heartBeacon.group);

  // --- MASSIVE EXPRESSIVE HEAD + GAP-TOOTH GRIN / SCOWL / ENRAGED ROAR + JEWELED CROWN ---
  const neck = new THREE.Group();
  neck.position.set(0, 6.2, 0.1);
  spine.add(neck);

  const neckMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.18, 1.38, 1.1, 18)), skinMat);
  neckMesh.position.y = 0.25;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 1.46, 0.18); // proud head & roaring jaw fully visible above lion-fur collar!
  neck.add(head);

  const headMesh = new THREE.Mesh(trackGeo(createSculptedHeadGeo(THREE, 'king', 30)), skinMat);
  headMesh.scale.set(1.48, 1.48, 1.48);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  head.add(headMesh);

  // Short dark close-cropped hairline at back/sides under crown
  const kingHair = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(1.42, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52)),
    lib.materials.hair
  );
  kingHair.position.set(0, 0.22, -0.14);
  kingHair.scale.set(1.02, 0.96, 0.98);
  head.add(kingHair);

  // Big rounded ears + sparkling diamond stud earring on his left ear (+X, per ref sheet!)
  const earGeo = trackGeo(new THREE.SphereGeometry(0.42, 12, 10));
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.48, 1.15, 0.72);
    ear.position.set(s * 1.56, 0.02, -0.08);
    ear.rotation.y = s * 0.28;
    ear.castShadow = true;
    head.add(ear);
  }
  const earring = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.14, 0)), lib.materials.diamond);
  earring.position.set(1.62, -0.34, 0.08);
  head.add(earring);

  // Intense Expressive Eyes (sculpted angry Pixar eyelids + molten glow iris on enrage!)
  const eyeR = createEyeUnit(THREE, lib, 0.23, skinMat, { upperLidAngle: 0.34, lowerLidAngle: 0.22 });
  eyeR.iris.material = eyeIrisMat;
  eyeR.group.position.set(-0.52, 0.22, 1.26);
  head.add(eyeR.group);

  const eyeL = createEyeUnit(THREE, lib, 0.23, skinMat, { upperLidAngle: 0.34, lowerLidAngle: 0.22 });
  eyeL.iris.material = eyeIrisMat;
  eyeL.group.position.set(0.52, 0.22, 1.26);
  head.add(eyeL.group);

  // Heavy Sculpted Angry Eyebrows (animated scowl / smirk / enraged fury!)
  const browGeo = trackGeo(new THREE.CapsuleGeometry(0.115, 0.48, 6, 10));
  const browR = new THREE.Mesh(browGeo, lib.materials.hair);
  browR.position.set(-0.54, 0.56, 1.38);
  browR.rotation.z = Math.PI / 2 - 0.32;
  head.add(browR);

  const browL = new THREE.Mesh(browGeo, lib.materials.hair);
  browL.position.set(0.54, 0.56, 1.38);
  browL.rotation.z = Math.PI / 2 + 0.32;
  head.add(browL);

  // Broad Prominent Sculpted Nose (signature caricature likeness!)
  const noseGroup = new THREE.Group();
  noseGroup.position.set(0, -0.14, 1.48);
  const noseBridge = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.19, 0.42, 6, 10)), skinMat);
  noseBridge.position.set(0, 0.22, -0.05);
  noseBridge.rotation.x = -0.26;
  noseGroup.add(noseBridge);
  const noseBulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 14, 12)), skinMat);
  noseBulb.scale.set(1.22, 0.88, 0.96);
  noseBulb.position.set(0, -0.04, 0.08);
  noseGroup.add(noseBulb);
  for (const s of [-1, 1]) {
    const nostril = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.21, 10, 8)), skinMat);
    nostril.position.set(s * 0.27, -0.12, -0.04);
    noseGroup.add(nostril);
  }
  head.add(noseGroup);

  // Expressive Mouth & Articulated Jaw with ICONIC GAP-TOOTH GRIN / ROAR (blended curved arches, no floating pills!)
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.74, 1.12);
  head.add(mouthGroup);

  const mouthCavity = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.46, 14, 10)), lib.materials.mouthInside);
  mouthCavity.scale.set(1.22, 0.65, 0.58);
  mouthCavity.position.set(0, -0.04, -0.02);
  mouthGroup.add(mouthCavity);

  // Curved upper lip arch tucked organically into face contour
  const upperLip = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.38, 0.075, 8, 16, Math.PI * 0.82)), lib.materials.lipsKing);
  upperLip.rotation.z = Math.PI * 0.09;
  upperLip.scale.set(1.05, 0.45, 0.85);
  upperLip.position.set(0, 0.03, 0.22);
  mouthGroup.add(upperLip);

  // Upper teeth row WITH DISTINCTIVE SIGNATURE GAP between front teeth (clearly visible in grin & roar!)
  const upperTeethGroup = new THREE.Group();
  upperTeethGroup.position.set(0, 0.01, 0.27);
  const toothGeo = trackGeo(new THREE.BoxGeometry(0.125, 0.17, 0.08));
  const toothXs = [-0.35, -0.22, -0.10, /* GAP AT 0! */ 0.10, 0.22, 0.35];
  for (const tx of toothXs) {
    const tooth = new THREE.Mesh(toothGeo, lib.materials.teeth);
    tooth.position.set(tx, 0, -Math.abs(tx) * 0.24);
    tooth.rotation.y = tx * 0.6;
    upperTeethGroup.add(tooth);
  }
  mouthGroup.add(upperTeethGroup);

  // Articulated Lower Jaw (blended smoothly into chin — drops wide open during roar / enrage!)
  const lowerJaw = new THREE.Group();
  lowerJaw.position.set(0, -0.06, 0.04);
  mouthGroup.add(lowerJaw);

  const lowerTeeth = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.078, 0.44, 6, 8)), lib.materials.teeth);
  lowerTeeth.rotation.z = Math.PI / 2;
  lowerTeeth.position.set(0, -0.04, 0.19);
  lowerJaw.add(lowerTeeth);

  const tongue = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 10, 8)), lib.materials.tongue);
  tongue.scale.set(1.12, 0.45, 0.88);
  tongue.position.set(0, -0.13, 0.04);
  lowerJaw.add(tongue);

  // Curved lower lip arch blending naturally into lower jaw
  const lowerLip = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.36, 0.078, 8, 16, Math.PI * 0.8)), lib.materials.lipsKing);
  lowerLip.rotation.z = Math.PI + Math.PI * 0.1;
  lowerLip.scale.set(1.02, 0.45, 0.82);
  lowerLip.position.set(0, -0.04, 0.21);
  lowerJaw.add(lowerLip);

  // Soft skin-conforming jaw/chin extension + subtle matte beard stubble (no protruding glossy sphere!)
  const jawChin = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.48, 14, 10)), skinMat);
  jawChin.scale.set(1.22, 0.68, 0.72);
  jawChin.position.set(0, -0.34, 0.02);
  lowerJaw.add(jawChin);

  const chinStubble = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.45, 12, 8)), lib.materials.hair);
  chinStubble.scale.set(1.12, 0.42, 0.62);
  chinStubble.position.set(0, -0.44, 0.05);
  lowerJaw.add(chinStubble);

  // GOLD JEWELED CROWN (detachable pivot so it pops off & rolls on death!) + 'crown' weak point!
  const crownPivot = new THREE.Group();
  crownPivot.position.set(0, 1.20, -0.04); // Crown top peak reaches world y = 14.0 m!
  const crownMesh = buildJeweledCrown(THREE, lib, trackGeo);
  crownPivot.add(crownMesh);
  const crownBeacon = createWeakPointBeacon(THREE, 0xffdd33, 0.26, 0.56);
  crownBeacon.group.position.set(0, 0.96, 1.48);
  crownPivot.add(crownBeacon.group);
  head.add(crownPivot);

  // Green dramatic under-light for Enrage mode (per close-up panel in king_kaunda_villain_sheet.jpg!)
  const enrageLight = isLow ? null : new THREE.PointLight(0x20ff55, 0, 16, 1.25);
  if (enrageLight) {
    enrageLight.position.set(0, -1.65, 2.25);
    head.add(enrageLight);
  }

  // --- MASSIVE ARMS (Velvet Sleeves, Plush Leopard Cuffs, Gold Bracelets, Diamond-Ring Fists) ---
  const upperArmGeo = trackGeo(
    createLimbGeo(THREE, 2.55, [
      [0.0, 0.96, 0.96],
      [0.35, 0.92, 0.94],
      [0.75, 0.84, 0.84],
      [1.0, 0.78, 0.78],
    ])
  );
  const forearmGeo = trackGeo(
    createLimbGeo(THREE, 2.15, [
      [0.0, 0.78, 0.78],
      [0.45, 0.84, 0.84],
      [0.82, 0.76, 0.76],
      [1.0, 0.62, 0.62],
    ])
  );
  const cuffGeo = trackGeo(new THREE.TorusGeometry(0.84, 0.32, 10, 20));
  const braceletGeo = trackGeo(new THREE.TorusGeometry(0.64, 0.12, 8, 18));

  const buildKingArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 3.12, 4.75, 0.05);
    spine.add(shoulder);

    const shCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.98, 14, 12)), velvetMat);
    shCap.castShadow = true;
    shoulder.add(shCap);

    const uArm = new THREE.Mesh(upperArmGeo, velvetMat);
    uArm.castShadow = true;
    shoulder.add(uArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -2.55, 0);
    shoulder.add(elbow);

    const fArm = new THREE.Mesh(forearmGeo, velvetMat);
    fArm.castShadow = true;
    elbow.add(fArm);

    // Plush rolled leopard cuff around lower forearm
    const cuff = new THREE.Mesh(cuffGeo, lib.materials.leopard);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -1.68;
    cuff.castShadow = true;
    elbow.add(cuff);

    // Jeweled gold bracelet at wrist
    const bracelet = new THREE.Mesh(braceletGeo, lib.materials.gold);
    bracelet.rotation.x = Math.PI / 2;
    bracelet.position.y = -2.06;
    elbow.add(bracelet);

    // Huge expressive fist covered in chunky gold & diamond rings!
    const hand = createHandGroup(THREE, skinMat, side, {
      scale: 9.8,
      rings: true,
      goldMat: lib.materials.gold,
      diamondMat: lib.materials.diamond,
    });
    hand.position.set(0, -2.18, 0);
    elbow.add(hand);

    // Glowing hand weak-point jewel seated directly on his jeweled diamond signet rings!
    const handBeacon = createWeakPointBeacon(THREE, 0xffd050, 0.20, 0.44);
    handBeacon.group.position.set(0, -0.86, 0.34);
    hand.add(handBeacon.group);

    return { shoulder, elbow, hand, handBeacon };
  };

  const armR = buildKingArm(-1); // Right arm (-X): holds tall carved royal scepter!
  const armL = buildKingArm(1);  // Left arm (+X): lifts & throws matatus!

  // Attach Royal Scepter to Right Hand
  const scepterBuilt = buildRoyalScepter(THREE, lib, trackGeo);
  const scepterHolder = new THREE.Group();
  scepterHolder.position.set(-0.22, -0.68, 0.35);
  scepterHolder.rotation.set(0.08, 0, -0.06);
  scepterHolder.add(scepterBuilt.scepter);
  armR.hand.add(scepterHolder);

  // Throwable Matatu Grip Socket on Left Hand
  const throwSocket = new THREE.Group();
  throwSocket.position.set(0.2, -1.2, 0.6);
  armL.hand.add(throwSocket);
  let attachedThrowable = null;

  // --- SHORT STOUT LEGS & SANDALS (peeking cleanly under long robe hem!) ---
  const legGeo = trackGeo(
    createLimbGeo(THREE, 2.55, [
      [0.0, 0.82, 0.82],
      [0.5, 0.72, 0.72],
      [1.0, 0.58, 0.58],
    ])
  );
  const buildKingLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 1.18, -0.15, 0);
    pelvis.add(hip);

    const leg = new THREE.Mesh(legGeo, skinMat);
    leg.castShadow = true;
    hip.add(leg);

    const foot = new THREE.Group();
    foot.position.set(0, -2.55, 0);
    const sandal = createSandalFoot(THREE, skinMat, lib.materials.leather, { scale: 7.4 });
    sandal.position.y = -0.5; // foot soles sit cleanly at y = 0!
    foot.add(sandal);
    hip.add(foot);

    return { hip, foot };
  };
  const legR = buildKingLeg(-1);
  const legL = buildKingLeg(1);

  // --- WEAK POINTS PER CONTRACT ---
  const weakBeacons = [crownBeacon, scepterBuilt.gemBeacon, heartBeacon, armL.handBeacon, armR.handBeacon];
  const weakPoints = [
    { id: 'crown', object3D: crownBeacon.group, radius: 1.45, multiplier: 3.0 },
    { id: 'scepterGem', object3D: scepterBuilt.gemBeacon.group, radius: 1.15, multiplier: 2.5 },
    { id: 'heartChain', object3D: heartBeacon.group, radius: 1.35, multiplier: 2.2 },
    { id: 'leftHand', object3D: armL.handBeacon.group, radius: 1.15, multiplier: 1.5 },
    { id: 'rightHand', object3D: armR.handBeacon.group, radius: 1.15, multiplier: 1.5 },
  ];

  let elapsed = 0;
  let hitFlashTimer = 0;
  let isEnragedVisual = false;
  const _tmpPos = new THREE.Vector3();
  const _tmpQuat = new THREE.Quaternion();

  function getWorldPos(obj) {
    root.updateWorldMatrix(true, true);
    return obj.getWorldPosition(_tmpPos).clone();
  }

  // --- PROCEDURAL BOSS ANIMATION STATES ---
  const states = {
    idle(t, { set }) {
      const breathe = Math.sin(t * 1.6);
      const sway = Math.sin(t * 0.8);
      set('pelvis', { py: breathe * 0.14, ry: sway * 0.06 });
      set('spine', { rx: 0.03 + breathe * 0.025, rz: sway * 0.02 });
      set('head', { ry: Math.sin(t * 0.65) * 0.12, rx: 0.04 + breathe * 0.02 });
      // Right hand plants carved scepter proudly at his side
      set('armR_sh', { rx: -0.25 + breathe * 0.03, rz: -0.22 });
      set('armR_el', { rx: -0.52 });
      set('scepterHolder', { rx: 0.72, rz: 0.12 });
      // Left hand rests powerfully on hip/side flexing diamond rings
      set('armL_sh', { rx: 0.06, rz: 0.28 + breathe * 0.03 });
      set('armL_el', { rx: -0.45, rz: -0.15 });
    },

    walk(t, { set, fireCycle }) {
      const w = t * 3.4; // weighty 14m giant stride!
      const s = Math.sin(w);
      const c = Math.cos(w);
      const stepIdx = Math.floor(w / Math.PI);
      fireCycle('footstep', stepIdx, Math.abs(c) > 0.86, () => {
        const footObj = stepIdx % 2 === 0 ? legL.foot : legR.foot;
        ev.emit('footstep', { position: getWorldPos(footObj) });
      });

      set('pelvis', { py: Math.abs(c) * 0.36 - 0.15, rz: s * 0.075, ry: -s * 0.08 });
      set('spine', { rx: 0.08, ry: s * 0.1, rz: -s * 0.04 });
      set('head', { ry: -s * 0.05 });
      set('legL_hip', { rx: -s * 0.42 });
      set('legR_hip', { rx: s * 0.42 });
      set('armR_sh', { rx: -0.35 + s * 0.25, rz: -0.24 });
      set('armR_el', { rx: -0.58 });
      set('scepterHolder', { rx: 0.78 });
      set('armL_sh', { rx: -s * 0.38, rz: 0.28 });
      set('armL_el', { rx: -0.48 });
    },

    roar(t, { set, fireOnce }) {
      const windup = smoothstep(0, 0.35, t);
      const roarPeak = smoothstep(0.3, 0.55, t) * (1 - smoothstep(1.6, 2.2, t));
      const shake = Math.sin(t * 36) * 0.04 * roarPeak;
      fireOnce('roar', t > 0.38, () => ev.emit('roar', { position: getWorldPos(head) }));

      set('pelvis', { py: -0.35 * windup + 0.45 * roarPeak });
      set('spine', { rx: 0.18 * windup - 0.38 * roarPeak, ry: shake });
      set('head', { rx: -0.36 * roarPeak + shake, ry: shake * 1.4 });
      set('armR_sh', { rx: -1.85 * roarPeak - 0.3, rz: -0.72 * roarPeak - 0.2 });
      set('armR_el', { rx: -0.45 });
      set('scepterHolder', { rx: 0.35 });
      set('armL_sh', { rx: -1.45 * roarPeak, rz: 0.82 * roarPeak + 0.25 });
      set('armL_el', { rx: -0.75 * roarPeak });
    },

    slam(t, { set, fireOnce }) {
      // Clear readable 2.2s scepter-slam cycle: windup (0..0.85s) -> violent slam (0.85..1.15s) -> shockwave impact at 1.12s -> recover
      const up = smoothstep(0.0, 0.82, t);
      const down = smoothstep(0.82, 1.12, t);
      const recover = smoothstep(1.55, 2.2, t);
      const holdDown = down * (1 - recover);

      fireOnce('slamImpact', t >= 1.1, () => {
        ev.emit('slamImpact', { position: getWorldPos(scepterBuilt.slamTip) });
      });

      set('pelvis', { py: 0.55 * up * (1 - down) - 0.72 * holdDown });
      set('spine', {
        rx: -0.28 * up * (1 - down) + 0.48 * holdDown,
        ry: -0.38 * up * (1 - down) + 0.32 * holdDown,
      });
      set('head', { rx: -0.25 * up * (1 - down) + 0.22 * holdDown });
      // Raise scepter high overhead -> smash into Expressway deck!
      set('armR_sh', {
        rx: -2.65 * up * (1 - down) - 0.72 * holdDown - 0.2,
        rz: -0.35 * up + 0.25 * holdDown - 0.18,
      });
      set('armR_el', { rx: -0.25 - 0.35 * holdDown });
      set('scepterHolder', { rx: 0.35 + 1.15 * holdDown });
      // Left arm counterbalances powerfully
      set('armL_sh', { rx: -0.65 * up + 0.42 * holdDown, rz: 0.55 });
      set('armL_el', { rx: -0.85 });
    },

    throw(t, { set, fireOnce }) {
      // Lift & hurl a matatu with left hand! Windup (0..0.95s) -> whip forward (0.95..1.28s) -> release at 1.2s!
      const scoop = smoothstep(0.0, 0.45, t);
      const wind = smoothstep(0.42, 0.95, t);
      const hurl = smoothstep(0.95, 1.28, t);
      const recover = smoothstep(1.55, 2.1, t);
      const follow = hurl * (1 - recover);

      fireOnce('throwRelease', t >= 1.18, () => {
        const pos = getWorldPos(throwSocket);
        root.getWorldQuaternion(_tmpQuat);
        const vel = new THREE.Vector3(0, 6.5, 38).applyQuaternion(_tmpQuat);
        if (attachedThrowable) {
          attachedThrowable = null;
        }
        ev.emit('throwRelease', { position: pos, velocity: vel });
      });

      set('pelvis', {
        py: -0.55 * scoop * (1 - wind) + 0.25 * follow,
        ry: 0.52 * wind * (1 - hurl) - 0.55 * follow,
      });
      set('spine', {
        rx: 0.25 * scoop * (1 - wind) - 0.18 * wind * (1 - hurl) + 0.32 * follow,
        ry: 0.42 * wind * (1 - hurl) - 0.48 * follow,
      });
      set('head', { ry: -0.35 * wind * (1 - hurl) + 0.35 * follow });
      // Left throwing arm scoops low, draws back high, whips forward!
      set('armL_sh', {
        rx: -0.55 * scoop - 1.55 * wind * (1 - hurl) - 1.35 * follow,
        ry: 0.55 * wind * (1 - hurl) - 0.45 * follow,
        rz: 0.78 * wind + 0.25,
      });
      set('armL_el', { rx: -1.15 * wind * (1 - hurl) - 0.25 * follow });
      // Right scepter arm stabilizes stance
      set('armR_sh', { rx: -0.35, rz: -0.45 });
      set('armR_el', { rx: -0.62 });
      set('scepterHolder', { rx: 0.75 });
    },

    summon(t, { set }) {
      const lift = smoothstep(0, 0.45, t);
      const chant = Math.sin(t * 5.2);
      set('pelvis', { py: 0.25 * lift + chant * 0.1 });
      set('spine', { rx: -0.14 * lift, ry: Math.sin(t * 2.2) * 0.12 });
      set('head', { rx: -0.18 * lift, ry: Math.sin(t * 1.8) * 0.15 });
      // Raises scepter high to rally soldiers
      set('armR_sh', { rx: -2.55 * lift + chant * 0.12, rz: -0.35 });
      set('armR_el', { rx: -0.18 });
      set('scepterHolder', { rx: 0.18 });
      set('armL_sh', { rx: -1.15 * lift, rz: 0.65 + chant * 0.1 });
      set('armL_el', { rx: -0.55 });
    },

    hit(t, { set }) {
      const k = Math.exp(-t * 5.2);
      set('pelvis', { py: -0.28 * k, pz: -0.42 * k });
      set('spine', { rx: -0.34 * k, ry: 0.28 * k });
      set('head', { rx: -0.38 * k, ry: -0.26 * k });
      set('armR_sh', { rx: -0.55 * k - 0.2, rz: -0.65 * k - 0.2 });
      set('armL_sh', { rx: -0.45 * k, rz: 0.65 * k + 0.2 });
    },

    stagger(t, { set }) {
      const sway = Math.sin(t * 3.8);
      const drop = smoothstep(0, 0.35, t);
      // Drops low and reels forward so weak points (crown & heartChain) are exposed!
      set('pelvis', { py: -1.35 * drop, rz: sway * 0.14 });
      set('spine', { rx: 0.48 * drop, ry: sway * 0.18 });
      set('head', { rx: 0.32 * drop, ry: -sway * 0.22 });
      set('armR_sh', { rx: -0.15, rz: -0.55 - sway * 0.12 });
      set('armR_el', { rx: -0.85 });
      set('scepterHolder', { rx: 0.95 });
      set('armL_sh', { rx: 0.22, rz: 0.65 + sway * 0.12 });
      set('armL_el', { rx: -0.75 });
    },

    enrage(t, { set, fireOnce }) {
      const surge = smoothstep(0, 0.4, t);
      const tremor = Math.sin(t * 40) * 0.045;
      const pulse = Math.sin(t * 6.5);
      fireOnce('enrageRoar', t > 0.25, () => ev.emit('roar', { position: getWorldPos(head), enrage: true }));
      set('pelvis', { py: 0.35 * surge + pulse * 0.12, ry: tremor });
      set('spine', { rx: -0.22 * surge + pulse * 0.08, ry: tremor * 1.2 });
      set('head', { rx: -0.28 * surge + tremor, ry: tremor * 1.6 });
      set('armR_sh', { rx: -1.65 * surge + pulse * 0.22, rz: -0.82 * surge - 0.2 });
      set('armR_el', { rx: -0.55 });
      set('scepterHolder', { rx: 0.42 });
      set('armL_sh', { rx: -1.55 * surge - pulse * 0.22, rz: 0.85 * surge + 0.2 });
      set('armL_el', { rx: -0.85 });
    },

    death(t, { set, fireOnce }) {
      // Dramatic giant topple across the highway + crown pops off and rolls!
      const reel = smoothstep(0.0, 0.85, t);
      const fall = smoothstep(0.8, 2.35, t);
      const settle = smoothstep(2.3, 2.7, t);

      fireOnce('deathImpact', t >= 2.28, () => {
        const p = getWorldPos(head);
        p.y = 0;
        ev.emit('footstep', { position: p, heavy: true });
        ev.emit('dustPoof', { position: p, scale: 4.5 });
      });

      // Topple sideways-forward dramatically
      set('pelvis', {
        py: -0.55 * reel - 1.75 * fall,
        pz: 3.4 * fall,
        rx: -0.24 * reel * (1 - fall) + 1.44 * fall,
        rz: 0.28 * fall,
      });
      set('spine', { rx: -0.25 * reel * (1 - fall) + 0.18 * fall, ry: 0.22 * fall });
      set('head', { rx: -0.2 * reel + 0.25 * settle, ry: 0.35 * fall });
      set('armR_sh', { rx: -0.8 * reel - 0.4 * fall, rz: -0.95 * fall - 0.25 });
      set('armR_el', { rx: -0.35 });
      set('armL_sh', { rx: -0.6 * reel - 0.5 * fall, rz: 1.05 * fall + 0.25 });
      set('armL_el', { rx: -0.35 });
      set('legL_hip', { rx: 0.25 * fall });
      set('legR_hip', { rx: -0.15 * fall });

      // Crown pops off head right as he crashes down and rolls forward!
      const pop = smoothstep(2.1, 3.6, t);
      if (pop > 0) {
        set('crownPivot', {
          py: 2.2 * pop + Math.sin(pop * Math.PI) * 1.4,
          pz: 2.8 * pop,
          px: 1.6 * pop,
          rx: pop * 3.8,
          rz: pop * 2.4,
        });
      }
    },
  };

  const anim = createRigAnimator(states, 'idle');
  anim.register('pelvis', pelvis);
  anim.register('spine', spine);
  anim.register('neck', neck);
  anim.register('head', head);
  anim.register('crownPivot', crownPivot);
  anim.register('armR_sh', armR.shoulder);
  anim.register('armR_el', armR.elbow);
  anim.register('scepterHolder', scepterHolder);
  anim.register('armL_sh', armL.shoulder);
  anim.register('armL_el', armL.elbow);
  anim.register('legL_hip', legL.hip);
  anim.register('legR_hip', legR.hip);

  function updateFaceAndEnrage(state, t, cdt) {
    const roaring = state === 'roar' || state === 'enrage';
    const grinning = state === 'idle' || state === 'summon' || state === 'walk';
    const enraging = state === 'enrage' || isEnragedVisual;

    // Articulated Jaw opening (huge wide roaring mouth showing gap teeth!)
    const targetJawY = roaring ? -0.38 - Math.sin(t * 22) * 0.06 : grinning ? -0.12 : -0.02;
    const targetJawRot = roaring ? 0.38 : grinning ? 0.08 : -0.04;
    lowerJaw.position.y = lerp(lowerJaw.position.y, targetJawY, clamp(cdt * 14, 0, 1));
    lowerJaw.rotation.x = lerp(lowerJaw.rotation.x, targetJawRot, clamp(cdt * 14, 0, 1));
    mouthCavity.scale.y = roaring ? 1.45 : grinning ? 0.72 : 0.25;
    upperTeethGroup.visible = roaring || grinning;
    lowerTeeth.visible = roaring || grinning;

    // Eyebrows: fierce V-scowl vs roaring fury vs smug gap-tooth grin
    const browTilt = roaring ? 0.48 : state === 'slam' || state === 'hit' ? 0.42 : grinning ? 0.16 : 0.34;
    browR.rotation.z = Math.PI / 2 - browTilt;
    browL.rotation.z = Math.PI / 2 + browTilt;
    browR.position.y = roaring ? 0.48 : 0.56;
    browL.position.y = roaring ? 0.48 : 0.56;

    // Enrage green under-lighting strictly gated to enrage state (never Phase 1 roar per #42!), ~60% softer so dark-brown skin reads cleanly!
    const enrageIntensity = state === 'enrage' ? 1.0 : isEnragedVisual ? 0.65 : 0.0;
    if (enrageLight) {
      enrageLight.intensity = lerp(enrageLight.intensity, enrageIntensity * 2.2, clamp(cdt * 8, 0, 1));
    }

    if (hitFlashTimer > 0) {
      hitFlashTimer = Math.max(0, hitFlashTimer - cdt);
      const flash = hitFlashTimer / 0.18;
      skinMat.emissive.setHex(0xffc952);
      skinMat.emissiveIntensity = flash * 0.75;
      velvetMat.emissive.setHex(0xffa030);
      velvetMat.emissiveIntensity = flash * 0.4;
      furBaseMat.emissive.setHex(0xffb840);
      furBaseMat.emissiveIntensity = flash * 0.35;
    } else if (enrageIntensity > 0.01) {
      const pulse = 0.8 + 0.2 * Math.sin(elapsed * 9);
      // Very subtle emerald rim only so rich dark brown skin + warm cheeks stay dominant!
      skinMat.emissive.setHex(0x0b3a18);
      skinMat.emissiveIntensity = enrageIntensity * 0.065 * pulse;
      furBaseMat.emissive.setHex(0x0e441c);
      furBaseMat.emissiveIntensity = enrageIntensity * 0.08 * pulse;
      velvetMat.emissive.setHex(0x5c0e06);
      velvetMat.emissiveIntensity = enrageIntensity * 0.14 * pulse;
      eyeIrisMat.emissive.setHex(0xff9a1a);
      eyeIrisMat.emissiveIntensity = enrageIntensity * 1.35 * pulse;
    } else {
      skinMat.emissiveIntensity = lerp(skinMat.emissiveIntensity, 0, clamp(cdt * 8, 0, 1));
      furBaseMat.emissiveIntensity = lerp(furBaseMat.emissiveIntensity, 0, clamp(cdt * 8, 0, 1));
      velvetMat.emissiveIntensity = lerp(velvetMat.emissiveIntensity, 0, clamp(cdt * 8, 0, 1));
      eyeIrisMat.emissiveIntensity = lerp(eyeIrisMat.emissiveIntensity, 0, clamp(cdt * 8, 0, 1));
    }
  }

  function updateWeakPointBeacons(state) {
    const alive = state !== 'death';
    const boost = state === 'stagger' ? 1.55 : state === 'enrage' ? 1.45 : 1.0;
    for (let i = 0; i < weakBeacons.length; i++) {
      const b = weakBeacons[i];
      b.group.visible = alive;
      if (!alive) continue;
      const p = 0.5 + 0.5 * Math.sin(elapsed * 4.5 + i * 1.1);
      b.core.rotation.y = elapsed * 1.6 + i;
      b.core.rotation.x = elapsed * 0.9;
      b.coreMat.emissiveIntensity = (1.0 + p * 1.2) * boost;
      const s = 0.88 + p * 0.24;
      b.ring.scale.setScalar(s);
      b.ring.rotation.z = -elapsed * 1.2;
      b.haloMat.opacity = (0.34 + p * 0.36) * Math.min(1.25, boost);
    }
  }

  function setState(name, opts = {}) {
    if (name === 'hit') hitFlashTimer = 0.18;
    if (name === 'enrage') isEnragedVisual = true;
    if (opts.enrage !== undefined) isEnragedVisual = Boolean(opts.enrage);
    anim.setState(name, opts);
  }

  function setThrowable(obj) {
    if (attachedThrowable && attachedThrowable.parent === throwSocket) {
      throwSocket.remove(attachedThrowable);
    }
    attachedThrowable = obj || null;
    if (attachedThrowable) {
      throwSocket.add(attachedThrowable);
      attachedThrowable.position.set(0, 0, 0);
    }
  }

  function update(dt) {
    const cdt = Math.min(dt, 0.05);
    elapsed += cdt;
    const { state, stateTime } = anim.update(cdt);
    updateFaceAndEnrage(state, stateTime, cdt);
    updateWeakPointBeacons(state);
  }

  function dispose() {
    ev.clear();
    for (const g of ownedGeometries) g.dispose();
    for (const m of ownedMaterials) m.dispose();
    for (const b of weakBeacons) {
      b.core.geometry.dispose();
      b.ring.geometry.dispose();
      b.coreMat.dispose();
      b.haloMat.dispose();
    }
    root.removeFromParent();
  }

  return {
    object3D: root,
    height: 14.0,
    weakPoints,
    setThrowable,
    setState,
    get state() {
      return anim.state;
    },
    update,
    on: ev.on,
    dispose,
  };
}
