// Procedural PBR Canvas Textures & Cached Material Library for Battle of Kanairo Characters
// Zero external image dependencies at runtime; high-craft stylized Pixar/feature-animation look.

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTex(THREE, canvas, { srgb = true, repeat = [1, 1], wrap = true, anisotropy = 4 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb && 'colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createLeopardTextures(THREE, size = 512) {
  const rand = mulberry32(42071);
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const b = makeCanvas(size, size);
  const bg = b.getContext('2d');

  // Rich tawny-gold base with subtle warm variation
  const grad = g.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#e3b366');
  grad.addColorStop(0.5, '#d89f4e');
  grad.addColorStop(1, '#e0ac5d');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);

  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, size, size);

  // Soft fur hair-strokes underneath
  for (let i = 0; i < 2600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 6 + rand() * 12;
    const a = -0.18 + rand() * 0.36;
    g.strokeStyle = rand() > 0.5 ? 'rgba(255,232,175,0.14)' : 'rgba(130,78,24,0.14)';
    g.lineWidth = 1 + rand() * 1.1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.sin(a) * len, y + Math.cos(a) * len);
    g.stroke();

    bg.strokeStyle = rand() > 0.5 ? 'rgba(215,215,215,0.18)' : 'rgba(55,55,55,0.18)';
    bg.lineWidth = 1;
    bg.beginPath();
    bg.moveTo(x, y);
    bg.lineTo(x + Math.sin(a) * len, y + Math.cos(a) * len);
    bg.stroke();
  }

  // Tileable rosette helper (draws across wrap boundaries)
  const drawWrapped = (fn, x, y) => {
    for (let dx = -size; dx <= size; dx += size) {
      for (let dy = -size; dy <= size; dy += size) {
        if (x + dx > -50 && x + dx < size + 50 && y + dy > -50 && y + dy < size + 50) {
          fn(x + dx, y + dy);
        }
      }
    }
  };

  // Place well-spaced bold stylized leopard rosettes (dense 9x9 grid for crisp unstretched look)
  const cols = 9;
  const rows = 9;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const cx = (col + 0.22 + rand() * 0.56) * cellW;
      const cy = (r + 0.22 + rand() * 0.56) * cellH;
      const rad = (size / 34) * (0.8 + rand() * 0.42);
      const rot = rand() * Math.PI * 2;
      const isSolidSpot = rand() < 0.22;
      const petals = 3 + Math.floor(rand() * 2);
      const petalAngles = [];
      for (let p = 0; p < petals; p++) {
        petalAngles.push({
          a0: rot + (p / petals) * Math.PI * 2 + (rand() - 0.5) * 0.25,
          span: 0.65 + rand() * 0.55,
          thick: rad * (0.38 + rand() * 0.2),
          rOff: rad * (0.72 + rand() * 0.16),
        });
      }

      drawWrapped((px, py) => {
        if (isSolidSpot) {
          g.save();
          g.translate(px, py);
          g.rotate(rot);
          g.fillStyle = '#22130a';
          g.beginPath();
          g.ellipse(0, 0, rad * 0.56, rad * 0.42, 0, 0, Math.PI * 2);
          g.fill();
          g.restore();
          return;
        }
        // Rich cinnamon center of rosette
        g.save();
        g.translate(px, py);
        g.rotate(rot);
        g.fillStyle = '#a46022';
        g.beginPath();
        g.ellipse(0, 0, rad * 0.72, rad * 0.62, 0, 0, Math.PI * 2);
        g.fill();

        // Dark charcoal-espresso broken crescent blobs around center
        for (const pt of petalAngles) {
          g.strokeStyle = '#1f1108';
          g.lineWidth = pt.thick;
          g.lineCap = 'round';
          g.beginPath();
          g.arc(0, 0, pt.rOff, pt.a0, pt.a0 + pt.span);
          g.stroke();

          bg.save();
          bg.translate(px, py);
          bg.rotate(rot);
          bg.strokeStyle = 'rgba(180,180,180,0.45)';
          bg.lineWidth = pt.thick;
          bg.lineCap = 'round';
          bg.beginPath();
          bg.arc(0, 0, pt.rOff, pt.a0, pt.a0 + pt.span);
          bg.stroke();
          bg.restore();
        }
        g.restore();
      }, cx, cy);
    }
  }

  // Secondary tiny filler spots between rosettes
  for (let i = 0; i < 42; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rad = 3.5 + rand() * 5.0;
    const rot = rand() * Math.PI * 2;
    drawWrapped((px, py) => {
      g.save();
      g.translate(px, py);
      g.rotate(rot);
      g.fillStyle = '#26140a';
      g.beginPath();
      g.ellipse(0, 0, rad, rad * 0.72, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }, cx, cy);
  }

  // Subtle fur sheen highlight strokes over rosettes so print feels integrated into fur
  for (let i = 0; i < 900; i++) {
    const x = rand() * size;
    const y = rand() * size;
    g.strokeStyle = 'rgba(255,228,176,0.11)';
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (rand() - 0.5) * 3, y + 7 + rand() * 6);
    g.stroke();
  }

  return {
    map: toTex(THREE, c, { srgb: true, repeat: [1, 1] }),
    bumpMap: toTex(THREE, b, { srgb: false, repeat: [1, 1] }),
  };
}

