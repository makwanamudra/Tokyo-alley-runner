import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor = true,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

/** Convert a grayscale height canvas into a tangent-space normal map canvas */
function heightToNormalCanvas(srcCanvas: HTMLCanvasElement, strength = 2.2): HTMLCanvasElement {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const srcCtx = srcCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [outC, outCtx] = makeCanvas(w, h);
  const out = outCtx.createImageData(w, h);
  const d = out.data;

  const sample = (x: number, y: number): number => {
    const cx = ((x % w) + w) % w;
    const cy = ((y % h) + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const i = (y * w + x) * 4;
      d[i] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  outCtx.putImageData(out, 0, 0);
  return outC;
}

export interface ProceduralTextures {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sidewalkRoughness: THREE.CanvasTexture;
  sidewalkNormal: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  concreteNormal: THREE.CanvasTexture;
  corrugatedMap: THREE.CanvasTexture;
  corrugatedNormal: THREE.CanvasTexture;
  woodCounterMap: THREE.CanvasTexture;
  ramenTileMap: THREE.CanvasTexture;
  ramenTileRoughness: THREE.CanvasTexture;
  ramenSignMap: THREE.CanvasTexture;
  verticalSignRamen: THREE.CanvasTexture;
  verticalSignSnack: THREE.CanvasTexture;
  verticalSignTech: THREE.CanvasTexture;
  verticalBannerOrange: THREE.CanvasTexture;
  norenPanelMap: THREE.CanvasTexture;
  menuBoardMap: THREE.CanvasTexture;
  awningStripeMap: THREE.CanvasTexture;
  vendingFrontMap: THREE.CanvasTexture;
  lanternYellowMap: THREE.CanvasTexture;
  lanternRedMap: THREE.CanvasTexture;
  radialGlowMap: THREE.CanvasTexture;
  radialShadowMap: THREE.CanvasTexture;
  steamSpriteMap: THREE.CanvasTexture;
  warningStripMap: THREE.CanvasTexture;
  rainWindowMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const all: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // 1. Wet dark asphalt (diffuse + patchy puddle roughness dropping near 0 + normal map)
  const [asphC, asphCtx] = makeCanvas(512, 512);
  const [asphH, asphHCtx] = makeCanvas(512, 512);
  const [roughC, roughCtx] = makeCanvas(512, 512);

  asphCtx.fillStyle = '#121b23';
  asphCtx.fillRect(0, 0, 512, 512);
  asphHCtx.fillStyle = 'rgb(128,128,128)';
  asphHCtx.fillRect(0, 0, 512, 512);
  roughCtx.fillStyle = 'rgb(148,148,148)';
  roughCtx.fillRect(0, 0, 512, 512);

  // Fine mineral grit aggregate
  for (let i = 0; i < 11000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const s = 1 + Math.random() * 2.1;
    const v = 16 + Math.floor(Math.random() * 28);
    asphCtx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 15})`;
    asphCtx.fillRect(x, y, s, s);
    const hv = 95 + Math.floor(Math.random() * 75);
    asphHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    asphHCtx.fillRect(x, y, s, s);
    const rv = 115 + Math.floor(Math.random() * 75);
    roughCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    roughCtx.fillRect(x, y, s + 1, s + 1);
  }

  // Subtle weathered lane marking
  asphCtx.strokeStyle = 'rgba(130, 155, 175, 0.16)';
  asphCtx.lineWidth = 5;
  asphCtx.setLineDash([42, 34]);
  asphCtx.beginPath();
  asphCtx.moveTo(0, 256);
  asphCtx.lineTo(512, 256);
  asphCtx.stroke();
  asphCtx.setLineDash([]);

  // Tar cracks carved into both diffuse and height map
  for (let c = 0; c < 9; c++) {
    let cx = Math.random() * 512;
    let cy = Math.random() * 512;
    asphCtx.strokeStyle = 'rgba(4, 8, 12, 0.72)';
    asphCtx.lineWidth = 1.6;
    asphHCtx.strokeStyle = 'rgb(28,28,28)';
    asphHCtx.lineWidth = 2.2;
    asphCtx.beginPath();
    asphHCtx.beginPath();
    asphCtx.moveTo(cx, cy);
    asphHCtx.moveTo(cx, cy);
    for (let k = 0; k < 7; k++) {
      cx += (Math.random() - 0.5) * 44;
      cy += (Math.random() - 0.5) * 44;
      asphCtx.lineTo(cx, cy);
      asphHCtx.lineTo(cx, cy);
    }
    asphCtx.stroke();
    asphHCtx.stroke();
  }

  // Mirror-smooth organic puddle patches (roughness -> near 0, height flattened!)
  for (let p = 0; p < 12; p++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const rx = 42 + Math.random() * 88;
    const ry = 26 + Math.random() * 52;
    const angle = (Math.random() - 0.5) * 0.6;

    const rGrad = roughCtx.createRadialGradient(px, py, 6, px, py, rx);
    rGrad.addColorStop(0, 'rgb(5,5,5)');
    rGrad.addColorStop(0.55, 'rgb(12,12,12)');
    rGrad.addColorStop(0.82, 'rgb(42,42,42)');
    rGrad.addColorStop(1, 'rgba(148,148,148,0)');
    roughCtx.fillStyle = rGrad;
    roughCtx.beginPath();
    roughCtx.ellipse(px, py, rx, ry, angle, 0, Math.PI * 2);
    roughCtx.fill();

    // Flatten height inside puddle for smooth glassy reflection
    const hGrad = asphHCtx.createRadialGradient(px, py, 6, px, py, rx);
    hGrad.addColorStop(0, 'rgb(128,128,128)');
    hGrad.addColorStop(0.75, 'rgba(128,128,128,0.85)');
    hGrad.addColorStop(1, 'rgba(128,128,128,0)');
    asphHCtx.fillStyle = hGrad;
    asphHCtx.beginPath();
    asphHCtx.ellipse(px, py, rx, ry, angle, 0, Math.PI * 2);
    asphHCtx.fill();

    // Slightly darker wet sheen tint on diffuse
    const aGrad = asphCtx.createRadialGradient(px, py, 4, px, py, rx);
    aGrad.addColorStop(0, 'rgba(6,13,20,0.58)');
    aGrad.addColorStop(1, 'rgba(6,13,20,0)');
    asphCtx.fillStyle = aGrad;
    asphCtx.beginPath();
    asphCtx.ellipse(px, py, rx, ry, angle, 0, Math.PI * 2);
    asphCtx.fill();
  }

  const asphaltMap = track(finalizeTexture(asphC, maxAnisotropy, true, 3, 1));
  const asphaltRoughness = track(finalizeTexture(roughC, maxAnisotropy, false, 3, 1));
  const asphaltNormal = track(finalizeTexture(heightToNormalCanvas(asphH, 2.4), maxAnisotropy, false, 3, 1));

  // 2. Dark tiled wet sidewalk (diffuse + roughness + normal map)
  const [swC, swCtx] = makeCanvas(512, 512);
  const [swH, swHCtx] = makeCanvas(512, 512);
  const [swR, swRCtx] = makeCanvas(512, 512);
  swCtx.fillStyle = '#0e171f';
  swCtx.fillRect(0, 0, 512, 512);
  swHCtx.fillStyle = 'rgb(40,40,40)';
  swHCtx.fillRect(0, 0, 512, 512);
  swRCtx.fillStyle = 'rgb(195,195,195)';
  swRCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 64) {
      const shade = 26 + Math.floor(Math.random() * 18);
      swCtx.fillStyle = `rgb(${shade}, ${shade + 11}, ${shade + 20})`;
      swCtx.fillRect(x + 3, y + 3, 58, 58);

      // Wet tile face highlight noise
      for (let g = 0; g < 18; g++) {
        swCtx.fillStyle = `rgba(110,145,165,${Math.random() * 0.08})`;
        swCtx.fillRect(x + 4 + Math.random() * 50, y + 4 + Math.random() * 50, 6, 4);
      }
      swHCtx.fillStyle = `rgb(${180 + Math.floor(Math.random() * 35)},${180},${180})`;
      swHCtx.fillRect(x + 4, y + 4, 56, 56);
      const rVal = 24 + Math.floor(Math.random() * 58);
      swRCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      swRCtx.fillRect(x + 3, y + 3, 58, 58);
    }
  }
  // Tactile yellow Japanese sidewalk paving blocks along curb edge
  for (let x = 8; x < 512; x += 48) {
    swCtx.fillStyle = '#c8961e';
    swCtx.fillRect(x, 464, 40, 38);
    swCtx.fillStyle = '#f2c14e';
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        swCtx.beginPath();
        swCtx.arc(x + 8 + c * 12, 474 + r * 16, 3.5, 0, Math.PI * 2);
        swCtx.fill();
      }
    }
  }
  const sidewalkMap = track(finalizeTexture(swC, maxAnisotropy, true, 3, 1));
  const sidewalkRoughness = track(finalizeTexture(swR, maxAnisotropy, false, 3, 1));
  const sidewalkNormal = track(finalizeTexture(heightToNormalCanvas(swH, 2.8), maxAnisotropy, false, 3, 1));

  // 3. Weathered concrete alley walls (diffuse + normal map)
  const [conC, conCtx] = makeCanvas(512, 512);
  const [conH, conHCtx] = makeCanvas(512, 512);
  conCtx.fillStyle = '#1b2833';
  conCtx.fillRect(0, 0, 512, 512);
  conHCtx.fillStyle = 'rgb(135,135,135)';
  conHCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 20 + Math.floor(Math.random() * 28);
    conCtx.fillStyle = `rgba(${v},${v + 12},${v + 21},0.52)`;
    conCtx.fillRect(x, y, 3.5, 3.5);
    const hv = 100 + Math.floor(Math.random() * 70);
    conHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    conHCtx.fillRect(x, y, 3, 3);
  }
  // Rain drip grime streaks
  for (let s = 0; s < 30; s++) {
    const sx = Math.random() * 512;
    const sw = 3 + Math.random() * 14;
    const g = conCtx.createLinearGradient(0, 0, 0, 140 + Math.random() * 340);
    g.addColorStop(0, 'rgba(7,13,19,0.68)');
    g.addColorStop(1, 'rgba(7,13,19,0)');
    conCtx.fillStyle = g;
    conCtx.fillRect(sx, 0, sw, 512);
  }
  // Formwork panel seams & tie holes
  conCtx.strokeStyle = 'rgba(7,12,18,0.72)';
  conCtx.lineWidth = 3;
  conHCtx.strokeStyle = 'rgb(45,45,45)';
  conHCtx.lineWidth = 4;
  for (let y = 128; y < 512; y += 128) {
    conCtx.beginPath();
    conCtx.moveTo(0, y);
    conCtx.lineTo(512, y);
    conCtx.stroke();
    conHCtx.beginPath();
    conHCtx.moveTo(0, y);
    conHCtx.lineTo(512, y);
    conHCtx.stroke();
  }
  for (let y = 64; y < 512; y += 128) {
    for (let x = 64; x < 512; x += 128) {
      conCtx.fillStyle = 'rgba(6,10,14,0.75)';
      conCtx.beginPath();
      conCtx.arc(x, y, 4.5, 0, Math.PI * 2);
      conCtx.fill();
      conHCtx.fillStyle = 'rgb(20,20,20)';
      conHCtx.beginPath();
      conHCtx.arc(x, y, 5, 0, Math.PI * 2);
      conHCtx.fill();
    }
  }
  const concreteMap = track(finalizeTexture(conC, maxAnisotropy, true, 1, 2));
  const concreteNormal = track(finalizeTexture(heightToNormalCanvas(conH, 2.2), maxAnisotropy, false, 1, 2));

  // 4. Corrugated metal awning texture + normal map
  const [corC, corCtx] = makeCanvas(512, 256);
  const [corH, corHCtx] = makeCanvas(512, 256);
  for (let x = 0; x < 512; x++) {
    const wave = Math.sin((x / 24) * Math.PI * 2);
    const shade = 38 + Math.round(wave * 18);
    const rust = x % 96 < 12 ? 18 : 0;
    corCtx.fillStyle = `rgb(${shade + rust}, ${shade + 12}, ${shade + 18 - rust * 0.4})`;
    corCtx.fillRect(x, 0, 1, 256);
    const hv = 128 + Math.round(wave * 110);
    corHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    corHCtx.fillRect(x, 0, 1, 256);
  }
  // Subtle rain streaks & rivet edge
  for (let r = 0; r < 18; r++) {
    corCtx.fillStyle = 'rgba(130,62,32,0.22)';
    corCtx.fillRect(Math.random() * 512, Math.random() * 140, 14, 90);
  }
  const corrugatedMap = track(finalizeTexture(corC, maxAnisotropy, true, 2, 1));
  const corrugatedNormal = track(finalizeTexture(heightToNormalCanvas(corH, 3.4), maxAnisotropy, false, 2, 1));

  // 5. Warm cedar wood counter texture
  const [wdC, wdCtx] = makeCanvas(512, 256);
  wdCtx.fillStyle = '#734224';
  wdCtx.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 2) {
    const shift = Math.sin(y * 0.08) * 9 + (Math.random() - 0.5) * 11;
    const r = Math.min(255, Math.max(0, 128 + shift));
    const g = Math.min(255, Math.max(0, 74 + shift * 0.6));
    const b = Math.min(255, Math.max(0, 38 + shift * 0.35));
    wdCtx.fillStyle = `rgb(${r},${g},${b})`;
    wdCtx.fillRect(0, y, 512, 2);
  }
  wdCtx.strokeStyle = 'rgba(42, 20, 10, 0.36)';
  wdCtx.lineWidth = 2;
  for (let p = 64; p < 256; p += 64) {
    wdCtx.beginPath();
    wdCtx.moveTo(0, p);
    wdCtx.lineTo(512, p);
    wdCtx.stroke();
  }
  const woodCounterMap = track(finalizeTexture(wdC, maxAnisotropy, true, 2, 1));

  // 6. Warm red/orange glazed ceramic wall tiles (ramen shop interior & alcove)
  const [tlC, tlCtx] = makeCanvas(512, 512);
  const [trC, trCtx] = makeCanvas(512, 512);
  tlCtx.fillStyle = '#381510';
  tlCtx.fillRect(0, 0, 512, 512);
  trCtx.fillStyle = 'rgb(215,215,215)';
  trCtx.fillRect(0, 0, 512, 512);
  const tileW = 64;
  const tileH = 32;
  const tileColors = ['#c43d22', '#d45128', '#ad331d', '#dc602a', '#9c2d1d', '#c94726'];
  for (let row = 0; row < 512 / tileH; row++) {
    const offset = row % 2 === 0 ? 0 : tileW / 2;
    for (let col = -1; col < 512 / tileW + 1; col++) {
      const x = col * tileW + offset;
      const y = row * tileH;
      const colHex = tileColors[Math.floor(Math.random() * tileColors.length)];
      const grad = tlCtx.createLinearGradient(x, y, x, y + tileH);
      grad.addColorStop(0, colHex);
      grad.addColorStop(1, '#7a2216');
      tlCtx.fillStyle = grad;
      tlCtx.fillRect(x + 2, y + 2, tileW - 4, tileH - 4);
      tlCtx.fillStyle = 'rgba(255, 208, 148, 0.18)';
      tlCtx.fillRect(x + 4, y + 4, tileW - 8, 5);
      const rVal = 40 + Math.floor(Math.random() * 28);
      trCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      trCtx.fillRect(x + 2, y + 2, tileW - 4, tileH - 4);
    }
  }
  const ramenTileMap = track(finalizeTexture(tlC, maxAnisotropy, true, 3, 2));
  const ramenTileRoughness = track(finalizeTexture(trC, maxAnisotropy, false, 3, 2));

  // 7. Crisp Japanese Neon Ramen main sign (ラーメン / RAMEN) with neon tube styling
  const [rsC, rsCtx] = makeCanvas(1024, 300);
  rsCtx.fillStyle = '#180907';
  rsCtx.fillRect(0, 0, 1024, 300);
  // Subtle dark metal mount lattice
  rsCtx.strokeStyle = 'rgba(80,32,20,0.45)';
  rsCtx.lineWidth = 3;
  for (let gx = 64; gx < 1024; gx += 64) {
    rsCtx.beginPath();
    rsCtx.moveTo(gx, 0);
    rsCtx.lineTo(gx, 300);
    rsCtx.stroke();
  }
  // Outer vermilion neon frame
  rsCtx.strokeStyle = '#ff4b1f';
  rsCtx.lineWidth = 14;
  rsCtx.shadowColor = '#ff3b14';
  rsCtx.shadowBlur = 28;
  rsCtx.strokeRect(20, 20, 984, 260);
  // Inner warm gold neon tube
  rsCtx.strokeStyle = '#ffd166';
  rsCtx.lineWidth = 5;
  rsCtx.shadowColor = '#ff9f1c';
  rsCtx.shadowBlur = 16;
  rsCtx.strokeRect(36, 36, 952, 228);

  // Crisp Japanese headline ラーメン
  rsCtx.textAlign = 'center';
  rsCtx.textBaseline = 'middle';
  rsCtx.font = 'bold 124px "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", sans-serif';
  rsCtx.shadowColor = '#ff4500';
  rsCtx.shadowBlur = 34;
  rsCtx.fillStyle = '#ff8b3d';
  rsCtx.fillText('ラーメン', 512, 126);
  rsCtx.shadowBlur = 10;
  rsCtx.fillStyle = '#fff5dc';
  rsCtx.fillText('ラーメン', 512, 126);

  // Crisp English subtitle NEON RAMEN
  rsCtx.font = 'bold 54px sans-serif';
  rsCtx.shadowColor = '#ff9f1c';
  rsCtx.shadowBlur = 18;
  rsCtx.fillStyle = '#ffd166';
  rsCtx.fillText('NEON  RAMEN  ·  営業中', 512, 222);

  const ramenSignMap = track(finalizeTexture(rsC, maxAnisotropy, true, 1, 1));
  ramenSignMap.wrapS = THREE.ClampToEdgeWrapping;
  ramenSignMap.wrapT = THREE.ClampToEdgeWrapping;

  // 8. Vertical glowing signs & vertical orange shop banner
  const makeVerticalSign = (bg: string, border: string, glyphs: string[], glow: string, textFill = '#fff5dc') => {
    const [c, ctx] = makeCanvas(256, 768);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 768);
    ctx.strokeStyle = border;
    ctx.lineWidth = 14;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 24;
    ctx.strokeRect(14, 14, 228, 740);
    ctx.font = 'bold 104px "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const step = 620 / glyphs.length;
    glyphs.forEach((g, idx) => {
      const y = 135 + idx * step;
      ctx.shadowColor = glow;
      ctx.shadowBlur = 28;
      ctx.fillStyle = border;
      ctx.fillText(g, 128, y);
      ctx.shadowBlur = 8;
      ctx.fillStyle = textFill;
      ctx.fillText(g, 128, y);
    });
    const tex = track(finalizeTexture(c, maxAnisotropy, true, 1, 1));
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };
  const verticalSignRamen = makeVerticalSign('#260b07', '#ff5222', ['ラ', 'ー', 'メ', 'ン'], '#ff3d00');
  const verticalSignSnack = makeVerticalSign('#241506', '#ffb703', ['屋', '台', '酒', '場'], '#f59e0b');
  const verticalSignTech = makeVerticalSign('#071d24', '#2dd4bf', ['電', '脳', '修', '理'], '#14b8a6');

  // Vertical orange hanging shop banner
  const [bnC, bnCtx] = makeCanvas(220, 680);
  const bnGrad = bnCtx.createLinearGradient(0, 0, 0, 680);
  bnGrad.addColorStop(0, '#ff6a1a');
  bnGrad.addColorStop(1, '#d9381e');
  bnCtx.fillStyle = bnGrad;
  bnCtx.fillRect(0, 0, 220, 680);
  bnCtx.strokeStyle = '#fff3d4';
  bnCtx.lineWidth = 8;
  bnCtx.strokeRect(14, 14, 192, 652);
  bnCtx.fillStyle = '#fff8e8';
  bnCtx.textAlign = 'center';
  bnCtx.textBaseline = 'middle';
  bnCtx.font = 'bold 92px "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif';
  ['ラ', 'ー', 'メ', 'ン'].forEach((ch, idx) => {
    bnCtx.fillText(ch, 110, 125 + idx * 126);
  });
  bnCtx.font = 'bold 34px sans-serif';
  bnCtx.fillStyle = '#ffe599';
  bnCtx.fillText('RAMEN', 110, 616);
  const verticalBannerOrange = track(finalizeTexture(bnC, maxAnisotropy, true, 1, 1));
  verticalBannerOrange.wrapS = THREE.ClampToEdgeWrapping;
  verticalBannerOrange.wrapT = THREE.ClampToEdgeWrapping;

  // 9. Noren red fabric curtain panel
  const [nrC, nrCtx] = makeCanvas(256, 384);
  const nGrad = nrCtx.createLinearGradient(0, 0, 0, 384);
  nGrad.addColorStop(0, '#9e1c18');
  nGrad.addColorStop(1, '#d93226');
  nrCtx.fillStyle = nGrad;
  nrCtx.fillRect(0, 0, 256, 384);
  // Tactile woven linen lines
  nrCtx.fillStyle = 'rgba(0,0,0,0.09)';
  for (let y = 0; y < 384; y += 5) nrCtx.fillRect(0, y, 256, 2);
  for (let x = 0; x < 256; x += 8) nrCtx.fillRect(x, 0, 1, 384);
  // Cream enso ring & bold kanji
  nrCtx.strokeStyle = 'rgba(255, 245, 224, 0.92)';
  nrCtx.lineWidth = 11;
  nrCtx.beginPath();
  nrCtx.arc(128, 192, 70, 0.15, Math.PI * 1.92);
  nrCtx.stroke();
  nrCtx.fillStyle = 'rgba(255, 245, 224, 0.95)';
  nrCtx.font = 'bold 80px "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif';
  nrCtx.textAlign = 'center';
  nrCtx.textBaseline = 'middle';
  nrCtx.fillText('麺', 128, 194);
  const norenPanelMap = track(finalizeTexture(nrC, maxAnisotropy, true, 1, 1));
  norenPanelMap.wrapS = THREE.ClampToEdgeWrapping;
  norenPanelMap.wrapT = THREE.ClampToEdgeWrapping;

  // 10. A-frame chalkboard menu
  const [mnC, mnCtx] = makeCanvas(256, 384);
  mnCtx.fillStyle = '#171c20';
  mnCtx.fillRect(0, 0, 256, 384);
  mnCtx.strokeStyle = '#d97706';
  mnCtx.lineWidth = 14;
  mnCtx.strokeRect(10, 10, 236, 364);
  mnCtx.fillStyle = '#fcd34d';
  mnCtx.font = 'bold 34px sans-serif';
  mnCtx.textAlign = 'center';
  mnCtx.fillText('RAMEN MENU', 128, 66);
  // Cute ramen bowl chalk sketch
  mnCtx.strokeStyle = '#fff5dc';
  mnCtx.lineWidth = 3;
  mnCtx.beginPath();
  mnCtx.arc(128, 102, 24, 0, Math.PI);
  mnCtx.stroke();
  mnCtx.beginPath();
  mnCtx.moveTo(100, 102);
  mnCtx.lineTo(156, 102);
  mnCtx.stroke();
  mnCtx.fillStyle = '#fff5dc';
  mnCtx.font = 'bold 23px sans-serif';
  mnCtx.textAlign = 'left';
  mnCtx.fillText('Yuzu Shoyu ... 900', 26, 170);
  mnCtx.fillText('Spicy Miso .. 1050', 26, 220);
  mnCtx.fillText('Black Garlic  1100', 26, 270);
  mnCtx.fillText('Gyoza (6) .... 500', 26, 315);
  mnCtx.fillStyle = '#ff6b4a';
  mnCtx.font = 'bold 21px sans-serif';
  mnCtx.textAlign = 'center';
  mnCtx.fillText('OPEN TIL DAWN', 128, 354);
  const menuBoardMap = track(finalizeTexture(mnC, maxAnisotropy, true, 1, 1));
  menuBoardMap.wrapS = THREE.ClampToEdgeWrapping;
  menuBoardMap.wrapT = THREE.ClampToEdgeWrapping;

  // 11. Striped awning texture
  const [awC, awCtx] = makeCanvas(256, 256);
  for (let x = 0; x < 256; x += 32) {
    awCtx.fillStyle = (x / 32) % 2 === 0 ? '#c93326' : '#f1dfc2';
    awCtx.fillRect(x, 0, 32, 256);
  }
  const awningStripeMap = track(finalizeTexture(awC, maxAnisotropy, true, 2, 1));

  // 12. Glowing red Japanese vending machine front panel
  const [vmC, vmCtx] = makeCanvas(256, 512);
  vmCtx.fillStyle = '#b91c1c';
  vmCtx.fillRect(0, 0, 256, 512);
  // Crisp white top stripe & kanji header
  vmCtx.fillStyle = '#fef2f2';
  vmCtx.fillRect(16, 12, 224, 24);
  vmCtx.fillStyle = '#b91c1c';
  vmCtx.font = 'bold 16px sans-serif';
  vmCtx.textAlign = 'center';
  vmCtx.fillText('HOT · COLD  ドリンク', 128, 29);

  // Illuminated beverage display case
  const vg = vmCtx.createLinearGradient(0, 44, 0, 310);
  vg.addColorStop(0, '#fff7e0');
  vg.addColorStop(1, '#dcf4ff');
  vmCtx.fillStyle = vg;
  vmCtx.fillRect(18, 44, 220, 265);
  const canColors = ['#ef4444', '#f59e0b', '#06b6d4', '#ec4899', '#eab308', '#10b981'];
  for (let row = 0; row < 3; row++) {
    const ry = 66 + row * 82;
    // Red/blue hot-cold selection strip beneath cans
    vmCtx.fillStyle = row === 0 ? '#dc2626' : '#0284c7';
    vmCtx.fillRect(22, ry + 48, 212, 12);
    for (let col = 0; col < 5; col++) {
      vmCtx.fillStyle = canColors[(row * 5 + col) % canColors.length];
      vmCtx.fillRect(32 + col * 40, ry, 26, 44);
      vmCtx.fillStyle = 'rgba(255,255,255,0.75)';
      vmCtx.fillRect(35 + col * 40, ry + 6, 20, 7);
    }
  }
  // Digital display & pickup tray
  vmCtx.fillStyle = '#18181b';
  vmCtx.fillRect(26, 368, 204, 102);
  vmCtx.fillStyle = '#450a0a';
  vmCtx.fillRect(164, 322, 68, 30);
  vmCtx.fillStyle = '#ff9f1c';
  vmCtx.font = 'bold 18px monospace';
  vmCtx.fillText('¥130', 198, 343);
  const vendingFrontMap = track(finalizeTexture(vmC, maxAnisotropy, true, 1, 1));
  vendingFrontMap.wrapS = THREE.ClampToEdgeWrapping;
  vendingFrontMap.wrapT = THREE.ClampToEdgeWrapping;

  // 13. Paper chōchin lantern textures (yellow & vermilion red with crisp kanji)
  const makeLanternMap = (top: string, mid: string, bot: string, kanji: string) => {
    const [lnC, lnCtx] = makeCanvas(256, 256);
    const lg = lnCtx.createLinearGradient(0, 0, 0, 256);
    lg.addColorStop(0, top);
    lg.addColorStop(0.5, mid);
    lg.addColorStop(1, bot);
    lnCtx.fillStyle = lg;
    lnCtx.fillRect(0, 0, 256, 256);
    lnCtx.strokeStyle = 'rgba(55, 16, 4, 0.48)';
    lnCtx.lineWidth = 4;
    for (let y = 24; y < 256; y += 26) {
      lnCtx.beginPath();
      lnCtx.moveTo(0, y);
      lnCtx.lineTo(256, y);
      lnCtx.stroke();
    }
    lnCtx.fillStyle = '#240b04';
    lnCtx.font = 'bold 88px "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif';
    lnCtx.textAlign = 'center';
    lnCtx.textBaseline = 'middle';
    lnCtx.fillText(kanji, 128, 130);
    return track(finalizeTexture(lnC, maxAnisotropy, true, 1, 1));
  };
  const lanternYellowMap = makeLanternMap('#ff9b19', '#ffe873', '#ff7b00', '麺');
  const lanternRedMap = makeLanternMap('#dc2626', '#ff6b4a', '#b91c1c', '酒');

  // 14. Radial light pool / contact shadow / steam sprites
  const [rgC, rgCtx] = makeCanvas(256, 256);
  const rGrad = rgCtx.createRadialGradient(128, 128, 6, 128, 128, 122);
  rGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
  rGrad.addColorStop(0.42, 'rgba(255,255,255,0.45)');
  rGrad.addColorStop(1, 'rgba(255,255,255,0)');
  rgCtx.fillStyle = rGrad;
  rgCtx.fillRect(0, 0, 256, 256);
  const radialGlowMap = track(finalizeTexture(rgC, maxAnisotropy, true, 1, 1));

  const [rs2C, rs2Ctx] = makeCanvas(256, 256);
  const sGrad = rs2Ctx.createRadialGradient(128, 128, 10, 128, 128, 118);
  sGrad.addColorStop(0, 'rgba(0,0,0,0.85)');
  sGrad.addColorStop(0.55, 'rgba(0,0,0,0.38)');
  sGrad.addColorStop(1, 'rgba(0,0,0,0)');
  rs2Ctx.fillStyle = sGrad;
  rs2Ctx.fillRect(0, 0, 256, 256);
  const radialShadowMap = track(finalizeTexture(rs2C, maxAnisotropy, true, 1, 1));

  const [stC, stCtx] = makeCanvas(128, 128);
  const stGrad = stCtx.createRadialGradient(64, 64, 4, 64, 64, 58);
  stGrad.addColorStop(0, 'rgba(255, 240, 220, 0.72)');
  stGrad.addColorStop(0.48, 'rgba(245, 225, 200, 0.28)');
  stGrad.addColorStop(1, 'rgba(255,255,255,0)');
  stCtx.fillStyle = stGrad;
  stCtx.fillRect(0, 0, 128, 128);
  const steamSpriteMap = track(finalizeTexture(stC, maxAnisotropy, true, 1, 1));

  // 15. Glowing warning strip beneath obstacles
  const [wsC, wsCtx] = makeCanvas(256, 64);
  wsCtx.fillStyle = '#ff5a1f';
  wsCtx.fillRect(0, 0, 256, 64);
  wsCtx.fillStyle = '#140c08';
  for (let x = -64; x < 320; x += 48) {
    wsCtx.beginPath();
    wsCtx.moveTo(x, 64);
    wsCtx.lineTo(x + 24, 64);
    wsCtx.lineTo(x + 48, 0);
    wsCtx.lineTo(x + 24, 0);
    wsCtx.closePath();
    wsCtx.fill();
  }
  const warningStripMap = track(finalizeTexture(wsC, maxAnisotropy, true, 2, 1));

  // 16. Rain-streaked glass overlay for interior ramen window
  const [rwC, rwCtx] = makeCanvas(512, 512);
  rwCtx.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const len = 18 + Math.random() * 88;
    const g = rwCtx.createLinearGradient(x, y, x, y + len);
    g.addColorStop(0, 'rgba(180,235,250,0)');
    g.addColorStop(0.7, 'rgba(180,235,250,0.48)');
    g.addColorStop(1, 'rgba(255,255,255,0.85)');
    rwCtx.strokeStyle = g;
    rwCtx.lineWidth = 1.6;
    rwCtx.beginPath();
    rwCtx.moveTo(x, y);
    rwCtx.lineTo(x - 4, y + len);
    rwCtx.stroke();
  }
  for (let d = 0; d < 100; d++) {
    const dx = Math.random() * 512;
    const dy = Math.random() * 512;
    const r = 1.5 + Math.random() * 3.5;
    rwCtx.fillStyle = 'rgba(210, 242, 255, 0.36)';
    rwCtx.beginPath();
    rwCtx.arc(dx, dy, r, 0, Math.PI * 2);
    rwCtx.fill();
  }
  const rainWindowMap = track(finalizeTexture(rwC, maxAnisotropy, true, 1, 1));

  return {
    asphaltMap,
    asphaltRoughness,
    asphaltNormal,
    sidewalkMap,
    sidewalkRoughness,
    sidewalkNormal,
    concreteMap,
    concreteNormal,
    corrugatedMap,
    corrugatedNormal,
    woodCounterMap,
    ramenTileMap,
    ramenTileRoughness,
    ramenSignMap,
    verticalSignRamen,
    verticalSignSnack,
    verticalSignTech,
    verticalBannerOrange,
    norenPanelMap,
    menuBoardMap,
    awningStripeMap,
    vendingFrontMap,
    lanternYellowMap,
    lanternRedMap,
    radialGlowMap,
    radialShadowMap,
    steamSpriteMap,
    warningStripMap,
    rainWindowMap,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
