import * as THREE from 'three';
import type { BuildingSkinId } from '../config/defaults';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function toTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-visibility overhead gantry sign texture with bold downward arrows + "DUCK" cue.
 */
export function createDuckSignTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);

  const bgGrad = ctx.createLinearGradient(0, 0, 0, 256);
  bgGrad.addColorStop(0, '#1e293b');
  bgGrad.addColorStop(0.5, '#0f172a');
  bgGrad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 512, 256);

  const drawStripes = (y: number, h: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, 512, h);
    ctx.clip();
    ctx.fillStyle = '#db2777';
    ctx.fillRect(0, y, 512, h);
    ctx.fillStyle = '#090d1a';
    for (let x = -64; x < 580; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 24, y);
      ctx.lineTo(x + 4, y + h);
      ctx.lineTo(x - 20, y + h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };
  drawStripes(0, 28);
  drawStripes(224, 32);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 36, 492, 180);

  const drawDownArrow = (cx: number, cy: number, scale: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(-18, -48);
    ctx.lineTo(18, -48);
    ctx.lineTo(18, -2);
    ctx.lineTo(44, -2);
    ctx.lineTo(0, 52);
    ctx.lineTo(-44, -2);
    ctx.lineTo(-18, -2);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ecfeff';
    ctx.stroke();
    ctx.restore();
  };

  drawDownArrow(92, 126, 0.92);
  drawDownArrow(420, 126, 0.92);

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px "Inter", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DUCK', 256, 86);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#22d3ee';
  ctx.beginPath();
  ctx.moveTo(192, 132);
  ctx.lineTo(320, 132);
  ctx.lineTo(256, 196);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ecfeff';
  ctx.stroke();
  ctx.restore();

  return toTexture(canvas);
}

/**
 * High-visibility low jump barricade texture with hazard stripes + bold upward arrows + "JUMP".
 */