function createZambawiTorsoTexture(THREE, size = 1024) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const b = makeCanvas(size, size);
  const bg = b.getContext('2d');

  // Rich warm dark-brown hero skin tone
  const baseGrad = g.createLinearGradient(0, 0, 0, size);
  baseGrad.addColorStop(0.0, '#6a3820'); // neck/upper traps
  baseGrad.addColorStop(0.35, '#733d23'); // chest/upper back
  baseGrad.addColorStop(0.75, '#62311b'); // abs/waist
  baseGrad.addColorStop(1.0, '#542815'); // pelvis
  g.fillStyle = baseGrad;
  g.fillRect(0, 0, size, size);

  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, size, size);

  // Subtle sculpted anatomy shading painted into diffuse + bump:
  // Remember UV mapping: u=0.25 is FRONT (+Z), u=0.75 is BACK (-Z). v=1 (top) -> y=0, v=0 (bottom) -> y=size.
  const softBlob = (ctx, x, y, rx, ry, color, alpha) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const rg = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1);
    rg.addColorStop(0, color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // FRONT CHEST (u = 0.25 -> x = 256)
  const fx = size * 0.25;
  // Pectoral warm highlights
  softBlob(g, fx - 54, size * 0.27, 68, 52, '#915030', 0.55);
  softBlob(g, fx + 54, size * 0.27, 68, 52, '#915030', 0.55);
  // Pectoral underside contour shadow
  softBlob(g, fx - 52, size * 0.34, 64, 18, '#3a180c', 0.48);
  softBlob(g, fx + 52, size * 0.34, 64, 18, '#3a180c', 0.48);
  // Sternum groove
  softBlob(g, fx, size * 0.30, 10, 62, '#3a180c', 0.35);
  // Clavicle warm highlights
  softBlob(g, fx - 58, size * 0.14, 64, 16, '#9a5836', 0.42);
  softBlob(g, fx + 58, size * 0.14, 64, 16, '#9a5836', 0.42);
  // Six-pack abs (3 pairs)
  const abRows = [0.46, 0.57, 0.69];
  for (let i = 0; i < abRows.length; i++) {
    const ay = size * abRows[i];
    const spread = 29 - i * 2;
    softBlob(g, fx - spread, ay, 28, 30, '#8a4b2c', 0.42);
    softBlob(g, fx + spread, ay, 28, 30, '#8a4b2c', 0.42);
    softBlob(g, fx - spread, ay + 24, 26, 9, '#3c190c', 0.35);
    softBlob(g, fx + spread, ay + 24, 26, 9, '#3c190c', 0.35);
    // Bump map definition for abs
    softBlob(bg, fx - spread, ay, 26, 26, '#c8c8c8', 0.38);
    softBlob(bg, fx + spread, ay, 26, 26, '#c8c8c8', 0.38);
  }
  // Linea alba center line & navel
  softBlob(g, fx, size * 0.57, 7, 130, '#3a170b', 0.32);
  softBlob(g, fx, size * 0.77, 9, 10, '#2c1006', 0.65);

  // Subtle nipples
  softBlob(g, fx - 64, size * 0.31, 9, 8, '#3e1c0e', 0.72);
  softBlob(g, fx + 64, size * 0.31, 9, 8, '#3e1c0e', 0.72);

  // BACK (u = 0.75 -> x = 768)
  const bx = size * 0.75;
  // Scapula / upper back highlights
  softBlob(g, bx - 64, size * 0.26, 62, 68, '#8d4c2d', 0.48);
  softBlob(g, bx + 64, size * 0.26, 62, 68, '#8d4c2d', 0.48);
  // Spine groove
  softBlob(g, bx, size * 0.46, 12, 230, '#38160a', 0.45);
  softBlob(bg, bx, size * 0.46, 11, 220, '#444444', 0.45);
  // Lower back lats
  softBlob(g, bx - 52, size * 0.52, 52, 85, '#814225', 0.35);
  softBlob(g, bx + 52, size * 0.52, 52, 85, '#814225', 0.35);

  // ICONIC "LM" MARKINGS ON CHEST AND UPPER BACK (per zambawi_hero_sheet.jpg!)
  const drawLM = (cx, cy, scaleW, scaleH) => {
    g.save();
    g.translate(cx, cy);
    g.scale(scaleW, scaleH);
    g.lineJoin = 'miter';
    g.lineCap = 'square';

    // Subtle warm skin-halo under ink so it sits organically on skin
    g.font = '900 108px Georgia, "Times New Roman", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';

    // Crisp custom-drawn bold stylized serif "L" and "M" matching the ref sheet
    // Draw L on left, M on right with clean spacing
    const drawLetters = (fill, stroke, lw) => {
      // Letter L
      g.fillStyle = fill;
      g.strokeStyle = stroke;
      g.lineWidth = lw;
      const drawL = () => {
        g.beginPath();
        // Top serif of L (shifted slightly left so chest strap passes cleanly between L and M!)
        g.moveTo(-124, -52);
        g.lineTo(-74, -52);
        g.lineTo(-74, -42);
        g.lineTo(-88, -40);
        g.lineTo(-88, 38);
        g.lineTo(-44, 38);
        g.lineTo(-38, 22);
        g.lineTo(-28, 24);
        g.lineTo(-32, 52);
        g.lineTo(-124, 52);
        g.lineTo(-124, 42);
        g.lineTo(-110, 40);
        g.lineTo(-110, -40);
        g.lineTo(-124, -42);
        g.closePath();
        g.fill();
        if (lw > 0) g.stroke();
      };

      // Letter M (shifted slightly right for clean center valley!)
      const drawM = () => {
        g.beginPath();
        g.moveTo(22, -52);
        g.lineTo(56, -52);
        g.lineTo(78, 14);
        g.lineTo(100, -52);
        g.lineTo(134, -52);
        g.lineTo(134, -42);
        g.lineTo(120, -40);
        g.lineTo(120, 40);
        g.lineTo(134, 42);
        g.lineTo(134, 52);
        g.lineTo(88, 52);
        g.lineTo(88, 42);
        g.lineTo(102, 40);
        g.lineTo(102, -22);
        g.lineTo(80, 44);
        g.lineTo(72, 44);
        g.lineTo(50, -22);
        g.lineTo(50, 40);
        g.lineTo(64, 42);
        g.lineTo(64, 52);
        g.lineTo(22, 52);
        g.lineTo(22, 42);
        g.lineTo(34, 40);
        g.lineTo(34, -40);
        g.lineTo(22, -42);
        g.closePath();
        g.fill();
        if (lw > 0) g.stroke();
      };

      drawL();
      drawM();
    };

    // Soft dark-umber shadow bleed
    g.globalAlpha = 0.35;
    drawLetters('#2b1108', '#2b1108', 5);
    // Main crisp dark tattoo/paint ink
    g.globalAlpha = 0.88;
    drawLetters('#1c0d07', '#35190d', 1.5);
    g.restore();
  };

  // Chest "LM" (across pectorals with clean center gap for chest strap!)
  drawLM(fx - 2, size * 0.30, 0.68, 1.06);
  // Upper back "LM" (shifted slightly left/up so quiver on right shoulder leaves BOTH L & M readable!)
  drawLM(bx - 34, size * 0.245, 0.68, 1.04);

  return {
    map: toTex(THREE, c, { srgb: true, wrap: false }),
    bumpMap: toTex(THREE, b, { srgb: false, wrap: false }),
  };
}

