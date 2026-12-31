import * as THREE from 'three';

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
  tex.anisotropy = 8;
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

  // Dark brushed industrial steel sign backing
  const bgGrad = ctx.createLinearGradient(0, 0, 0, 256);
  bgGrad.addColorStop(0, '#1e293b');
  bgGrad.addColorStop(0.5, '#0f172a');
  bgGrad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 512, 256);

  // Top & bottom diagonal magenta/dark warning chevron strips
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

  // Metallic inner bezel
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 36, 492, 180);

  // Corner rivet bolts
  ctx.fillStyle = '#94a3b8';
  for (const [rx, ry] of [
    [24, 50],
    [488, 50],
    [24, 202],
    [488, 202],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Helper to draw a crisp glowing downward arrow
  const drawDownArrow = (cx: number, cy: number, scale: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 18;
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

  // Three prominent downward arrows (left, center-large, right) + bold DUCK label
  drawDownArrow(92, 126, 0.92);
  drawDownArrow(420, 126, 0.92);

  // Center big downward arrow + "DUCK" badge
  ctx.save();
  ctx.shadowColor = '#f472b6';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px "Inter", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DUCK', 256, 86);
  ctx.restore();

  // Wide chevron arrow right underneath "DUCK"
  ctx.save();
  ctx.shadowColor = '#22d3ee';
  ctx.shadowBlur = 20;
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

  // High-contrast yellow/black hazard diagonal stripe background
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

  // Dark center plaque so arrows & JUMP text pop unmistakably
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
    ctx.shadowColor = '#fde047';
    ctx.shadowBlur = 14;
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

/**
 * Realistic subway train front cab face texture (LED destination board, tinted cab glass, wipers, safety stripes).
 */
export function createTrainFrontTexture(livery: TrainLivery): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);

  // Metallic silver/body gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, livery.secondary);
  grad.addColorStop(0.55, livery.primary);
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle vertical panel seam lines
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 476, 476);

  // Top LED destination display box
  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.roundRect(72, 34, 368, 66, 10);
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.save();
  ctx.shadowColor = livery.routeColor;
  ctx.shadowBlur = 12;
  ctx.fillStyle = livery.routeColor;
  ctx.font = 'bold 34px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(livery.routeLabel, 256, 68);
  ctx.restore();

  // Wide panoramic tinted cab windshield + center emergency door frame
  const glassGrad = ctx.createLinearGradient(60, 120, 452, 270);
  glassGrad.addColorStop(0, '#0f172a');
  glassGrad.addColorStop(0.35, '#1e3a5f');
  glassGrad.addColorStop(0.55, '#0b1120');
  glassGrad.addColorStop(1, '#172554');
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.roundRect(44, 122, 424, 152, 16);
  ctx.fill();

  // Diagonal glossy glass highlight reflection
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
  ctx.beginPath();
  ctx.moveTo(205, 110);
  ctx.lineTo(235, 110);
  ctx.lineTo(165, 290);
  ctx.lineTo(135, 290);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Rubber windshield seal + center mullion
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(44, 122, 424, 152, 16);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(246, 122, 20, 152);

  // Windshield wiper blades
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(150, 270);
  ctx.lineTo(105, 195);
  ctx.moveTo(360, 270);
  ctx.lineTo(315, 195);
  ctx.stroke();

  // Bold livery racing stripe below windshield
  ctx.fillStyle = livery.accent;
  ctx.fillRect(0, 298, 512, 26);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 326, 512, 10);

  // Headlight pods (left & right recessed housings)
  for (const hx of [56, 356]) {
    ctx.fillStyle = '#090d1a';
    ctx.beginPath();
    ctx.roundRect(hx, 354, 100, 52, 12);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Bright LED main headlight + red marker tail light
    ctx.save();
    ctx.shadowColor = '#fef08a';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(hx + 34, 380, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(hx + 74, 380, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Front grille + train number badge
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(194, 356, 124, 52);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 26px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('M-408', 256, 383);

  // Bottom yellow/black anti-climber bumper hazard chevrons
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

/**
 * Realistic subway car side wall texture with sliding double doors, tinted passenger windows, and brushed metal ribbing.
 */
export function createTrainSideTexture(livery: TrainLivery): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 256);

  // Brushed stainless-steel / painted body base
  const bodyGrad = ctx.createLinearGradient(0, 0, 0, 256);
  bodyGrad.addColorStop(0, '#cbd5e1');
  bodyGrad.addColorStop(0.18, livery.secondary);
  bodyGrad.addColorStop(0.62, livery.primary);
  bodyGrad.addColorStop(0.88, '#1e293b');
  bodyGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, 1024, 256);

  // Horizontal stainless-steel corrugation ribs along lower flank
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  for (let y = 166; y < 224; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Accent livery stripes
  ctx.fillStyle = livery.accent;
  ctx.fillRect(0, 142, 1024, 16);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 160, 1024, 5);

  // 3 sliding double-door bays + passenger windows between them
  const doorXs = [150, 462, 774];
  for (const dx of doorXs) {
    // Door frame recess
    ctx.fillStyle = '#334155';
    ctx.fillRect(dx, 28, 104, 206);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(dx + 4, 32, 46, 198);
    ctx.fillRect(dx + 54, 32, 46, 198);

    // Door windows with warm interior light tint
    const doorWinGrad = ctx.createLinearGradient(0, 44, 0, 126);
    doorWinGrad.addColorStop(0, '#0f172a');
    doorWinGrad.addColorStop(1, '#334155');
    ctx.fillStyle = doorWinGrad;
    ctx.beginPath();
    ctx.roundRect(dx + 10, 46, 34, 82, 6);
    ctx.roundRect(dx + 60, 46, 34, 82, 6);
    ctx.fill();

    // Door accent stripe continuation
    ctx.fillStyle = livery.accent;
    ctx.fillRect(dx + 4, 142, 46, 16);
    ctx.fillRect(dx + 54, 142, 46, 16);
  }

  // Passenger windows with subtle warm interior glow
  const winXs = [26, 280, 366, 592, 678, 904];
  for (const wx of winXs) {
    const wGrad = ctx.createLinearGradient(wx, 44, wx, 126);
    wGrad.addColorStop(0, '#0b132b');
    wGrad.addColorStop(0.55, '#1e3a5f');
    wGrad.addColorStop(1, '#475569');
    ctx.fillStyle = wGrad;
    ctx.beginPath();
    ctx.roundRect(wx, 44, 96, 80, 10);
    ctx.fill();

    // Subtle warm interior ceiling light strip inside window
    ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
    ctx.fillRect(wx + 10, 52, 76, 8);

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  return toTexture(canvas);
}

/**
 * Embossed gold coin face texture (lightning/star emblem + rim notches).
 */
export function createCoinFaceTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);

  const rad = ctx.createRadialGradient(110, 96, 18, 128, 128, 126);
  rad.addColorStop(0, '#fef08a');
  rad.addColorStop(0.55, '#facc15');
  rad.addColorStop(0.88, '#ca8a04');
  rad.addColorStop(1, '#854d0e');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 256, 256);

  // Outer milled ring
  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp lightning bolt emblem
  ctx.fillStyle = '#fef9c3';
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(142, 54);
  ctx.lineTo(82, 136);
  ctx.lineTo(124, 136);
  ctx.lineTo(110, 202);
  ctx.lineTo(174, 118);
  ctx.lineTo(132, 118);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  return toTexture(canvas);
}

