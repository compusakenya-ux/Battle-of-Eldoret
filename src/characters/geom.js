// Stylized 3D Sculpting & Organic Geometry Helpers for Battle of Kanairo
// Builds smooth anatomical silhouettes (no boxy primitives, normal-smoothed BufferGeometry).

/**
 * Creates a sculpted lofted organic mesh along Y from an array of cross-section rings.
 * Each section: { y, rx, rz, zOff=0, xOff=0, frontBulge=0, backBulge=0, chestPinch=0 }
 * UV layout: u=0.25 -> +Z (front), u=0.75 -> -Z (back), u=0/1 -> -X (seam hidden on right flank).
 * Both front and back read left-to-right!
 */
export function createSculptedLoft(THREE, sections, radialSegs = 28, { capBottom = true, capTop = true, uvScaleU = 1, uvScaleV = 1 } = {}) {
  const rings = sections.length;
  const cols = radialSegs + 1;
  const positions = [];
  const uvs = [];
  const indices = [];

  // Compute physical Y-normalized v so textures (like "LM" or leopard spots) never squash vertically!
  const yMin = sections[0].y;
  const ySpan = Math.max(0.0001, sections[rings - 1].y - yMin);

  for (let i = 0; i < rings; i++) {
    const s = sections[i];
    const v = ((s.y - yMin) / ySpan) * uvScaleV;
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = (u - 0.25) * Math.PI * 2;
      const sn = Math.sin(theta);
      const cs = Math.cos(theta);

      let rx = s.rx;
      let rz = s.rz;

      // Sculpted pectoral / chest / rib / spine shaping
      let extraZ = 0;
      if (s.frontBulge && cs > 0) {
        const pecShape = s.chestPinch
          ? Math.pow(cs, 1.3) * (1 - s.chestPinch * Math.exp(-Math.pow(sn * 3.5, 2)))
          : Math.pow(cs, 1.6);
        extraZ += s.frontBulge * pecShape;
      }
      if (s.backBulge && cs < 0) {
        const backShape = s.spineGroove
          ? Math.pow(-cs, 1.3) * (1 - s.spineGroove * Math.exp(-Math.pow(sn * 4.2, 2)))
          : Math.pow(-cs, 1.5);
        extraZ -= s.backBulge * backShape;
      }
      if (s.sidePinch) {
        rx *= 1 - s.sidePinch * Math.pow(Math.abs(sn), 2);
      }

      const x = (s.xOff || 0) + sn * rx;
      const z = (s.zOff || 0) + cs * rz + extraZ;
      positions.push(x, s.y, z);
      uvs.push(u * uvScaleU, v);
    }
  }

  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  if (capBottom) {
    const s0 = sections[0];
    const centerIdx = positions.length / 3;
    positions.push(s0.xOff || 0, s0.y, s0.zOff || 0);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegs; j++) {
      indices.push(centerIdx, j + 1, j);
    }
  }
  if (capTop) {
    const sN = sections[rings - 1];
    const centerIdx = positions.length / 3;
    positions.push(sN.xOff || 0, sN.y, sN.zOff || 0);
    uvs.push(0.5, 1);
    const base = (rings - 1) * cols;
    for (let j = 0; j < radialSegs; j++) {
      indices.push(centerIdx, base + j, base + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a sculpted stylized limb along -Y (pivot at top joint y=0, extends to y=-length)
 * with smooth rounded hemispherical top & bottom caps so joints NEVER show dark hard creases!
 */
export function createLimbGeo(THREE, length, profile, radialSegs = 16) {
  // profile: array of [t (0..1 down), rx, rz, zOff?]
  const sections = [];
  const bot = profile[profile.length - 1];
  const top = profile[0];
  const botR = (bot[1] + bot[2]) * 0.5;
  const topR = (top[1] + top[2]) * 0.5;

  // Smooth rounded hemispherical cap below bottom joint (overlaps into next limb cleanly!)
  sections.push({ y: -length - botR * 0.72, rx: bot[1] * 0.12, rz: bot[2] * 0.12, zOff: bot[3] || 0 });
  sections.push({ y: -length - botR * 0.52, rx: bot[1] * 0.65, rz: bot[2] * 0.65, zOff: bot[3] || 0 });
  sections.push({ y: -length - botR * 0.22, rx: bot[1] * 0.94, rz: bot[2] * 0.94, zOff: bot[3] || 0 });

  for (let i = profile.length - 1; i >= 0; i--) {
    const [t, rx, rz, zOff = 0] = profile[i];
    sections.push({ y: -t * length, rx, rz, zOff });
  }

  // Smooth rounded hemispherical cap above top joint
  sections.push({ y: topR * 0.22, rx: top[1] * 0.94, rz: top[2] * 0.94, zOff: top[3] || 0 });
  sections.push({ y: topR * 0.52, rx: top[1] * 0.65, rz: top[2] * 0.65, zOff: top[3] || 0 });
  sections.push({ y: topR * 0.72, rx: top[1] * 0.12, rz: top[2] * 0.12, zOff: top[3] || 0 });

  return createSculptedLoft(THREE, sections, radialSegs, { capBottom: true, capTop: true });
}

/**
 * Builds a smooth stylized character head geometry via sculpted sphere deformation.
 * style: 'hero' | 'king' | 'soldier'
 */
export function createSculptedHeadGeo(THREE, style = 'hero', segs = 28) {
  const geo = new THREE.SphereGeometry(1, segs, Math.round(segs * 0.85));
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const x = v.x, y = v.y, z = v.z;

    if (style === 'hero') {
      // Lean, handsome, heroic stylized oval head (Pixar proportions)
      let nx = x * 0.84;
      let ny = y * 1.08;
      let nz = z * 0.94;
      // Taper jaw slightly at bottom
      if (y < -0.1) {
        const jawT = Math.min(1, (-y - 0.1) / 0.9);
        nx *= 1 - jawT * 0.24;
        if (z > 0) nz += jawT * 0.08 * (1 - Math.abs(x)); // defined chin
      }
      // Slight cheekbone prominence
      if (y > -0.25 && y < 0.2 && z > 0.2) {
        const ck = Math.exp(-Math.pow((Math.abs(x) - 0.55) * 3.2, 2)) * Math.exp(-Math.pow((y + 0.02) * 4, 2));
        nx += Math.sign(x) * ck * 0.07;
        nz += ck * 0.06;
      }
      // Subtle eye socket depression so eyeballs sit naturally inside
      if (y > -0.05 && y < 0.35 && z > 0.4) {
        const eyeDist = Math.hypot((Math.abs(x) - 0.32) * 2.8, (y - 0.14) * 3.8);
        const dip = Math.exp(-eyeDist * eyeDist) * 0.085;
        nz -= dip;
      }
      // Forehead slight vertical plane
      if (y > 0.25 && z > 0.4) {
        nz += Math.exp(-Math.pow((y - 0.34) * 5, 2)) * 0.035;
      }
      pos.setXYZ(i, nx, ny, nz);
    } else if (style === 'king') {
      // Heavy-set, round, jowly, imposing Pixar villain head (matches king_kaunda_villain_sheet.jpg!)
      let nx = x * 1.04;
      let ny = y * 1.06;
      let nz = z * 0.98;
      // Heavy jowls / wide lower cheeks
      if (y < 0.05) {
        const jowl = Math.sin(Math.min(1, (0.05 - y) / 0.85) * Math.PI);
        nx *= 1 + jowl * 0.16;
        if (z > 0) nz += jowl * 0.11 * (0.4 + 0.6 * Math.abs(x));
      }
      // Slightly narrower dome under crown
      if (y > 0.32) {
        const dome = (y - 0.32) / 0.68;
        nx *= 1 - dome * 0.12;
      }
      // Pronounced angry brow shelf
      if (y > 0.12 && y < 0.42 && z > 0.3) {
        const brow = Math.exp(-Math.pow((y - 0.26) * 7, 2)) * Math.max(0, z);
        nz += brow * 0.11;
      }
      // Eye sockets recessed under brow
      if (y > -0.05 && y < 0.25 && z > 0.4) {
        const eyeDist = Math.hypot((Math.abs(x) - 0.34) * 2.6, (y - 0.1) * 4.2);
        nz -= Math.exp(-eyeDist * eyeDist) * 0.11;
      }
      // Chin/double-chin fullness
      if (y < -0.55 && z > 0) {
        ny -= 0.06 * Math.max(0, z);
      }
      pos.setXYZ(i, nx, ny, nz);
    } else {
      // Soldier stylized warrior head
      let nx = x * 0.86;
      let ny = y * 1.04;
      let nz = z * 0.92;
      if (y < -0.15) nx *= 1 - Math.min(1, (-y - 0.15) / 0.85) * 0.18;
      pos.setXYZ(i, nx, ny, nz);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a sculpted stylized hand with palm, curled fingers, and thumb.
 * side: -1 (right hand) or +1 (left hand).
 */
export function createHandGroup(THREE, skinMat, side = 1, { scale = 1, rings = false, goldMat = null, diamondMat = null } = {}) {
  const g = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.048 * scale, 12, 10), skinMat);
  palm.scale.set(0.85, 1.05, 0.58);
  palm.position.set(0, -0.045 * scale, 0);
  palm.castShadow = true;
  g.add(palm);

  // 4 curled fingers
  const fGeo = new THREE.CapsuleGeometry(0.011 * scale, 0.036 * scale, 4, 8);
  for (let i = 0; i < 4; i++) {
    const fx = (i - 1.5) * 0.02 * scale;
    const f = new THREE.Mesh(fGeo, skinMat);
    f.position.set(fx, -0.095 * scale, 0.014 * scale);
    f.rotation.x = 0.45;
    f.castShadow = true;
    g.add(f);

    if (rings && goldMat && (i === 0 || i === 1 || i === 2)) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.014 * scale, 0.0045 * scale, 6, 12), goldMat);
      ring.position.set(fx, -0.088 * scale, 0.017 * scale);
      ring.rotation.x = Math.PI / 2 + 0.45;
      g.add(ring);
      if (diamondMat) {
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.009 * scale, 0), diamondMat);
        gem.position.set(fx, -0.088 * scale, 0.03 * scale);
        g.add(gem);
      }
    }
  }

  // Thumb
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.013 * scale, 0.03 * scale, 4, 8), skinMat);
  thumb.position.set(-side * 0.042 * scale, -0.055 * scale, 0.025 * scale);
  thumb.rotation.set(0.35, 0, side * 0.55);
  thumb.castShadow = true;
  g.add(thumb);

  return g;
}