function createVelvetTextures(THREE, size = 256) {
  const rand = mulberry32(99103);
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const b = makeCanvas(size, size);
  const bg = b.getContext('2d');

  const grad = g.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0.0, '#5e0c1e');
  grad.addColorStop(0.25, '#7c1329');
  grad.addColorStop(0.5, '#580a1b');
  grad.addColorStop(0.75, '#7e142a');
  grad.addColorStop(1.0, '#5e0c1e');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);

  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, size, size);

  // Fine plush velvet nap micro-texture
  for (let i = 0; i < 4000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    g.fillStyle = rand() > 0.5 ? 'rgba(180,40,70,0.09)' : 'rgba(30,2,8,0.12)';
    g.fillRect(x, y, 2, 3);
    bg.fillStyle = rand() > 0.5 ? 'rgba(190,190,190,0.14)' : 'rgba(60,60,60,0.14)';
    bg.fillRect(x, y, 2, 2);
  }

  return {
    map: toTex(THREE, c, { srgb: true, repeat: [2, 2] }),
    bumpMap: toTex(THREE, b, { srgb: false, repeat: [2, 2] }),
  };
}

function createLionFurTextures(THREE, size = 512) {
  const rand = mulberry32(77312);
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const b = makeCanvas(size, size);
  const bg = b.getContext('2d');

  // Golden tawny base gradient (darker warm roots at top -> bright golden tips at bottom)
  const grad = g.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#7c4516');
  grad.addColorStop(0.35, '#b67225');
  grad.addColorStop(0.75, '#d7963d');
  grad.addColorStop(1.0, '#efb95e');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);

  bg.fillStyle = '#686868';
  bg.fillRect(0, 0, size, size);

  // Layered flowing fur strands
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 18 + rand() * 38;
    const curve = (rand() - 0.5) * 10;
    const shade = rand();
    if (shade < 0.3) g.strokeStyle = 'rgba(72,34,10,0.34)';
    else if (shade < 0.7) g.strokeStyle = 'rgba(205,134,48,0.36)';
    else g.strokeStyle = 'rgba(255,222,138,0.38)';
    g.lineWidth = 1.2 + rand() * 2.2;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + curve * 0.5, y + len * 0.5, x + curve, y + len);
    g.stroke();

    bg.strokeStyle = shade > 0.5 ? 'rgba(230,230,230,0.35)' : 'rgba(40,40,40,0.35)';
    bg.lineWidth = 1.6;
    bg.beginPath();
    bg.moveTo(x, y);
    bg.quadraticCurveTo(x + curve * 0.5, y + len * 0.5, x + curve, y + len);
    bg.stroke();
  }

  // Feathered fur-tuft alpha card texture (softly tapered at BOTH root & tip — zero hard shingle edges!)
  const tc = makeCanvas(256, 256);
  const tg = tc.getContext('2d');
  tg.clearRect(0, 0, 256, 256);
  const tRand = mulberry32(88101);
  // Draw overlapping organic pointed lion-mane locks fanning smoothly from a rounded center root
  for (let i = 0; i < 260; i++) {
    const t = i / 260;
    const normX = (tRand() - 0.5) * 2; // -1..1
    const bx = 128 + normX * 82;
    const rootY = 18 + Math.abs(normX) * 34 + tRand() * 14;
    const lockLen = (1 - Math.abs(normX) * 0.42) * (135 + tRand() * 92);
    const tipX = bx + normX * 36 + (tRand() - 0.5) * 22;
    const w = 3.5 + tRand() * 6.5;
    const lg = tg.createLinearGradient(bx, rootY, tipX, rootY + lockLen);
    lg.addColorStop(0.0, 'rgba(110,58,18,0)');
    lg.addColorStop(0.18, '#8a4a16');
    lg.addColorStop(0.52, t > 0.48 ? '#cf8a32' : '#a8641e');
    lg.addColorStop(0.84, t > 0.55 ? '#f5c76e' : '#dfa54a');
    lg.addColorStop(1.0, 'rgba(245,199,110,0)');
    tg.fillStyle = lg;
    tg.beginPath();
    tg.moveTo(bx, rootY - 6);
    tg.quadraticCurveTo(bx - w, rootY + lockLen * 0.35, tipX, rootY + lockLen);
    tg.quadraticCurveTo(bx + w, rootY + lockLen * 0.35, bx, rootY - 6);
    tg.closePath();
    tg.fill();
  }

  return {
    map: toTex(THREE, c, { srgb: true, repeat: [2, 1] }),
    bumpMap: toTex(THREE, b, { srgb: false, repeat: [2, 1] }),
    tuftMap: toTex(THREE, tc, { srgb: true, wrap: false }),
  };
}