/**
 * Gritty railway ballast gravel & concrete track bed texture.
 */
export function createTrackBedTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#182032';
  ctx.fillRect(0, 0, 512, 512);

  // Deterministic gravel speckles for realistic railway ballast depth
  let s = 1337;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };

  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const sz = 1.5 + rand() * 3.5;
    const shade = Math.floor(24 + rand() * 44);
    ctx.fillStyle = `rgb(${shade}, ${shade + 7}, ${shade + 18})`;
    ctx.fillRect(x, y, sz, sz);
  }

  // Subtle rail bed dark oil channels under the 3 tracks
  ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
  for (const cx of [96, 256, 416]) {
    ctx.fillRect(cx - 42, 0, 84, 512);
  }

  return toTexture(canvas, 1, 18);
}

/**
 * Realistic lit cityscape skyscraper window grid texture.
 */
export function createBuildingFacadeTexture(variant: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 512);
  const bases = ['#131c31', '#172554', '#1e1b4b', '#182235'];
  ctx.fillStyle = bases[variant % bases.length];
  ctx.fillRect(0, 0, 256, 512);

  let s = 9001 + variant * 777;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };

  const litPalette = ['#38bdf8', '#fde68a', '#f472b6', '#e0f2fe', '#fb923c'];

  // Concrete horizontal floor ledges
  for (let y = 16; y < 500; y += 34) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(0, y - 4, 256, 3);
    for (let x = 14; x < 242; x += 38) {
      const lit = rand() < 0.42;
      if (lit) {
        ctx.fillStyle = litPalette[Math.floor(rand() * litPalette.length)];
        ctx.globalAlpha = 0.55 + rand() * 0.45;
      } else {
        ctx.fillStyle = '#090d1a';
        ctx.globalAlpha = 0.85;
      }
      ctx.fillRect(x, y, 24, 20);
      ctx.globalAlpha = 1;
    }
  }

  return toTexture(canvas);
}

/**
 * Bright sunlit daytime railway ballast texture for Light Mode.
 */
export function createDayTrackBedTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 512, 512);

  let s = 4242;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };

  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const sz = 1.5 + rand() * 3.5;
    const shade = Math.floor(155 + rand() * 68);
    ctx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 10})`;
    ctx.fillRect(x, y, sz, sz);
  }

  ctx.fillStyle = 'rgba(71, 85, 105, 0.22)';
  for (const cx of [96, 256, 416]) {
    ctx.fillRect(cx - 42, 0, 84, 512);
  }

  return toTexture(canvas, 1, 18);
}

/**
 * Bright light-colored modern daytime skyscraper facade texture.
 */
export function createDayBuildingFacadeTexture(variant: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 512);
  const bases = ['#f8fafc', '#f1f5f9', '#fef3c7', '#e0f2fe'];
  ctx.fillStyle = bases[variant % bases.length];
  ctx.fillRect(0, 0, 256, 512);

  let s = 7001 + variant * 521;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };

  const windowTints = ['#7dd3fc', '#93c5fd', '#bae6fd', '#60a5fa'];

  for (let y = 16; y < 500; y += 34) {
    ctx.fillStyle = 'rgba(100, 116, 139, 0.16)';
    ctx.fillRect(0, y - 4, 256, 3);
    for (let x = 14; x < 242; x += 38) {
      const tint = windowTints[Math.floor(rand() * windowTints.length)];
      ctx.fillStyle = tint;
      ctx.fillRect(x, y, 24, 20);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 12, y);
      ctx.lineTo(x, y + 12);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, 24, 20);
    }
  }

  return toTexture(canvas);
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
    ctx.save();
    ctx.shadowColor = '#4ade80';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(64, cy + 40);
    ctx.lineTo(128, cy - 24);
    ctx.lineTo(192, cy + 40);
    ctx.stroke();
    ctx.restore();
  }

  return toTexture(canvas);
}