/**
 * Builds an expressive Pixar-style eye unit (eyeball + warm iris + pupil + specular catchlight + sculpted upper/lower eyelids!).
 */
export function createEyeUnit(THREE, lib, radius = 0.024, skinMat = null, { upperLidAngle = 0.28, lowerLidAngle = 0.18 } = {}) {
  const g = new THREE.Group();
  const sclera = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 12), lib.materials.sclera);
  g.add(sclera);

  const iris = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.66, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    lib.materials.iris
  );
  iris.rotation.x = Math.PI / 2;
  iris.position.z = radius * 0.44;
  g.add(iris);

  const pupil = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.34, 10, 8), lib.materials.pupil);
  pupil.position.z = radius * 0.84;
  pupil.scale.set(1, 1, 0.45);
  g.add(pupil);

  // Pixar specular catchlight dot
  const catchlight = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.14, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  catchlight.position.set(radius * 0.22, radius * 0.22, radius * 0.96);
  g.add(catchlight);

  // Sculpted Pixar upper & lower eyelids framing the eye so it never looks bug-eyed!
  let upperLid = null;
  let lowerLid = null;
  if (skinMat) {
    upperLid = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.09, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      skinMat
    );
    upperLid.rotation.x = -Math.PI * 0.16 + upperLidAngle;
    g.add(upperLid);

    // Subtle dark upper eyelash rim
    const lash = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.07, radius * 0.08, 6, 14, Math.PI),
      lib.materials.hair
    );
    lash.rotation.x = Math.PI * 0.42 + upperLidAngle * 0.6;
    g.add(lash);

    lowerLid = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.07, 14, 8, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45),
      skinMat
    );
    lowerLid.rotation.x = -lowerLidAngle;
    g.add(lowerLid);
  }

  return { group: g, sclera, iris, pupil, catchlight, upperLid, lowerLid };
}

