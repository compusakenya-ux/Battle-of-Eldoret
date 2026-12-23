// Procedural stylized VFX textures (zero external network/file dependencies).
// Generates a 2x2 sprite atlas for soft GPU particles:
//   Tile 0 (0, 0): Soft Gaussian radial glow (sparks, embers, muzzle/gold core)
//   Tile 1 (1, 0): Stylized Pixar multi-lobe dust / smoke puff with soft volume shading
//   Tile 2 (0, 1): Crisp 4+8-point stylized star glint (bullseyes, goldBurst, glints)
//   Tile 3 (1, 1): Painterly wispy fire tongue / flame puff (fireBurst, explosions)

function createCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function drawSoftGlow(ctx, ox, oy, tile) {
  const cx = ox + tile * 0.5;
  const cy = oy + tile * 0.5;
  const r = tile * 0.48;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.42)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.10)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(ox, oy, tile, tile);
}

function drawStylizedPuff(ctx, ox, oy, tile) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, tile, tile);
  ctx.clip();

  const cx = ox + tile * 0.5;
  const cy = oy + tile * 0.5;
  const s = tile * 0.5;

  // Multi-lobe stylized cloud silhouette (Pixar / Lion King billowing puff)
  const lobes = [
    { x: 0.0, y: 0.02, r: 0.54, a: 0.85, lit: 1.0 },
    { x: -0.26, y: 0.08, r: 0.36, a: 0.78, lit: 0.94 },
    { x: 0.27, y: 0.06, r: 0.35, a: 0.78, lit: 0.96 },
    { x: -0.14, y: -0.22, r: 0.36, a: 0.82, lit: 1.0 },
    { x: 0.16, y: -0.20, r: 0.34, a: 0.82, lit: 1.0 },
    { x: 0.02, y: 0.24, r: 0.32, a: 0.70, lit: 0.82 },
    { x: -0.24, y: -0.10, r: 0.26, a: 0.65, lit: 0.95 },
    { x: 0.24, y: -0.12, r: 0.25, a: 0.65, lit: 0.97 },
  ];

  // Subtle underside volume shadow first, then top-lit creamy highlight lobes
  for (let i = 0; i < lobes.length; i++) {
    const l = lobes[i];
    const lx = cx + l.x * s;
    const ly = cy + l.y * s;
    const lr = l.r * s;
    const shade = Math.round(215 + 40 * l.lit);
    const g = ctx.createRadialGradient(lx - lr * 0.15, ly - lr * 0.22, lr * 0.05, lx, ly, lr);
    g.addColorStop(0.0, `rgba(${shade},${shade},${shade},${l.a})`);
    g.addColorStop(0.58, `rgba(${Math.round(shade * 0.92)},${Math.round(shade * 0.90)},${Math.round(shade * 0.88)},${l.a * 0.82})`);
    g.addColorStop(0.84, `rgba(${Math.round(shade * 0.82)},${Math.round(shade * 0.80)},${Math.round(shade * 0.78)},${l.a * 0.35})`);
    g.addColorStop(1.0, 'rgba(200,200,200,0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft outer radial feather mask so no hard tile edge ever appears
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(cx, cy, s * 0.2, cx, cy, s * 0.94);
  mask.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  mask.addColorStop(0.74, 'rgba(255,255,255,0.92)');
  mask.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = mask;
  ctx.fillRect(ox, oy, tile, tile);

  ctx.restore();
}

function drawStarGlint(ctx, ox, oy, tile) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, tile, tile);
  ctx.clip();

  const cx = ox + tile * 0.5;
  const cy = oy + tile * 0.5;
  const r = tile * 0.46;

  // Soft radiant halo
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.72);
  halo.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  halo.addColorStop(0.25, 'rgba(255,255,255,0.65)');
  halo.addColorStop(0.65, 'rgba(255,255,255,0.12)');
  halo.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(ox, oy, tile, tile);

  // Primary crisp 4-point diamond flare
  const drawSpike = (angle, len, wid, alpha) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(-len, 0, len, 0);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    grad.addColorStop(0.35, `rgba(255,255,255,${alpha * 0.65})`);
    grad.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
    grad.addColorStop(0.65, `rgba(255,255,255,${alpha * 0.65})`);
    grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -wid, len, 0);
    ctx.quadraticCurveTo(0, wid, -len, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawSpike(0, r * 0.96, r * 0.14, 1.0);
  drawSpike(Math.PI * 0.5, r * 0.96, r * 0.14, 1.0);
  // Secondary diagonal sparkles
  drawSpike(Math.PI * 0.25, r * 0.56, r * 0.08, 0.72);
  drawSpike(Math.PI * 0.75, r * 0.56, r * 0.08, 0.72);

  // Hot white core
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.24);
  core.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  core.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawFireWisp(ctx, ox, oy, tile) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, tile, tile);
  ctx.clip();

  const cx = ox + tile * 0.5;
  const cy = oy + tile * 0.54;
  const s = tile * 0.48;

  // Painterly flame blobs (bright heart + licking upper wisps)
  const wisps = [
    { x: 0.0, y: 0.12, rx: 0.58, ry: 0.64, a: 0.92 },
    { x: -0.18, y: -0.08, rx: 0.36, ry: 0.52, a: 0.75 },
    { x: 0.20, y: -0.10, rx: 0.34, ry: 0.50, a: 0.75 },
    { x: 0.02, y: -0.30, rx: 0.26, ry: 0.46, a: 0.78 },
    { x: -0.06, y: 0.20, rx: 0.42, ry: 0.38, a: 0.85 },
  ];

  for (let i = 0; i < wisps.length; i++) {
    const w = wisps[i];
    ctx.save();
    ctx.translate(cx + w.x * s, cy + w.y * s);
    ctx.scale(w.rx, w.ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
    g.addColorStop(0.0, `rgba(255,255,255,${w.a})`);
    g.addColorStop(0.45, `rgba(255,245,230,${w.a * 0.62})`);
    g.addColorStop(0.82, `rgba(255,220,190,${w.a * 0.16})`);
    g.addColorStop(1.0, 'rgba(255,200,160,0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Soft outer clamp mask
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(cx, oy + tile * 0.5, s * 0.15, cx, oy + tile * 0.5, s * 0.96);
  mask.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  mask.addColorStop(0.72, 'rgba(255,255,255,0.88)');
  mask.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = mask;
  ctx.fillRect(ox, oy, tile, tile);

  ctx.restore();
}

export function createParticleAtlas(THREE) {
  const size = 512;
  const tile = size / 2;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  // Canvas Y=0 is top; Three.js flipY=true puts Canvas top at V=1.
  // Shader maps tile 0=(0,0) top-left, 1=(1,0) top-right, 2=(0,1) bottom-left, 3=(1,1) bottom-right.
  drawSoftGlow(ctx, 0, 0, tile);
  drawStylizedPuff(ctx, tile, 0, tile);
  drawStarGlint(ctx, 0, tile, tile);
  drawFireWisp(ctx, tile, tile, tile);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}