function createKingTunicTexture(THREE, size = 512) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const b = makeCanvas(size, size);
  const bg = b.getContext('2d');

  // Rich espresso-charcoal brown robe tunic with sculpted vertical drapery fold shading!
  g.fillStyle = '#3c2e28';
  g.fillRect(0, 0, size, size);
  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, size, size);

  // Paint soft stylized vertical velvet/wool drapery folds across the belly & skirt
  const foldCount = 12;
  for (let i = 0; i < foldCount; i++) {
    const x0 = (i / foldCount) * size;
    const w = size / foldCount;
    const fg = g.createLinearGradient(x0, 0, x0 + w, 0);
    fg.addColorStop(0.0, 'rgba(22,14,10,0.42)');
    fg.addColorStop(0.28, 'rgba(110,82,66,0.22)');
    fg.addColorStop(0.55, 'rgba(135,102,80,0.32)');
    fg.addColorStop(0.82, 'rgba(30,18,12,0.35)');
    fg.addColorStop(1.0, 'rgba(22,14,10,0.42)');
    g.fillStyle = fg;
    g.fillRect(x0, 0, w, size);

    const bfg = bg.createLinearGradient(x0, 0, x0 + w, 0);
    bfg.addColorStop(0.0, 'rgba(40,40,40,0.48)');
    bfg.addColorStop(0.5, 'rgba(220,220,220,0.48)');
    bfg.addColorStop(1.0, 'rgba(40,40,40,0.48)');
    bg.fillStyle = bfg;
    bg.fillRect(x0, 0, w, size);
  }
  // Subtle warm belly volume highlight & under-chain ambient shadow
  const vShade = g.createLinearGradient(0, 0, 0, size);
  vShade.addColorStop(0.0, 'rgba(18,10,8,0.42)');
  vShade.addColorStop(0.22, 'rgba(0,0,0,0)');
  vShade.addColorStop(0.5, 'rgba(155,115,88,0.16)');
  vShade.addColorStop(0.82, 'rgba(18,10,8,0.25)');
  vShade.addColorStop(1.0, 'rgba(10,6,4,0.45)');
  g.fillStyle = vShade;
  g.fillRect(0, 0, size, size);

  // Subtle fabric weave
  g.strokeStyle = 'rgba(255,235,210,0.035)';
  g.lineWidth = 1;
  for (let y = 0; y < size; y += 4) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(size, y); g.stroke();
  }

  // Ornate gold embroidered band helper
  const drawGoldBand = (yTop, bandH, repeats) => {
    g.fillStyle = '#241915';
    g.fillRect(0, yTop - 3, size, bandH + 6);

    // Top & bottom thin gold piping
    g.fillStyle = '#e5b23e';
    g.fillRect(0, yTop, size, 4);
    g.fillRect(0, yTop + bandH - 4, size, 4);
    bg.fillStyle = '#e0e0e0';
    bg.fillRect(0, yTop, size, 4);
    bg.fillRect(0, yTop + bandH - 4, size, 4);

    // Repeating royal chevron & diamond pattern
    const step = size / repeats;
    const midY = yTop + bandH * 0.5;
    g.strokeStyle = '#f3c654';
    g.lineWidth = 2.8;
    bg.strokeStyle = '#f0f0f0';
    bg.lineWidth = 3;

    for (let i = 0; i < repeats; i++) {
      const x0 = i * step;
      const xm = x0 + step * 0.5;
      const x1 = x0 + step;
      // Zigzag chevron
      g.beginPath();
      g.moveTo(x0, yTop + bandH - 7);
      g.lineTo(xm, yTop + 7);
      g.lineTo(x1, yTop + bandH - 7);
      g.stroke();

      bg.beginPath();
      bg.moveTo(x0, yTop + bandH - 7);
      bg.lineTo(xm, yTop + 7);
      bg.lineTo(x1, yTop + bandH - 7);
      bg.stroke();

      // Inner gold diamond
      g.fillStyle = '#ffda72';
      g.beginPath();
      g.moveTo(xm, midY - 6);
      g.lineTo(xm + 6, midY + 1);
      g.lineTo(xm, midY + 8);
      g.lineTo(xm - 6, midY + 1);
      g.closePath();
      g.fill();
    }
  };

  // Bottom hem embroidery (y near bottom of canvas -> v near 0)
  drawGoldBand(size * 0.85, size * 0.085, 16);
  // Collar neckline embroidery (y near top -> v near 1)
  drawGoldBand(size * 0.03, size * 0.055, 20);

  return {
    map: toTex(THREE, c, { srgb: true, repeat: [1, 1] }),
    bumpMap: toTex(THREE, b, { srgb: false, repeat: [1, 1] }),
  };
}