/**
 * Creates a stylized leather sandal foot assembly (foot + toes + sandal sole + straps + ankle cuff).
 */
export function createSandalFoot(THREE, skinMat, leatherMat, { scale = 1 } = {}) {
  const g = new THREE.Group();

  // Sole
  const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.046 * scale, 0.13 * scale, 6, 12), leatherMat);
  sole.rotation.x = Math.PI / 2;
  sole.scale.set(1.05, 1.0, 0.28);
  sole.position.set(0, 0.015 * scale, 0.045 * scale);
  sole.castShadow = true;
  g.add(sole);

  // Sculpted foot arch
  const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.038 * scale, 0.1 * scale, 6, 12), skinMat);
  foot.rotation.x = Math.PI / 2;
  foot.scale.set(1.0, 1.0, 0.65);
  foot.position.set(0, 0.04 * scale, 0.045 * scale);
  foot.castShadow = true;
  g.add(foot);

  // Forefoot leather strap
  const strap1 = new THREE.Mesh(new THREE.TorusGeometry(0.043 * scale, 0.008 * scale, 6, 14, Math.PI * 1.15), leatherMat);
  strap1.position.set(0, 0.036 * scale, 0.075 * scale);
  strap1.rotation.z = -0.08;
  g.add(strap1);

  // Midfoot strap
  const strap2 = new THREE.Mesh(new THREE.TorusGeometry(0.045 * scale, 0.008 * scale, 6, 14, Math.PI * 1.15), leatherMat);
  strap2.position.set(0, 0.046 * scale, 0.025 * scale);
  g.add(strap2);

  // Ankle collar strap
  const ankleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.046 * scale, 0.01 * scale, 6, 14), leatherMat);
  ankleStrap.rotation.x = Math.PI / 2;
  ankleStrap.position.set(0, 0.105 * scale, -0.004 * scale);
  g.add(ankleStrap);

  // Center T-strap connecting ankle to forefoot
  const tStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.007 * scale, 0.008 * scale, 0.095 * scale, 6), leatherMat);
  tStrap.position.set(0, 0.072 * scale, 0.042 * scale);
  tStrap.rotation.x = 0.65;
  g.add(tStrap);

  return g;
}

