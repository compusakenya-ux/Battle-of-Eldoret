// King-Kaunda's Army — 4 Stylized Soldier Variants: 'spear' | 'shield' | 'archer' | 'captain'
// Shared geometries & materials cache per THREE instance so 25+ soldiers run effortlessly at 60 FPS.
// Local forward = +Z, +Y up.

import { getCharacterLibrary } from './textures.js';
import { createSculptedLoft, createLimbGeo, createSculptedHeadGeo } from './geom.js';
import { createEmitter, createRigAnimator, clamp, smoothstep } from './anim.js';

const _soldierGeoCache = new WeakMap();

function getSoldierAssets(THREE, lib) {
  let cache = _soldierGeoCache.get(THREE);
  if (cache) return cache;

  // Shared sculpted body geometries (smooth organic silhouettes, low poly budget for 25+ instances!)
  const torso = createSculptedLoft(
    THREE,
    [
      { y: -0.04, rx: 0.165, rz: 0.125 },
      { y: 0.12, rx: 0.16, rz: 0.122 },
      { y: 0.30, rx: 0.195, rz: 0.138, frontBulge: 0.02 },
      { y: 0.45, rx: 0.215, rz: 0.132 },
      { y: 0.54, rx: 0.115, rz: 0.095 },
    ],
    18
  );

  const skirt = createSculptedLoft(
    THREE,
    [
      { y: -0.32, rx: 0.215, rz: 0.165 },
      { y: -0.14, rx: 0.182, rz: 0.142 },
      { y: 0.02, rx: 0.168, rz: 0.128 },
    ],
    16,
    { capBottom: false, capTop: true, uvScaleU: 1.8, uvScaleV: 0.7 }
  );

  const head = createSculptedHeadGeo(THREE, 'soldier', 16);
  const upperArm = createLimbGeo(
    THREE,
    0.27,
    [
      [0, 0.056, 0.056],
      [0.5, 0.052, 0.052],
      [1, 0.042, 0.042],
    ],
    10
  );
  const forearm = createLimbGeo(
    THREE,
    0.24,
    [
      [0, 0.043, 0.043],
      [0.45, 0.046, 0.046],
      [1, 0.032, 0.032],
    ],
    10
  );
  const thigh = createLimbGeo(
    THREE,
    0.42,
    [
      [0, 0.084, 0.088],
      [0.5, 0.072, 0.075],
      [1, 0.054, 0.054],
    ],
    10
  );
  const shin = createLimbGeo(
    THREE,
    0.41,
    [
      [0, 0.054, 0.054],
      [0.35, 0.06, 0.064],
      [1, 0.038, 0.038],
    ],
    10
  );

  const shoulderCap = new THREE.SphereGeometry(0.07, 10, 8);
  const handBall = new THREE.SphereGeometry(0.048, 8, 8);
  const foot = new THREE.CapsuleGeometry(0.044, 0.12, 4, 8);
  const neck = new THREE.CylinderGeometry(0.054, 0.064, 0.11, 10);
  const belt = new THREE.CylinderGeometry(0.172, 0.176, 0.075, 16);
  const collarTrim = new THREE.TorusGeometry(0.145, 0.038, 7, 16);
  const bracer = new THREE.CylinderGeometry(0.048, 0.038, 0.12, 10);
  const eyeBall = new THREE.SphereGeometry(0.0125, 8, 6);
  const eyeLid = new THREE.SphereGeometry(0.0145, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const pupil = new THREE.SphereGeometry(0.0085, 6, 6);
  const brow = new THREE.CapsuleGeometry(0.0085, 0.036, 4, 6);
  const nose = new THREE.SphereGeometry(0.018, 8, 6);

  // Weapons & headgear shared geometries
  const headband = new THREE.TorusGeometry(0.114, 0.022, 7, 18);
  const helmetDome = new THREE.SphereGeometry(0.125, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const helmetCrest = new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8);
  const archerCap = new THREE.ConeGeometry(0.125, 0.18, 12);
  const captainCrown = new THREE.CylinderGeometry(0.132, 0.118, 0.085, 14, 1, true);
  const plumeFeather = new THREE.ConeGeometry(0.048, 0.34, 6);
  const pauldron = new THREE.SphereGeometry(0.115, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const capeGeo = new THREE.PlaneGeometry(0.56, 0.72, 4, 4);
  const capePos = capeGeo.attributes.position;
  for (let i = 0; i < capePos.count; i++) {
    const x = capePos.getX(i);
    const y = capePos.getY(i);
    const t = (0.36 - y) / 0.72;
    capePos.setX(i, x * (0.72 + t * 0.55));
    capePos.setZ(i, -t * 0.12 - x * x * 0.45);
  }
  capeGeo.computeVertexNormals();

  // Shield: curved circular royal war shield (front textured with crest, back wood)
  const shieldFrontGeo = new THREE.CircleGeometry(0.42, 22);
  const shieldRimGeo = new THREE.TorusGeometry(0.42, 0.028, 7, 22);
  const shieldBossGeo = new THREE.SphereGeometry(0.085, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const shieldBackGeo = new THREE.CylinderGeometry(0.415, 0.415, 0.026, 20);

  // Spear & Halberd
  const spearShaft = new THREE.CylinderGeometry(0.014, 0.014, 1.95, 8);
  const spearBlade = new THREE.ConeGeometry(0.042, 0.28, 4);
  const spearCollar = new THREE.CylinderGeometry(0.024, 0.02, 0.06, 8);
  const halberdAxe = new THREE.CylinderGeometry(0.14, 0.04, 0.018, 6, 1, false, -0.8, 1.6);

  // Soldier war bow
  const bowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.56, -0.05),
    new THREE.Vector3(0, 0.28, 0.08),
    new THREE.Vector3(0, 0, 0.12),
    new THREE.Vector3(0, -0.28, 0.08),
    new THREE.Vector3(0, -0.56, -0.05),
  ]);
  const warBowGeo = new THREE.TubeGeometry(bowCurve, 14, 0.014, 6, false);
  const bowStringGeo = new THREE.CylinderGeometry(0.003, 0.003, 1.12, 5);
  const quiverGeo = new THREE.CylinderGeometry(0.052, 0.036, 0.42, 10);

  // Dedicated golden hit-flash material shared across all soldiers (swapped briefly on hit!)
  const hitFlashMat = new THREE.MeshStandardMaterial({
    color: 0xffd268,
    emissive: 0xffaa22,
    emissiveIntensity: 0.9,
    roughness: 0.4,
  });

  // Rich royal maroon material for soldier tunics (matches King-Kaunda's burgundy robe!)
  const tunicMat = new THREE.MeshStandardMaterial({
    color: 0xe6385a,
    map: lib.textures.velvet.map,
    roughness: 0.68,
    metalness: 0.04,
  });

  cache = {
    geo: {
      torso, skirt, head, upperArm, forearm, thigh, shin,
      shoulderCap, handBall, foot, neck, belt, collarTrim, bracer,
      eyeBall, eyeLid, pupil, brow, nose,
      headband, helmetDome, helmetCrest, archerCap, captainCrown, plumeFeather,
      pauldron, capeGeo,
      shieldFrontGeo, shieldRimGeo, shieldBossGeo, shieldBackGeo,
      spearShaft, spearBlade, spearCollar, halberdAxe,
      warBowGeo, bowStringGeo, quiverGeo,
    },
    mat: {
      hitFlashMat,
      tunicMat,
    },
  };
  _soldierGeoCache.set(THREE, cache);
  return cache;
}

