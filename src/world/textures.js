// Battle of Eldoret — Procedural PBR Canvas Textures for 1900 African Savannah Village
// 100% offline, crisp stylized Pixar/feature-animation quality materials.

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createWorldMaterials(THREE) {
  const disposables = [];
  const trackTex = (canvas, repeatX = 1, repeatY = 1, srgb = true) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    disposables.push(tex);
    return tex;
  };

  // 1. Mud-and-Wattle Hut Wall (warm Rift Valley ochre clay + hand-painted tribal diamond border)
  const mudCanvas = makeCanvas(512, 256);
  {
    const g = mudCanvas.getContext('2d');
    const rnd = seeded(19001);
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#c68952');
    grad.addColorStop(0.55, '#b6733f');
    grad.addColorStop(1, '#7c4824');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);
    // Hand-plastered earthen speckles
    for (let i = 0; i < 2400; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,222,175,0.08)' : 'rgba(65,30,12,0.11)';
      g.fillRect(rnd() * 512, rnd() * 256, 3 + rnd() * 8, 2 + rnd() * 4);
    }
    // Traditional chalk & terracotta geometric chevron band near top
    g.strokeStyle = '#efe0c2';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, 46); g.lineTo(512, 46);
    g.moveTo(0, 74); g.lineTo(512, 74);
    g.stroke();
    g.strokeStyle = '#6e1d14';
    g.lineWidth = 5;
    g.beginPath();
    for (let x = 0; x < 512; x += 32) {
      g.moveTo(x, 70); g.lineTo(x + 16, 50); g.lineTo(x + 32, 70);
    }
    g.stroke();
  }
  const mudTex = trackTex(mudCanvas, 2, 1);

  // 2. Woven Grass Thatch Roof
  const thatchCanvas = makeCanvas(512, 512);
  {
    const g = thatchCanvas.getContext('2d');
    const rnd = seeded(19002);
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#c89e4b');
    grad.addColorStop(0.5, '#a87d34');
    grad.addColorStop(1, '#7a5520');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);
    // Tiered bundled straw layers
    for (let row = 0; row < 512; row += 34) {
      g.fillStyle = 'rgba(42,24,8,0.28)';
      g.fillRect(0, row, 512, 4);
      for (let x = 0; x < 512; x += 3) {
        const shade = rnd();
        g.strokeStyle = shade > 0.65 ? '#dfba68' : shade > 0.3 ? '#9a6e28' : '#654215';
        g.lineWidth = 1.5 + rnd() * 1.5;
        g.beginPath();
        g.moveTo(x, row);
        g.lineTo(x + (rnd() - 0.5) * 4, row + 36);
        g.stroke();
      }
    }
  }
  const thatchTex = trackTex(thatchCanvas, 4, 2);

  // 3. Rough Acacia / Cedar Timber Bark (poles, palisades, barns, bridges)
  const woodCanvas = makeCanvas(256, 256);
  {
    const g = woodCanvas.getContext('2d');
    const rnd = seeded(19003);
    g.fillStyle = '#5a3922';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 360; i++) {
      g.fillStyle = rnd() > 0.5 ? '#6e472b' : '#3d2414';
      g.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 4, 18 + rnd() * 45);
    }
  }
  const woodTex = trackTex(woodCanvas, 2, 2);

  // 4. Savannah Ground Detail Texture (blended with vertex colors!)
  const groundCanvas = makeCanvas(512, 512);
  {
    const g = groundCanvas.getContext('2d');
    const rnd = seeded(19004);
    g.fillStyle = '#d4c39c';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6500; i++) {
      const r = rnd();
      g.fillStyle = r > 0.66 ? 'rgba(255,244,210,0.16)' : r > 0.33 ? 'rgba(130,85,42,0.14)' : 'rgba(95,112,48,0.14)';
      g.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 7, 2 + rnd() * 7);
    }
  }
  const groundTex = trackTex(groundCanvas, 28, 28);

  // 5. Royal Kaunda Banner (Maroon Velvet + Leopard Trim + Gold Crown Emblem)
  const bannerCanvas = makeCanvas(256, 512);
  {
    const g = bannerCanvas.getContext('2d');
    g.fillStyle = '#6c0e1d';
    g.fillRect(0, 0, 256, 512);
    // Leopard gold side trims
    g.fillStyle = '#e5a93e';
    g.fillRect(0, 0, 26, 512);
    g.fillRect(230, 0, 26, 512);
    g.fillStyle = '#24140a';
    for (let y = 16; y < 500; y += 28) {
      g.beginPath(); g.arc(13, y, 6, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(243, y + 10, 6, 0, Math.PI * 2); g.fill();
    }
    // Gold royal crown silhouette
    g.fillStyle = '#f6c445';
    g.beginPath();
    g.moveTo(64, 290); g.lineTo(54, 195); g.lineTo(98, 232);
    g.lineTo(128, 165); g.lineTo(158, 232); g.lineTo(202, 195);
    g.lineTo(192, 290); g.closePath();
    g.fill();
    g.fillRect(62, 296, 132, 22);
  }
  const bannerTex = trackTex(bannerCanvas, 1, 1);

  // 6. Zambawi Impi War Banner (Ochre + Leopard Spots + Crossed Spears)
  const zBannerCanvas = makeCanvas(256, 512);
  {
    const g = zBannerCanvas.getContext('2d');
    g.fillStyle = '#c8882c';
    g.fillRect(0, 0, 256, 512);
    const rnd = seeded(19006);
    for (let i = 0; i < 65; i++) {
      g.fillStyle = '#2a170b';
      g.beginPath();
      g.arc(24 + rnd() * 208, 24 + rnd() * 464, 5 + rnd() * 6, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = '#fff3d1';
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(56, 140); g.lineTo(200, 360);
    g.moveTo(200, 140); g.lineTo(56, 360);
    g.stroke();
  }
  const zBannerTex = trackTex(zBannerCanvas, 1, 1);

  const materials = {
    ground: new THREE.MeshStandardMaterial({
      map: groundTex,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
    }),
    mudWall: new THREE.MeshStandardMaterial({
      map: mudTex,
      roughness: 0.88,
      metalness: 0.02,
    }),
    royalWall: new THREE.MeshStandardMaterial({
      map: mudTex,
      color: 0xd4a472,
      roughness: 0.82,
      metalness: 0.05,
    }),
    thatch: new THREE.MeshStandardMaterial({
      map: thatchTex,
      roughness: 0.94,
      metalness: 0.0,
    }),
    wood: new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.88,
      metalness: 0.04,
    }),
    darkWood: new THREE.MeshStandardMaterial({
      map: woodTex,
      color: 0x452a18,
      roughness: 0.9,
      metalness: 0.04,
    }),
    doorDark: new THREE.MeshStandardMaterial({
      color: 0x160c07,
      roughness: 0.98,
    }),
    clayPot: new THREE.MeshStandardMaterial({
      color: 0x9b4827,
      roughness: 0.65,
      metalness: 0.08,
    }),
    hay: new THREE.MeshStandardMaterial({
      color: 0xd9b04c,
      roughness: 0.95,
    }),
    rock: new THREE.MeshStandardMaterial({
      color: 0x6b6052,
      roughness: 0.92,
      metalness: 0.05,
    }),
    acaciaLeaf: new THREE.MeshStandardMaterial({
      color: 0x4b6e28,
      roughness: 0.84,
      metalness: 0.02,
    }),
    cedarLeaf: new THREE.MeshStandardMaterial({
      color: 0x2c4f24,
      roughness: 0.86,
      metalness: 0.02,
    }),
    feverLeaf: new THREE.MeshStandardMaterial({
      color: 0x73882c,
      roughness: 0.82,
      metalness: 0.02,
    }),
    reed: new THREE.MeshStandardMaterial({
      color: 0x567a2a,
      roughness: 0.85,
      side: THREE.DoubleSide,
    }),
    grass: new THREE.MeshStandardMaterial({
      color: 0xc9a148,
      roughness: 0.9,
      side: THREE.DoubleSide,
    }),
    royalBanner: new THREE.MeshStandardMaterial({
      map: bannerTex,
      roughness: 0.72,
      side: THREE.DoubleSide,
    }),
    zambawiBanner: new THREE.MeshStandardMaterial({
      map: zBannerTex,
      roughness: 0.75,
      side: THREE.DoubleSide,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xf4c142,
      roughness: 0.28,
      metalness: 0.85,
      emissive: 0x3b2202,
      emissiveIntensity: 0.25,
    }),
    ember: new THREE.MeshStandardMaterial({
      color: 0xff6b1a,
      emissive: 0xff5500,
      emissiveIntensity: 2.2,
      roughness: 0.4,
    }),
    cattleBrown: new THREE.MeshStandardMaterial({ color: 0x6e361c, roughness: 0.78 }),
    cattleTan: new THREE.MeshStandardMaterial({ color: 0xb77d48, roughness: 0.78 }),
    cattleWhite: new THREE.MeshStandardMaterial({ color: 0xe7dfd0, roughness: 0.80 }),
    cattleDark: new THREE.MeshStandardMaterial({ color: 0x2b1d16, roughness: 0.80 }),
    horn: new THREE.MeshStandardMaterial({ color: 0xe6d7b8, roughness: 0.55 }),
  };

  Object.values(materials).forEach((m) => disposables.push(m));

  return {
    materials,
    dispose() {
      for (const d of disposables) d.dispose?.();
    },
  };
}
