/**
 * Painterly academy artwork for The Witch's Path. Every scene is drawn at
 * double resolution, with a shared violet / moss / candlelight palette.
 */

import { sisterhoodIcons } from './sisterhoodArt';

const W = 640;
const H = 360;
const SCALE = 2;
type Ctx = CanvasRenderingContext2D;

function create(width: number, height: number, draw: (c: Ctx) => void): string {
  const canvas = document.createElement('canvas');
  canvas.width = width * SCALE;
  canvas.height = height * SCALE;
  const c = canvas.getContext('2d');
  if (!c) return '';
  c.scale(SCALE, SCALE);
  c.imageSmoothingEnabled = true;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  draw(c);
  return canvas.toDataURL('image/png');
}

function linear(c: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]): CanvasGradient {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

function radial(c: Ctx, x: number, y: number, r: number, stops: [number, string][]): CanvasGradient {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + radius, y);
  c.arcTo(x + w, y, x + w, y + h, radius);
  c.arcTo(x + w, y + h, x, y + h, radius);
  c.arcTo(x, y + h, x, y, radius);
  c.arcTo(x, y, x + w, y, radius);
  c.closePath();
}

function fillRR(c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient): void {
  rr(c, x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}

function shadow(c: Ctx, x: number, y: number, rx: number, ry: number, alpha = 0.3): void {
  c.fillStyle = `rgba(2,3,8,${alpha})`;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

function stars(c: Ctx, count: number, maxY: number, seed = 1): void {
  for (let i = 0; i < count; i += 1) {
    c.globalAlpha = 0.22 + ((i * 19 + seed) % 50) / 100;
    c.fillStyle = i % 6 === 0 ? '#ffe2a8' : '#dce9ff';
    c.beginPath();
    c.arc(((i * 97 + seed * 41) % (W - 20)) + 10, ((i * 53 + seed * 29) % maxY) + 8, i % 9 === 0 ? 1.3 : 0.7, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}

function moon(c: Ctx, x: number, y: number, r: number): void {
  c.fillStyle = radial(c, x, y, r * 4, [
    [0, 'rgba(206,228,255,0.3)'],
    [0.5, 'rgba(176,204,255,0.08)'],
    [1, 'rgba(176,204,255,0)'],
  ]);
  c.beginPath();
  c.arc(x, y, r * 4, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = radial(c, x - r * 0.3, y - r * 0.35, r * 1.35, [
    [0, '#fffdf2'],
    [0.72, '#e4ecfb'],
    [1, '#b9c9e3'],
  ]);
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function candle(c: Ctx, x: number, y: number, h = 20): void {
  c.fillStyle = radial(c, x, y - h, 28, [
    [0, 'rgba(255,196,112,0.28)'],
    [1, 'rgba(255,196,112,0)'],
  ]);
  c.beginPath();
  c.arc(x, y - h, 28, 0, Math.PI * 2);
  c.fill();
  fillRR(c, x - 2, y - h, 4, h, 2, '#e4d8c2');
  c.fillStyle = '#ffd884';
  c.beginPath();
  c.moveTo(x, y - h - 7);
  c.quadraticCurveTo(x + 3.5, y - h - 3, x, y - h + 1);
  c.quadraticCurveTo(x - 3.5, y - h - 3, x, y - h - 7);
  c.fill();
}

function leaf(c: Ctx, x: number, y: number, rx: number, ry: number, angle: number, color: string): void {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function shelf(c: Ctx, x: number, y: number, w: number, h: number, rows: number, colors: string[]): void {
  fillRR(c, x, y, w, h, 5, '#2a2030');
  fillRR(c, x + 5, y + 6, w - 10, h - 12, 3, '#15121c');
  for (let row = 0; row < rows; row += 1) {
    const shelfY = y + 18 + row * ((h - 24) / rows);
    c.fillStyle = '#5a4030';
    c.fillRect(x + 7, shelfY, w - 14, 3);
    for (let i = 0; i < Math.floor((w - 22) / 12); i += 1) {
      const bh = 16 + ((i * 7 + row * 5) % 12);
      c.fillStyle = colors[(i + row) % colors.length];
      c.globalAlpha = 0.86;
      c.fillRect(x + 12 + i * 12, shelfY - bh, 6 + (i % 2), bh);
      c.globalAlpha = 1;
    }
  }
}

function bottle(c: Ctx, x: number, y: number, color: string, scale = 1): void {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.fillStyle = 'rgba(255,255,255,0.08)';
  c.beginPath();
  c.ellipse(0, 0, 8, 11, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = color;
  c.globalAlpha = 0.65;
  c.beginPath();
  c.ellipse(0, 2, 5.5, 7.5, 0, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 1;
  c.fillStyle = '#c9bda2';
  c.fillRect(-2, -13, 4, 5);
  c.fillStyle = 'rgba(255,255,255,0.4)';
  c.beginPath();
  c.ellipse(-2, -2, 2, 4, -0.3, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function door(c: Ctx, x: number, y: number, w: number, h: number, color: string, glow = 'rgba(240,180,41,0.5)'): void {
  fillRR(c, x - 4, y - 4, w + 8, h + 8, 7, '#100c14');
  fillRR(c, x, y, w, h, 5, color);
  c.fillStyle = 'rgba(255,255,255,0.05)';
  c.fillRect(x + 6, y + 6, w - 12, h - 12);
  c.fillStyle = glow;
  c.beginPath();
  c.arc(x + w - 8, y + h * 0.55, 2.2, 0, Math.PI * 2);
  c.fill();
}

function finish(c: Ctx): void {
  const rand = (seed: number) => {
    const x = Math.sin(seed * 91.73 + 7.19) * 43758.5453;
    return x - Math.floor(x);
  };
  for (let i = 0; i < 12; i += 1) {
    const x = (i * 173 + 41) % W;
    const y = (i * 97 + 23) % H;
    const r = 48 + ((i * 37) % 74);
    c.fillStyle = radial(c, x, y, r, [
      [0, i % 3 === 0 ? 'rgba(255,196,132,0.025)' : 'rgba(118,154,210,0.02)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 180; i += 1) {
    const x = rand(i + 1) * W;
    const y = rand(i + 47) * H;
    const length = 2 + rand(i + 101) * 10;
    const angle = -0.9 + rand(i + 151) * 1.8;
    c.strokeStyle = i % 5 === 0 ? 'rgba(255,214,160,0.04)' : 'rgba(154,188,228,0.025)';
    c.lineWidth = 0.45 + rand(i + 211) * 1.1;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    c.stroke();
  }
  c.fillStyle = radial(c, W / 2, H / 2, 390, [
    [0, 'rgba(0,0,0,0)'],
    [0.7, 'rgba(0,0,0,0)'],
    [1, 'rgba(0,0,0,0.46)'],
  ]);
  c.fillRect(0, 0, W, H);
}

export function grandLibraryBackground(): string {
  return create(W, H, (c) => {
    c.fillStyle = linear(c, 0, 0, 0, H, [
      [0, '#171121'],
      [0.52, '#22192c'],
      [1, '#160f19'],
    ]);
    c.fillRect(0, 0, W, H);
    c.fillStyle = radial(c, 320, 150, 300, [
      [0, 'rgba(255,204,132,0.09)'],
      [1, 'rgba(255,204,132,0)'],
    ]);
    c.fillRect(0, 0, W, H);

    // Arched window and spiral stair.
    c.fillStyle = '#0a1324';
    c.beginPath();
    c.moveTo(264, 236);
    c.lineTo(264, 70);
    c.quadraticCurveTo(320, 12, 376, 70);
    c.lineTo(376, 236);
    c.closePath();
    c.fill();
    c.save();
    c.beginPath();
    c.moveTo(272, 230);
    c.lineTo(272, 76);
    c.quadraticCurveTo(320, 24, 368, 76);
    c.lineTo(368, 230);
    c.closePath();
    c.clip();
    c.fillStyle = linear(c, 0, 30, 0, 230, [[0, '#16264a'], [1, '#1c2d45']]);
    c.fillRect(260, 20, 130, 220);
    moon(c, 340, 84, 16);
    stars(c, 12, 120, 5);
    c.restore();
    c.strokeStyle = '#6e5335';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(264, 232);
    c.lineTo(264, 70);
    c.quadraticCurveTo(320, 12, 376, 70);
    c.lineTo(376, 232);
    c.stroke();
    c.strokeStyle = 'rgba(235,199,133,0.4)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(320, 22);
    c.lineTo(320, 232);
    c.moveTo(265, 154);
    c.lineTo(375, 154);
    c.stroke();

    c.strokeStyle = '#46342c';
    c.lineWidth = 6;
    for (let i = 0; i < 8; i += 1) {
      const y = 292 - i * 24;
      c.beginPath();
      c.moveTo(28 + i * 13, y);
      c.lineTo(196 + i * 8, y);
      c.stroke();
    }
    c.strokeStyle = '#6a4b33';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(20, 300);
    c.lineTo(180, 100);
    c.stroke();

    shelf(c, 8, 28, 178, 230, 5, ['#7b5560', '#4e6e66', '#8a7049', '#5d6283', '#75604a']);
    shelf(c, 452, 34, 168, 224, 5, ['#5d6283', '#7b5560', '#4e6e66', '#8a7049', '#6f5942']);

    // Fireplace right.
    fillRR(c, 500, 254, 104, 90, 6, '#20151b');
    fillRR(c, 510, 266, 84, 78, 4, '#0b080b');
    c.fillStyle = radial(c, 552, 312, 80, [[0, 'rgba(255,150,72,0.3)'], [1, 'rgba(255,150,72,0)']]);
    c.fillRect(470, 230, 164, 124);
    c.fillStyle = '#c56a35';
    c.beginPath();
    c.moveTo(552, 336);
    c.quadraticCurveTo(534, 306, 552, 284);
    c.quadraticCurveTo(570, 306, 566, 336);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffd27d';
    c.beginPath();
    c.moveTo(552, 333);
    c.quadraticCurveTo(542, 314, 553, 300);
    c.quadraticCurveTo(563, 314, 560, 333);
    c.closePath();
    c.fill();

    // Desk and index.
    shadow(c, 342, 334, 144, 13, 0.4);
    fillRR(c, 238, 268, 212, 15, 4, '#5a3e2b');
    fillRR(c, 252, 283, 12, 48, 2, '#2c1d18');
    fillRR(c, 424, 283, 12, 48, 2, '#2c1d18');
    c.fillStyle = '#7b5b3e';
    c.fillRect(240, 265, 208, 3);
    // Index device.
    fillRR(c, 304, 232, 48, 36, 4, '#2b3b44');
    fillRR(c, 310, 238, 36, 24, 3, '#111820');
    c.strokeStyle = 'rgba(240,193,111,0.7)';
    c.lineWidth = 1.2;
    for (let i = 0; i < 5; i += 1) {
      c.beginPath();
      c.arc(320 + (i % 3) * 10, 246 + Math.floor(i / 3) * 9, 2.4, 0, Math.PI * 2);
      c.stroke();
    }
    candle(c, 264, 266, 18);
    candle(c, 410, 266, 18);

    // Floating books.
    for (const [x, y, a] of [[210, 92, -0.2], [430, 108, 0.18], [390, 62, -0.1], [130, 120, 0.22]]) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      fillRR(c, 0, 0, 28, 9, 2, '#7b5560');
      c.fillStyle = 'rgba(255,226,170,0.35)';
      c.fillRect(3, 3, 20, 1.5);
      c.restore();
      c.fillStyle = radial(c, x, y + 4, 20, [[0, 'rgba(196,167,255,0.12)'], [1, 'rgba(196,167,255,0)']]);
      c.beginPath();
      c.arc(x, y + 4, 20, 0, Math.PI * 2);
      c.fill();
    }

    // Door to entrance.
    door(c, 566, 150, 64, 150, '#3b2b2b', 'rgba(240,180,41,0.68)');
    c.fillStyle = '#e6c27a';
    c.beginPath();
    c.arc(618, 226, 2.6, 0, Math.PI * 2);
    c.fill();

    // Noticeboard.
    fillRR(c, 30, 64, 90, 68, 4, '#3b2a24');
    fillRR(c, 36, 70, 78, 56, 2, '#c9b58d');
    c.fillStyle = 'rgba(74,52,48,0.5)';
    for (let i = 0; i < 4; i += 1) c.fillRect(42, 78 + i * 11, 54 - (i % 2) * 12, 2);
    finish(c);
  });
}

export function academyEntranceBackground(): string {
  return create(W, H, (c) => {
    c.fillStyle = linear(c, 0, 0, 0, 250, [[0, '#11162b'], [0.55, '#3a2d48'], [1, '#8a5b58']]);
    c.fillRect(0, 0, W, H);
    stars(c, 34, 130, 9);
    moon(c, 522, 56, 20);
    c.fillStyle = 'rgba(255,180,130,0.13)';
    c.beginPath();
    c.ellipse(320, 210, 320, 70, 0, 0, Math.PI * 2);
    c.fill();

    // Distant academy towers.
    c.fillStyle = '#181427';
    for (const [x, w, h] of [[70, 42, 110], [120, 28, 82], [470, 36, 96], [520, 52, 124], [584, 30, 74]]) {
      c.fillRect(x, 170 - h, w, h + 90);
      c.beginPath();
      c.moveTo(x - 5, 170 - h);
      c.lineTo(x + w / 2, 132 - h);
      c.lineTo(x + w + 5, 170 - h);
      c.fill();
    }

    // Ground and path.
    c.fillStyle = linear(c, 0, 248, 0, H, [[0, '#2d2a2a'], [1, '#111014']]);
    c.fillRect(0, 244, W, H - 244);
    c.fillStyle = 'rgba(149,141,126,0.2)';
    c.beginPath();
    c.moveTo(286, 244);
    c.lineTo(354, 244);
    c.lineTo(432, 360);
    c.lineTo(208, 360);
    c.closePath();
    c.fill();
    for (let i = 0; i < 8; i += 1) {
      c.fillStyle = 'rgba(190,180,160,0.06)';
      c.beginPath();
      c.ellipse(230 + (i * 47) % 190, 270 + (i * 29) % 70, 14 + (i % 3) * 4, 3, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Gate.
    fillRR(c, 254, 102, 132, 156, 6, '#1b1722');
    fillRR(c, 264, 112, 112, 146, 4, '#0c1018');
    c.strokeStyle = '#6e5b45';
    c.lineWidth = 3;
    for (let x = 280; x < 376; x += 18) {
      c.beginPath();
      c.moveTo(x, 116);
      c.lineTo(x, 254);
      c.stroke();
    }
    c.strokeStyle = 'rgba(235,199,133,0.4)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(268, 172);
    c.lineTo(372, 172);
    c.stroke();

    // Statues.
    for (const x of [166, 474]) {
      shadow(c, x, 318, 34, 8, 0.32);
      fillRR(c, x - 22, 294, 44, 25, 4, '#4a4140');
      c.fillStyle = '#6a625d';
      c.beginPath();
      c.moveTo(x - 16, 298);
      c.quadraticCurveTo(x - 12, 246, x, 238);
      c.quadraticCurveTo(x + 12, 246, x + 16, 298);
      c.closePath();
      c.fill();
      c.beginPath();
      c.arc(x, 230, 12, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(240,193,111,0.55)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, 234, 6, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = radial(c, x, 228, 36, [[0, 'rgba(255,200,120,0.2)'], [1, 'rgba(255,200,120,0)']]);
      c.beginPath();
      c.arc(x, 228, 36, 0, Math.PI * 2);
      c.fill();
    }

    // Plaque and pedestal.
    fillRR(c, 292, 264, 56, 28, 3, '#4b4038');
    c.fillStyle = 'rgba(240,220,180,0.45)';
    for (let i = 0; i < 3; i += 1) c.fillRect(300, 272 + i * 6, 38 - i * 8, 1.5);
    fillRR(c, 570, 286, 28, 32, 4, '#49403b');
    fillRR(c, 566, 280, 36, 8, 3, '#5c5149');

    // Ivy.
    for (let i = 0; i < 16; i += 1) {
      leaf(c, 20 + ((i * 37) % 180), 120 + ((i * 19) % 120), 4, 7, i * 0.7, i % 2 ? '#3f6651' : '#52755c');
      leaf(c, 430 + ((i * 31) % 170), 130 + ((i * 23) % 110), 4, 7, -i * 0.6, i % 2 ? '#3f6651' : '#52755c');
    }
    finish(c);
  });
}

export function alchemyLabBackground(): string {
  return create(W, H, (c) => {
    c.fillStyle = linear(c, 0, 0, 0, H, [[0, '#0d2022'], [0.55, '#17292a'], [1, '#101817']]);
    c.fillRect(0, 0, W, H);
    c.fillStyle = radial(c, 320, 250, 260, [[0, 'rgba(111,224,190,0.09)'], [1, 'rgba(111,224,190,0)']]);
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#1d302f';
    c.fillRect(0, 236, W, 124);
    c.fillStyle = '#2b4542';
    c.fillRect(0, 230, W, 8);

    shelf(c, 18, 34, 172, 200, 4, ['#7b5560', '#4e6e66', '#8a7049', '#5d6283']);
    shelf(c, 470, 38, 150, 190, 4, ['#4e6e66', '#8a7049', '#5d6283', '#7b5560']);
    for (let i = 0; i < 12; i += 1) {
      bottle(c, 28 + (i % 6) * 26, 78 + Math.floor(i / 6) * 82, i % 2 ? '#4fd1c5' : '#c4a7ff', 0.8);
      bottle(c, 480 + (i % 5) * 25, 84 + Math.floor(i / 5) * 76, i % 2 ? '#f0b429' : '#7b5560', 0.72);
    }

    // Distillation apparatus.
    c.strokeStyle = 'rgba(181,220,219,0.6)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(218, 162);
    c.lineTo(218, 248);
    c.lineTo(250, 248);
    c.stroke();
    c.fillStyle = 'rgba(79,209,197,0.2)';
    c.beginPath();
    c.ellipse(218, 248, 14, 8, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#d7c49f';
    c.fillRect(204, 156, 28, 8);
    c.strokeStyle = 'rgba(210,230,230,0.35)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(218, 140, 18, 0.3, Math.PI * 1.7);
    c.stroke();

    // Central cauldron.
    shadow(c, 340, 334, 74, 10, 0.42);
    c.strokeStyle = '#394644';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(312, 306);
    c.lineTo(304, 332);
    c.moveTo(368, 306);
    c.lineTo(376, 332);
    c.stroke();
    fillRR(c, 298, 284, 84, 38, 20, linear(c, 0, 284, 0, 322, [[0, '#344341'], [1, '#151d1e']]));
    c.fillStyle = '#0d1718';
    c.beginPath();
    c.ellipse(340, 286, 41, 11, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = radial(c, 340, 286, 36, [[0, '#c4a7ff'], [0.5, '#7f6bd0'], [1, '#4e418c']]);
    c.beginPath();
    c.ellipse(340, 286, 34, 8, 0, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 3; i += 1) {
      c.strokeStyle = `rgba(196,167,255,${0.3 - i * 0.07})`;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(330 + i * 10, 274 - i * 5);
      c.bezierCurveTo(320 + i * 10, 252 - i * 5, 352 + i * 6, 242 - i * 8, 338 + i * 8, 218 - i * 7);
      c.stroke();
    }

    // Work table.
    shadow(c, 126, 326, 92, 9, 0.3);
    fillRR(c, 38, 258, 188, 13, 4, '#5d432e');
    fillRR(c, 56, 271, 8, 56, 2, '#2c1d18');
    fillRR(c, 198, 271, 8, 56, 2, '#2c1d18');
    c.fillStyle = '#7b5a3c';
    c.fillRect(40, 255, 184, 3);
    // Mortar and pestle.
    c.fillStyle = '#8b8d86';
    c.beginPath();
    c.ellipse(88, 248, 16, 6, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(88, 238, 16, 10, 0, Math.PI, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#a9aaa1';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(100, 232);
    c.lineTo(112, 218);
    c.stroke();
    // Recipe book.
    c.save();
    c.translate(148, 238);
    c.rotate(-0.08);
    fillRR(c, 0, 0, 54, 19, 3, '#d8c7a4');
    c.fillStyle = '#a88f68';
    c.fillRect(6, 5, 40, 1.5);
    c.fillRect(6, 10, 34, 1.5);
    c.restore();
    candle(c, 214, 256, 16);

    // Ingredient cabinet and drawer.
    fillRR(c, 496, 232, 96, 84, 4, '#2c2324');
    c.fillStyle = '#171214';
    c.fillRect(502, 238, 84, 32);
    c.fillRect(502, 276, 84, 32);
    c.fillStyle = '#6f5638';
    c.fillRect(538, 252, 12, 3);
    c.fillRect(538, 292, 12, 3);

    door(c, 18, 150, 54, 120, '#2b3b35', 'rgba(111,224,190,0.6)');
    candle(c, 430, 220, 20);
    finish(c);
  });
}

export function spellcraftClassroomBackground(): string {
  return create(W, H, (c) => {
    c.fillStyle = linear(c, 0, 0, 0, H, [[0, '#111a32'], [0.55, '#1b2340'], [1, '#121522']]);
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#202a44';
    c.fillRect(0, 238, W, 122);
    c.fillStyle = '#33405c';
    c.fillRect(0, 232, W, 7);

    // Chalkboard.
    fillRR(c, 168, 38, 304, 156, 5, '#5d432e');
    fillRR(c, 176, 46, 288, 140, 3, '#1b2b2a');
    c.strokeStyle = 'rgba(225,238,220,0.45)';
    c.lineWidth = 1.2;
    for (let i = 0; i < 4; i += 1) {
      c.beginPath();
      c.arc(228 + i * 46, 100 + (i % 2) * 22, 12, 0, Math.PI * 2);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(198, 146);
    c.lineTo(432, 146);
    c.stroke();
    c.font = 'italic 13px Georgia, serif';
    c.fillStyle = 'rgba(225,238,220,0.45)';
    c.fillText('intention  ·  symbol  ·  energy', 210, 170);

    // Floating candles.
    for (const [x, y] of [[100, 78], [130, 130], [506, 86], [540, 140], [310, 24]]) candle(c, x, y, 14);

    // Rune table.
    shadow(c, 482, 326, 88, 10, 0.32);
    fillRR(c, 408, 260, 166, 13, 4, '#4a3341');
    fillRR(c, 426, 273, 8, 50, 2, '#291c24');
    fillRR(c, 548, 273, 8, 50, 2, '#291c24');
    c.fillStyle = '#6b4a5f';
    c.fillRect(410, 257, 162, 3);
    c.strokeStyle = 'rgba(196,167,255,0.55)';
    c.lineWidth = 1.4;
    for (let i = 0; i < 4; i += 1) {
      const x = 438 + i * 32;
      c.beginPath();
      c.arc(x, 243, 8, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(x - 4, 243);
      c.lineTo(x + 4, 243);
      c.moveTo(x, 239);
      c.lineTo(x, 247);
      c.stroke();
    }

    // Desks.
    for (const [x, y] of [[58, 270], [206, 286], [354, 286], [502, 270]]) {
      fillRR(c, x, y, 76, 10, 3, '#523b2b');
      fillRR(c, x + 6, y + 10, 6, 38, 2, '#2a1d18');
      fillRR(c, x + 64, y + 10, 6, 38, 2, '#2a1d18');
    }

    // High shelf and cabinet.
    shelf(c, 20, 48, 118, 160, 3, ['#5d6283', '#7b5560', '#4e6e66']);
    fillRR(c, 554, 184, 70, 84, 4, '#2b2130');
    c.fillStyle = '#15101b';
    c.fillRect(560, 190, 58, 32);
    c.fillRect(560, 228, 58, 32);

    // Mural of four elements.
    fillRR(c, 20, 232, 118, 62, 6, '#161b2b');
    c.strokeStyle = 'rgba(240,193,111,0.42)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(80, 263, 22, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(80, 245);
    c.lineTo(94, 270);
    c.lineTo(66, 270);
    c.closePath();
    c.stroke();

    door(c, 576, 130, 52, 100, '#2c2435', 'rgba(196,167,255,0.6)');
    finish(c);
  });
}

export function familiarsGardenBackground(): string {
  return create(W, H, (c) => {
    c.fillStyle = linear(c, 0, 0, 0, 260, [[0, '#071324'], [0.5, '#102b39'], [1, '#1b3b3b']]);
    c.fillRect(0, 0, W, H);
    stars(c, 30, 170, 7);
    moon(c, 520, 54, 24);
    c.fillStyle = 'rgba(65,112,112,0.16)';
    c.beginPath();
    c.ellipse(160, 100, 100, 34, -0.2, 0, Math.PI * 2);
    c.ellipse(390, 84, 120, 40, 0.1, 0, Math.PI * 2);
    c.fill();

    // Low wall and ground.
    c.fillStyle = '#263c3b';
    c.fillRect(0, 210, W, 48);
    c.fillStyle = '#36544e';
    c.fillRect(0, 205, W, 7);
    c.fillStyle = linear(c, 0, 250, 0, H, [[0, '#2b4339'], [1, '#101e19']]);
    c.fillRect(0, 250, W, H - 250);
    c.fillStyle = 'rgba(103,130,120,0.28)';
    c.beginPath();
    c.moveTo(240, 250);
    c.lineTo(404, 250);
    c.lineTo(470, 360);
    c.lineTo(170, 360);
    c.closePath();
    c.fill();

    // Fountain.
    shadow(c, 160, 322, 70, 10, 0.35);
    c.fillStyle = '#3d5b58';
    c.beginPath();
    c.ellipse(160, 300, 66, 22, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(138,218,207,0.42)';
    c.beginPath();
    c.ellipse(160, 298, 56, 16, 0, 0, Math.PI * 2);
    c.fill();
    fillRR(c, 148, 238, 24, 60, 4, '#4d6c68');
    c.fillStyle = '#6f8d86';
    c.beginPath();
    c.ellipse(160, 238, 18, 6, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(170,232,223,0.4)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.ellipse(160, 298, 38, 10, 0, 0, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < 4; i += 1) {
      c.strokeStyle = `rgba(170,232,223,${0.28 - i * 0.05})`;
      c.beginPath();
      c.moveTo(154 + i * 4, 242);
      c.quadraticCurveTo(144 + i * 6, 266, 168 + i * 4, 292);
      c.stroke();
    }

    // Tree and hollow.
    c.fillStyle = '#1b2823';
    c.beginPath();
    c.moveTo(492, 316);
    c.quadraticCurveTo(470, 220, 500, 80);
    c.quadraticCurveTo(534, 36, 584, 74);
    c.quadraticCurveTo(604, 220, 574, 316);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(112,150,127,0.25)';
    c.lineWidth = 3;
    for (let i = 0; i < 5; i += 1) {
      c.beginPath();
      c.moveTo(508 + i * 8, 300);
      c.quadraticCurveTo(494 + i * 8, 180, 530 + i * 4, 82);
      c.stroke();
    }
    c.fillStyle = '#070d0b';
    c.beginPath();
    c.ellipse(536, 238, 18, 28, 0.08, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = radial(c, 536, 238, 30, [[0, 'rgba(196,167,255,0.12)'], [1, 'rgba(196,167,255,0)']]);
    c.beginPath();
    c.arc(536, 238, 30, 0, Math.PI * 2);
    c.fill();

    // Bench.
    fillRR(c, 330, 284, 96, 10, 3, '#5b4331');
    fillRR(c, 340, 294, 6, 30, 2, '#2c1f19');
    fillRR(c, 410, 294, 6, 30, 2, '#2c1f19');
    c.fillStyle = '#7b5b3f';
    c.fillRect(332, 281, 92, 3);

    // Birdbath and mushroom circle.
    fillRR(c, 292, 260, 8, 52, 3, '#4b625c');
    c.fillStyle = '#5e7d74';
    c.beginPath();
    c.ellipse(296, 260, 28, 8, 0, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 7; i += 1) {
      const x = 50 + ((i * 37) % 110);
      const y = 300 + ((i * 19) % 40);
      c.strokeStyle = '#c7c0b0';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y - 8);
      c.stroke();
      c.fillStyle = i % 3 === 0 ? '#8fb6d8' : '#c4a7ff';
      c.beginPath();
      c.ellipse(x, y - 11, 7, 4, 0, 0, Math.PI * 2);
      c.fill();
    }
    // Cat statue.
    c.fillStyle = '#5d5b59';
    c.beginPath();
    c.ellipse(584, 286, 13, 18, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(584, 264, 10, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(576, 258);
    c.lineTo(574, 246);
    c.lineTo(583, 253);
    c.moveTo(592, 258);
    c.lineTo(594, 246);
    c.lineTo(585, 253);
    c.fill();

    // Flowers.
    for (let i = 0; i < 20; i += 1) {
      const x = 24 + ((i * 47) % 580);
      const y = 278 + ((i * 29) % 66);
      c.strokeStyle = '#4f7a5e';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y - 8);
      c.stroke();
      c.fillStyle = i % 4 === 0 ? '#e6b8d4' : i % 3 === 0 ? '#c4a7ff' : '#9fc6b9';
      c.beginPath();
      c.arc(x, y - 10, 2.2, 0, Math.PI * 2);
      c.fill();
    }
    finish(c);
  });
}

export function greenhouseBackground(): string {
  return create(W, H, (c) => {
    c.fillStyle = linear(c, 0, 0, 0, H, [[0, '#0c1b26'], [0.55, '#183137'], [1, '#0f1b1a']]);
    c.fillRect(0, 0, W, H);
    // Glasshouse frame.
    c.fillStyle = 'rgba(142,192,190,0.08)';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(W, 0);
    c.lineTo(W, 300);
    c.lineTo(0, 300);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(177,210,205,0.2)';
    c.lineWidth = 2;
    for (let x = 0; x <= W; x += 80) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, 300);
      c.stroke();
    }
    for (let y = 60; y < 300; y += 70) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(W, y);
      c.stroke();
    }
    c.strokeStyle = 'rgba(177,210,205,0.14)';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(320, 300);
    c.moveTo(W, 0);
    c.lineTo(320, 300);
    c.stroke();

    // Ground and path.
    c.fillStyle = linear(c, 0, 292, 0, H, [[0, '#23362c'], [1, '#0d1712']]);
    c.fillRect(0, 290, W, H - 290);
    c.fillStyle = 'rgba(124,147,129,0.2)';
    c.beginPath();
    c.ellipse(320, 332, 150, 22, 0, 0, Math.PI * 2);
    c.fill();

    // Planters.
    for (const x of [40, 236, 430]) {
      fillRR(c, x, 268, 150, 54, 10, linear(c, 0, 268, 0, 322, [[0, '#3b3328'], [1, '#201b16']]));
      fillRR(c, x + 4, 264, 142, 10, 5, '#594b38');
    }
    // Moonflowers.
    for (let i = 0; i < 9; i += 1) {
      const x = 260 + i * 14;
      c.strokeStyle = '#6f9473';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(x, 280);
      c.quadraticCurveTo(x + (i % 2 ? 8 : -8), 250, x + (i % 2 ? 2 : -2), 228);
      c.stroke();
      c.fillStyle = 'rgba(240,242,255,0.9)';
      for (let p = 0; p < 6; p += 1) {
        const a = (p / 6) * Math.PI * 2;
        leaf(c, x + Math.cos(a) * 4, 226 + Math.sin(a) * 4, 3.6, 1.8, a, 'rgba(240,242,255,0.8)');
      }
      c.fillStyle = '#f0b429';
      c.beginPath();
      c.arc(x, 226, 1.8, 0, Math.PI * 2);
      c.fill();
    }
    // Other plants.
    for (let i = 0; i < 14; i += 1) {
      leaf(c, 60 + ((i * 37) % 120), 250 + ((i * 17) % 26), 6, 3, i * 0.8, i % 2 ? '#4f7a5e' : '#6f9473');
      leaf(c, 450 + ((i * 29) % 110), 248 + ((i * 17) % 28), 6, 3, -i * 0.7, i % 2 ? '#4f7a5e' : '#6f9473');
    }

    // Sleeping sunflower.
    c.strokeStyle = '#6f9473';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(490, 280);
    c.quadraticCurveTo(500, 230, 490, 190);
    c.stroke();
    c.fillStyle = '#8a6b3e';
    c.beginPath();
    c.arc(490, 184, 13, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#d7b45e';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      leaf(c, 490 + Math.cos(a) * 17, 184 + Math.sin(a) * 17, 8, 3, a, '#c9a24a');
    }
    c.fillStyle = 'rgba(240,193,111,0.12)';
    c.beginPath();
    c.arc(490, 184, 32, 0, Math.PI * 2);
    c.fill();

    // Watering system.
    c.strokeStyle = 'rgba(178,202,200,0.45)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 122);
    c.lineTo(200, 122);
    c.lineTo(200, 152);
    c.stroke();
    c.fillStyle = '#738b86';
    c.beginPath();
    c.arc(200, 156, 5, 0, Math.PI * 2);
    c.fill();

    // Seed cabinet.
    fillRR(c, 18, 168, 100, 96, 4, '#2c2324');
    c.fillStyle = '#171214';
    for (let i = 0; i < 3; i += 1) c.fillRect(24, 174 + i * 30, 88, 24);
    c.fillStyle = 'rgba(240,193,111,0.5)';
    for (let i = 0; i < 3; i += 1) c.fillRect(60, 184 + i * 30, 14, 2);

    // Fallen branches.
    c.strokeStyle = '#4b3324';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(360, 306);
    c.lineTo(450, 286);
    c.moveTo(404, 298);
    c.lineTo(420, 270);
    c.stroke();

    // Glowing plant.
    c.fillStyle = radial(c, 320, 246, 40, [[0, 'rgba(196,167,255,0.26)'], [1, 'rgba(196,167,255,0)']]);
    c.beginPath();
    c.arc(320, 246, 40, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#b69ad9';
    c.beginPath();
    c.ellipse(320, 248, 8, 12, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#d8c7ff';
    c.lineWidth = 1.2;
    for (let i = 0; i < 4; i += 1) {
      c.beginPath();
      c.moveTo(316 + i * 3, 244);
      c.lineTo(316 + i * 3, 222 - i * 4);
      c.stroke();
    }

    door(c, 560, 138, 62, 150, '#283f39', 'rgba(111,224,190,0.6)');
    finish(c);
  });
}

export function academyCourtyardBackground(): string {
  return create(W, H, (c) => {
    c.fillStyle = linear(c, 0, 0, 0, 240, [[0, '#071125'], [0.48, '#12233a'], [1, '#31434a']]);
    c.fillRect(0, 0, W, H);
    stars(c, 42, 185, 13);
    moon(c, 92, 52, 18);

    // The academy's towers beyond the courtyard wall.
    c.fillStyle = '#111a2b';
    for (const [x, w, h] of [[236, 42, 86], [278, 26, 62], [512, 34, 76], [552, 48, 104], [610, 24, 54]]) {
      c.fillRect(x, 182 - h, w, h + 70);
      c.beginPath();
      c.moveTo(x - 4, 182 - h);
      c.lineTo(x + w / 2, 152 - h);
      c.lineTo(x + w + 4, 182 - h);
      c.fill();
    }
    for (let i = 0; i < 12; i += 1) {
      c.fillStyle = i % 3 === 0 ? 'rgba(240,193,111,0.5)' : 'rgba(196,167,255,0.25)';
      c.fillRect(252 + (i * 37) % 330, 136 + (i * 23) % 80, 2, 3);
    }

    // Courtyard wall.
    c.fillStyle = '#242b34';
    c.fillRect(0, 176, W, 82);
    c.fillStyle = '#353c43';
    c.fillRect(0, 172, W, 7);
    c.fillStyle = '#1a2029';
    for (let i = 0; i < 7; i += 1) {
      c.fillRect(24 + i * 92, 194, 62, 5);
      c.fillRect(24 + i * 92, 216, 62, 5);
    }

    // Ground and worn paths.
    c.fillStyle = linear(c, 0, 250, 0, H, [[0, '#303a3a'], [1, '#10171b']]);
    c.fillRect(0, 250, W, H - 250);
    c.fillStyle = 'rgba(183,174,152,0.15)';
    c.beginPath();
    c.ellipse(320, 330, 250, 34, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(218,206,184,0.12)';
    c.lineWidth = 2;
    for (let i = 0; i < 6; i += 1) {
      c.beginPath();
      c.ellipse(320, 330, 104 + i * 31, 14 + i * 6, 0, 0, Math.PI * 2);
      c.stroke();
    }

    // Fountain.
    shadow(c, 324, 334, 88, 12, 0.42);
    c.fillStyle = '#3a4c50';
    c.beginPath();
    c.ellipse(324, 304, 72, 24, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#18282c';
    c.beginPath();
    c.ellipse(324, 302, 59, 16, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(163,208,210,0.28)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.ellipse(324, 302, 40, 10, 0, 0, Math.PI * 2);
    c.stroke();
    fillRR(c, 306, 244, 36, 64, 8, '#4e6265');
    c.fillStyle = '#6e8787';
    c.beginPath();
    c.ellipse(324, 244, 24, 7, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#162427';
    c.beginPath();
    c.ellipse(324, 244, 16, 4, 0, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 4; i += 1) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      c.strokeStyle = 'rgba(156,196,198,0.2)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(324 + Math.cos(a) * 56, 302 + Math.sin(a) * 15);
      c.lineTo(324 + Math.cos(a) * 84, 302 + Math.sin(a) * 26);
      c.stroke();
    }

    // Four empty pedestals.
    for (let i = 0; i < 4; i += 1) {
      const x = 430 + i * 45;
      const h = 44 + (i % 2) * 8;
      shadow(c, x, 306, 22, 5, 0.35);
      fillRR(c, x - 15, 306 - h, 30, h, 4, '#4a4b4b');
      fillRR(c, x - 19, 302 - h, 38, 8, 3, '#68635b');
      c.fillStyle = i === 0 ? '#8a7049' : i === 1 ? '#7b4b3e' : i === 2 ? '#4e6e82' : '#6f7f8a';
      c.beginPath();
      c.arc(x, 294 - h, 5, 0, Math.PI * 2);
      c.fill();
    }

    // Sundial.
    fillRR(c, 146, 280, 54, 10, 3, '#5d5d56');
    c.fillStyle = '#77766a';
    c.beginPath();
    c.ellipse(173, 280, 30, 11, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#9b9888';
    c.beginPath();
    c.ellipse(173, 278, 23, 7, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#4c4a43';
    c.lineWidth = 1.4;
    for (let i = 0; i < 4; i += 1) {
      const a = i * Math.PI / 2;
      c.beginPath();
      c.moveTo(173 + Math.cos(a) * 3, 278 + Math.sin(a) * 2);
      c.lineTo(173 + Math.cos(a) * 18, 278 + Math.sin(a) * 5);
      c.stroke();
    }
    c.strokeStyle = '#b7a477';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(173, 278);
    c.lineTo(188, 250);
    c.stroke();

    // Map plaque.
    fillRR(c, 24, 218, 94, 70, 4, '#2b211d');
    fillRR(c, 30, 224, 82, 58, 2, '#b8a77f');
    c.strokeStyle = 'rgba(74,54,38,0.55)';
    c.lineWidth = 1;
    for (let i = 0; i < 4; i += 1) c.strokeRect(40 + i * 15, 238 + (i % 2) * 8, 12, 12);
    c.fillStyle = '#6d4b35';
    c.beginPath();
    c.arc(94, 252, 3, 0, Math.PI * 2);
    c.fill();

    // Weathered statue.
    shadow(c, 234, 296, 24, 6, 0.35);
    fillRR(c, 224, 278, 20, 18, 3, '#4b4c4a');
    c.fillStyle = '#66655e';
    c.beginPath();
    c.moveTo(218, 280);
    c.quadraticCurveTo(224, 218, 234, 210);
    c.quadraticCurveTo(244, 218, 250, 280);
    c.closePath();
    c.fill();
    c.beginPath();
    c.arc(234, 202, 10, 0, Math.PI * 2);
    c.fill();

    // Garden arch and entrance path.
    c.strokeStyle = '#3b4545';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(584, 306);
    c.lineTo(584, 196);
    c.quadraticCurveTo(609, 174, 634, 196);
    c.lineTo(634, 306);
    c.stroke();
    fillRR(c, 0, 306, 92, 54, 0, '#121a1e');
    c.strokeStyle = 'rgba(240,193,111,0.35)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(18, 330);
    c.lineTo(72, 330);
    c.stroke();

    // The sunken stair beneath the fountain.
    c.fillStyle = '#090f16';
    c.beginPath();
    c.moveTo(286, 334);
    c.lineTo(354, 334);
    c.lineTo(366, 360);
    c.lineTo(274, 360);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(185,213,255,0.25)';
    c.lineWidth = 1.3;
    for (let i = 0; i < 4; i += 1) {
      c.beginPath();
      c.moveTo(286 + i * 10, 342 + i * 4);
      c.lineTo(354 - i * 6, 342 + i * 4);
      c.stroke();
    }
    for (let i = 0; i < 6; i += 1) {
      c.fillStyle = 'rgba(240,193,111,0.5)';
      c.beginPath();
      c.arc(300 + (i * 17) % 48, 344 + (i * 11) % 18, 0.9, 0, Math.PI * 2);
      c.fill();
    }

    // Ivy along the wall.
    for (let i = 0; i < 14; i += 1) {
      leaf(c, 18 + (i * 47) % 610, 186 + (i * 13) % 54, 4, 6, i * 0.5, i % 2 ? '#3f6651' : '#52755c');
    }
    finish(c);
  });
}

export function observatoryBackground(): string {
  return create(W, H, (c) => {
    c.fillStyle = linear(c, 0, 0, 0, H, [[0, '#091327'], [0.6, '#111d35'], [1, '#0b111c']]);
    c.fillRect(0, 0, W, H);

    // Curved dome walls.
    c.fillStyle = '#151d30';
    c.beginPath();
    c.moveTo(0, 230);
    c.quadraticCurveTo(320, 8, W, 230);
    c.lineTo(W, 250);
    c.lineTo(0, 250);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(137,163,205,0.22)';
    c.lineWidth = 3;
    for (let i = 0; i < 7; i += 1) {
      c.beginPath();
      c.moveTo(320, 18);
      c.lineTo(320 + Math.cos(-Math.PI / 2 + (i - 3) * 0.34) * 330, 18 + Math.sin(-Math.PI / 2 + (i - 3) * 0.34) * 330);
      c.stroke();
    }

    // Star window.
    c.save();
    c.beginPath();
    c.moveTo(376, 214);
    c.lineTo(376, 84);
    c.quadraticCurveTo(480, 24, 584, 84);
    c.lineTo(584, 214);
    c.closePath();
    c.clip();
    c.fillStyle = linear(c, 0, 30, 0, 214, [[0, '#081530'], [1, '#1a2d4f']]);
    c.fillRect(360, 20, 240, 210);
    stars(c, 30, 180, 17);
    moon(c, 500, 78, 14);
    c.strokeStyle = 'rgba(185,213,255,0.5)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(410, 160);
    c.lineTo(446, 122);
    c.lineTo(486, 146);
    c.stroke();
    c.restore();
    c.strokeStyle = '#5d4a39';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(376, 216);
    c.lineTo(376, 84);
    c.quadraticCurveTo(480, 24, 584, 84);
    c.lineTo(584, 216);
    c.stroke();

    // Stone floor.
    c.fillStyle = '#202b31';
    c.fillRect(0, 248, W, H - 248);
    c.fillStyle = '#344248';
    c.fillRect(0, 244, W, 7);
    c.strokeStyle = 'rgba(184,202,196,0.1)';
    c.lineWidth = 1;
    for (let i = 0; i < 6; i += 1) {
      c.beginPath();
      c.moveTo(0, 266 + i * 17);
      c.lineTo(W, 266 + i * 17);
      c.stroke();
    }
    c.fillStyle = 'rgba(160,189,200,0.1)';
    c.beginPath();
    c.ellipse(320, 330, 220, 32, 0, 0, Math.PI * 2);
    c.fill();

    // Constellation mural.
    fillRR(c, 166, 36, 152, 142, 7, '#111624');
    c.strokeStyle = 'rgba(240,193,111,0.3)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(242, 106, 48, 0, Math.PI * 2);
    c.stroke();
    const crown = [[210, 84], [226, 70], [242, 82], [258, 70], [274, 86]];
    const cup = [[210, 128], [226, 136], [242, 126]];
    const key = [[258, 126], [268, 140], [282, 134]];
    c.strokeStyle = '#c9a24a';
    c.lineWidth = 1.5;
    for (const shape of [crown, cup, key]) {
      c.beginPath();
      for (let i = 0; i < shape.length; i += 1) {
        if (i === 0) c.moveTo(shape[i][0], shape[i][1]);
        else c.lineTo(shape[i][0], shape[i][1]);
      }
      c.stroke();
      for (const [x, y] of shape) {
        c.fillStyle = '#f0d27d';
        c.beginPath();
        c.arc(x, y, 1.7, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.font = 'italic 9px Georgia, serif';
    c.fillStyle = 'rgba(220,226,235,0.45)';
    c.fillText('Crown · Cup · Key', 188, 166);

    // Star chart table.
    shadow(c, 120, 324, 76, 8, 0.3);
    fillRR(c, 52, 270, 136, 12, 4, '#5d432e');
    fillRR(c, 68, 282, 7, 46, 2, '#2b1e17');
    fillRR(c, 164, 282, 7, 46, 2, '#2b1e17');
    c.save();
    c.translate(76, 240);
    c.rotate(-0.05);
    fillRR(c, 0, 0, 116, 32, 3, '#c8b891');
    c.strokeStyle = 'rgba(88,64,44,0.45)';
    c.lineWidth = 1;
    for (let i = 0; i < 5; i += 1) c.beginPath(), c.moveTo(8, 8 + i * 5), c.lineTo(108, 8 + i * 5), c.stroke();
    c.fillStyle = '#7b4b8a';
    for (const [x, y] of [[24, 14], [50, 20], [86, 9]]) c.beginPath(), c.arc(x, y, 1.8, 0, Math.PI * 2), c.fill();
    c.restore();

    // Celestial clock.
    fillRR(c, 238, 256, 94, 46, 5, '#3d3442');
    c.fillStyle = '#1b1623';
    c.beginPath();
    c.arc(285, 242, 36, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 3; i += 1) {
      c.strokeStyle = i === 0 ? '#c9a24a' : i === 1 ? '#9db4ff' : '#c4a7ff';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(285, 242, 12 + i * 9, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = '#f0d27d';
    c.beginPath();
    c.arc(285, 242, 4, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff3c4';
    for (const [x, y] of [[285, 217], [306, 242], [285, 267], [264, 242]]) {
      c.beginPath();
      c.arc(x, y, 1.5, 0, Math.PI * 2);
      c.fill();
    }

    // Great telescope.
    shadow(c, 454, 330, 65, 10, 0.36);
    fillRR(c, 438, 306, 48, 16, 5, '#2c2d38');
    c.save();
    c.translate(452, 246);
    c.rotate(-0.52);
    fillRR(c, -18, -72, 36, 150, 16, '#3d4652');
    fillRR(c, -13, -66, 26, 138, 12, '#5b6572');
    c.fillStyle = '#8fa5b6';
    c.beginPath();
    c.ellipse(0, -71, 19, 7, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#1c2732';
    c.beginPath();
    c.ellipse(0, -73, 13, 4, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.strokeStyle = '#66717a';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(450, 276);
    c.lineTo(430, 318);
    c.moveTo(462, 276);
    c.lineTo(482, 318);
    c.stroke();

    // Chart cabinet.
    fillRR(c, 550, 190, 78, 110, 4, '#2a2327');
    c.fillStyle = '#171215';
    for (let i = 0; i < 3; i += 1) c.fillRect(556, 196 + i * 33, 66, 27);
    c.fillStyle = 'rgba(240,193,111,0.45)';
    for (let i = 0; i < 3; i += 1) c.fillRect(582, 207 + i * 33, 14, 2);

    // Moon crystal.
    fillRR(c, 512, 280, 18, 22, 3, '#3d3433');
    c.fillStyle = 'rgba(185,213,255,0.7)';
    c.beginPath();
    c.moveTo(521, 248);
    c.lineTo(528, 268);
    c.lineTo(521, 282);
    c.lineTo(514, 268);
    c.closePath();
    c.fill();
    c.fillStyle = radial(c, 521, 266, 28, [[0, 'rgba(185,213,255,0.2)'], [1, 'rgba(185,213,255,0)']]);
    c.beginPath();
    c.arc(521, 266, 28, 0, Math.PI * 2);
    c.fill();

    // Door to courtyard and Moonwell stair.
    door(c, 8, 184, 62, 126, '#29243a', 'rgba(196,167,255,0.55)');
    c.fillStyle = '#0b1018';
    c.beginPath();
    c.moveTo(578, 312);
    c.lineTo(640, 312);
    c.lineTo(640, 360);
    c.lineTo(566, 360);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(185,213,255,0.3)';
    c.lineWidth = 1.2;
    for (let i = 0; i < 3; i += 1) {
      c.beginPath();
      c.moveTo(580 + i * 8, 322 + i * 8);
      c.lineTo(634 - i * 5, 322 + i * 8);
      c.stroke();
    }

    // Raven silhouette in the rafters.
    c.fillStyle = '#080b12';
    c.beginPath();
    c.ellipse(330, 60, 9, 5, -0.2, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(322, 58);
    c.lineTo(312, 52);
    c.lineTo(320, 64);
    c.fill();
    c.fillStyle = '#e3c47a';
    c.beginPath();
    c.arc(334, 58, 1.1, 0, Math.PI * 2);
    c.fill();

    finish(c);
  });
}

export function moonwellBackground(): string {
  return create(W, H, (c) => {
    c.fillStyle = linear(c, 0, 0, 0, H, [[0, '#06101e'], [0.48, '#0c1b2b'], [1, '#050a11']]);
    c.fillRect(0, 0, W, H);
    stars(c, 24, 140, 29);

    // Vaulted chapel ceiling and its moon shaft.
    c.fillStyle = '#101a29';
    c.beginPath();
    c.moveTo(0, 210);
    c.quadraticCurveTo(70, 60, 210, 52);
    c.lineTo(430, 52);
    c.quadraticCurveTo(570, 60, W, 210);
    c.lineTo(W, 260);
    c.lineTo(0, 260);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(137,163,205,0.18)';
    c.lineWidth = 3;
    for (let i = 0; i < 6; i += 1) {
      c.beginPath();
      c.moveTo(320, 48);
      c.lineTo(320 + Math.cos(Math.PI * (i + 0.5) / 6) * 360, 48 + Math.sin(Math.PI * (i + 0.5) / 6) * 220);
      c.stroke();
    }

    // Opening in the ceiling and the shaft of moonlight.
    c.fillStyle = '#050a14';
    c.beginPath();
    c.ellipse(320, 54, 46, 12, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = linear(c, 0, 54, 0, 324, [[0, 'rgba(205,228,255,0.2)'], [0.5, 'rgba(205,228,255,0.07)'], [1, 'rgba(205,228,255,0.01)']]);
    c.beginPath();
    c.moveTo(286, 54);
    c.lineTo(354, 54);
    c.lineTo(470, 328);
    c.lineTo(170, 328);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(185,213,255,0.12)';
    c.lineWidth = 1.2;
    for (let i = 0; i < 5; i += 1) {
      c.beginPath();
      c.moveTo(292 + i * 13, 58);
      c.lineTo(204 + i * 50, 326);
      c.stroke();
    }

    // Wall courses and floor.
    c.fillStyle = '#17212b';
    c.fillRect(0, 176, W, 86);
    c.fillStyle = '#24313a';
    c.fillRect(0, 172, W, 7);
    c.strokeStyle = 'rgba(160,189,200,0.09)';
    c.lineWidth = 1;
    for (let i = 0; i < 5; i += 1) {
      c.beginPath();
      c.moveTo(0, 196 + i * 15);
      c.lineTo(W, 196 + i * 15);
      c.stroke();
    }
    c.fillStyle = '#121d25';
    c.fillRect(0, 254, W, H - 254);
    c.strokeStyle = 'rgba(160,189,200,0.08)';
    for (let i = 0; i < 6; i += 1) {
      c.beginPath();
      c.moveTo(0, 270 + i * 15);
      c.lineTo(W, 270 + i * 15);
      c.stroke();
    }
    c.fillStyle = 'rgba(160,205,220,0.09)';
    c.beginPath();
    c.ellipse(320, 320, 230, 34, 0, 0, Math.PI * 2);
    c.fill();

    // Observatory stair on the left.
    c.fillStyle = '#070e16';
    c.beginPath();
    c.moveTo(0, 168);
    c.lineTo(86, 168);
    c.lineTo(86, 304);
    c.lineTo(0, 304);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(185,213,255,0.22)';
    c.lineWidth = 1.3;
    for (let i = 0; i < 5; i += 1) {
      c.beginPath();
      c.moveTo(4, 190 + i * 22);
      c.lineTo(80 - i * 5, 190 + i * 22);
      c.stroke();
    }
    c.fillStyle = 'rgba(185,213,255,0.3)';
    c.beginPath();
    c.arc(82, 182, 2, 0, Math.PI * 2);
    c.fill();

    // Silver inscription slab.
    fillRR(c, 82, 208, 68, 82, 4, '#26313a');
    fillRR(c, 87, 214, 58, 70, 2, '#3d4b51');
    c.fillStyle = 'rgba(185,213,255,0.32)';
    for (let i = 0; i < 4; i += 1) c.fillRect(98, 228 + i * 12, 34 - (i % 2) * 9, 1.3);
    for (let i = 0; i < 4; i += 1) {
      c.strokeStyle = 'rgba(185,213,255,0.24)';
      c.lineWidth = 1;
      c.beginPath();
      c.arc(101 + i * 10, 276, 3, 0, Math.PI * 2);
      c.stroke();
    }

    // Lunar lily dial.
    c.fillStyle = '#1b252c';
    c.beginPath();
    c.arc(198, 274, 38, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#56666b';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(198, 274, 34, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(185,213,255,0.38)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(198, 274, 23, 0, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < 4; i += 1) {
      const a = -Math.PI / 2 + i * Math.PI / 2;
      const x = 198 + Math.cos(a) * 27;
      const y = 274 + Math.sin(a) * 27;
      c.fillStyle = i === 2 ? '#e8f1ff' : 'rgba(185,213,255,0.55)';
      c.beginPath();
      c.arc(x, y, 3.2, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#b9d5ff';
    c.beginPath();
    c.arc(198, 274, 5, 0, Math.PI * 2);
    c.fill();

    // The Moonwell.
    shadow(c, 320, 326, 112, 15, 0.46);
    c.fillStyle = '#3b4a50';
    c.beginPath();
    c.ellipse(320, 302, 110, 30, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#1b2930';
    c.beginPath();
    c.ellipse(320, 300, 94, 23, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = radial(c, 320, 300, 90, [[0, 'rgba(185,213,255,0.52)'], [0.6, 'rgba(92,130,162,0.2)'], [1, 'rgba(8,16,24,0.85)']]);
    c.beginPath();
    c.ellipse(320, 300, 82, 18, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(220,236,255,0.35)';
    c.lineWidth = 1.3;
    c.beginPath();
    c.ellipse(320, 300, 60, 11, 0, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(185,213,255,0.2)';
    c.beginPath();
    c.ellipse(320, 300, 34, 6, 0, 0, Math.PI * 2);
    c.stroke();

    // Four lily cups around the well.
    const cups: [number, number, number][] = [[238, 288, 0], [284, 314, 1], [356, 314, 2], [402, 288, 3]];
    for (const [x, y, phase] of cups) {
      shadow(c, x, y + 8, 18, 4, 0.3);
      fillRR(c, x - 16, y - 4, 32, 10, 4, '#46555a');
      c.fillStyle = '#1b2b31';
      c.beginPath();
      c.ellipse(x, y - 3, 13, 4, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#6d7f83';
      c.lineWidth = 1.1;
      c.beginPath();
      c.ellipse(x, y - 4, 16, 5, 0, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = '#8fb39d';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x, y - 5);
      c.quadraticCurveTo(x - 3, y - 18, x - 9, y - 22);
      c.stroke();
      c.fillStyle = 'rgba(238,245,255,0.8)';
      c.beginPath();
      c.ellipse(x - 10, y - 23, 5, 2.2, -0.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = phase === 2 ? '#f4f8ff' : 'rgba(185,213,255,0.45)';
      c.beginPath();
      c.arc(x, y - 4, 2.2, 0, Math.PI * 2);
      c.fill();
    }

    // Sealed stone door on the right.
    fillRR(c, 552, 174, 80, 136, 8, '#303d41');
    fillRR(c, 560, 182, 64, 128, 6, '#111a20');
    c.strokeStyle = 'rgba(137,163,205,0.25)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(592, 196);
    c.lineTo(592, 300);
    c.stroke();
    for (let i = 0; i < 4; i += 1) {
      const x = 570 + (i % 2) * 40;
      const y = 220 + Math.floor(i / 2) * 48;
      c.fillStyle = ['#8a7049', '#7b4b3e', '#4e6e82', '#6f7f8a'][i];
      c.beginPath();
      c.arc(x, y, 5.5, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(220,232,240,0.3)';
      c.lineWidth = 1;
      c.beginPath();
      c.arc(x, y, 8, 0, Math.PI * 2);
      c.stroke();
    }

    // Raven on a root above the water.
    c.strokeStyle = '#221b20';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(470, 148);
    c.quadraticCurveTo(512, 122, 550, 124);
    c.stroke();
    c.fillStyle = '#070b12';
    c.beginPath();
    c.ellipse(530, 102, 14, 8, -0.18, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(518, 98);
    c.lineTo(502, 88);
    c.lineTo(516, 108);
    c.fill();
    c.beginPath();
    c.moveTo(542, 100);
    c.lineTo(554, 88);
    c.lineTo(544, 108);
    c.fill();
    c.fillStyle = '#e3c47a';
    c.beginPath();
    c.arc(536, 99, 1.5, 0, Math.PI * 2);
    c.fill();

    // Crystals and roots.
    for (let i = 0; i < 8; i += 1) {
      const x = 28 + i * 78;
      c.fillStyle = 'rgba(185,213,255,0.18)';
      c.beginPath();
      c.moveTo(x, 204);
      c.lineTo(x + 4, 188);
      c.lineTo(x + 9, 204);
      c.closePath();
      c.fill();
    }
    c.strokeStyle = '#18262a';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(430, 360);
    c.quadraticCurveTo(450, 310, 444, 252);
    c.stroke();
    c.beginPath();
    c.moveTo(220, 360);
    c.quadraticCurveTo(204, 314, 212, 270);
    c.stroke();

    finish(c);
  });
}

function icon(draw: (c: Ctx) => void): string {
  return create(48, 48, (c) => {
    c.clearRect(0, 0, 48, 48);
    c.fillStyle = radial(c, 24, 22, 26, [[0, 'rgba(196,167,255,0.08)'], [1, 'rgba(196,167,255,0)']]);
    c.fillRect(0, 0, 48, 48);
    draw(c);
  });
}

export function witchsPathIcons() {
  const old = sisterhoodIcons();
  return {
    journal: icon((c) => {
      fillRR(c, 8, 7, 32, 36, 4, '#694b36');
      fillRR(c, 12, 10, 25, 30, 2, '#d8c7a4');
      c.strokeStyle = '#f0b429';
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(24, 24, 7, 0.4, Math.PI * 1.7);
      c.stroke();
      c.fillStyle = '#a88f68';
      c.fillRect(16, 14, 16, 1.5);
      c.fillRect(16, 18, 13, 1.5);
    }),
    invitation: icon((c) => {
      fillRR(c, 7, 11, 34, 25, 3, '#e5d7ba');
      c.strokeStyle = '#8a6b46';
      c.lineWidth = 1.2;
      c.strokeRect(10, 14, 28, 19);
      c.fillStyle = '#7b4b8a';
      c.beginPath();
      c.arc(24, 24, 4.5, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#c9a24a';
      c.beginPath();
      c.arc(24, 24, 7.5, 0.3, Math.PI * 1.7);
      c.stroke();
    }),
    translationPage: icon((c) => {
      fillRR(c, 11, 6, 26, 36, 3, '#e6dcc2');
      c.fillStyle = '#c4b79a';
      for (let i = 0; i < 4; i += 1) c.fillRect(15, 13 + i * 6, 18 - (i % 2) * 5, 1.6);
      c.strokeStyle = '#7b4b8a';
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(24, 34, 5, 0, Math.PI * 2);
      c.moveTo(24, 29);
      c.lineTo(24, 39);
      c.stroke();
    }),
    libraryKey: icon((c) => {
      c.strokeStyle = '#e3c47a';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(17, 16, 7, 0, Math.PI * 2);
      c.moveTo(23, 22);
      c.lineTo(37, 36);
      c.moveTo(31, 30);
      c.lineTo(36, 25);
      c.moveTo(35, 34);
      c.lineTo(39, 30);
      c.stroke();
    }),
    academySeal: icon((c) => {
      c.fillStyle = '#a87c45';
      c.beginPath();
      c.arc(24, 24, 16, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#d7b06a';
      c.beginPath();
      c.arc(24, 24, 12, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#5c4a35';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(24, 14);
      c.lineTo(31, 27);
      c.lineTo(17, 27);
      c.closePath();
      c.stroke();
    }),
    practiceWand: icon((c) => {
      c.strokeStyle = '#7b5b3e';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(14, 39);
      c.lineTo(33, 12);
      c.stroke();
      c.fillStyle = '#c4a7ff';
      c.beginPath();
      c.arc(35, 9, 3.5, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(255,240,190,0.8)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(35, 2);
      c.lineTo(35, 5);
      c.moveTo(42, 9);
      c.lineTo(39, 9);
      c.stroke();
    }),
    lavender: old.lavender,
    moonflower: icon((c) => {
      c.strokeStyle = '#6f9473';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(24, 43);
      c.lineTo(24, 24);
      c.stroke();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        leaf(c, 24 + Math.cos(a) * 8, 17 + Math.sin(a) * 8, 7, 3.2, a, i % 2 ? '#f0f1ff' : '#d9dcf5');
      }
      c.fillStyle = '#f0b429';
      c.beginPath();
      c.arc(24, 17, 3, 0, Math.PI * 2);
      c.fill();
    }),
    glassVial: icon((c) => {
      c.fillStyle = 'rgba(190,220,220,0.25)';
      c.beginPath();
      c.ellipse(24, 30, 8, 12, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(220,240,240,0.65)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.ellipse(24, 30, 8, 12, 0, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#d7c49f';
      c.fillRect(20, 11, 8, 5);
      c.fillStyle = 'rgba(79,209,197,0.55)';
      c.beginPath();
      c.ellipse(24, 34, 5.5, 5, 0, 0, Math.PI * 2);
      c.fill();
    }),
    moonstone: old.moonstone,
    mushroom: icon((c) => {
      c.fillStyle = '#d8d0c0';
      fillRR(c, 20, 24, 8, 16, 3, '#d8d0c0');
      c.fillStyle = '#7b4b8a';
      c.beginPath();
      c.ellipse(24, 22, 17, 10, 0, Math.PI, Math.PI * 2);
      c.fill();
      c.fillStyle = '#c4a7ff';
      c.beginPath();
      c.arc(17, 18, 1.6, 0, Math.PI * 2);
      c.arc(28, 16, 1.4, 0, Math.PI * 2);
      c.fill();
    }),
    potionIngredients: icon((c) => {
      c.fillStyle = '#7b9f7f';
      leaf(c, 17, 28, 4, 9, -0.5, '#7b9f7f');
      leaf(c, 26, 24, 4, 9, 0.4, '#9cb997');
      c.fillStyle = '#b398d7';
      for (let i = 0; i < 3; i += 1) c.beginPath(), c.arc(20 + i * 5, 15 + i * 2, 2.4, 0, Math.PI * 2), c.fill();
      c.strokeStyle = '#d0a862';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(12, 34);
      c.quadraticCurveTo(24, 29, 36, 34);
      c.stroke();
    }),
    elixir: icon((c) => {
      c.fillStyle = 'rgba(196,167,255,0.55)';
      c.beginPath();
      c.ellipse(24, 29, 9, 13, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(240,230,255,0.7)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.ellipse(24, 29, 9, 13, 0, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#d7c49f';
      c.fillRect(20, 9, 8, 5);
      c.fillStyle = '#f0b429';
      c.beginPath();
      c.arc(24, 30, 2.2, 0, Math.PI * 2);
      c.fill();
    }),
    restorationPotion: icon((c) => {
      c.fillStyle = 'rgba(79,209,197,0.55)';
      c.beginPath();
      c.ellipse(24, 29, 9, 13, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(180,250,238,0.7)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.ellipse(24, 29, 9, 13, 0, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#d7c49f';
      c.fillRect(20, 9, 8, 5);
      c.strokeStyle = '#c4a7ff';
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(24, 30, 4, 0.2, Math.PI * 1.8);
      c.stroke();
    }),
    runeFragment: icon((c) => {
      c.fillStyle = '#9b8f7e';
      c.beginPath();
      c.moveTo(13, 36);
      c.lineTo(17, 10);
      c.lineTo(34, 14);
      c.lineTo(37, 37);
      c.closePath();
      c.fill();
      c.strokeStyle = '#e3c47a';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(23, 17);
      c.lineTo(23, 31);
      c.moveTo(18, 24);
      c.lineTo(28, 24);
      c.stroke();
    }),
    wateringCan: icon((c) => {
      c.fillStyle = '#7a8b86';
      fillRR(c, 12, 22, 20, 18, 4, '#7a8b86');
      c.strokeStyle = '#7a8b86';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(32, 26);
      c.lineTo(40, 19);
      c.lineTo(44, 25);
      c.stroke();
      c.beginPath();
      c.arc(22, 20, 7, Math.PI, Math.PI * 2);
      c.stroke();
      c.fillStyle = 'rgba(138,218,207,0.6)';
      c.beginPath();
      c.arc(44, 29, 2, 0, Math.PI * 2);
      c.fill();
    }),
    goldenSeed: icon((c) => {
      c.fillStyle = radial(c, 24, 24, 18, [[0, '#ffe9a3'], [0.6, '#e3b44d'], [1, '#a87824']]);
      c.beginPath();
      c.ellipse(24, 24, 9, 14, 0.3, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(255,247,205,0.7)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(24, 22, 5, 0.3, Math.PI * 1.7);
      c.stroke();
    }),
    spellSpark: icon((c) => {
      c.fillStyle = radial(c, 24, 24, 22, [[0, 'rgba(196,167,255,0.45)'], [1, 'rgba(196,167,255,0)']]);
      c.beginPath();
      c.arc(24, 24, 22, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#e8ddff';
      c.beginPath();
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? 15 : 5;
        c.lineTo(24 + Math.cos(a) * r, 24 + Math.sin(a) * r);
      }
      c.closePath();
      c.fill();
      c.fillStyle = '#f0b429';
      c.beginPath();
      c.arc(24, 24, 3, 0, Math.PI * 2);
      c.fill();
    }),
    spellWind: icon((c) => {
      c.strokeStyle = '#9fe3d8';
      c.lineWidth = 2.4;
      for (let i = 0; i < 3; i += 1) {
        c.beginPath();
        c.moveTo(9 + i * 3, 18 + i * 8);
        c.bezierCurveTo(22, 10 + i * 8, 35, 27 + i * 7, 42, 16 + i * 7);
        c.stroke();
      }
      c.fillStyle = 'rgba(196,167,255,0.35)';
      c.beginPath();
      c.arc(38, 12, 4, 0, Math.PI * 2);
      c.fill();
    }),
    spellIdentify: icon((c) => {
      c.strokeStyle = '#c4a7ff';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(22, 22, 12, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(31, 31);
      c.lineTo(41, 41);
      c.stroke();
      c.fillStyle = 'rgba(196,167,255,0.35)';
      c.beginPath();
      c.arc(22, 22, 6, 0, Math.PI * 2);
      c.fill();
    }),
    spellNature: icon((c) => {
      c.strokeStyle = '#9fc6a4';
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(24, 42);
      c.quadraticCurveTo(20, 24, 24, 8);
      c.stroke();
      for (let i = 0; i < 3; i += 1) {
        leaf(c, 18 - i * 2, 32 - i * 8, 7, 3, -0.6, '#9fc6a4');
        leaf(c, 30 + i * 2, 28 - i * 8, 7, 3, 0.6, '#7fa58d');
      }
      c.fillStyle = '#c4a7ff';
      c.beginPath();
      c.arc(24, 7, 3, 0, Math.PI * 2);
      c.fill();
    }),
    academyMap: icon((c) => {
      c.save();
      c.translate(24, 24);
      c.rotate(-0.08);
      fillRR(c, -17, -21, 34, 42, 3, '#c8b891');
      c.fillStyle = 'rgba(112,84,56,0.45)';
      for (let i = 0; i < 4; i += 1) c.fillRect(-12, -15 + i * 8, 24, 1.2);
      c.strokeStyle = '#7b4b8a';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(-10, 12);
      c.lineTo(-2, 4);
      c.lineTo(6, 8);
      c.lineTo(13, -3);
      c.stroke();
      for (const [x, y] of [[-12, -10], [12, -10], [-12, 10], [12, 10]]) {
        c.strokeStyle = '#8a6b46';
        c.beginPath();
        c.arc(x, y, 2.2, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    }),
    celestialLens: icon((c) => {
      c.fillStyle = 'rgba(185,213,255,0.28)';
      c.beginPath();
      c.arc(23, 22, 13, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#b9c7d7';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(23, 22, 13, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.65)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(23, 22, 8, 3.6, 5.3);
      c.stroke();
      c.fillStyle = '#f0d27d';
      c.beginPath();
      c.arc(27, 17, 1.8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#b9d5ff';
      c.beginPath();
      c.arc(19, 24, 1.2, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#8a6b46';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(32, 32);
      c.lineTo(40, 40);
      c.stroke();
    }),
    spellStar: icon((c) => {
      c.fillStyle = radial(c, 24, 24, 23, [[0, 'rgba(185,213,255,0.35)'], [1, 'rgba(185,213,255,0)']]);
      c.beginPath();
      c.arc(24, 24, 23, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#e8f1ff';
      c.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? 15 : 5;
        c.lineTo(24 + Math.cos(a) * r, 24 + Math.sin(a) * r);
      }
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(196,167,255,0.65)';
      c.lineWidth = 1;
      c.beginPath();
      c.arc(24, 24, 19, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#f0d27d';
      c.beginPath();
      c.arc(24, 24, 2.2, 0, Math.PI * 2);
      c.fill();
    }),
    moonwater: icon((c) => {
      c.fillStyle = radial(c, 24, 26, 22, [[0, 'rgba(185,213,255,0.38)'], [1, 'rgba(185,213,255,0)']]);
      c.beginPath();
      c.arc(24, 26, 22, 0, Math.PI * 2);
      c.fill();
      fillRR(c, 15, 10, 18, 28, 5, 'rgba(196,220,242,0.3)');
      c.strokeStyle = '#b9c7d7';
      c.lineWidth = 2;
      rr(c, 15, 10, 18, 28, 5);
      c.stroke();
      c.fillStyle = '#4e6e82';
      c.beginPath();
      c.moveTo(17, 26);
      c.quadraticCurveTo(24, 20, 31, 26);
      c.lineTo(31, 34);
      c.quadraticCurveTo(24, 38, 17, 34);
      c.closePath();
      c.fill();
      c.fillStyle = '#e8f1ff';
      c.beginPath();
      c.arc(27, 24, 2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#8a6b46';
      c.fillRect(19, 7, 10, 5);
    }),
  };
}