/**
 * Builds a draped heavy gold chain necklace using TubeGeometry along a natural catenary curve.
 */
export function createGoldChainMesh(THREE, radiusX, dropY, zFront, tubeRadius, goldMat, { beads = 28 } = {}) {
  const pts = [];
  const segs = 24;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const angle = -Math.PI * 0.42 + t * Math.PI * 0.84;
    const x = Math.sin(angle) * radiusX;
    const cosA = Math.cos(angle);
    const y = -Math.pow(cosA, 1.35) * dropY;
    const z = zFront * (0.25 + 0.75 * cosA);
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.Group();
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, tubeRadius, 8, false), goldMat);
  tube.castShadow = true;
  g.add(tube);

  // Chunky Cuban-link ridge beads along the chain for glinting highlights
  if (beads > 0) {
    const linkGeo = new THREE.TorusGeometry(tubeRadius * 1.15, tubeRadius * 0.45, 5, 8);
    for (let i = 1; i < beads; i++) {
      const u = i / beads;
      const p = curve.getPoint(u);
      const tan = curve.getTangent(u);
      const m = new THREE.Mesh(linkGeo, goldMat);
      m.position.copy(p);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
      if (i % 2 === 0) m.rotateZ(Math.PI * 0.4);
      g.add(m);
    }
  }
  return g;
}

/**
 * Builds an organic curved arrow (shaft + broadhead + 3 feathered fletchings).
 */
export function createArrowMesh(THREE, lib, length = 0.78) {
  const g = new THREE.Group();
  // Shaft along +Z (nock at z=0, arrowhead at z=length)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.0065, length, 8), lib.materials.wood);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = length * 0.5;
  g.add(shaft);

  // Steel/bronze broadhead tip
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.075, 4), lib.materials.silver);
  head.rotation.x = Math.PI / 2;
  head.scale.set(1.25, 1.0, 0.42);
  head.position.z = length + 0.025;
  g.add(head);

  // Nock notch
  const nock = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.007, 0.022, 6), lib.materials.darkLeather);
  nock.rotation.x = Math.PI / 2;
  nock.position.z = 0.01;
  g.add(nock);

  // 3 fletching feathers around the back
  const fGeo = new THREE.PlaneGeometry(0.036, 0.13);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const f = new THREE.Mesh(fGeo, lib.materials.feather);
    f.rotation.x = Math.PI / 2;
    f.rotation.z = a;
    f.position.set(Math.sin(a) * 0.016, Math.cos(a) * 0.016, 0.085);
    g.add(f);
  }
  return g;
}
