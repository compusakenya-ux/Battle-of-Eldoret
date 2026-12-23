// Hero Character: ZAMBAWI — Lean stylized 3D archer faithful to refs/zambawi_hero_sheet.jpg
// Local forward = +Z, +Y up, height = 1.82 m.

import { getCharacterLibrary } from './textures.js';
import {
  createSculptedLoft,
  createLimbGeo,
  createSculptedHeadGeo,
  createHandGroup,
  createEyeUnit,
  createSandalFoot,
  createArrowMesh,
} from './geom.js';
import { createEmitter, createRigAnimator, clamp, lerp, smoothstep } from './anim.js';

function buildRecurveBow(THREE, lib) {
  const bowGroup = new THREE.Group();
  bowGroup.name = 'ZambawiBow';

  // Riser (center handle wrapped in dark leather)
  const riserGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.22, 10);
  const riser = new THREE.Mesh(riserGeo, lib.materials.darkLeather);
  riser.castShadow = true;
  bowGroup.add(riser);

  // Build curved recurve upper & lower limb geometry (pivoting at y = +/- 0.10)
  const makeLimb = (sign) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, sign * 0.1, 0);
    const pts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, sign * 0.14, -0.025),
      new THREE.Vector3(0, sign * 0.32, -0.075),
      new THREE.Vector3(0, sign * 0.46, -0.09),
      new THREE.Vector3(0, sign * 0.56, -0.045), // recurve tip curves forward!
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.014, 8, false), lib.materials.wood);
    tube.scale.set(0.65, 1, 1.25);
    tube.castShadow = true;
    pivot.add(tube);

    // Decorative leather wrap near tip + horn tip cap
    const tipCap = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.045, 8), lib.materials.darkLeather);
    tipCap.position.set(0, sign * 0.57, -0.04);
    tipCap.rotation.x = sign > 0 ? 0.55 : Math.PI - 0.55;
    pivot.add(tipCap);

    const tipMarker = new THREE.Object3D();
    tipMarker.position.set(0, sign * 0.555, -0.048);
    pivot.add(tipMarker);

    bowGroup.add(pivot);
    return { pivot, tipMarker };
  };

  const upper = makeLimb(1);
  const lower = makeLimb(-1);

  // Dynamic 2-segment bowstring (upperTip -> nock -> lowerTip)
  const strGeo = new THREE.CylinderGeometry(0.0028, 0.0028, 1, 6);
  const upperStr = new THREE.Mesh(strGeo, lib.materials.bowString);
  const lowerStr = new THREE.Mesh(strGeo, lib.materials.bowString);
  bowGroup.add(upperStr, lowerStr);

  // Nocked arrow sitting on bow rest, pointing along +Z
  const nockedArrow = createArrowMesh(THREE, lib, 0.84);
  nockedArrow.position.set(0.014, 0.02, -0.14);
  nockedArrow.visible = false;
  bowGroup.add(nockedArrow);

  // Arrow spawn reference point (at the arrow rest) & live string nock marker (for right-hand archery IK!)
  const arrowSpawnRef = new THREE.Object3D();
  arrowSpawnRef.position.set(0.014, 0.02, 0.25);
  bowGroup.add(arrowSpawnRef);

  const nockMarker = new THREE.Object3D();
  nockMarker.position.set(0, 0.02, -0.11);
  bowGroup.add(nockMarker);

  const vTop = new THREE.Vector3();
  const vBot = new THREE.Vector3();
  const vNock = new THREE.Vector3();
  const vMid = new THREE.Vector3();
  const vDir = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);

  function updateBowVisual(drawAmt, showArrow) {
    const d = clamp(drawAmt, 0, 1);
    // Flex both limbs smoothly backward under draw tension
    upper.pivot.rotation.x = -d * 0.22;
    lower.pivot.rotation.x = d * 0.22;

    // Compute tip positions in bowGroup local space
    upper.pivot.updateMatrix();
    lower.pivot.updateMatrix();
    vTop.copy(upper.tipMarker.position).applyMatrix4(upper.pivot.matrix);
    vBot.copy(lower.tipMarker.position).applyMatrix4(lower.pivot.matrix);

    // String nock pulls back along -Z as draw increases
    const braceZ = -0.11;
    const pullZ = braceZ - d * 0.44;
    vNock.set(0, 0.02, pullZ);
    nockMarker.position.copy(vNock);

    // Position upper string segment
    vMid.addVectors(vTop, vNock).multiplyScalar(0.5);
    vDir.subVectors(vTop, vNock);
    const lenTop = Math.max(0.01, vDir.length());
    upperStr.position.copy(vMid);
    upperStr.scale.set(1, lenTop, 1);
    upperStr.quaternion.setFromUnitVectors(upAxis, vDir.normalize());

    // Position lower string segment
    vMid.addVectors(vNock, vBot).multiplyScalar(0.5);
    vDir.subVectors(vNock, vBot);
    const lenBot = Math.max(0.01, vDir.length());
    lowerStr.position.copy(vMid);
    lowerStr.scale.set(1, lenBot, 1);
    lowerStr.quaternion.setFromUnitVectors(upAxis, vDir.normalize());

    nockedArrow.visible = showArrow;
    nockedArrow.position.set(0.014, 0.02, pullZ);
  }

  updateBowVisual(0, false);

  return { bowGroup, arrowSpawnRef, nockMarker, updateBowVisual, nockedArrow };
}