function createLeatherTextures(THREE, size = 256) {
  const rand = mulberry32(31415);
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const b = makeCanvas(size, size);
  const bg = b.getContext('2d');

  g.fillStyle = '#5e341a';
  g.fillRect(0, 0, size, size);
  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, size, size);

  // Warm pebbled leather grain
  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.2 + rand() * 2.5;
    g.fillStyle = rand() > 0.45 ? 'rgba(130,78,40,0.22)' : 'rgba(38,18,6,0.25)';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    bg.fillStyle = rand() > 0.5 ? 'rgba(200,200,200,0.22)' : 'rgba(50,50,50,0.22)';
    bg.beginPath(); bg.arc(x, y, r, 0, Math.PI * 2); bg.fill();
  }

  // Stitched border lines along edges
  g.strokeStyle = '#c49664';
  g.setLineDash([7, 5]);
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, 12); g.lineTo(size, 12); g.stroke();
  g.beginPath(); g.moveTo(0, size - 12); g.lineTo(size, size - 12); g.stroke();
  g.setLineDash([]);

  return {
    map: toTex(THREE, c, { srgb: true, repeat: [1, 1] }),
    bumpMap: toTex(THREE, b, { srgb: false, repeat: [1, 1] }),
  };
}

function createWoodTextures(THREE, size = 256) {
  const rand = mulberry32(27182);
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const b = makeCanvas(size, size);
  const bg = b.getContext('2d');

  g.fillStyle = '#6c3e1e';
  g.fillRect(0, 0, size, size);
  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 3) {
    const wave = Math.sin(x * 0.14) * 14;
    g.strokeStyle = rand() > 0.45 ? 'rgba(46,22,8,0.28)' : 'rgba(155,96,46,0.24)';
    g.lineWidth = 1.5 + rand() * 2;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + wave, size * 0.33, x - wave, size * 0.66, x, size);
    g.stroke();

    bg.strokeStyle = rand() > 0.5 ? 'rgba(210,210,210,0.25)' : 'rgba(45,45,45,0.25)';
    bg.lineWidth = 1.6;
    bg.beginPath();
    bg.moveTo(x, 0);
    bg.bezierCurveTo(x + wave, size * 0.33, x - wave, size * 0.66, x, size);
    bg.stroke();
  }

  return {
    map: toTex(THREE, c, { srgb: true, repeat: [1, 2] }),
    bumpMap: toTex(THREE, b, { srgb: false, repeat: [1, 2] }),
  };
}