export function createJumpBarrierTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 192);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 512, 192);

  ctx.fillStyle = '#111827';
  for (let x = -128; x < 640; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 28, 0);
    ctx.lineTo(x - 36, 192);
    ctx.lineTo(x - 64, 192);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.beginPath();
  ctx.roundRect(76, 20, 360, 152, 18);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 6;
  ctx.stroke();

  const drawUpArrow = (cx: number, cy: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(0, -44);
    ctx.lineTo(36, 6);
    ctx.lineTo(15, 6);
    ctx.lineTo(15, 44);
    ctx.lineTo(-15, 44);
    ctx.lineTo(-15, 6);
    ctx.lineTo(-36, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawUpArrow(134, 96);
  drawUpArrow(378, 96);

  ctx.fillStyle = '#fef9c3';
  ctx.font = '900 50px "Inter", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('JUMP', 256, 98);

  return toTexture(canvas);
}

export interface TrainLivery {
  primary: string;
  secondary: string;
  accent: string;
  routeLabel: string;
  routeColor: string;
}

export const TRAIN_LIVERIES: TrainLivery[] = [
  {
    primary: '#c81e3a',
    secondary: '#d1d5db',
    accent: '#fbbf24',
    routeLabel: 'EXPRESS 01',
    routeColor: '#fbbf24',
  },
  {
    primary: '#1d4ed8',
    secondary: '#e2e8f0',
    accent: '#38bdf8',
    routeLabel: 'METRO BLUE',
    routeColor: '#38bdf8',
  },
  {
    primary: '#047857',
    secondary: '#cbd5e1',
    accent: '#34d399',
    routeLabel: 'CITY LINE 4',
    routeColor: '#4ade80',
  },
];

export function createTrainFrontTexture(livery: TrainLivery): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(384, 384);
  ctx.scale(0.75, 0.75);

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, livery.secondary);
  grad.addColorStop(0.55, livery.primary);
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 476, 476);

  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.roundRect(72, 34, 368, 66, 10);
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = livery.routeColor;
  ctx.font = 'bold 34px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(livery.routeLabel, 256, 68);

  const glassGrad = ctx.createLinearGradient(60, 120, 452, 270);
  glassGrad.addColorStop(0, '#0f172a');
  glassGrad.addColorStop(0.35, '#1e3a5f');
  glassGrad.addColorStop(0.55, '#0b1120');
  glassGrad.addColorStop(1, '#172554');
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.roundRect(44, 122, 424, 152, 16);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(44, 122, 424, 152, 16);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.moveTo(90, 110);
  ctx.lineTo(170, 110);
  ctx.lineTo(100, 290);
  ctx.lineTo(20, 290);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(44, 122, 424, 152, 16);
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(246, 122, 20, 152);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(150, 270);
  ctx.lineTo(105, 195);
  ctx.moveTo(360, 270);
  ctx.lineTo(315, 195);
  ctx.stroke();

  ctx.fillStyle = livery.accent;
  ctx.fillRect(0, 298, 512, 26);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 326, 512, 10);

  for (const hx of [56, 356]) {
    ctx.fillStyle = '#090d1a';
    ctx.beginPath();
    ctx.roundRect(hx, 354, 100, 52, 12);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(hx + 34, 380, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(hx + 74, 380, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(194, 356, 124, 52);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 26px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('M-408', 256, 383);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 442, 512, 70);
  ctx.clip();
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 442, 512, 70);
  ctx.fillStyle = '#111827';
  for (let x = -40; x < 560; x += 44) {
    ctx.beginPath();
    ctx.moveTo(x, 442);
    ctx.lineTo(x + 22, 442);
    ctx.lineTo(x, 512);
    ctx.lineTo(x - 22, 512);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  return toTexture(canvas);
}

export function createTrainSideTexture(livery: TrainLivery): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 128);
  ctx.scale(0.5, 0.5);

  const bodyGrad = ctx.createLinearGradient(0, 0, 0, 256);
  bodyGrad.addColorStop(0, '#cbd5e1');
  bodyGrad.addColorStop(0.18, livery.secondary);
  bodyGrad.addColorStop(0.62, livery.primary);
  bodyGrad.addColorStop(0.88, '#1e293b');
  bodyGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.fillStyle = livery.accent;
  ctx.fillRect(0, 142, 1024, 16);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 160, 1024, 5);

  const doorXs = [150, 462, 774];
  for (const dx of doorXs) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(dx, 28, 104, 206);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(dx + 4, 32, 46, 198);
    ctx.fillRect(dx + 54, 32, 46, 198);

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(dx + 10, 46, 34, 82, 6);
    ctx.roundRect(dx + 60, 46, 34, 82, 6);
    ctx.fill();

    ctx.fillStyle = livery.accent;
    ctx.fillRect(dx + 4, 142, 46, 16);
    ctx.fillRect(dx + 54, 142, 46, 16);
  }

  const winXs = [26, 280, 366, 592, 678, 904];
  for (const wx of winXs) {
    ctx.fillStyle = '#1e3a5f';
    ctx.beginPath();
    ctx.roundRect(wx, 44, 96, 80, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(254, 240, 138, 0.25)';
    ctx.fillRect(wx + 10, 52, 76, 8);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  return toTexture(canvas);
}

/**
 * Realistic grey railway ground with dark-grey crushed ballast gravel and weathered brown wooden
 * railroad ties baked straight into one texture (eliminates 44 sleeper draw calls!).
 */
export function createRealisticTrackTexture(isDay: boolean): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);

  // Realistic neutral grey railway ground base
  ctx.fillStyle = isDay ? '#8d9299' : '#4a4f57';
  ctx.fillRect(0, 0, 512, 512);

  // Crushed gravel ballast texture speckles
  let s = isDay ? 4242 : 1337;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  for (let i = 0; i < 3600; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const sz = 1.5 + rand() * 3.0;
    const base = isDay ? 115 : 54;
    const shade = Math.floor(base + rand() * 44);
    ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade - 2})`;
    ctx.fillRect(x, y, sz, sz);
  }

  // Three dark-grey gravel ballast beds (one per lane)
  const laneCenters = [118, 256, 394];
  for (const cx of laneCenters) {
    const bedGrad = ctx.createLinearGradient(cx - 56, 0, cx + 56, 0);
    if (isDay) {
      bedGrad.addColorStop(0, 'rgba(72, 75, 80, 0)');
      bedGrad.addColorStop(0.18, 'rgba(66, 68, 72, 0.72)');
      bedGrad.addColorStop(0.5, 'rgba(54, 56, 60, 0.85)');
      bedGrad.addColorStop(0.82, 'rgba(66, 68, 72, 0.72)');
      bedGrad.addColorStop(1, 'rgba(72, 75, 80, 0)');
    } else {
      bedGrad.addColorStop(0, 'rgba(28, 30, 34, 0)');
      bedGrad.addColorStop(0.18, 'rgba(34, 36, 40, 0.78)');
      bedGrad.addColorStop(0.5, 'rgba(24, 26, 30, 0.92)');
      bedGrad.addColorStop(0.82, 'rgba(34, 36, 40, 0.78)');
      bedGrad.addColorStop(1, 'rgba(28, 30, 34, 0)');
    }
    ctx.fillStyle = bedGrad;
    ctx.fillRect(cx - 56, 0, 112, 512);
  }

  // Weathered brown wooden railroad ties (sleepers) baked directly into the track bed!
  for (let y = 10; y < 512; y += 32) {
    for (const cx of laneCenters) {
      // Subtle drop shadow under wooden tie
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.fillRect(cx - 46, y + 3, 92, 13);

      // Rich brown timber tie with subtle grain variation
      ctx.fillStyle = isDay ? '#6b4c35' : '#4f3726';
      ctx.fillRect(cx - 46, y, 92, 12);
      ctx.fillStyle = isDay ? '#7c593f' : '#5e422e';
      ctx.fillRect(cx - 44, y + 2, 88, 4);

      // Dark iron tie plates where rails sit
      ctx.fillStyle = '#2b2f36';
      ctx.fillRect(cx - 33, y - 1, 10, 14);
      ctx.fillRect(cx + 23, y - 1, 10, 14);
    }
  }

  // Dark-grey steel rail highlights painted along each track
  for (const cx of laneCenters) {
    for (const offset of [-28, 28]) {
      ctx.fillStyle = isDay ? '#4b5563' : '#374151';
      ctx.fillRect(cx + offset - 3, 0, 6, 512);
      ctx.fillStyle = isDay ? '#cbd5e1' : '#9ca3af';
      ctx.fillRect(cx + offset - 1, 0, 2, 512);
    }
  }

  return toTexture(canvas, 1, 16);
}

/**
 * High-performance 2D painted cityscape/skyline side backdrop (replaces 36 3D buildings!).
 * Randomly mixes any purchased Shop 2D Building Skins into the skyline slots per run!
 */
export function create2DSceneryBackdropTexture(
  isDay: boolean,
  ownedBuildings: BuildingSkinId[] = [],
  seed = 1
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 384);
  ctx.clearRect(0, 0, 1024, 384);

  let s = (isDay ? 8080 : 3030) + seed * 997;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };

  // Back silhouette layer for rich 2D parallax depth
  const backColors = isDay ? ['#cbd5e1', '#dbeafe', '#e2e8f0'] : ['#0f172a', '#172038', '#1e1b4b'];
  let bx = 0;
  while (bx < 1024) {
    const bw = 54 + Math.floor(rand() * 58);
    const bh = 180 + Math.floor(rand() * 155);
    ctx.fillStyle = backColors[Math.floor(rand() * backColors.length)];
    ctx.fillRect(bx, 384 - bh, bw, bh);
    bx += bw - 6;
  }

  const dayPalettes = ['#f8fafc', '#f1f5f9', '#fef3c7', '#e0f2fe', '#ede9fe'];
  const nightPalettes = ['#162038', '#1c2541', '#1e1b4b', '#1b263b'];
  const nightLights = ['#38bdf8', '#fde68a', '#f472b6', '#fb923c', '#e0f2fe'];

  let fx = 0;
  while (fx < 1024) {
    const bw = Math.min(1024 - fx, 78 + Math.floor(rand() * 44));
    if (bw < 48) break;

    const useCustom = ownedBuildings.length > 0 && rand() < 0.36;
    if (useCustom) {
      const skin = ownedBuildings[Math.floor(rand() * ownedBuildings.length)];
      drawCustomLandmarkBuilding(ctx, fx, bw, skin, isDay);
    } else {
      const bh = 140 + Math.floor(rand() * 175);
      const topY = 384 - bh;

      const baseColor = isDay
        ? dayPalettes[Math.floor(rand() * dayPalettes.length)]
        : nightPalettes[Math.floor(rand() * nightPalettes.length)];

      ctx.fillStyle = baseColor;
      ctx.fillRect(fx, topY, bw - 4, bh);

      ctx.fillStyle = isDay ? 'rgba(100, 116, 139, 0.22)' : 'rgba(2, 6, 23, 0.45)';
      ctx.fillRect(fx + bw - 14, topY, 10, bh);

      ctx.fillStyle = isDay ? '#94a3b8' : nightLights[Math.floor(rand() * nightLights.length)];
      ctx.fillRect(fx, topY, bw - 4, 5);

      for (let wy = topY + 14; wy < 354; wy += 20) {
        for (let wx = fx + 8; wx < fx + bw - 18; wx += 16) {
          if (isDay) {
            ctx.fillStyle = '#7dd3fc';
            ctx.fillRect(wx, wy, 10, 12);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.fillRect(wx, wy, 5, 5);
          } else {
            const lit = rand() < 0.45;
            ctx.fillStyle = lit ? nightLights[Math.floor(rand() * nightLights.length)] : '#090d1a';
            ctx.globalAlpha = lit ? 0.65 + rand() * 0.35 : 0.85;
            ctx.fillRect(wx, wy, 10, 12);
            ctx.globalAlpha = 1;
          }
        }
      }
    }

    // Concrete retaining wall along the bottom edge
    ctx.fillStyle = isDay ? '#9ca3af' : '#334155';
    ctx.fillRect(fx, 356, bw, 28);
    ctx.fillStyle = isDay ? '#6b7280' : '#1e293b';
    ctx.fillRect(fx, 356, bw, 4);

    fx += bw;
  }

  const tex = toTexture(canvas, 3, 1);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function drawCustomLandmarkBuilding(
  ctx: CanvasRenderingContext2D,
  x: number,
  w: number,
  skin: BuildingSkinId,
  isDay: boolean
): void {
  const usableW = w - 4;
  if (skin === 'neon_arcade') {
    const topY = 92;
    const h = 384 - topY;
    ctx.fillStyle = isDay ? '#312e81' : '#1e1b4b';
    ctx.fillRect(x, topY, usableW, h);
    // Neon magenta/cyan vertical frame bars
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(x, topY, 6, h);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(x + usableW - 6, topY, 6, h);
    // Retro marquee banner
    ctx.fillStyle = '#090d1a';
    ctx.fillRect(x + 8, topY + 20, usableW - 16, 44);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 8, topY + 20, usableW - 16, 44);
    ctx.fillStyle = '#f472b6';
    ctx.font = '900 15px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ARCADE', x + usableW * 0.5, topY + 42);
    // Striped retro storefront awning + pixel windows
    for (let wy = topY + 82; wy < 328; wy += 24) {
      ctx.fillStyle = (wy / 24) % 2 === 0 ? '#22d3ee' : '#f472b6';
      ctx.fillRect(x + 12, wy, usableW - 24, 12);
    }
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(x + 4, 326, usableW - 8, 22);
  } else if (skin === 'sakura_pagoda') {
    // Tiered crimson-and-cream Japanese pagoda with curved eaves
    const tiers = [
      { y: 270, h: 88, inset: 4 },
      { y: 196, h: 74, inset: 10 },
      { y: 130, h: 66, inset: 16 },
    ];
    for (const t of tiers) {
      ctx.fillStyle = isDay ? '#fff7ed' : '#f5d0c5';
      ctx.fillRect(x + t.inset, t.y, usableW - t.inset * 2, t.h);
      // Crimson pillars
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(x + t.inset, t.y, 7, t.h);
      ctx.fillRect(x + usableW - t.inset - 7, t.y, 7, t.h);
      // Warm paper lantern glow in center window
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(x + usableW * 0.5 - 10, t.y + 18, 20, 26);
      // Sweeping dark-crimson pagoda eave roof
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.moveTo(x + t.inset - 10, t.y + 6);
      ctx.lineTo(x + usableW * 0.5, t.y - 18);
      ctx.lineTo(x + usableW - t.inset + 10, t.y + 6);
      ctx.closePath();
      ctx.fill();
    }
    // Spire finial
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x + usableW * 0.5 - 2, 82, 4, 34);
  } else if (skin === 'cyber_billboard') {
    const topY = 66;
    const h = 384 - topY;
    ctx.fillStyle = isDay ? '#0f172a' : '#020617';
    ctx.fillRect(x, topY, usableW, h);
    // Glass blue diagonal sheen
    ctx.fillStyle = '#0284c7';
    for (let wy = topY + 120; wy < 350; wy += 16) {
      ctx.fillRect(x + 6, wy, usableW - 12, 7);
    }
    // Giant glowing holographic billboard screen
    const bGrad = ctx.createLinearGradient(x, topY + 16, x + usableW, topY + 106);
    bGrad.addColorStop(0, '#06b6d4');
    bGrad.addColorStop(1, '#6366f1');
    ctx.fillStyle = bGrad;
    ctx.fillRect(x + 5, topY + 18, usableW - 10, 88);
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 5, topY + 18, usableW - 10, 88);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 14px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CARDIO', x + usableW * 0.5, topY + 50);
    ctx.fillStyle = '#fef08a';
    ctx.fillText('SURF', x + usableW * 0.5, topY + 74);
    // Rooftop antenna
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x + usableW * 0.5 - 2, 24, 4, 44);
  } else {
    // Golden Skyscraper (Art-Deco Prestige Landmark)
    const topY = 58;
    const h = 384 - topY;
    const gGrad = ctx.createLinearGradient(x, topY, x + usableW, topY);
    gGrad.addColorStop(0, '#b45309');
    gGrad.addColorStop(0.5, '#facc15');
    gGrad.addColorStop(1, '#92400e');
    ctx.fillStyle = gGrad;
    ctx.fillRect(x + 2, topY + 42, usableW - 4, h - 42);
    // Stepped art-deco crown + golden spire
    ctx.fillRect(x + 12, topY + 16, usableW - 24, 28);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(x + usableW * 0.5 - 3, 18, 6, 56);
    // Vertical sunlit marble/gold flutes & tall windows
    ctx.fillStyle = isDay ? '#fffbeb' : '#1e293b';
    for (let wx = x + 10; wx < x + usableW - 14; wx += 14) {
      ctx.fillRect(wx, topY + 54, 7, 290);
    }
    ctx.fillStyle = '#fef9c3';
    for (let wy = topY + 60; wy < 340; wy += 28) {
      ctx.fillRect(x + 6, wy, usableW - 12, 4);
    }
  }
}

/**
 * Flat concrete overpass deck texture for the top of jumpable Subway Tunnels.
 */
export function createTunnelRoofTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 512);

  // Sunlit/concrete flat overpass deck
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 0, 256, 512);

  // Concrete expansion joint lines
  ctx.fillStyle = '#475569';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(0, y, 256, 4);
  }

  // Yellow safety shoulder stripes along left & right parapet edges
  ctx.fillStyle = '#facc15';
  ctx.fillRect(14, 0, 10, 512);
  ctx.fillRect(232, 0, 10, 512);

  // Dashed white lane guide down the middle of the flat tunnel top
  ctx.fillStyle = '#e2e8f0';
  for (let y = 16; y < 512; y += 48) {
    ctx.fillRect(124, y, 8, 24);
  }

  return toTexture(canvas, 1, 3);
}

/**
 * High-contrast sloped train boarding ramp surface with steel tread & glowing upward chevrons.
 */
export function createRampDeckTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 512);

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#334155');
  grad.addColorStop(0.5, '#475569');
  grad.addColorStop(1, '#334155');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 22, 512);
  ctx.fillRect(234, 0, 22, 512);

  ctx.fillStyle = '#111827';
  for (let y = 0; y < 512; y += 36) {
    ctx.fillRect(0, y, 22, 16);
    ctx.fillRect(234, y, 22, 16);
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 3;
  for (let y = 12; y < 512; y += 22) {
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(228, y);
    ctx.stroke();
  }

  for (const cy of [120, 260, 400]) {
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(64, cy + 40);
    ctx.lineTo(128, cy - 24);
    ctx.lineTo(192, cy + 40);
    ctx.stroke();
  }

  return toTexture(canvas);
}

/**
 * Concrete subway tunnel interior texture with arch ribs, tiled safety stripe, and glowing ceiling strips.
 */
export function createTunnelInteriorTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);

  // Dark concrete tunnel lining
  ctx.fillStyle = '#2b303a';
  ctx.fillRect(0, 0, 512, 512);

  // Concrete segment arch ribs along the tunnel length (V axis)
  for (let y = 0; y < 512; y += 64) {
    ctx.fillStyle = '#1f242d';
    ctx.fillRect(0, y, 512, 10);
    ctx.fillStyle = '#3c4352';
    ctx.fillRect(0, y + 10, 512, 4);
  }

  // Tiled subway lower wall safety bands (near left & right edges of the half-cylinder U=0..1)
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 62, 512);
  ctx.fillRect(450, 0, 62, 512);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(58, 0, 12, 512);
  ctx.fillRect(442, 0, 12, 512);

  // Glowing overhead fluorescent strip lights along the center arch crown (U ~ 0.5)
  for (let y = 18; y < 512; y += 64) {
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(236, y, 40, 34);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
    ctx.fillRect(222, y - 4, 68, 42);
  }

  return toTexture(canvas, 1, 4);
}