function buildQuiver(THREE, lib) {
  const g = new THREE.Group();
  g.name = 'ZambawiQuiver';

  // Tapered stitched leather quiver body
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.044, 0.48, 14), lib.materials.leather);
  body.castShadow = true;
  g.add(body);

  // Decorative cuff rim at mouth
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 8, 16), lib.materials.darkLeather);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.y = 0.235;
  g.add(cuff);

  // Mid & bottom leather bands
  const band1 = new THREE.Mesh(new THREE.CylinderGeometry(0.059, 0.056, 0.032, 14), lib.materials.darkLeather);
  band1.position.y = 0.14;
  g.add(band1);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 8), lib.materials.darkLeather);
  cap.position.y = -0.24;
  cap.scale.set(1, 0.55, 1);
  g.add(cap);

  // 7 fletched arrows protruding cleanly out the top of the quiver
  const arrowOffsets = [
    [0, 0, 0, 0],
    [0.024, 0.014, 0.06, -0.05],
    [-0.025, 0.012, -0.05, -0.06],
    [0.012, -0.024, 0.04, 0.07],
    [-0.016, -0.022, -0.07, 0.05],
    [0.03, -0.008, 0.09, 0.02],
    [-0.004, 0.028, -0.02, -0.08],
  ];
  for (let i = 0; i < arrowOffsets.length; i++) {
    const [ox, oz, rx, rz] = arrowOffsets[i];
    const arrow = createArrowMesh(THREE, lib, 0.34);
    // Arrow mesh runs along +Z with nock/feathers at z=0 -> rotate so feathers point UP (+Y)
    arrow.rotation.set(Math.PI / 2 + rx, 0, rz);
    arrow.position.set(ox, 0.44 + (i % 3) * 0.018, oz);
    g.add(arrow);
  }

  return g;
}

