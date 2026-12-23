// Battle of Eldoret — Authentic 1900 Zulu / East African Warrior Equipment Props
// - Spotted black-and-white cowhide Zulu Nguni Oval Shield (Isihlangu) for Zambawi's Impi
// - Short stabbing Iklwa Spear for Zambawi & Impi warriors
// - Spiral Kudu War Horn for Zambawi's tactical commands
// - Detachable Golden Jeweled Crown prop for King Kaunda's defeat on the Eastern River Bank

export function createCowhideShieldTexture(THREE, isAlly = true) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d');

  if (isAlly) {
    // Classic Shaka Zulu Nguni cowhide shield: rich cream-white hide with bold dark-brown/black organic cowhide patches & woven central lacing!
    g.fillStyle = '#efe5d0';
    g.fillRect(0, 0, 256, 512);
    g.fillStyle = '#241710';
    const patches = [
      [48, 95, 58, 72], [198, 165, 62, 84], [52, 310, 68, 86],
      [204, 385, 54, 70], [128, 52, 44, 34], [124, 448, 50, 38],
    ];
    for (const [x, y, rx, ry] of patches) {
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0.25, 0, Math.PI * 2);
      g.fill();
    }
    // Leopard-gold rim border tying Zambawi's warband together
    g.strokeStyle = '#d4942e';
    g.lineWidth = 14;
    g.strokeRect(7, 7, 242, 498);
  } else {
    // King Kaunda's Royal Army shield: dark oxhide + royal maroon trim & golden crown crest
    g.fillStyle = '#331414';
    g.fillRect(0, 0, 256, 512);
    g.fillStyle = '#7a1020';
    g.fillRect(18, 18, 220, 476);
    g.fillStyle = '#f2be42';
    g.beginPath();
    g.moveTo(74, 285); g.lineTo(66, 205); g.lineTo(104, 236);
    g.lineTo(128, 180); g.lineTo(152, 236); g.lineTo(190, 205);
    g.lineTo(182, 285); g.closePath();
    g.fill();
  }

  // Central woven rawhide lacing strips (signature Zulu isihlangu detail!)
  g.fillStyle = '#1d120b';
  g.fillRect(120, 48, 16, 416);
  g.fillStyle = isAlly ? '#d4942e' : '#f2be42';
  for (let y = 70; y < 440; y += 26) {
    g.fillRect(102, y, 52, 10);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createZuluShieldMesh(THREE, tex) {
  const g = new THREE.Group();
  // Oval stretched Nguni shield (tall, protective, unmistakable Shaka Zulu silhouette!)
  const frontGeo = new THREE.CircleGeometry(0.42, 20);
  frontGeo.scale(0.76, 1.48, 1);
  const frontMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, metalness: 0.05 });
  const front = new THREE.Mesh(frontGeo, frontMat);
  front.position.z = 0.025;
  front.castShadow = true;
  g.add(front);

  const backMat = new THREE.MeshStandardMaterial({ color: 0x4d301c, roughness: 0.9 });
  const back = new THREE.Mesh(frontGeo, backMat);
  back.rotation.y = Math.PI;
  back.position.z = -0.015;
  g.add(back);

  // Vertical wooden center spine stick (Mgobo) protruding top & bottom with fur tuft!
  const spine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 1.46, 6),
    new THREE.MeshStandardMaterial({ color: 0x3b2212, roughness: 0.88 })
  );
  spine.position.z = -0.025;
  g.add(spine);

  const tuft = new THREE.Mesh(
    new THREE.ConeGeometry(0.065, 0.20, 7),
    new THREE.MeshStandardMaterial({ color: 0xf4e8ce, roughness: 0.9 })
  );
  tuft.position.set(0, 0.74, -0.01);
  g.add(tuft);

  return g;
}

export function createIklwaSpearMesh(THREE) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.018, 1.25, 7),
    new THREE.MeshStandardMaterial({ color: 0x4f2f18, roughness: 0.82 })
  );
  g.add(shaft);
  // Broad leaf-shaped Zulu Iklwa iron blade
  const blade = new THREE.Mesh(
    new THREE.ConeGeometry(0.068, 0.42, 4),
    new THREE.MeshStandardMaterial({ color: 0xd9e0e6, roughness: 0.25, metalness: 0.88 })
  );
  blade.scale.set(1.0, 1.0, 0.35);
  blade.position.y = 0.80;
  blade.castShadow = true;
  g.add(blade);
  // Leather collar binding
  const wrap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.024, 0.10, 7),
    new THREE.MeshStandardMaterial({ color: 0x261409, roughness: 0.9 })
  );
  wrap.position.y = 0.59;
  g.add(wrap);
  return g;
}

export function createDroppedCrownMesh(THREE) {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({
    color: 0xf5c445,
    roughness: 0.22,
    metalness: 0.9,
    emissive: 0x5c3a04,
    emissiveIntensity: 0.35,
  });
  const gemMat = new THREE.MeshStandardMaterial({
    color: 0xe8f9ff,
    emissive: 0x8ad8ff,
    emissiveIntensity: 0.65,
    roughness: 0.1,
    metalness: 0.4,
  });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.29, 0.22, 16, 1, true), gold);
  band.position.y = 0.11;
  g.add(band);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.065, i === 0 ? 0.24 : 0.17, 5), gold);
    sp.position.set(Math.sin(a) * 0.32, 0.28, Math.cos(a) * 0.32);
    g.add(sp);
    const gm = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), gemMat);
    gm.position.set(Math.sin(a) * 0.34, 0.12, Math.cos(a) * 0.34);
    g.add(gm);
  }
  return g;
}