function createGoldBump(THREE, size = 256) {
  const rand = mulberry32(55123);
  const b = makeCanvas(size, size);
  const bg = b.getContext('2d');
  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, size, size);
  // Subtle hammered gold dimples + filigree ridges
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 2 + rand() * 5;
    bg.fillStyle = rand() > 0.5 ? 'rgba(215,215,215,0.22)' : 'rgba(60,60,60,0.22)';
    bg.beginPath(); bg.arc(x, y, r, 0, Math.PI * 2); bg.fill();
  }
  return toTex(THREE, b, { srgb: false, repeat: [2, 2] });
}

function createShieldTexture(THREE, leopardCanvas, size = 512) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.48;

  // Metallic bronze rim
  const rimGrad = g.createRadialGradient(cx, cy, R * 0.85, cx, cy, R);
  rimGrad.addColorStop(0, '#c8963e');
  rimGrad.addColorStop(0.6, '#8b5e20');
  rimGrad.addColorStop(1, '#4a2f0e');
  g.fillStyle = rimGrad;
  g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();

  // Leopard border band
  g.save();
  g.beginPath(); g.arc(cx, cy, R * 0.89, 0, Math.PI * 2); g.clip();
  g.drawImage(leopardCanvas, 0, 0, size, size);
  g.restore();

  // Inner maroon field
  const maroonGrad = g.createRadialGradient(cx - 25, cy - 30, 15, cx, cy, R * 0.72);
  maroonGrad.addColorStop(0, '#961932');
  maroonGrad.addColorStop(0.7, '#640d1f');
  maroonGrad.addColorStop(1, '#3d0611');
  g.fillStyle = maroonGrad;
  g.beginPath(); g.arc(cx, cy, R * 0.71, 0, Math.PI * 2); g.fill();

  // Gold dividing ring
  g.strokeStyle = '#f0be4a';
  g.lineWidth = 7;
  g.beginPath(); g.arc(cx, cy, R * 0.71, 0, Math.PI * 2); g.stroke();

  // Royal King-Kaunda Crown Crest emblem in center
  g.save();
  g.translate(cx, cy + 12);
  g.fillStyle = '#f5c74e';
  g.strokeStyle = '#75480b';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-78, 42);
  g.lineTo(-96, -34);
  g.lineTo(-42, 4);
  g.lineTo(0, -68);
  g.lineTo(42, 4);
  g.lineTo(96, -34);
  g.lineTo(78, 42);
  g.closePath();
  g.fill();
  g.stroke();

  // Crown base band + jewels
  g.fillStyle = '#ffd973';
  g.fillRect(-78, 42, 156, 20);
  g.strokeRect(-78, 42, 156, 20);
  const jewelColors = ['#5be8ff', '#ff4757', '#5be8ff'];
  [-44, 0, 44].forEach((jx, idx) => {
    g.fillStyle = jewelColors[idx];
    g.beginPath(); g.arc(jx, 52, 7, 0, Math.PI * 2); g.fill();
  });
  g.restore();

  // Rivets around outer bronze rim
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rx = cx + Math.cos(a) * R * 0.94;
    const ry = cy + Math.sin(a) * R * 0.94;
    g.fillStyle = '#f2c868';
    g.beginPath(); g.arc(rx, ry, 5.5, 0, Math.PI * 2); g.fill();
  }

  return toTex(THREE, c, { srgb: true, wrap: false });
}

