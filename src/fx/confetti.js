// Dedicated pooled 3D fluttering InstancedMesh confetti system for victory celebration.
// Zero per-frame heap allocations; Kenyan & Kanairo festival palette; 1 draw call.

const MAX_CONFETTI = 600;

// Festive palette: Kenyan flag (gold, crimson, emerald, crisp white) + Nairobi jacaranda purple + sunset coral + matatu cyan
const PALETTE = [
  [1.00, 0.82, 0.14], // royal gold
  [0.95, 0.16, 0.16], // Kenyan crimson
  [0.10, 0.68, 0.28], // Kenyan emerald
  [1.00, 0.98, 0.94], // ivory white
  [0.64, 0.36, 0.95], // jacaranda purple
  [1.00, 0.48, 0.22], // sunrise coral
  [0.12, 0.88, 0.95], // nganya neon cyan
  [1.00, 0.32, 0.72], // festival magenta
];

function randRange(a, b) {
  return a + Math.random() * (b - a);
}

export function createConfettiSystem(THREE, scene, quality = 'high') {
  const geo = new THREE.PlaneGeometry(0.18, 0.34);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, MAX_CONFETTI);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.count = 0;
  mesh.visible = false;
  mesh.name = 'FX_Confetti';

  // Ensure instanceColor buffer exists upfront so setColorAt never lazily allocates during gameplay
  const initCol = new THREE.Color(1, 1, 1);
  for (let i = 0; i < MAX_CONFETTI; i++) {
    mesh.setColorAt(i, initCol);
  }
  mesh.instanceColor.needsUpdate = true;

  scene.add(mesh);

  let active = 0;
  let countScale = quality === 'low' ? 0.45 : quality === 'medium' ? 0.72 : 1.0;

  // Flat typed arrays — zero GC
  const px = new Float32Array(MAX_CONFETTI);
  const py = new Float32Array(MAX_CONFETTI);
  const pz = new Float32Array(MAX_CONFETTI);
  const vx = new Float32Array(MAX_CONFETTI);
  const vy = new Float32Array(MAX_CONFETTI);
  const vz = new Float32Array(MAX_CONFETTI);

  const rx = new Float32Array(MAX_CONFETTI);
  const ry = new Float32Array(MAX_CONFETTI);
  const rz = new Float32Array(MAX_CONFETTI);
  const vrx = new Float32Array(MAX_CONFETTI);
  const vry = new Float32Array(MAX_CONFETTI);
  const vrz = new Float32Array(MAX_CONFETTI);

  const age = new Float32Array(MAX_CONFETTI);
  const life = new Float32Array(MAX_CONFETTI);
  const scaleArr = new Float32Array(MAX_CONFETTI);
  const flutterPhase = new Float32Array(MAX_CONFETTI);
  const cr = new Float32Array(MAX_CONFETTI);
  const cg = new Float32Array(MAX_CONFETTI);
  const cb = new Float32Array(MAX_CONFETTI);

  // Reusable scratch objects (zero per-frame allocations)
  const _pos = new THREE.Vector3();
  const _euler = new THREE.Euler();
  const _quat = new THREE.Quaternion();
  const _scl = new THREE.Vector3();
  const _mat4 = new THREE.Matrix4();
  const _col = new THREE.Color();

  function swapRemove(i) {
    const last = active - 1;
    if (i !== last) {
      px[i] = px[last]; py[i] = py[last]; pz[i] = pz[last];
      vx[i] = vx[last]; vy[i] = vy[last]; vz[i] = vz[last];
      rx[i] = rx[last]; ry[i] = ry[last]; rz[i] = rz[last];
      vrx[i] = vrx[last]; vry[i] = vry[last]; vrz[i] = vrz[last];
      age[i] = age[last]; life[i] = life[last];
      scaleArr[i] = scaleArr[last]; flutterPhase[i] = flutterPhase[last];
      cr[i] = cr[last]; cg[i] = cg[last]; cb[i] = cb[last];
    }
    active = last;
  }

  function spawn(pos, opts = {}) {
    const ox = pos ? (pos.x !== undefined ? pos.x : pos[0] || 0) : 0;
    const oy = pos ? (pos.y !== undefined ? pos.y : pos[1] || 3) : 3;
    const oz = pos ? (pos.z !== undefined ? pos.z : pos[2] || 0) : 0;

    const baseCount = opts.count != null ? opts.count : 120;
    const count = Math.max(8, Math.round(baseCount * countScale));
    const spread = opts.spread != null ? opts.spread : 9.0;
    const upward = opts.upward != null ? opts.upward : 11.5;
    const scale = opts.scale || 1.0;

    for (let k = 0; k < count; k++) {
      let i = active;
      if (i >= MAX_CONFETTI) {
        i = (Math.random() * MAX_CONFETTI) | 0;
      } else {
        active = i + 1;
      }

      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * spread;

      px[i] = ox + Math.cos(ang) * rad * 0.45;
      py[i] = oy + randRange(-0.4, 1.8) * scale;
      pz[i] = oz + Math.sin(ang) * rad * 0.45;

      const outSpd = randRange(1.2, spread * 0.72);
      vx[i] = Math.cos(ang) * outSpd;
      vy[i] = randRange(upward * 0.45, upward * 1.15);
      vz[i] = Math.sin(ang) * outSpd;

      rx[i] = randRange(0, 6.28);
      ry[i] = randRange(0, 6.28);
      rz[i] = randRange(0, 6.28);
      vrx[i] = randRange(-8.0, 8.0);
      vry[i] = randRange(-7.0, 7.0);
      vrz[i] = randRange(-8.0, 8.0);

      age[i] = 0;
      life[i] = randRange(3.2, 5.8);
      scaleArr[i] = randRange(0.7, 1.35) * scale;
      flutterPhase[i] = randRange(0, 6.28);

      const pCol = PALETTE[(Math.random() * PALETTE.length) | 0];
      cr[i] = pCol[0];
      cg[i] = pCol[1];
      cb[i] = pCol[2];
    }
  }

  function update(dt, elapsed) {
    let i = 0;
    while (i < active) {
      const a = age[i] + dt;
      const l = life[i];
      if (a >= l) {
        swapRemove(i);
        continue;
      }
      age[i] = a;

      // Air drag + gentle terminal velocity + sideways paper flutter
      const drag = Math.max(0, 1.0 - 1.65 * dt);
      vx[i] = vx[i] * drag + Math.sin(elapsed * 4.2 + flutterPhase[i]) * 2.2 * dt;
      vz[i] = vz[i] * drag + Math.cos(elapsed * 3.7 + flutterPhase[i] * 1.3) * 2.2 * dt;
      vy[i] = Math.max(-2.6, (vy[i] - 9.8 * dt) * (1.0 - 0.85 * dt));

      px[i] += vx[i] * dt;
      py[i] += vy[i] * dt;
      pz[i] += vz[i] * dt;

      // Settle gracefully on deck surface y = 0.03
      if (py[i] < 0.03) {
        py[i] = 0.03;
        vx[i] *= 0.85;
        vz[i] *= 0.85;
        vy[i] = 0;
        vrx[i] *= 0.85;
        vry[i] *= 0.85;
        vrz[i] *= 0.85;
      } else {
        rx[i] += vrx[i] * dt;
        ry[i] += vry[i] * dt;
        rz[i] += vrz[i] * dt;
      }

      const t = a / l;
      const fadeScale = t > 0.82 ? Math.max(0, 1.0 - (t - 0.82) / 0.18) : 1.0;
      const s = scaleArr[i] * fadeScale;

      _pos.set(px[i], py[i], pz[i]);
      _euler.set(rx[i], ry[i], rz[i]);
      _quat.setFromEuler(_euler);
      _scl.set(s, s, s);
      _mat4.compose(_pos, _quat, _scl);
      mesh.setMatrixAt(i, _mat4);

      _col.setRGB(cr[i], cg[i], cb[i]);
      mesh.setColorAt(i, _col);

      i++;
    }

    mesh.count = active;
    mesh.visible = active > 0;
    if (active > 0) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }

  function clear() {
    active = 0;
    mesh.count = 0;
    mesh.visible = false;
  }

  return {
    spawn,
    update,
    clear,
    setQuality(q) {
      countScale = q === 'low' ? 0.45 : q === 'medium' ? 0.72 : 1.0;
    },
    get activeCount() {
      return active;
    },
    dispose() {
      scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    },
  };
}