export async function createZambawi(ctx) {
  const { THREE } = ctx;
  const lib = getCharacterLibrary(ctx);
  const ev = createEmitter();

  // Clone skin & torso materials for this hero instance so hit-flashes don't affect shared materials
  const skinMat = lib.materials.heroSkin.clone();
  const torsoMat = lib.materials.heroTorso.clone();
  const ownedMaterials = [skinMat, torsoMat];
  const ownedGeometries = [];
  const trackGeo = (geo) => {
    ownedGeometries.push(geo);
    return geo;
  };

  const root = new THREE.Group();
  root.name = 'Zambawi';

  // Pelvis / Root-motion pivot at hip height (0.94 m)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.94, 0);
  root.add(pelvis);

  // --- TORSO (Sculpted athletic V-taper with "LM" on chest & upper back!) ---
  const spine = new THREE.Group();
  spine.position.set(0, 0.02, 0);
  pelvis.add(spine);

  const torsoGeo = trackGeo(
    createSculptedLoft(
      THREE,
      [
        { y: -0.04, rx: 0.155, rz: 0.115, zOff: -0.005 }, // hips
        { y: 0.05, rx: 0.145, rz: 0.108, zOff: 0.0 }, // narrow waist
        { y: 0.15, rx: 0.154, rz: 0.115, zOff: 0.005, frontBulge: 0.014 }, // upper abs
        { y: 0.27, rx: 0.19, rz: 0.13, zOff: 0.008, frontBulge: 0.024, chestPinch: 0.22, backBulge: 0.016, spineGroove: 0.24 }, // ribcage/lower pec
        { y: 0.39, rx: 0.228, rz: 0.134, zOff: 0.006, frontBulge: 0.032, chestPinch: 0.28, backBulge: 0.024, spineGroove: 0.28 }, // full pectorals + lats blending into shoulders
        { y: 0.475, rx: 0.224, rz: 0.118, zOff: -0.002, frontBulge: 0.014, backBulge: 0.016 }, // broad clavicles/trapezius blend
        { y: 0.54, rx: 0.128, rz: 0.092, zOff: -0.004 }, // muscular trapezius slope
        { y: 0.585, rx: 0.068, rz: 0.068, zOff: 0.0 }, // neck base
      ],
      32
    )
  );
  const torsoMesh = new THREE.Mesh(torsoGeo, torsoMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  spine.add(torsoMesh);

  // Diagonal brown leather chest strap (crosses right down the center sternum valley BETWEEN "L" and "M"!)
  const strapPts = [
    new THREE.Vector3(-0.142, 0.515, 0.028),  // right shoulder top
    new THREE.Vector3(-0.018, 0.37, 0.168),   // center chest valley BETWEEN L and M!
    new THREE.Vector3(0.068, 0.23, 0.154),    // lower chest
    new THREE.Vector3(0.162, 0.09, 0.088),    // left side rib
    new THREE.Vector3(0.164, 0.03, -0.042),   // left lower back
    new THREE.Vector3(0.035, 0.17, -0.154),   // mid back
    new THREE.Vector3(-0.092, 0.35, -0.168),  // upper right back
    new THREE.Vector3(-0.142, 0.515, 0.028),  // close loop
  ];
  const strapCurve = new THREE.CatmullRomCurve3(strapPts, true);
  const strapMesh = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(strapCurve, 48, 0.016, 8, true)),
    lib.materials.leather
  );
  strapMesh.castShadow = true;
  spine.add(strapMesh);

  // Back Quiver with fletched arrows (positioned cleanly along right back so upper-back "LM" stays clearly readable!)
  const quiverPivot = new THREE.Group();
  quiverPivot.position.set(-0.072, 0.255, -0.198);
  quiverPivot.rotation.set(0.08, 0.06, 0.54);
  const quiver = buildQuiver(THREE, lib);
  quiverPivot.add(quiver);
  spine.add(quiverPivot);

  // --- NECK & EXPRESSIVE HEAD ---
  const neck = new THREE.Group();
  neck.position.set(0, 0.56, 0);
  spine.add(neck);

  const neckMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.056, 0.068, 0.13, 14)),
    skinMat
  );
  neckMesh.position.y = 0.05;
  neckMesh.castShadow = true;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.175, 0.01);
  neck.add(head);

  const headGeo = trackGeo(createSculptedHeadGeo(THREE, 'hero', 28));
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.scale.set(0.125, 0.125, 0.125);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  head.add(headMesh);

  // Short dark hair base under kufi (at temples & back of head)
  const hairBase = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.114, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    lib.materials.hair
  );
  hairBase.position.set(0, 0.012, -0.012);
  hairBase.scale.set(0.95, 1.0, 0.96);
  head.add(hairBase);

  // ICONIC LEOPARD-PRINT KUFI / ROUND SKULL-CAP (per primary sheet zambawi_hero_sheet.jpg!)
  const kufiGroup = new THREE.Group();
  kufiGroup.position.set(0, 0.056, -0.004);
  kufiGroup.rotation.x = -0.08;
  const kufiGeo = trackGeo(
    createSculptedLoft(
      THREE,
      [
        { y: 0.0, rx: 0.112, rz: 0.118 },
        { y: 0.032, rx: 0.115, rz: 0.121 },
        { y: 0.068, rx: 0.111, rz: 0.116 },
        { y: 0.092, rx: 0.085, rz: 0.09 },
        { y: 0.104, rx: 0.025, rz: 0.025 },
      ],
      28,
      { uvScaleU: 1.8, uvScaleV: 0.42 }
    )
  );
  const kufiMesh = new THREE.Mesh(kufiGeo, lib.materials.leopard);
  kufiMesh.castShadow = true;
  kufiGroup.add(kufiMesh);

  // Subtle stitched brown trim band along bottom edge of kufi
  const kufiRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.113, 0.007, 6, 28)),
    lib.materials.darkLeather
  );
  kufiRim.rotation.x = Math.PI / 2;
  kufiRim.scale.set(1.0, 1.05, 1.0);
  kufiRim.position.y = 0.004;
  kufiGroup.add(kufiRim);
  head.add(kufiGroup);

  // Sculpted Ears
  const earGeo = trackGeo(new THREE.SphereGeometry(0.026, 10, 8));
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.42, 1.15, 0.72);
    ear.position.set(side * 0.106, -0.002, -0.01);
    ear.rotation.y = side * 0.25;
    head.add(ear);
  }

  // Expressive Pixar Eyes (with sculpted warm eyelids!)
  const eyeR = createEyeUnit(THREE, lib, 0.019, skinMat, { upperLidAngle: 0.22, lowerLidAngle: 0.16 });
  eyeR.group.position.set(-0.038, 0.016, 0.096);
  head.add(eyeR.group);
  const eyeL = createEyeUnit(THREE, lib, 0.019, skinMat, { upperLidAngle: 0.22, lowerLidAngle: 0.16 });
  eyeL.group.position.set(0.038, 0.016, 0.096);
  head.add(eyeL.group);

  // Sculpted Eyebrows (animated per state!)
  const browGeo = trackGeo(new THREE.CapsuleGeometry(0.0065, 0.034, 4, 8));
  const browR = new THREE.Mesh(browGeo, lib.materials.hair);
  browR.position.set(-0.039, 0.042, 0.106);
  browR.rotation.z = Math.PI / 2 - 0.1;
  head.add(browR);
  const browL = new THREE.Mesh(browGeo, lib.materials.hair);
  browL.position.set(0.039, 0.042, 0.106);
  browL.rotation.z = Math.PI / 2 + 0.1;
  head.add(browL);

  // Stylized Warm Nose (bridge + rounded tip + nostrils)
  const noseGroup = new THREE.Group();
  noseGroup.position.set(0, -0.008, 0.114);
  const noseBridge = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.011, 0.026, 4, 8)), skinMat);
  noseBridge.position.set(0, 0.012, -0.004);
  noseBridge.rotation.x = -0.22;
  noseGroup.add(noseBridge);
  const noseTip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.018, 12, 10)), skinMat);
  noseTip.scale.set(1.25, 0.85, 0.92);
  noseTip.position.set(0, -0.005, 0.005);
  noseGroup.add(noseTip);
  for (const s of [-1, 1]) {
    const flare = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.011, 8, 8)), skinMat);
    flare.position.set(s * 0.015, -0.01, -0.003);
    noseGroup.add(flare);
  }
  head.add(noseGroup);

  // Confident Smile (upper/lower lips + bright white teeth smile + short neat goatee!)
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.052, 0.104);
  head.add(mouthGroup);

  const upperLip = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.0068, 0.038, 4, 8)), lib.materials.lipsHero);
  upperLip.rotation.z = Math.PI / 2;
  upperLip.position.set(0, 0.0085, 0.006);
  mouthGroup.add(upperLip);

  const lowerLip = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.0075, 0.034, 4, 8)), lib.materials.lipsHero);
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.position.set(0, -0.009, 0.004);
  mouthGroup.add(lowerLip);

  const smileTeeth = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.0065, 0.03, 4, 8)), lib.materials.teeth);
  smileTeeth.rotation.z = Math.PI / 2;
  smileTeeth.position.set(0, 0.0, 0.008);
  mouthGroup.add(smileTeeth);

  // Neat Goatee + Thin Mustache (exact signature look from zambawi_hero_sheet.jpg!)
  const stache = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.025, 0.0042, 5, 12, Math.PI * 0.82)), lib.materials.hair);
  stache.position.set(0, 0.004, 0.005);
  stache.rotation.z = Math.PI * 0.09;
  mouthGroup.add(stache);

  const goatee = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.031, 12, 10)), lib.materials.hair);
  goatee.scale.set(0.88, 1.0, 0.56);
  goatee.position.set(0, -0.034, -0.006);
  mouthGroup.add(goatee);

  // --- LEOPARD WRAP SKIRT + LEATHER BELT + SILVER BUCKLE + SIDE POUCH ---
  const waistGroup = new THREE.Group();
  waistGroup.position.set(0, 0.01, 0);
  pelvis.add(waistGroup);

  // Inner hip wrap (continuous around pelvis with 1:1 unstretched leopard UVs)
  const skirtBaseGeo = trackGeo(
    createSculptedLoft(
      THREE,
      [
        { y: -0.30, rx: 0.185, rz: 0.145 },
        { y: -0.18, rx: 0.175, rz: 0.135 },
        { y: -0.06, rx: 0.162, rz: 0.125 },
        { y: 0.03, rx: 0.158, rz: 0.12 },
      ],
      28,
      { capBottom: false, capTop: true, uvScaleU: 1.9, uvScaleV: 0.72 }
    )
  );
  const skirtBase = new THREE.Mesh(skirtBaseGeo, lib.materials.leopard);
  skirtBase.castShadow = true;
  skirtBase.receiveShadow = true;
  waistGroup.add(skirtBase);

  // Sculpted asymmetric overlapping front & back pointed leopard skirt flaps (per ref!)
  const makeFlap = (wTop, wBot, len, skewX) => {
    const shape = new THREE.Shape();
    shape.moveTo(-wTop * 0.5, 0);
    shape.lineTo(wTop * 0.5, 0);
    shape.lineTo(wBot * 0.45 + skewX, -len * 0.72);
    shape.lineTo(skewX * 0.35, -len);
    shape.lineTo(-wBot * 0.5, -len * 0.58);
    shape.closePath();
    const g = new THREE.ShapeGeometry(shape, 6);
    // Curve the flap gently along X around the hip
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const zCurve = -x * x * 1.9 + (-y) * 0.08;
      p.setZ(i, zCurve);
    }
    // Normalize UVs nicely for leopard pattern scale
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (p.getX(i) + 0.25) * 2.2, (p.getY(i) + 0.5) * 2.2);
    }
    g.computeVertexNormals();
    return trackGeo(g);
  };

  const frontFlapPivot = new THREE.Group();
  frontFlapPivot.position.set(0.01, -0.02, 0.126);
  const frontFlap = new THREE.Mesh(makeFlap(0.28, 0.24, 0.43, -0.04), lib.materials.leopard);
  frontFlap.castShadow = true;
  frontFlapPivot.add(frontFlap);
  waistGroup.add(frontFlapPivot);

  const backFlapPivot = new THREE.Group();
  backFlapPivot.position.set(0, -0.02, -0.126);
  backFlapPivot.rotation.y = Math.PI;
  const backFlap = new THREE.Mesh(makeFlap(0.32, 0.34, 0.42, 0.05), lib.materials.leopard);
  backFlap.castShadow = true;
  backFlapPivot.add(backFlap);
  waistGroup.add(backFlapPivot);

  // Thick brown leather belt
  const belt = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.162, 0.165, 0.068, 28, 1, false)),
    lib.materials.leather
  );
  belt.scale.set(1.02, 1, 0.78);
  belt.position.y = 0.015;
  belt.castShadow = true;
  waistGroup.add(belt);

  // Silver rectangular belt buckle + prong (centered front!)
  const buckleGroup = new THREE.Group();
  buckleGroup.position.set(0, 0.015, 0.132);
  const buckleFrame = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.032, 0.007, 6, 4)), lib.materials.silver);
  buckleFrame.rotation.z = Math.PI / 4;
  buckleFrame.scale.set(1.25, 0.92, 0.7);
  buckleGroup.add(buckleFrame);
  const buckleProng = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0035, 0.0035, 0.048, 6)), lib.materials.silver);
  buckleProng.rotation.z = Math.PI / 2;
  buckleGroup.add(buckleProng);
  waistGroup.add(buckleGroup);

  // Curved leather side pouch on right hip (-X, per zambawi_hero_sheet.jpg!)
  const pouchPivot = new THREE.Group();
  pouchPivot.position.set(-0.185, -0.05, 0.02);
  const pouchBody = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.068, 14, 12)), lib.materials.leather);
  pouchBody.scale.set(0.65, 1.35, 0.95);
  pouchBody.position.set(-0.02, -0.08, 0);
  pouchBody.rotation.z = -0.18;
  pouchBody.castShadow = true;
  pouchPivot.add(pouchBody);
  const pouchFlap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.062, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)), lib.materials.darkLeather);
  pouchFlap.scale.set(0.72, 0.9, 1.02);
  pouchFlap.position.set(-0.015, -0.02, 0);
  pouchPivot.add(pouchFlap);
  waistGroup.add(pouchPivot);

  // --- ARMS (Integrated Deltoid Blend, Seamless Tapered Biceps/Forearms, Hands, Bow in Left Hand) ---
  const upperArmGeo = trackGeo(
    createLimbGeo(THREE, 0.28, [
      [0.0, 0.062, 0.062],
      [0.22, 0.058, 0.060],
      [0.55, 0.056, 0.055, 0.005], // bicep swell
      [0.85, 0.046, 0.046],
      [1.0, 0.044, 0.044],
    ])
  );
  const forearmGeo = trackGeo(
    createLimbGeo(THREE, 0.25, [
      [0.0, 0.044, 0.044], // exact match to elbow bottom radius for zero step!
      [0.25, 0.047, 0.045],
      [0.65, 0.037, 0.035],
      [1.0, 0.031, 0.028],
    ])
  );
  const deltoidGeo = trackGeo(new THREE.SphereGeometry(0.078, 16, 14));

  const buildArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.205, 0.435, -0.004);
    spine.add(shoulder);

    // Sculpted deltoid bridging seamlessly into pectoral & trapezius (no detached ball-joint look!)
    const delt = new THREE.Mesh(deltoidGeo, skinMat);
    delt.scale.set(1.16, 1.06, 0.96);
    delt.position.set(-side * 0.022, 0.012, 0);
    delt.castShadow = true;
    shoulder.add(delt);

    const uArm = new THREE.Mesh(upperArmGeo, skinMat);
    uArm.castShadow = true;
    shoulder.add(uArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.28, 0);
    shoulder.add(elbow);

    const fArm = new THREE.Mesh(forearmGeo, skinMat);
    fArm.castShadow = true;
    elbow.add(fArm);

    const hand = createHandGroup(THREE, skinMat, side, { scale: 1.0 });
    hand.position.set(0, -0.25, 0);
    elbow.add(hand);

    return { shoulder, elbow, hand };
  };

  const armR = buildArm(-1); // Right arm (-X): pulls bowstring!
  const armL = buildArm(1);  // Left arm (+X): holds recurve bow!

  // Attach Recurve Bow to Left Hand
  const bowBuilt = buildRecurveBow(THREE, lib);
  const bowHolder = new THREE.Group();
  bowHolder.position.set(0, -0.06, 0.035);
  bowHolder.rotation.set(Math.PI / 2, 0, 0);
  bowHolder.add(bowBuilt.bowGroup);
  armL.hand.add(bowHolder);

  // --- MUSCULAR LEGS & LEATHER SANDALS (Matched knee radii for seamless organic transition!) ---
  const thighGeo = trackGeo(
    createLimbGeo(THREE, 0.43, [
      [0.0, 0.090, 0.094],
      [0.25, 0.085, 0.089, 0.008], // quad fullness
      [0.65, 0.068, 0.072, 0.005],
      [0.92, 0.056, 0.058],
      [1.0, 0.055, 0.055],
    ])
  );
  const shinGeo = trackGeo(
    createLimbGeo(THREE, 0.42, [
      [0.0, 0.055, 0.055], // exact match to thigh bottom radius for zero seam!
      [0.28, 0.062, 0.068, -0.012], // athletic calf curve
      [0.65, 0.044, 0.048, -0.004],
      [1.0, 0.036, 0.038], // ankle
    ])
  );

  const buildLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105, -0.02, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(thighGeo, skinMat);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.43, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(shinGeo, skinMat);
    shin.castShadow = true;
    knee.add(shin);

    const foot = new THREE.Group();
    foot.position.set(0, -0.42, 0);
    const sandal = createSandalFoot(THREE, skinMat, lib.materials.leather, { scale: 1.02 });
    sandal.position.y = -0.07; // foot sole touches y=0 when standing!
    foot.add(sandal);
    knee.add(foot);

    return { hip, knee, foot };
  };

  const legR = buildLeg(-1);
  const legL = buildLeg(1);

  // --- STATE VARIABLES ---
  let aimYaw = 0;
  let aimPitch = 0;
  let smoothYaw = 0;
  let smoothPitch = 0;
  let drawAmount = 0;
  let smoothDraw = 0;
  let releaseHideTimer = 0;
  let hitFlashTimer = 0;
  let elapsed = 0;

  // --- PROCEDURAL KEYFRAME ANIMATION STATES ---
  const states = {
    idle(t, { set }) {
      const breathe = Math.sin(t * 2.3);
      const sway = Math.sin(t * 1.15);
      set('pelvis', { py: breathe * 0.012, ry: -0.14 + sway * 0.03 });
      set('spine', { rx: 0.03 + breathe * 0.02, ry: 0.14 - sway * 0.02 });
      set('head', { ry: -0.04 + Math.sin(t * 0.85) * 0.05, rx: -0.02 + breathe * 0.015 });
      // Left arm holds recurve bow comfortably ready at side-front
      set('armL_sh', { rx: -0.32 + breathe * 0.03, ry: 0.12, rz: 0.18 });
      set('armL_el', { rx: -0.48, ry: 0.15 });
      set('bowHolder', { rx: 0.08, ry: 0.0, rz: 0.12 });
      // Right arm relaxed athletic poise near hip/arrow
      set('armR_sh', { rx: -0.08 - breathe * 0.02, rz: -0.16 });
      set('armR_el', { rx: -0.32 });
      // Grounded heroic archer stance
      set('legL_hip', { rx: -0.06, ry: 0.12, rz: 0.05 });
      set('legL_kn', { rx: 0.10 });
      set('legR_hip', { rx: 0.06, ry: -0.12, rz: -0.05 });
      set('legR_kn', { rx: 0.08 });
      set('frontFlap', { rx: -0.05 + breathe * 0.02 });
      set('backFlap', { rx: -0.04 - breathe * 0.015 });
    },

    run(t, { set, fireCycle }) {
      const w = t * 10.5;
      const s = Math.sin(w);
      const c = Math.cos(w);
      const cycle = Math.floor(w / Math.PI);
      fireCycle('step', cycle, Math.abs(c) > 0.85, () => ev.emit('footstep', { position: root.position.clone() }));

      set('pelvis', { py: Math.abs(c) * 0.065 - 0.04, rx: 0.16, ry: -s * 0.14 });
      set('spine', { rx: 0.12, ry: s * 0.18 });
      set('head', { rx: -0.18, ry: -s * 0.06 });

      set('legL_hip', { rx: -s * 0.82 });
      set('legL_kn', { rx: Math.max(0.08, -c * 0.95 + 0.35) });
      set('legL_ft', { rx: s * 0.25 });

      set('legR_hip', { rx: s * 0.82 });
      set('legR_kn', { rx: Math.max(0.08, c * 0.95 + 0.35) });
      set('legR_ft', { rx: -s * 0.25 });

      // Bow held tucked smoothly out front while sprinting
      set('armL_sh', { rx: -0.55 + s * 0.35, rz: 0.22 });
      set('armL_el', { rx: -0.95 });
      set('bowHolder', { rz: 0.45 });

      set('armR_sh', { rx: -s * 0.72, rz: -0.16 });
      set('armR_el', { rx: -1.05 - s * 0.25 });

      set('frontFlap', { rx: -0.28 - Math.abs(s) * 0.22 });
      set('backFlap', { rx: -0.22 - Math.abs(c) * 0.18 });
    },

    strafeL(t, { set }) {
      const w = t * 9.5;
      const s = Math.sin(w);
      const c = Math.cos(w);
      set('pelvis', { py: Math.abs(c) * 0.045 - 0.05, rz: -0.09, ry: -0.25 });
      set('spine', { rx: 0.1, ry: 0.26, rz: 0.08 });
      set('head', { ry: -0.02 });
      set('legL_hip', { rz: 0.24 + s * 0.36, rx: -0.18 });
      set('legL_kn', { rx: 0.35 + Math.max(0, -c) * 0.4 });
      set('legR_hip', { rz: -0.12 - s * 0.34, rx: -0.12 });
      set('legR_kn', { rx: 0.32 + Math.max(0, c) * 0.4 });
      set('armL_sh', { rx: -0.85, ry: 0.15, rz: 0.2 });
      set('armL_el', { rx: -0.55 });
      set('armR_sh', { rx: -0.55, rz: -0.2 });
      set('armR_el', { rx: -0.95 });
      set('frontFlap', { rx: -0.18, rz: -0.16 });
    },

    strafeR(t, { set }) {
      const w = t * 9.5;
      const s = Math.sin(w);
      const c = Math.cos(w);
      set('pelvis', { py: Math.abs(c) * 0.045 - 0.05, rz: 0.09, ry: 0.22 });
      set('spine', { rx: 0.1, ry: -0.22, rz: -0.08 });
      set('legL_hip', { rz: 0.12 + s * 0.34, rx: -0.12 });
      set('legL_kn', { rx: 0.32 + Math.max(0, c) * 0.4 });
      set('legR_hip', { rz: -0.24 - s * 0.36, rx: -0.18 });
      set('legR_kn', { rx: 0.35 + Math.max(0, -c) * 0.4 });
      set('armL_sh', { rx: -0.85, ry: 0.15, rz: 0.2 });
      set('armL_el', { rx: -0.55 });
      set('armR_sh', { rx: -0.55, rz: -0.2 });
      set('armR_el', { rx: -0.95 });
      set('frontFlap', { rx: -0.18, rz: 0.16 });
    },

    backpedal(t, { set }) {
      const w = t * 8.5;
      const s = Math.sin(w);
      const c = Math.cos(w);
      set('pelvis', { py: Math.abs(c) * 0.04 - 0.05, rx: -0.08 });
      set('spine', { rx: 0.12, ry: -s * 0.08 });
      set('legL_hip', { rx: s * 0.58 - 0.12 });
      set('legL_kn', { rx: Math.max(0.15, c * 0.72 + 0.32) });
      set('legR_hip', { rx: -s * 0.58 - 0.12 });
      set('legR_kn', { rx: Math.max(0.15, -c * 0.72 + 0.32) });
      set('armL_sh', { rx: -0.95, ry: 0.15, rz: 0.15 });
      set('armL_el', { rx: -0.45 });
      set('armR_sh', { rx: -0.62, rz: -0.18 });
      set('armR_el', { rx: -1.0 });
      set('frontFlap', { rx: -0.16 });
    },

    draw(t, { set }) {
      const d = smoothDraw;
      const tensionTremor = d > 0.85 ? Math.sin(t * 28) * 0.005 : 0;
      // Classic side-on heroic archer stance (~55 deg rotated so left shoulder leads cleanly toward +Z target!)
      set('pelvis', { py: -0.055, ry: -0.82 });
      set('spine', { rx: 0.03, ry: -0.18 });
      // Head turns squarely over left shoulder aiming down the arrow shaft (+Z)!
      set('head', { ry: 0.96, rx: -0.02 });
      // Left arm extends straight toward target (+Z_world) holding recurve bow upright!
      set('armL_sh', { rx: tensionTremor, ry: -0.57, rz: 1.54 });
      set('armL_el', { rx: 0, rz: 0.05 });
      set('bowHolder', { rx: 0.0, ry: 0.0, rz: -1.48 });
      // Base right-arm fallback pose (overridden smoothly by exact 2-bone bowstring-nock IK in update!)
      set('armR_sh', { rx: -0.65, ry: 0.35, rz: -1.05 });
      set('armR_el', { rx: -1.55 });
      // Planted wide archery stance
      set('legL_hip', { rx: -0.14, rz: 0.14 });
      set('legL_kn', { rx: 0.24 });
      set('legR_hip', { rx: 0.12, rz: -0.16 });
      set('legR_kn', { rx: 0.22 });
      set('frontFlap', { rx: -0.1 });
    },

    release(t, { set }) {
      const kick = Math.exp(-t * 9);
      const settle = smoothstep(0.05, 0.35, t);
      set('pelvis', { py: -0.045, ry: -0.78 + settle * 0.16 });
      set('spine', { rx: -0.03 * kick, ry: -0.15 });
      set('head', { ry: 0.90 - settle * 0.16 });
      // Left bow arm holds steady with crisp recoil kick
      set('armL_sh', { rx: -kick * 0.1, ry: -0.57, rz: 1.54 + kick * 0.14 });
      set('armL_el', { rz: 0.08 });
      set('bowHolder', { rz: -1.48 - kick * 0.1 });
      // Right string hand snaps cleanly back behind ear/jaw (classic archery follow-through!)
      set('armR_sh', { rx: -0.45, ry: -0.35 - kick * 0.2, rz: -1.35 });
      set('armR_el', { rx: -1.65 + kick * 0.35 });
      set('legL_hip', { rx: -0.14, rz: 0.14 });
      set('legL_kn', { rx: 0.24 });
      set('legR_hip', { rx: 0.12, rz: -0.16 });
      set('legR_kn', { rx: 0.22 });
    },

    dodge(t, { set }) {
      // Crisp athletic combat roll (duration ~0.55s)
      const p = clamp(t / 0.55, 0, 1);
      const arc = Math.sin(p * Math.PI);
      const spin = smoothstep(0.06, 0.92, p) * Math.PI * 2;
      set('pelvis', { py: -0.34 * arc + 0.08 * Math.sin(p * Math.PI * 2), rx: spin, pz: Math.sin(p * Math.PI) * 0.12 });
      set('spine', { rx: 0.65 * arc });
      set('head', { rx: 0.45 * arc });
      set('legL_hip', { rx: -1.35 * arc });
      set('legL_kn', { rx: 1.95 * arc });
      set('legR_hip', { rx: -1.25 * arc });
      set('legR_kn', { rx: 1.85 * arc });
      set('armL_sh', { rx: -1.1 * arc, rz: 0.45 * arc });
      set('armL_el', { rx: -1.4 * arc });
      set('armR_sh', { rx: -1.2 * arc, rz: -0.45 * arc });
      set('armR_el', { rx: -1.5 * arc });
    },

    jump(t, { set }) {
      const air = smoothstep(0, 0.22, t);
      const sway = Math.sin(t * 5) * 0.05;
      set('pelvis', { py: 0.08 * air, rx: -0.06 });
      set('spine', { rx: 0.12 * air });
      set('head', { rx: -0.1 });
      // Dynamic athletic tuck in mid-air (like the vine-swing energy on the ref sheet!)
      set('legL_hip', { rx: -0.78 * air + sway, rz: 0.14 });
      set('legL_kn', { rx: 1.15 * air });
      set('legR_hip', { rx: 0.28 * air - sway, rz: -0.12 });
      set('legR_kn', { rx: 0.68 * air });
      set('armL_sh', { rx: -1.05 * air, rz: 0.35 });
      set('armL_el', { rx: -0.65 });
      set('armR_sh', { rx: -0.45 * air, rz: -0.42 });
      set('armR_el', { rx: -0.75 });
      set('frontFlap', { rx: -0.42 * air });
      set('backFlap', { rx: -0.35 * air });
    },

    hit(t, { set }) {
      const k = Math.exp(-t * 6.5);
      set('pelvis', { py: -0.05 * k, pz: -0.1 * k, rx: -0.22 * k });
      set('spine', { rx: -0.32 * k, ry: 0.24 * k });
      set('head', { rx: -0.28 * k, ry: -0.2 * k });
      set('armL_sh', { rx: -0.5 * k, rz: 0.55 * k });
      set('armR_sh', { rx: -0.4 * k, rz: -0.55 * k });
      set('legL_hip', { rx: -0.18 * k });
      set('legL_kn', { rx: 0.32 * k });
      set('legR_hip', { rx: 0.14 * k });
      set('legR_kn', { rx: 0.25 * k });
    },

    victory(t, { set }) {
      const cheer = Math.sin(t * 4.2);
      const lift = smoothstep(0, 0.45, t);
      set('pelvis', { py: Math.abs(cheer) * 0.04, ry: Math.sin(t * 1.5) * 0.12 });
      set('spine', { rx: -0.12 * lift, ry: -Math.sin(t * 1.5) * 0.08 });
      set('head', { rx: -0.16 * lift, ry: Math.sin(t * 2.1) * 0.1 });
      // Raises recurve bow triumphantly to the Kanairo sunrise sky!
      set('armL_sh', { rx: -2.65 * lift, rz: 0.32 + cheer * 0.08 });
      set('armL_el', { rx: -0.18 });
      set('bowHolder', { rz: 0.25 });
      // Right fist pumps in triumph!
      set('armR_sh', { rx: -2.15 * lift + cheer * 0.18, rz: -0.38 });
      set('armR_el', { rx: -0.85 + cheer * 0.25 });
      set('legL_hip', { rz: 0.12, rx: -0.06 });
      set('legL_kn', { rx: 0.12 });
      set('legR_hip', { rz: -0.12, rx: 0.06 });
      set('legR_kn', { rx: 0.10 });
    },

    defeat(t, { set, fireOnce }) {
      // Family-friendly dramatic kneel & slump (no gore!)
      const p1 = smoothstep(0, 0.55, t);
      const p2 = smoothstep(0.45, 1.15, t);
      fireOnce('dustPoof', p2 > 0.65, () => ev.emit('dustPoof', { position: root.position.clone() }));
      set('pelvis', { py: -0.42 * p1 - 0.24 * p2, rx: 0.28 * p1 + 0.45 * p2 });
      set('spine', { rx: 0.35 * p1 + 0.35 * p2 });
      set('head', { rx: 0.45 * p1 + 0.2 * p2 });
      set('legL_hip', { rx: -0.95 * p1, rz: 0.12 });
      set('legL_kn', { rx: 1.75 * p1 });
      set('legR_hip', { rx: -0.65 * p1 - 0.3 * p2, rz: -0.14 });
      set('legR_kn', { rx: 1.65 * p1 });
      set('armL_sh', { rx: -0.35 * p1 + 0.4 * p2, rz: 0.42 });
      set('armL_el', { rx: -0.55 });
      set('armR_sh', { rx: -0.45 * p1 + 0.35 * p2, rz: -0.4 });
      set('armR_el', { rx: -0.45 });
    },
  };

  const anim = createRigAnimator(states, 'idle');
  anim.register('pelvis', pelvis);
  anim.register('spine', spine);
  anim.register('neck', neck);
  anim.register('head', head);
  anim.register('armL_sh', armL.shoulder);
  anim.register('armL_el', armL.elbow);
  anim.register('armR_sh', armR.shoulder);
  anim.register('armR_el', armR.elbow);
  anim.register('bowHolder', bowHolder);
  anim.register('legL_hip', legL.hip);
  anim.register('legL_kn', legL.knee);
  anim.register('legL_ft', legL.foot);
  anim.register('legR_hip', legR.hip);
  anim.register('legR_kn', legR.knee);
  anim.register('legR_ft', legR.foot);
  anim.register('frontFlap', frontFlapPivot);
  anim.register('backFlap', backFlapPivot);

  function updateFacialExpression(state) {
    const isFocused = state === 'draw' || state === 'release' || smoothDraw > 0.15;
    const isHit = state === 'hit' || state === 'defeat';
    const isVictory = state === 'victory';

    // Eyebrows: focused furrow vs cheerful arch vs wince
    const targetBrowTilt = isFocused ? 0.22 : isHit ? -0.25 : isVictory ? -0.14 : 0.04;
    const targetBrowY = isVictory ? 0.048 : isFocused ? 0.037 : 0.042;
    browR.rotation.z = Math.PI / 2 - targetBrowTilt;
    browL.rotation.z = Math.PI / 2 + targetBrowTilt;
    browR.position.y = targetBrowY;
    browL.position.y = targetBrowY;

    // Smile teeth visibility (confident warm smile in idle/run/victory, focused jaw in draw/hit)
    const smileAmt = isVictory ? 1.25 : isFocused ? 0.18 : isHit ? 0.1 : 0.85;
    smileTeeth.scale.set(1, smileAmt, 1);
    smileTeeth.visible = smileAmt > 0.2;
    lowerLip.position.y = -0.006 - smileAmt * 0.004;
  }

  function setState(name, opts = {}) {
    if (name === 'release') releaseHideTimer = 0.22;
    if (name === 'hit') hitFlashTimer = 0.18;
    anim.setState(name, opts);
  }

  function setAim(yaw, pitch) {
    aimYaw = clamp(yaw || 0, -1.35, 1.35);
    aimPitch = clamp(pitch || 0, -0.85, 0.95);
  }

  function setDraw(v) {
    drawAmount = clamp(v || 0, 0, 1);
  }

  const _worldPos = new THREE.Vector3();
  const _worldQuat = new THREE.Quaternion();
  const _aimEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  function getArrowSpawn() {
    root.updateWorldMatrix(true, true);
    bowBuilt.arrowSpawnRef.getWorldPosition(_worldPos);
    root.getWorldQuaternion(_worldQuat);
    // Aim direction: local +Z rotated by aimYaw & aimPitch, transformed into world space
    _aimEuler.set(-aimPitch, aimYaw, 0, 'YXZ');
    const direction = new THREE.Vector3(0, 0, 1).applyEuler(_aimEuler).applyQuaternion(_worldQuat).normalize();
    return { position: _worldPos.clone(), direction };
  }

  const _ikDown = new THREE.Vector3(0, -1, 0);
  const _ikTarget = new THREE.Vector3();
  const _ikS = new THREE.Vector3();
  const _ikD = new THREE.Vector3();
  const _ikU = new THREE.Vector3();
  const _ikPole = new THREE.Vector3();
  const _ikBend = new THREE.Vector3();
  const _ikE = new THREE.Vector3();
  const _ikU1 = new THREE.Vector3();
  const _ikU2 = new THREE.Vector3();
  const _ikQ1 = new THREE.Quaternion();
  const _ikQ1Inv = new THREE.Quaternion();
  const _ikQ2 = new THREE.Quaternion();

  /**
   * Exact 2-bone analytical IK locking Zambawi's right drawing hand directly onto the live bowstring nock!
   * Pole vector keeps his right elbow raised high & back in an authentic heroic archery stance.
   */
  function applyBowstringIK() {
    root.updateWorldMatrix(true, true);
    bowBuilt.nockMarker.getWorldPosition(_ikTarget);
    spine.worldToLocal(_ikTarget);
    // Offset slightly toward cheek/back so curled fingers grip right over the nock
    _ikS.copy(armR.shoulder.position);
    _ikD.subVectors(_ikTarget, _ikS);

    const upperLen = 0.28;
    const foreLen = 0.295; // forearm (0.25) + palm/finger grip reach (0.045)
    const maxReach = upperLen + foreLen - 0.008;
    const minReach = Math.abs(upperLen - foreLen) + 0.04;
    const dist = clamp(_ikD.length(), minReach, maxReach);
    _ikU.copy(_ikD).normalize();

    // High-outward archery elbow pole in spine local space (-X right, +Y up, +Z chest-side so arm stays cleanly in front of torso!)
    _ikPole.set(-0.92, 0.48, 0.38).normalize();
    _ikBend.copy(_ikPole).addScaledVector(_ikU, -_ikPole.dot(_ikU));
    if (_ikBend.lengthSq() < 1e-5) _ikBend.set(-1, 0.2, 0);
    _ikBend.normalize();

    const cosA = clamp((upperLen * upperLen + dist * dist - foreLen * foreLen) / (2 * upperLen * dist), -1, 1);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

    // Elbow position in spine local space
    _ikE.copy(_ikS).addScaledVector(_ikU, upperLen * cosA).addScaledVector(_ikBend, upperLen * sinA);

    _ikU1.subVectors(_ikE, _ikS).normalize();
    _ikU2.subVectors(_ikTarget, _ikE).normalize();

    _ikQ1.setFromUnitVectors(_ikDown, _ikU1);
    armR.shoulder.quaternion.copy(_ikQ1);

    _ikQ1Inv.copy(_ikQ1).invert();
    _ikU2.applyQuaternion(_ikQ1Inv).normalize();
    _ikQ2.setFromUnitVectors(_ikDown, _ikU2);
    armR.elbow.quaternion.copy(_ikQ2);
  }

  function update(dt) {
    const cdt = Math.min(dt, 0.05);
    elapsed += cdt;

    const targetDraw = anim.state === 'draw' ? Math.max(drawAmount, 0.05) : drawAmount;
    smoothDraw = lerp(smoothDraw, targetDraw, clamp(cdt * 16, 0, 1));
    smoothYaw = lerp(smoothYaw, aimYaw, clamp(cdt * 14, 0, 1));
    smoothPitch = lerp(smoothPitch, aimPitch, clamp(cdt * 14, 0, 1));

    if (releaseHideTimer > 0) releaseHideTimer = Math.max(0, releaseHideTimer - cdt);

    const { state } = anim.update(cdt);

    // Apply upper-body aim tracking on top of animated pose (especially during draw / strafe / idle)
    const aimWeight = state === 'draw' || state === 'release' ? 1.0 : state === 'dodge' || state === 'defeat' || state === 'victory' ? 0.0 : 0.45;
    if (aimWeight > 0.01) {
      spine.rotation.y += smoothYaw * 0.55 * aimWeight;
      spine.rotation.x += -smoothPitch * 0.42 * aimWeight;
      head.rotation.y += smoothYaw * 0.35 * aimWeight;
      head.rotation.x += -smoothPitch * 0.35 * aimWeight;
      if (state === 'draw' || state === 'release') {
        armL.shoulder.rotation.x += -smoothPitch * 0.55;
      }
    }

    // Subtle quiver bounce secondary motion
    quiverPivot.rotation.x = 0.08 + Math.sin(elapsed * 4.5) * 0.02;

    // Update dynamic recurve bow limbs, string pull, and nocked arrow BEFORE solving right-hand nock IK!
    const showArrow = (state === 'draw' || smoothDraw > 0.04) && releaseHideTimer <= 0;
    bowBuilt.updateBowVisual(state === 'release' ? 0 : smoothDraw, showArrow);

    // Lock right drawing hand onto live pulled bowstring + arrow nock!
    if (state === 'draw' || (smoothDraw > 0.08 && state !== 'release' && state !== 'dodge' && state !== 'victory' && state !== 'defeat')) {
      applyBowstringIK();
    }

    // Update face expression
    updateFacialExpression(state);

    // Family-friendly golden hit flash
    if (hitFlashTimer > 0) {
      hitFlashTimer = Math.max(0, hitFlashTimer - cdt);
      const flash = hitFlashTimer / 0.18;
      skinMat.emissive.setHex(0xffb84d);
      skinMat.emissiveIntensity = flash * 0.65;
      torsoMat.emissive.setHex(0xffb84d);
      torsoMat.emissiveIntensity = flash * 0.65;
    } else if (skinMat.emissiveIntensity > 0) {
      skinMat.emissiveIntensity = 0;
      torsoMat.emissiveIntensity = 0;
    }
  }

  function dispose() {
    ev.clear();
    for (const g of ownedGeometries) g.dispose();
    for (const m of ownedMaterials) m.dispose();
    root.removeFromParent();
  }

  return {
    object3D: root,
    height: 1.82,
    bow: bowBuilt.bowGroup,
    quiver,
    setState,
    get state() {
      return anim.state;
    },
    setAim,
    setDraw,
    getArrowSpawn,
    update,
    on: ev.on,
    dispose,
  };
}