function createFeatherTexture(THREE, size = 128) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  g.clearRect(0, 0, size, size);

  // Cream/brown barred arrow fletching feather
  g.save();
  g.beginPath();
  g.moveTo(size * 0.15, size * 0.95);
  g.quadraticCurveTo(size * 0.1, size * 0.4, size * 0.5, size * 0.05);
  g.quadraticCurveTo(size * 0.9, size * 0.4, size * 0.85, size * 0.95);
  g.closePath();
  g.clip();

  g.fillStyle = '#efe2c6';
  g.fillRect(0, 0, size, size);
  g.fillStyle = '#5c3c24';
  for (let y = 14; y < size; y += 26) {
    g.fillRect(0, y, size, 10);
  }
  g.restore();

  // Quill shaft
  g.strokeStyle = '#d4be92';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(size * 0.5, size * 0.06); g.lineTo(size * 0.5, size * 0.98); g.stroke();

  return toTex(THREE, c, { srgb: true, wrap: false });
}

// Per-THREE-instance cache so multiple characters share GPU textures & base materials cleanly
const _cacheMap = new WeakMap();

export function getCharacterLibrary(ctx) {
  const { THREE, quality = 'high' } = ctx;
  let lib = _cacheMap.get(THREE);
  if (lib) return lib;

  const isLow = quality === 'low';
  const texSize = isLow ? 256 : 512;
  const torsoSize = isLow ? 512 : 1024;

  const leopard = createLeopardTextures(THREE, texSize);
  const zambawiTorso = createZambawiTorsoTexture(THREE, torsoSize);
  const velvet = createVelvetTextures(THREE, isLow ? 128 : 256);
  const lionFur = createLionFurTextures(THREE, texSize);
  const kingTunic = createKingTunicTexture(THREE, texSize);
  const leather = createLeatherTextures(THREE, isLow ? 128 : 256);
  const wood = createWoodTextures(THREE, isLow ? 128 : 256);
  const goldBump = createGoldBump(THREE, isLow ? 128 : 256);
  const shieldMap = createShieldTexture(THREE, leopard.map.image, isLow ? 256 : 512);
  const featherMap = createFeatherTexture(THREE, 128);

  const mkPhys = (params) =>
    isLow
      ? new THREE.MeshStandardMaterial({
          color: params.color,
          map: params.map,
          bumpMap: params.bumpMap,
          bumpScale: params.bumpScale,
          roughness: params.roughness ?? 0.65,
          metalness: params.metalness ?? 0.0,
          side: params.side ?? THREE.FrontSide,
        })
      : new THREE.MeshPhysicalMaterial(params);

  const materials = {
    // Zambawi warm dark skin with subtle Pixar SSS-like warm sheen
    heroSkin: mkPhys({
      color: 0x6b3820,
      roughness: 0.52,
      metalness: 0.02,
      sheen: 0.42,
      sheenRoughness: 0.58,
      sheenColor: new THREE.Color(0xc46038),
      clearcoat: 0.08,
      clearcoatRoughness: 0.6,
    }),
    heroTorso: mkPhys({
      color: 0xffffff,
      map: zambawiTorso.map,
      bumpMap: zambawiTorso.bumpMap,
      bumpScale: 0.012,
      roughness: 0.5,
      metalness: 0.02,
      sheen: 0.42,
      sheenRoughness: 0.58,
      sheenColor: new THREE.Color(0xc46038),
      clearcoat: 0.08,
      clearcoatRoughness: 0.6,
    }),
    // King-Kaunda deeper rich brown skin
    kingSkin: mkPhys({
      color: 0x5c2e19,
      roughness: 0.48,
      metalness: 0.02,
      sheen: 0.45,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color(0xb85830),
      clearcoat: 0.1,
      clearcoatRoughness: 0.55,
    }),
    // Soldier skin
    soldierSkin: new THREE.MeshStandardMaterial({
      color: 0x5b2f1b,
      roughness: 0.56,
      metalness: 0.02,
    }),
    hair: new THREE.MeshStandardMaterial({
      color: 0x17100c,
      roughness: 0.85,
      metalness: 0.02,
    }),
    sclera: new THREE.MeshStandardMaterial({
      color: 0xf7f2e8,
      roughness: 0.25,
      metalness: 0.0,
    }),
    iris: new THREE.MeshStandardMaterial({
      color: 0x2a1409,
      roughness: 0.12,
      metalness: 0.05,
    }),
    pupil: new THREE.MeshStandardMaterial({
      color: 0x070403,
      roughness: 0.08,
    }),
    teeth: new THREE.MeshStandardMaterial({
      color: 0xfbf5e6,
      roughness: 0.22,
      metalness: 0.02,
    }),
    mouthInside: new THREE.MeshStandardMaterial({
      color: 0x3b0d11,
      roughness: 0.75,
    }),
    tongue: new THREE.MeshStandardMaterial({
      color: 0x9c3941,
      roughness: 0.55,
    }),
    lipsHero: new THREE.MeshStandardMaterial({
      color: 0x522719,
      roughness: 0.62,
    }),
    lipsKing: new THREE.MeshStandardMaterial({
      color: 0x4c2317,
      roughness: 0.68,
    }),
    leopard: mkPhys({
      color: 0xffffff,
      map: leopard.map,
      bumpMap: leopard.bumpMap,
      bumpScale: 0.02,
      roughness: 0.78,
      metalness: 0.0,
      sheen: 0.35,
      sheenRoughness: 0.7,
      sheenColor: new THREE.Color(0xffd794),
      side: THREE.DoubleSide,
    }),
    velvet: mkPhys({
      color: 0xffffff,
      map: velvet.map,
      bumpMap: velvet.bumpMap,
      bumpScale: 0.015,
      roughness: 0.72,
      metalness: 0.04,
      sheen: 0.92,
      sheenRoughness: 0.4,
      sheenColor: new THREE.Color(0xdc3a5a),
      side: THREE.DoubleSide,
    }),
    lionFurBase: mkPhys({
      color: 0xffffff,
      map: lionFur.map,
      bumpMap: lionFur.bumpMap,
      bumpScale: 0.045,
      roughness: 0.84,
      metalness: 0.0,
      sheen: 0.45,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(0xffd57e),
    }),
    lionFurTuft: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: lionFur.tuftMap,
      transparent: true,
      alphaTest: 0.28,
      roughness: 0.82,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
    kingTunic: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: kingTunic.map,
      bumpMap: kingTunic.bumpMap,
      bumpScale: 0.018,
      roughness: 0.74,
      metalness: 0.08,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xffd054,
      emissive: 0x452b04,
      emissiveIntensity: 0.32,
      bumpMap: goldBump,
      bumpScale: 0.012,
      roughness: 0.28,
      metalness: 0.72,
    }),
    silver: new THREE.MeshStandardMaterial({
      color: 0xe2e6ee,
      emissive: 0x1e2228,
      emissiveIntensity: 0.2,
      roughness: 0.28,
      metalness: 0.75,
    }),
    bronze: new THREE.MeshStandardMaterial({
      color: 0xb67b36,
      bumpMap: goldBump,
      bumpScale: 0.01,
      roughness: 0.34,
      metalness: 0.82,
    }),
    iron: new THREE.MeshStandardMaterial({
      color: 0x8d959e,
      roughness: 0.32,
      metalness: 0.85,
    }),
    diamond: new THREE.MeshStandardMaterial({
      color: 0xe6f8ff,
      emissive: 0x55aadd,
      emissiveIntensity: 0.45,
      roughness: 0.08,
      metalness: 0.35,
    }),
    ruby: new THREE.MeshStandardMaterial({
      color: 0xe81e3b,
      emissive: 0x800818,
      emissiveIntensity: 0.45,
      roughness: 0.14,
      metalness: 0.15,
    }),
    leather: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: leather.map,
      bumpMap: leather.bumpMap,
      bumpScale: 0.016,
      roughness: 0.68,
      metalness: 0.05,
    }),
    darkLeather: new THREE.MeshStandardMaterial({
      color: 0x452210,
      bumpMap: leather.bumpMap,
      bumpScale: 0.015,
      roughness: 0.65,
      metalness: 0.06,
    }),
    wood: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: wood.map,
      bumpMap: wood.bumpMap,
      bumpScale: 0.022,
      roughness: 0.56,
      metalness: 0.04,
    }),
    bowString: new THREE.MeshStandardMaterial({
      color: 0xf1e5cc,
      roughness: 0.6,
      metalness: 0.05,
    }),
    feather: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: featherMap,
      transparent: true,
      alphaTest: 0.35,
      roughness: 0.78,
      side: THREE.DoubleSide,
    }),
    shieldFront: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: shieldMap,
      roughness: 0.45,
      metalness: 0.22,
    }),
    plumeCrimson: new THREE.MeshStandardMaterial({
      color: 0xc21e36,
      roughness: 0.7,
      side: THREE.DoubleSide,
    }),
    plumeGold: new THREE.MeshStandardMaterial({
      color: 0xf2bf41,
      roughness: 0.6,
      side: THREE.DoubleSide,
    }),
  };

  lib = {
    textures: { leopard, zambawiTorso, velvet, lionFur, kingTunic, leather, wood, goldBump, shieldMap, featherMap },
    materials,
  };
  _cacheMap.set(THREE, lib);
  return lib;
}