export async function createSoldier(ctx, variant = 'spear') {
  const { THREE } = ctx;
  const lib = getCharacterLibrary(ctx);
  const assets = getSoldierAssets(THREE, lib);
  const G = assets.geo;
  const ev = createEmitter();

  const validVariant = ['spear', 'shield', 'archer', 'captain'].includes(variant) ? variant : 'spear';
  const isCaptain = validVariant === 'captain';
  const isShield = validVariant === 'shield';
  const isArcher = validVariant === 'archer';

  const scale = isCaptain ? 1.13 : isShield ? 1.03 : isArcher ? 0.98 : 1.0;
  const height = 1.8 * scale;

  const root = new THREE.Group();
  root.name = `Soldier_${validVariant}`;

  const bodyRoot = new THREE.Group();
  bodyRoot.scale.setScalar(scale);
  root.add(bodyRoot);

  // Track primary meshes for lightweight hit-flash material swap
  const flashTargets = [];
  const registerFlash = (mesh) => {
    flashTargets.push({ mesh, origMat: mesh.material });
    return mesh;
  };

  // Pelvis at y = 0.92
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.92, 0);
  bodyRoot.add(pelvis);

  // Leopard-print royal war skirt
  const skirtMesh = new THREE.Mesh(G.skirt, lib.materials.leopard);
  skirtMesh.castShadow = true;
  pelvis.add(skirtMesh);

  // Leather belt + gold/bronze buckle
  const beltMesh = new THREE.Mesh(G.belt, lib.materials.darkLeather);
  beltMesh.scale.set(1.0, 1.0, 0.78);
  beltMesh.position.y = 0.01;
  pelvis.add(beltMesh);

  const buckle = new THREE.Mesh(G.spearCollar, isCaptain ? lib.materials.gold : lib.materials.bronze);
  buckle.position.set(0, 0.01, 0.135);
  buckle.scale.set(1.6, 0.9, 0.45);
  pelvis.add(buckle);

  // --- SPINE / MAROON WAR TUNIC + LEOPARD TRIM ---
  const spine = new THREE.Group();
  spine.position.set(0, 0.02, 0);
  pelvis.add(spine);

  const torsoMesh = registerFlash(new THREE.Mesh(G.torso, assets.mat.tunicMat));
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  spine.add(torsoMesh);

  // Leopard-print fur collar trim around shoulders
  const collar = new THREE.Mesh(G.collarTrim, lib.materials.leopard);
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(1.32, 0.95, 1.0);
  collar.position.set(0, 0.47, 0);
  spine.add(collar);

  // Body hitbox marker (attached cleanly to spine!)
  const bodyHitObj = new THREE.Object3D();
  bodyHitObj.position.set(0, 0.28, 0);
  spine.add(bodyHitObj);

  // Captain royal velvet capelet with gold clasp
  if (isCaptain) {
    const cape = new THREE.Mesh(G.capeGeo, lib.materials.velvet);
    cape.position.set(0, 0.14, -0.17);
    cape.rotation.x = 0.12;
    cape.castShadow = true;
    spine.add(cape);
  }

  // Archer back quiver
  if (isArcher) {
    const quiv = new THREE.Mesh(G.quiverGeo, lib.materials.leather);
    quiv.position.set(-0.04, 0.30, -0.17);
    quiv.rotation.z = 0.45;
    spine.add(quiv);
  }

  // --- NECK & EXPRESSIVE WARRIOR HEAD + VARIANT HEADGEAR ---
  const neck = new THREE.Group();
  neck.position.set(0, 0.54, 0);
  spine.add(neck);

  const neckMesh = registerFlash(new THREE.Mesh(G.neck, lib.materials.soldierSkin));
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.16, 0.01);
  neck.add(head);

  const headMesh = registerFlash(new THREE.Mesh(G.head, lib.materials.soldierSkin));
  headMesh.scale.setScalar(0.118);
  headMesh.castShadow = true;
  head.add(headMesh);

  // Head hitbox marker
  const headHitObj = new THREE.Object3D();
  headHitObj.position.set(0, 0.02, 0);
  head.add(headHitObj);

  // Recessed, brow-shaded fierce warrior eyes (no bulging googly spheres!)
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(G.eyeBall, lib.materials.sclera);
    eye.scale.set(1.05, 0.72, 0.65);
    eye.position.set(s * 0.035, 0.014, 0.089);
    head.add(eye);
    const pup = new THREE.Mesh(G.pupil, lib.materials.pupil);
    pup.scale.set(0.95, 0.85, 0.5);
    pup.position.set(s * 0.035, 0.014, 0.095);
    head.add(pup);
    // Heavy hooded upper eyelid shading the eye
    const lid = registerFlash(new THREE.Mesh(G.eyeLid, lib.materials.soldierSkin));
    lid.scale.set(1.08, 0.85, 0.78);
    lid.position.set(s * 0.035, 0.018, 0.089);
    lid.rotation.x = 0.25;
    lid.rotation.z = s * 0.16;
    head.add(lid);
    // Prominent angled fierce warrior brow overhanging eye
    const br = new THREE.Mesh(G.brow, lib.materials.hair);
    br.position.set(s * 0.036, 0.030, 0.099);
    br.rotation.z = Math.PI / 2 + s * 0.28;
    head.add(br);
  }
  const noseM = registerFlash(new THREE.Mesh(G.nose, lib.materials.soldierSkin));
  noseM.position.set(0, -0.008, 0.108);
  noseM.scale.set(1.15, 0.85, 0.9);
  head.add(noseM);

  // Variant-Specific Headgear (instantly distinct silhouettes!)
  if (validVariant === 'spear') {
    const band = new THREE.Mesh(G.headband, lib.materials.leopard);
    band.rotation.x = Math.PI / 2 - 0.08;
    band.position.set(0, 0.052, -0.004);
    head.add(band);
  } else if (isShield) {
    const helm = new THREE.Mesh(G.helmetDome, lib.materials.bronze);
    helm.position.set(0, 0.028, -0.004);
    helm.castShadow = true;
    head.add(helm);
    const rim = new THREE.Mesh(G.headband, lib.materials.leopard);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.035, -0.004);
    rim.scale.set(1.06, 1.06, 0.85);
    head.add(rim);
    const crest = new THREE.Mesh(G.helmetCrest, lib.materials.gold);
    crest.rotation.x = Math.PI / 2;
    crest.position.set(0, 0.155, -0.005);
    head.add(crest);
  } else if (isArcher) {
    const cap = new THREE.Mesh(G.archerCap, assets.mat.tunicMat);
    cap.position.set(0, 0.11, -0.018);
    cap.rotation.x = -0.28;
    cap.castShadow = true;
    head.add(cap);
    const band = new THREE.Mesh(G.headband, lib.materials.leopard);
    band.rotation.x = Math.PI / 2 - 0.12;
    band.position.set(0, 0.048, -0.006);
    head.add(band);
  } else if (isCaptain) {
    // Tall dramatic plumed royal captain headdress!
    const circlet = new THREE.Mesh(G.captainCrown, lib.materials.gold);
    circlet.position.set(0, 0.085, -0.004);
    circlet.castShadow = true;
    head.add(circlet);

    const leopardRim = new THREE.Mesh(G.headband, lib.materials.leopard);
    leopardRim.rotation.x = Math.PI / 2;
    leopardRim.position.set(0, 0.052, -0.004);
    leopardRim.scale.set(1.05, 1.05, 0.85);
    head.add(leopardRim);

    // Sweeping fan of 5 crimson & gold plumes!
    for (let i = -2; i <= 2; i++) {
      const mat = Math.abs(i) % 2 === 0 ? lib.materials.plumeCrimson : lib.materials.plumeGold;
      const feather = new THREE.Mesh(G.plumeFeather, mat);
      feather.position.set(i * 0.052, 0.255 - Math.abs(i) * 0.025, -0.015 - Math.abs(i) * 0.012);
      feather.rotation.z = -i * 0.28;
      feather.rotation.x = -0.18;
      feather.scale.set(1.0, 1.0 + (2 - Math.abs(i)) * 0.14, 0.42);
      feather.castShadow = true;
      head.add(feather);
    }
  }

  // --- ARMS & VARIANT WEAPONS / SHIELDS ---
  const buildArm = (side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.215, 0.43, 0);
    spine.add(sh);

    const cap = registerFlash(new THREE.Mesh(G.shoulderCap, lib.materials.soldierSkin));
    sh.add(cap);

    if (isCaptain) {
      const pauld = new THREE.Mesh(G.pauldron, lib.materials.gold);
      pauld.position.set(side * 0.025, 0.04, 0);
      pauld.rotation.z = -side * 0.35;
      pauld.castShadow = true;
      sh.add(pauld);
    }

    const ua = registerFlash(new THREE.Mesh(G.upperArm, lib.materials.soldierSkin));
    ua.castShadow = true;
    sh.add(ua);

    const el = new THREE.Group();
    el.position.set(0, -0.27, 0);
    sh.add(el);

    const fa = registerFlash(new THREE.Mesh(G.forearm, lib.materials.soldierSkin));
    fa.castShadow = true;
    el.add(fa);

    const br = new THREE.Mesh(G.bracer, isCaptain ? lib.materials.gold : lib.materials.darkLeather);
    br.position.y = -0.14;
    el.add(br);

    const hand = new THREE.Group();
    hand.position.set(0, -0.24, 0);
    const hb = registerFlash(new THREE.Mesh(G.handBall, lib.materials.soldierSkin));
    hand.add(hb);
    el.add(hand);

    return { sh, el, hand };
  };

  const armR = buildArm(-1); // Right arm (-X): spear / halberd / bowstring
  const armL = buildArm(1);  // Left arm (+X): shield / war bow

  // Attach Weapons & Shields
  let weaponMesh = null;
  let shieldGroup = null;
  const projectileOrigin = new THREE.Object3D();

  if (validVariant === 'spear' || isShield || isCaptain) {
    const spear = new THREE.Group();
    spear.position.set(0, -0.02, 0.03);
    spear.rotation.x = Math.PI / 2;

    const shaft = new THREE.Mesh(G.spearShaft, lib.materials.wood);
    shaft.position.y = isShield ? 0.15 : 0.32;
    if (isShield) shaft.scale.y = 0.78;
    shaft.castShadow = true;
    spear.add(shaft);

    const tipY = isShield ? 0.92 : 1.32;
    const collarM = new THREE.Mesh(G.spearCollar, isCaptain ? lib.materials.gold : lib.materials.bronze);
    collarM.position.y = tipY - 0.06;
    spear.add(collarM);

    const blade = new THREE.Mesh(G.spearBlade, isCaptain ? lib.materials.gold : lib.materials.iron);
    blade.position.y = tipY + 0.1;
    blade.scale.set(1.25, 1.0, 0.35);
    blade.castShadow = true;
    spear.add(blade);

    if (isCaptain) {
      const axe = new THREE.Mesh(G.halberdAxe, lib.materials.gold);
      axe.position.set(0.08, tipY - 0.02, 0);
      axe.rotation.x = Math.PI / 2;
      spear.add(axe);
    }

    projectileOrigin.position.set(0, tipY, 0);
    spear.add(projectileOrigin);
    armR.hand.add(spear);
    weaponMesh = spear;
  }

  if (isShield || isCaptain) {
    shieldGroup = new THREE.Group();
    const sScale = isCaptain ? 0.68 : 1.0;
    shieldGroup.scale.setScalar(sScale);
    shieldGroup.position.set(0.08, -0.14, 0.1);
    // Align shield face cleanly upright & forward when arm is bent in guard stance
    shieldGroup.rotation.set(isShield ? Math.PI * 0.42 : 0.12, 0.25, 0);

    const back = new THREE.Mesh(G.shieldBackGeo, lib.materials.wood);
    back.rotation.x = Math.PI / 2;
    back.castShadow = true;
    shieldGroup.add(back);

    const front = new THREE.Mesh(G.shieldFrontGeo, lib.materials.shieldFront);
    front.position.z = 0.015;
    shieldGroup.add(front);

    const rim = new THREE.Mesh(G.shieldRimGeo, isCaptain ? lib.materials.gold : lib.materials.bronze);
    rim.position.z = 0.01;
    shieldGroup.add(rim);

    const boss = new THREE.Mesh(G.shieldBossGeo, isCaptain ? lib.materials.gold : lib.materials.bronze);
    boss.rotation.x = Math.PI / 2;
    boss.position.z = 0.015;
    shieldGroup.add(boss);

    armL.el.add(shieldGroup);
  }

  if (isArcher) {
    const bow = new THREE.Group();
    bow.position.set(0, -0.04, 0.04);
    bow.rotation.x = Math.PI / 2;
    const limbs = new THREE.Mesh(G.warBowGeo, lib.materials.wood);
    limbs.castShadow = true;
    bow.add(limbs);
    const str = new THREE.Mesh(G.bowStringGeo, lib.materials.bowString);
    str.position.z = -0.05;
    bow.add(str);
    projectileOrigin.position.set(0, 0, 0.2);
    bow.add(projectileOrigin);
    armL.hand.add(bow);
    weaponMesh = bow;
  }

  // --- LEGS & LEATHER SANDALS ---
  const buildLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.1, -0.02, 0);
    pelvis.add(hip);

    const th = registerFlash(new THREE.Mesh(G.thigh, lib.materials.soldierSkin));
    th.castShadow = true;
    hip.add(th);

    const kn = new THREE.Group();
    kn.position.set(0, -0.42, 0);
    hip.add(kn);

    const sh = registerFlash(new THREE.Mesh(G.shin, lib.materials.soldierSkin));
    sh.castShadow = true;
    kn.add(sh);

    const ft = new THREE.Group();
    ft.position.set(0, -0.41, 0);
    const sole = new THREE.Mesh(G.foot, lib.materials.darkLeather);
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(1.0, 1.0, 0.42);
    sole.position.set(0, -0.045, 0.04);
    ft.add(sole);
    kn.add(ft);

    return { hip, kn, ft };
  };

  const legR = buildLeg(-1);
  const legL = buildLeg(1);

  // --- HITBOXES PER CONTRACT ---
  const hitboxes = [
    { part: 'head', object3D: headHitObj, radius: 0.16 * scale },
    { part: 'body', object3D: bodyHitObj, radius: 0.36 * scale },
  ];
  if (shieldGroup) {
    hitboxes.push({ part: 'shield', object3D: shieldGroup, radius: (isCaptain ? 0.32 : 0.45) * scale });
  }

  const _tmpPos = new THREE.Vector3();
  const _tmpQuat = new THREE.Quaternion();
  let hitFlashTimer = 0;
  let isFlashing = false;

  function emitProjectile(speed, upArc) {
    root.updateWorldMatrix(true, true);
    projectileOrigin.getWorldPosition(_tmpPos);
    root.getWorldQuaternion(_tmpQuat);
    const velocity = new THREE.Vector3(0, upArc, speed).applyQuaternion(_tmpQuat);
    ev.emit('throwRelease', { position: _tmpPos.clone(), velocity });
  }

  // --- PROCEDURAL SOLDIER ANIMATIONS (8 STATES) ---
  const states = {
    idle(t, { set }) {
      const b = Math.sin(t * 2.4);
      set('pelvis', { py: b * 0.012 });
      set('spine', { rx: 0.04 + b * 0.02 });
      set('head', { ry: Math.sin(t * 1.1) * 0.08 });
      if (isArcher) {
        set('armL_sh', { rx: -0.45, rz: 0.18 });
        set('armL_el', { rx: -0.55 });
        set('armR_sh', { rx: -0.15, rz: -0.15 });
        set('armR_el', { rx: -0.45 });
      } else if (isShield) {
        set('armL_sh', { rx: -0.65, ry: 0.35, rz: 0.2 });
        set('armL_el', { rx: -0.95 });
        set('armR_sh', { rx: -0.42, rz: -0.22 });
        set('armR_el', { rx: -0.55 });
      } else {
        set('armR_sh', { rx: -0.35 + b * 0.03, rz: -0.18 });
        set('armR_el', { rx: -0.65 });
        set('armL_sh', { rx: -0.12, rz: 0.22 });
        set('armL_el', { rx: -0.35 });
      }
      set('legL_hip', { rz: 0.06, rx: -0.05 });
      set('legL_kn', { rx: 0.1 });
      set('legR_hip', { rz: -0.06, rx: 0.05 });
      set('legR_kn', { rx: 0.08 });
    },

    march(t, { set }) {
      const w = t * 6.2;
      const s = Math.sin(w);
      const c = Math.cos(w);
      set('pelvis', { py: Math.abs(c) * 0.035 - 0.02, ry: -s * 0.08 });
      set('spine', { rx: 0.08, ry: s * 0.1 });
      set('legL_hip', { rx: -s * 0.55 });
      set('legL_kn', { rx: Math.max(0.06, -c * 0.65 + 0.24) });
      set('legR_hip', { rx: s * 0.55 });
      set('legR_kn', { rx: Math.max(0.06, c * 0.65 + 0.24) });
      if (isShield) {
        set('armL_sh', { rx: -0.78, ry: 0.38, rz: 0.15 });
        set('armL_el', { rx: -1.05 });
        set('armR_sh', { rx: -0.45 + s * 0.25, rz: -0.2 });
        set('armR_el', { rx: -0.6 });
      } else {
        set('armL_sh', { rx: s * 0.45 - 0.2, rz: 0.16 });
        set('armL_el', { rx: -0.5 });
        set('armR_sh', { rx: -s * 0.42 - 0.35, rz: -0.18 });
        set('armR_el', { rx: -0.65 });
      }
    },

    run(t, { set }) {
      const w = t * 10.2;
      const s = Math.sin(w);
      const c = Math.cos(w);
      set('pelvis', { py: Math.abs(c) * 0.06 - 0.04, rx: 0.18, ry: -s * 0.14 });
      set('spine', { rx: 0.14, ry: s * 0.16 });
      set('head', { rx: -0.18 });
      set('legL_hip', { rx: -s * 0.85 });
      set('legL_kn', { rx: Math.max(0.08, -c * 0.95 + 0.35) });
      set('legR_hip', { rx: s * 0.85 });
      set('legR_kn', { rx: Math.max(0.08, c * 0.95 + 0.35) });
      if (isShield) {
        set('armL_sh', { rx: -0.82, ry: 0.4, rz: 0.15 });
        set('armL_el', { rx: -1.1 });
        set('armR_sh', { rx: -0.55 + s * 0.3, rz: -0.24 });
        set('armR_el', { rx: -0.7 });
      } else {
        set('armL_sh', { rx: s * 0.65 - 0.25, rz: 0.2 });
        set('armL_el', { rx: -0.85 });
        set('armR_sh', { rx: -s * 0.5 - 0.45, rz: -0.2 });
        set('armR_el', { rx: -0.8 });
      }
    },

    attack(t, { set, fireOnce }) {
      if (isArcher) {
        // Archer draw & loose arrow
        const drawT = smoothstep(0.0, 0.55, t);
        const rel = smoothstep(0.62, 0.72, t);
        fireOnce('arrowFire', t >= 0.65, () => emitProjectile(34, 4.5));
        set('pelvis', { ry: -0.52 });
        set('head', { ry: 0.5 });
        set('armL_sh', { rx: -1.45, ry: 0.55, rz: 0.1 });
        set('armL_el', { rx: -0.1 });
        set('armR_sh', { rx: -1.42, ry: -0.25 * drawT - 0.2 * rel, rz: -0.75 * drawT });
        set('armR_el', { rx: -1.75 * drawT + 0.45 * rel });
        return;
      }
      // Spear / Halberd melee lunge thrust
      const wind = smoothstep(0.0, 0.28, t);
      const thrust = smoothstep(0.26, 0.45, t);
      const rec = smoothstep(0.55, 0.95, t);
      const ext = thrust * (1 - rec);
      set('pelvis', { py: -0.05 * ext, pz: 0.16 * ext, ry: -0.35 * wind + 0.55 * ext });
      set('spine', { rx: 0.22 * ext, ry: -0.25 * wind + 0.35 * ext });
      set('armR_sh', { rx: -0.45 * wind - 1.45 * ext - 0.2, rz: -0.32 });
      set('armR_el', { rx: -1.25 * wind * (1 - ext) - 0.12 * ext });
      set('armL_sh', { rx: -0.75, ry: 0.35, rz: 0.25 });
      set('armL_el', { rx: -0.95 });
      set('legL_hip', { rx: -0.38 * ext });
      set('legL_kn', { rx: 0.55 * ext });
      set('legR_hip', { rx: 0.32 * ext });
    },

    throw(t, { set, fireOnce }) {
      if (isArcher) {
        // Archer lobbed shot (telegraph then loose!)
        const drawT = smoothstep(0.0, 0.65, t);
        const rel = smoothstep(0.72, 0.85, t);
        fireOnce('throwRelease', t >= 0.74, () => emitProjectile(32, 6.5));
        set('pelvis', { ry: -0.55 });
        set('spine', { rx: -0.12 * drawT });
        set('head', { ry: 0.52, rx: -0.12 });
        set('armL_sh', { rx: -1.68, ry: 0.55, rz: 0.1 });
        set('armL_el', { rx: -0.1 });
        set('armR_sh', { rx: -1.6, ry: -0.3 * drawT, rz: -0.75 * drawT });
        set('armR_el', { rx: -1.85 * drawT + 0.55 * rel });
        return;
      }
      // Overhand javelin/spear throw with clear telegraph!
      const wind = smoothstep(0.0, 0.45, t);
      const whip = smoothstep(0.45, 0.66, t);
      const rec = smoothstep(0.75, 1.1, t);
      const follow = whip * (1 - rec);

      fireOnce('throwRelease', t >= 0.6, () => emitProjectile(28, 5.2));

      set('pelvis', { ry: -0.58 * wind * (1 - whip) + 0.45 * follow });
      set('spine', { rx: -0.25 * wind * (1 - whip) + 0.32 * follow, ry: -0.35 * wind * (1 - whip) + 0.35 * follow });
      set('armR_sh', { rx: -2.45 * wind * (1 - whip) - 1.15 * follow - 0.2, rz: -0.45 });
      set('armR_el', { rx: -0.95 * wind * (1 - whip) - 0.15 * follow });
      set('armL_sh', { rx: -1.15 * wind * (1 - whip) + 0.35 * follow, rz: 0.35 });
      set('armL_el', { rx: -0.45 });
    },

    block(t, { set }) {
      // Brace solidly behind royal shield!
      const brace = smoothstep(0, 0.18, t);
      set('pelvis', { py: -0.12 * brace, ry: 0.25 * brace });
      set('spine', { rx: 0.14 * brace, ry: -0.18 * brace });
      set('head', { rx: 0.08 * brace, ry: -0.06 * brace });
      set('armL_sh', { rx: -1.15 * brace, ry: 0.72 * brace, rz: -0.22 * brace });
      set('armL_el', { rx: -1.25 * brace });
      set('armR_sh', { rx: -0.35, rz: -0.35 });
      set('armR_el', { rx: -0.75 });
      set('legL_hip', { rx: -0.32 * brace, rz: 0.16 });
      set('legL_kn', { rx: 0.55 * brace });
      set('legR_hip', { rx: 0.28 * brace, rz: -0.16 });
      set('legR_kn', { rx: 0.48 * brace });
    },

    hit(t, { set }) {
      const k = Math.exp(-t * 6.5);
      set('pelvis', { py: -0.05 * k, pz: -0.12 * k, rx: -0.26 * k });
      set('spine', { rx: -0.32 * k, ry: 0.28 * k });
      set('head', { rx: -0.3 * k });
      set('armR_sh', { rx: -0.45 * k, rz: -0.65 * k });
      set('armL_sh', { rx: -0.45 * k, rz: 0.65 * k });
    },

    death(t, { set, fireOnce }) {
      // Family-friendly stagger, comical dramatic flop backward + dust-poof hook!
      const stag = smoothstep(0.0, 0.25, t);
      const fall = smoothstep(0.22, 0.72, t);
      fireOnce('dustPoof', t >= 0.65, () => {
        ev.emit('dustPoof', { position: root.position.clone() });
      });
      set('pelvis', {
        py: -0.1 * stag - 0.74 * fall,
        pz: -0.18 * stag - 0.48 * fall,
        rx: -0.28 * stag - 1.28 * fall,
        rz: 0.18 * fall,
      });
      set('spine', { rx: -0.22 * stag + 0.12 * fall });
      set('head', { rx: -0.25 * stag + 0.22 * fall });
      set('armR_sh', { rx: -0.9 * stag - 0.35 * fall, rz: -0.95 * fall });
      set('armL_sh', { rx: -0.8 * stag - 0.25 * fall, rz: 0.95 * fall });
      set('legL_hip', { rx: 0.28 * fall, rz: 0.16 * fall });
      set('legL_kn', { rx: 0.42 * fall });
      set('legR_hip', { rx: 0.18 * fall, rz: -0.16 * fall });
      set('legR_kn', { rx: 0.35 * fall });
    },
  };

  const anim = createRigAnimator(states, 'idle');
  anim.register('pelvis', pelvis);
  anim.register('spine', spine);
  anim.register('neck', neck);
  anim.register('head', head);
  anim.register('armR_sh', armR.sh);
  anim.register('armR_el', armR.el);
  anim.register('armL_sh', armL.sh);
  anim.register('armL_el', armL.el);
  anim.register('legL_hip', legL.hip);
  anim.register('legL_kn', legL.kn);
  anim.register('legR_hip', legR.hip);
  anim.register('legR_kn', legR.kn);

  function setFlash(on) {
    if (isFlashing === on) return;
    isFlashing = on;
    for (let i = 0; i < flashTargets.length; i++) {
      flashTargets[i].mesh.material = on ? assets.mat.hitFlashMat : flashTargets[i].origMat;
    }
  }

  function setState(name, opts = {}) {
    if (name === 'hit') hitFlashTimer = 0.13;
    anim.setState(name, opts);
  }

  function update(dt) {
    const cdt = Math.min(dt, 0.05);
    anim.update(cdt);
    if (hitFlashTimer > 0) {
      hitFlashTimer = Math.max(0, hitFlashTimer - cdt);
      setFlash(hitFlashTimer > 0);
    }
  }

  function dispose() {
    setFlash(false);
    ev.clear();
    // Shared geometries & materials stay in cache for other soldiers; only detach this instance
    root.removeFromParent();
  }

  return {
    object3D: root,
    height,
    variant: validVariant,
    hitboxes,
    setState,
    get state() {
      return anim.state;
    },
    update,
    on: ev.on,
    dispose,
  };
}
