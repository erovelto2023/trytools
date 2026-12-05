/**
 * Original procedural artwork for Sisterhood of the Rising Phoenix.
 * The style is deliberately restrained: soft gradients, clear silhouettes,
 * warm/cool contrast and only the detail needed to read each interaction.
 */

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
  c.imageSmoothingEnabled = true;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.scale(SCALE, SCALE);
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

function shadow(c: Ctx, x: number, y: number, rx: number, ry: number, alpha = 0.32): void {
  c.fillStyle = `rgba(2,3,8,${alpha})`;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

function stars(c: Ctx, count: number, maxY: number, seed = 1, width = W): void {
  for (let i = 0; i < count; i += 1) {
    const x = ((i * 103 + seed * 47) % (width - 24)) + 12;
    const y = ((i * 61 + seed * 29) % maxY) + 8;
    const r = i % 11 === 0 ? 1.4 : 0.8;
    c.globalAlpha = 0.28 + ((i * 31 + seed) % 55) / 100;
    c.fillStyle = i % 8 === 0 ? '#f6dfae' : '#dfe9ff';
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}

function moon(c: Ctx, x: number, y: number, radius: number): void {
  c.fillStyle = radial(c, x, y, radius * 3.8, [
    [0, 'rgba(220,236,255,0.32)'],
    [0.45, 'rgba(190,215,255,0.1)'],
    [1, 'rgba(190,215,255,0)'],
  ]);
  c.beginPath();
  c.arc(x, y, radius * 3.8, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = radial(c, x - radius * 0.35, y - radius * 0.4, radius * 1.4, [
    [0, '#fffdf4'],
    [0.7, '#e8eefb'],
    [1, '#c4d2ea'],
  ]);
  c.beginPath();
  c.arc(x, y, radius, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(160,180,214,0.2)';
  c.beginPath();
  c.arc(x + radius * 0.28, y - radius * 0.24, radius * 0.18, 0, Math.PI * 2);
  c.arc(x - radius * 0.36, y + radius * 0.18, radius * 0.13, 0, Math.PI * 2);
  c.fill();
}

function candle(c: Ctx, x: number, y: number, height = 22): void {
  c.fillStyle = radial(c, x, y - height, 36, [
    [0, 'rgba(255,196,112,0.32)'],
    [1, 'rgba(255,196,112,0)'],
  ]);
  c.beginPath();
  c.arc(x, y - height, 36, 0, Math.PI * 2);
  c.fill();
  fillRR(c, x - 2.4, y - height, 4.8, height, 2, '#ded2bc');
  c.fillStyle = '#ffd784';
  c.beginPath();
  c.moveTo(x, y - height - 8);
  c.quadraticCurveTo(x + 4, y - height - 3, x, y - height + 1);
  c.quadraticCurveTo(x - 4, y - height - 3, x, y - height - 8);
  c.fill();
}

function vignette(c: Ctx, strength = 0.52): void {
  // A very light brush-grain and colour grade unify the rooms without
  // obscuring the interaction shapes.
  c.save();
  for (let i = 0; i < 16; i += 1) {
    const x = ((i * 173 + 41) % W);
    const y = ((i * 97 + 23) % H);
    const r = 46 + ((i * 37) % 78);
    c.fillStyle = radial(c, x, y, r, [
      [0, i % 3 === 0 ? 'rgba(255,196,132,0.026)' : 'rgba(118,154,210,0.022)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const rand = (seed: number) => {
    const x = Math.sin(seed * 91.73 + 7.19) * 43758.5453;
    return x - Math.floor(x);
  };
  for (let i = 0; i < 260; i += 1) {
    const x = rand(i + 1) * W;
    const y = rand(i + 47) * H;
    const length = 2 + rand(i + 101) * 11;
    const angle = -0.9 + rand(i + 151) * 1.8;
    c.strokeStyle = i % 5 === 0 ? 'rgba(255,214,160,0.045)' : 'rgba(154,188,228,0.03)';
    c.lineWidth = 0.45 + rand(i + 211) * 1.1;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    c.stroke();
  }
  c.globalCompositeOperation = 'soft-light';
  c.fillStyle = linear(c, 0, 0, W, H, [
    [0, 'rgba(255,190,126,0.06)'],
    [0.5, 'rgba(120,150,210,0.02)'],
    [1, 'rgba(98,126,190,0.08)'],
  ]);
  c.fillRect(0, 0, W, H);
  c.restore();
  c.fillStyle = radial(c, W * 0.5, -34, 310, [
    [0, 'rgba(255,226,180,0.07)'],
    [1, 'rgba(255,226,180,0)'],
  ]);
  c.fillRect(0, 0, W, 210);
  c.fillStyle = radial(c, W / 2, H / 2, 390, [
    [0, 'rgba(0,0,0,0)'],
    [0.68, 'rgba(0,0,0,0)'],
    [1, `rgba(0,0,0,${strength})`],
  ]);
  c.fillRect(0, 0, W, H);
}

function planter(c: Ctx, x: number, w: number): void {
  shadow(c, x + w / 2, 309, w * 0.48, 7, 0.3);
  fillRR(c, x - 6, 250, w + 12, 56, 10, linear(c, 0, 250, 0, 306, [
    [0, '#3b3328'],
    [1, '#221c18'],
  ]));
  fillRR(c, x - 2, 246, w + 4, 10, 5, '#584a38');
  c.strokeStyle = 'rgba(255,226,170,0.08)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(x + 6, 258);
  c.lineTo(x + w - 6, 258);
  c.stroke();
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

function crystal(c: Ctx, x: number, baseY: number, w: number, h: number, color: string): void {
  const g = linear(c, x, baseY - h, x, baseY, [
    [0, color],
    [1, 'rgba(255,255,255,0.24)'],
  ]);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x - w / 2, baseY);
  c.lineTo(x - w * 0.34, baseY - h * 0.7);
  c.lineTo(x, baseY - h);
  c.lineTo(x + w * 0.36, baseY - h * 0.66);
  c.lineTo(x + w / 2, baseY);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.22)';
  c.beginPath();
  c.moveTo(x, baseY - h + 3);
  c.lineTo(x + w * 0.16, baseY - 3);
  c.lineTo(x, baseY - 3);
  c.closePath();
  c.fill();
}

function standingStone(c: Ctx, x: number, y: number, w: number, h: number): void {
  c.fillStyle = '#151725';
  c.beginPath();
  c.moveTo(x - w / 2, y);
  c.lineTo(x - w / 2 + 4, y - h + 9);
  c.quadraticCurveTo(x - w * 0.22, y - h - 7, x, y - h - 10);
  c.quadraticCurveTo(x + w * 0.24, y - h - 6, x + w / 2 - 3, y - h + 10);
  c.lineTo(x + w / 2, y);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(210,220,245,0.11)';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(x + w * 0.18, y - h + 12);
  c.lineTo(x + w * 0.1, y - 7);
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.03)';
  c.fillRect(x - w * 0.24, y - h * 0.72, w * 0.18, h * 0.45);
}

function forestBand(c: Ctx, baseline: number, color: string, height: number, seed = 0): void {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, baseline);
  c.lineTo(0, baseline - height * 0.42);
  for (let x = 0; x <= W; x += 44) {
    const first = height * (0.46 + 0.18 * Math.sin((x + seed * 37) * 0.019));
    const second = height * (0.52 + 0.2 * Math.sin((x + 30 + seed * 53) * 0.014));
    c.bezierCurveTo(x + 12, baseline - first, x + 28, baseline - second, x + 44, baseline - height * 0.54);
  }
  c.lineTo(W, baseline + 18);
  c.lineTo(0, baseline + 18);
  c.closePath();
  c.fill();
}

export function lanternHouseBackground(): string {
  return create(W, H, (c) => {
    c.fillStyle = linear(c, 0, 0, 0, 300, [
      [0, '#171321'],
      [0.58, '#241b2b'],
      [1, '#302230'],
    ]);
    c.fillRect(0, 0, W, H);

    // Soft plaster panels instead of busy brick texture.
    c.strokeStyle = 'rgba(255,255,255,0.035)';
    c.lineWidth = 1;
    for (const x of [214, 424]) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, 228);
      c.stroke();
    }
    c.fillStyle = 'rgba(255,255,255,0.02)';
    c.fillRect(214, 0, 210, 222);

    // Wainscot, floor and quiet board lines.
    c.fillStyle = '#2d1e27';
    c.fillRect(0, 218, W, 52);
    c.fillStyle = '#1a121b';
    c.fillRect(0, 214, W, 7);
    c.fillStyle = linear(c, 0, 268, 0, H, [
      [0, '#3a2723'],
      [1, '#1b1313'],
    ]);
    c.fillRect(0, 266, W, H - 266);
    c.strokeStyle = 'rgba(255,220,180,0.045)';
    for (let y = 286; y < H; y += 24) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(W, y);
      c.stroke();
    }
    c.fillStyle = linear(c, 316, 150, 320, 332, [
      [0, 'rgba(150,180,235,0.08)'],
      [1, 'rgba(150,180,235,0)'],
    ]);
    c.beginPath();
    c.moveTo(276, 154);
    c.lineTo(356, 154);
    c.lineTo(436, 334);
    c.lineTo(196, 334);
    c.closePath();
    c.fill();

    // Round window with a restrained brass frame.
    c.fillStyle = radial(c, 316, 104, 92, [
      [0, 'rgba(180,205,255,0.16)'],
      [1, 'rgba(180,205,255,0)'],
    ]);
    c.beginPath();
    c.arc(316, 104, 92, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = linear(c, 258, 46, 374, 162, [
      [0, '#0a1326'],
      [1, '#132139'],
    ]);
    c.beginPath();
    c.arc(316, 104, 57, 0, Math.PI * 2);
    c.fill();
    c.save();
    c.beginPath();
    c.arc(316, 104, 55, 0, Math.PI * 2);
    c.clip();
    stars(c, 10, 110, 4, 116);
    moon(c, 334, 88, 17);
    c.restore();
    c.strokeStyle = '#8d7047';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(316, 104, 57, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(228,195,131,0.7)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(316, 104, 53, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = '#6f5738';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(316, 47);
    c.lineTo(316, 161);
    c.moveTo(259, 104);
    c.lineTo(373, 104);
    c.stroke();

    // Built-in shelves.
    fillRR(c, 22, 42, 182, 184, 8, '#23191b');
    fillRR(c, 28, 48, 170, 172, 5, '#171216');
    c.strokeStyle = 'rgba(219,184,126,0.16)';
    c.lineWidth = 1;
    c.strokeRect(32, 52, 162, 164);
    const bookColors = ['#7b5560', '#4e6e66', '#8a7049', '#5d6283', '#75604a'];
    for (let row = 0; row < 3; row += 1) {
      const shelfY = 101 + row * 54;
      c.fillStyle = '#6a4f38';
      fillRR(c, 30, shelfY, 166, 6, 3, '#644a33');
      for (let i = 0; i < 11; i += 1) {
        const bh = 24 + ((i * 7 + row * 11) % 18);
        const bw = 6 + ((i + row) % 4);
        c.fillStyle = bookColors[(i + row * 2) % bookColors.length];
        c.globalAlpha = 0.84;
        fillRR(c, 38 + i * 14, shelfY - bh, bw, bh, 1.5, c.fillStyle as string);
        c.globalAlpha = 1;
      }
    }
    // A few jars and a trailing plant keep the shelf from feeling like a grid.
    c.fillStyle = 'rgba(160,205,185,0.22)';
    c.beginPath();
    c.arc(52, 72, 10, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#7fa58d';
    leaf(c, 174, 77, 8, 3, -0.5, '#6f9582');
    leaf(c, 182, 86, 7, 3, 0.6, '#6f9582');
    leaf(c, 168, 90, 7, 3, -0.8, '#5f8674');

    // Hanging herbs.
    c.strokeStyle = 'rgba(213,183,126,0.55)';
    c.lineWidth = 1.5;
    for (let i = 0; i < 4; i += 1) {
      const x = 238 + i * 19;
      c.beginPath();
      c.moveTo(x, 18);
      c.lineTo(x + (i % 2 ? 2 : -2), 62 + (i % 3) * 6);
      c.stroke();
      c.fillStyle = i % 2 ? '#738b69' : '#8a6b7d';
      for (let l = 0; l < 3; l += 1) {
        leaf(c, x - 4 + l * 4, 48 + l * 7 + i * 2, 2.4, 5, l % 2 ? 0.7 : -0.6, c.fillStyle as string);
      }
    }

    // Ceiling beam and a soft edge shadow frame the room.
    c.fillStyle = '#100c13';
    c.fillRect(0, 0, W, 8);
    c.fillStyle = 'rgba(219,184,126,0.12)';
    c.fillRect(0, 8, W, 1);

    // Rug.
    c.fillStyle = 'rgba(73,35,58,0.7)';
    c.beginPath();
    c.ellipse(320, 334, 148, 20, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(221,177,104,0.28)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.ellipse(320, 334, 132, 16, 0, 0, Math.PI * 2);
    c.stroke();

    // Altar.
    shadow(c, 318, 320, 106, 12, 0.42);
    fillRR(c, 252, 254, 132, 60, 5, linear(c, 0, 254, 0, 314, [
      [0, '#563845'],
      [1, '#34222d'],
    ]));
    fillRR(c, 240, 244, 156, 14, 5, '#724b5d');
    c.fillStyle = '#9f7284';
    c.fillRect(252, 258, 132, 3);
    c.fillStyle = 'rgba(255,255,255,0.14)';
    c.fillRect(248, 247, 140, 2);
    // Moonstone.
    c.fillStyle = radial(c, 338, 252, 22, [
      [0, 'rgba(168,198,255,0.5)'],
      [1, 'rgba(168,198,255,0)'],
    ]);
    c.beginPath();
    c.arc(338, 252, 22, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#c8d8ff';
    c.beginPath();
    c.moveTo(338, 244);
    c.lineTo(343, 251);
    c.lineTo(338, 260);
    c.lineTo(333, 251);
    c.closePath();
    c.fill();
    candle(c, 274, 248, 16);
    candle(c, 364, 248, 16);
    // A single tarot card.
    c.save();
    c.translate(312, 246);
    c.rotate(-0.1);
    fillRR(c, 0, 0, 14, 20, 2, '#e5d8bd');
    c.strokeStyle = '#6b5470';
    c.lineWidth = 1;
    c.strokeRect(3, 3, 8, 14);
    c.restore();

    // Worktable.
    shadow(c, 135, 320, 88, 8, 0.3);
    fillRR(c, 56, 258, 154, 12, 4, '#5b3e2a');
    c.fillStyle = '#32211a';
    c.fillRect(76, 270, 8, 58);
    c.fillRect(182, 270, 8, 58);
    c.fillStyle = '#714d33';
    c.fillRect(60, 254, 146, 4);
    // Shears.
    c.strokeStyle = '#c8d2da';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(104, 248);
    c.lineTo(122, 256);
    c.moveTo(104, 262);
    c.lineTo(122, 256);
    c.stroke();
    c.strokeStyle = '#a58a62';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(102, 246, 4, 0, Math.PI * 2);
    c.arc(102, 264, 4, 0, Math.PI * 2);
    c.stroke();
    // Seed box.
    fillRR(c, 138, 242, 28, 14, 3, '#7b6543');
    c.fillStyle = 'rgba(230,213,178,0.45)';
    c.fillRect(142, 245, 20, 2);

    // Garden door.
    c.fillStyle = '#101019';
    fillRR(c, 526, 154, 90, 150, 8, '#0d1118');
    fillRR(c, 532, 160, 78, 144, 6, '#263e34');
    c.strokeStyle = 'rgba(156,197,167,0.2)';
    c.lineWidth = 1.2;
    for (let x = 546; x < 606; x += 18) {
      c.beginPath();
      c.moveTo(x, 164);
      c.lineTo(x, 300);
      c.stroke();
    }
    c.fillStyle = '#d5ae62';
    c.beginPath();
    c.arc(596, 232, 3, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(126,190,158,0.12)';
    c.fillRect(534, 162, 74, 140);

    // Hearth.
    fillRR(c, 438, 198, 72, 96, 5, '#22161a');
    fillRR(c, 446, 208, 56, 86, 4, '#0d0a0c');
    c.fillStyle = radial(c, 474, 264, 78, [
      [0, 'rgba(255,154,74,0.28)'],
      [1, 'rgba(255,154,74,0)'],
    ]);
    c.fillRect(398, 188, 152, 124);
    c.fillStyle = '#b96232';
    c.beginPath();
    c.moveTo(474, 286);
    c.quadraticCurveTo(460, 260, 476, 242);
    c.quadraticCurveTo(492, 258, 488, 286);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffd27d';
    c.beginPath();
    c.moveTo(474, 283);
    c.quadraticCurveTo(468, 265, 477, 254);
    c.quadraticCurveTo(485, 267, 481, 283);
    c.closePath();
    c.fill();
    c.fillStyle = '#77452c';
    c.fillRect(438, 193, 72, 7);

    // Lanterns.
    candle(c, 226, 176, 20);
    candle(c, 414, 184, 22);
    c.fillStyle = radial(c, 476, 300, 170, [
      [0, 'rgba(255,152,79,0.1)'],
      [1, 'rgba(255,152,79,0)'],
    ]);
    c.fillRect(300, 180, 340, 180);
    c.fillStyle = radial(c, 316, 286, 170, [
      [0, 'rgba(150,178,235,0.07)'],
      [1, 'rgba(150,178,235,0)'],
    ]);
    c.fillRect(120, 120, 400, 240);
    vignette(c, 0.48);
  });
}

export function moonGardenBackground(): string {
  return create(W, H, (c) => {
    c.fillStyle = linear(c, 0, 0, 0, 310, [
      [0, '#071226'],
      [0.48, '#102b39'],
      [0.76, '#17414a'],
      [1, '#1c3b3d'],
    ]);
    c.fillRect(0, 0, W, H);
    stars(c, 26, 220, 7);
    moon(c, 524, 58, 27);

    // Layered tree bands give depth without drawing a row of separate lollipops.
    forestBand(c, 210, '#081b22', 102, 3);
    forestBand(c, 218, '#0b252a', 78, 9);
    c.fillStyle = 'rgba(72,122,125,0.12)';
    c.beginPath();
    c.ellipse(148, 98, 72, 28, -0.2, 0, Math.PI * 2);
    c.ellipse(374, 84, 88, 32, 0.12, 0, Math.PI * 2);
    c.fill();

    // Low garden wall.
    c.fillStyle = '#223b3c';
    c.fillRect(0, 208, W, 44);
    c.fillStyle = '#2c4b4a';
    c.fillRect(0, 204, W, 7);
    c.strokeStyle = 'rgba(8,22,24,0.36)';
    c.lineWidth = 1;
    for (let y = 220; y < 250; y += 15) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(W, y);
      c.stroke();
    }

    // Ground and path.
    c.fillStyle = linear(c, 0, 248, 0, H, [
      [0, '#233e35'],
      [1, '#0e1e1a'],
    ]);
    c.fillRect(0, 248, W, H - 248);
    c.fillStyle = 'rgba(91,111,105,0.36)';
    c.beginPath();
    c.moveTo(234, 248);
    c.lineTo(406, 248);
    c.lineTo(462, 360);
    c.lineTo(178, 360);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(210,225,220,0.1)';
    c.lineWidth = 1.3;
    for (let i = 0; i < 4; i += 1) {
      c.beginPath();
      c.moveTo(246 + i * 6, 262 + i * 22);
      c.lineTo(394 - i * 6, 262 + i * 22);
      c.stroke();
    }
    // Uneven flagstones keep the path from reading as a flat stripe.
    for (let i = 0; i < 9; i += 1) {
      const x = 250 + ((i * 47) % 132);
      const y = 270 + ((i * 29) % 74);
      c.fillStyle = i % 2 ? 'rgba(171,188,180,0.075)' : 'rgba(139,160,153,0.055)';
      c.beginPath();
      c.ellipse(x, y, 13 + (i % 4) * 3, 3.4 + (i % 3), 0.08, 0, Math.PI * 2);
      c.fill();
    }

    // Herb beds.
    planter(c, 46, 142);
    planter(c, 246, 142);
    planter(c, 446, 142);

    // Rosemary: upright needles.
    for (let i = 0; i < 12; i += 1) {
      const x = 60 + i * 11;
      c.strokeStyle = i % 3 === 0 ? '#91ad8b' : '#6f9473';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, 280);
      c.quadraticCurveTo(x + (i % 2 ? 11 : -11), 254, x + (i % 2 ? 4 : -4), 239);
      c.stroke();
      for (let l = 0; l < 3; l += 1) {
        leaf(c, x + (i % 2 ? 5 : -5), 258 + l * 6, 2, 5, i % 2 ? 0.7 : -0.7, i % 3 === 0 ? '#9cb997' : '#7b9f7f');
      }
    }

    // Lavender: slim stems and clustered purple heads.
    for (let i = 0; i < 11; i += 1) {
      const x = 260 + i * 12;
      c.strokeStyle = '#6f9473';
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(x, 283);
      c.quadraticCurveTo(x + (i % 2 ? 5 : -5), 253, x + (i % 2 ? 2 : -2), 236);
      c.stroke();
      c.fillStyle = i % 2 ? '#a58bc8' : '#9478ba';
      for (let b = 0; b < 4; b += 1) {
        leaf(c, x + (b % 2 ? 3 : -3), 242 + b * 5, 2.3, 4.2, 0.35, c.fillStyle as string);
      }
      leaf(c, x - 7, 270, 2.5, 6, -0.7, '#7d9f7d');
      leaf(c, x + 8, 272, 2.5, 6, 0.7, '#7d9f7d');
    }

    // Mugwort: broad silver-green leaves.
    for (let i = 0; i < 9; i += 1) {
      const x = 460 + i * 14;
      c.strokeStyle = '#7e9b7f';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, 279);
      c.quadraticCurveTo(x + (i % 2 ? 6 : -6), 252, x + (i % 2 ? 0 : -2), 237);
      c.stroke();
      leaf(c, x - 7, 259 + (i % 3) * 4, 6.5, 3.4, -0.5, '#91a989');
      leaf(c, x + 7, 254 + (i % 3) * 4, 6.5, 3.4, 0.5, '#a2b99a');
      leaf(c, x, 244, 5, 3, 0, '#b2c5a4');
    }

    // Cauldron.
    shadow(c, 320, 328, 52, 9, 0.44);
    c.strokeStyle = '#3b4343';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(292, 302);
    c.lineTo(283, 326);
    c.moveTo(348, 302);
    c.lineTo(357, 326);
    c.stroke();
    fillRR(c, 282, 286, 76, 34, 18, linear(c, 0, 286, 0, 320, [
      [0, '#303839'],
      [1, '#171d1e'],
    ]));
    c.fillStyle = '#0f1718';
    c.beginPath();
    c.ellipse(320, 288, 37, 10, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = radial(c, 320, 288, 34, [
      [0, '#8fe6c4'],
      [0.55, '#4fae93'],
      [1, '#2f7f72'],
    ]);
    c.beginPath();
    c.ellipse(320, 288, 31, 7, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(165,235,205,0.7)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.ellipse(320, 288, 24, 5, 0, 0, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < 3; i += 1) {
      c.strokeStyle = `rgba(158,225,197,${0.35 - i * 0.08})`;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(310 + i * 8, 276 - i * 5);
      c.bezierCurveTo(302 + i * 8, 258 - i * 5, 326 + i * 5, 248 - i * 8, 315 + i * 7, 228 - i * 7);
      c.stroke();
    }

    // Archive door.
    c.fillStyle = 'rgba(0,0,0,0.32)';
    c.beginPath();
    c.moveTo(548, 312);
    c.lineTo(548, 202);
    c.quadraticCurveTo(584, 168, 620, 202);
    c.lineTo(620, 312);
    c.closePath();
    c.fill();
    c.strokeStyle = '#617d77';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(548, 308);
    c.lineTo(548, 202);
    c.quadraticCurveTo(584, 168, 620, 202);
    c.lineTo(620, 308);
    c.stroke();
    c.fillStyle = '#162223';
    c.beginPath();
    c.moveTo(556, 302);
    c.lineTo(556, 208);
    c.quadraticCurveTo(584, 180, 612, 208);
    c.lineTo(612, 302);
    c.closePath();
    c.fill();
    c.fillStyle = radial(c, 584, 246, 24, [
      [0, 'rgba(120,230,210,0.42)'],
      [1, 'rgba(120,230,210,0)'],
    ]);
    c.beginPath();
    c.arc(584, 246, 24, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#72d7c0';
    c.lineWidth = 1.8;
    c.beginPath();
    c.arc(584, 244, 7, 0.3, Math.PI * 1.7);
    c.stroke();
    c.beginPath();
    c.moveTo(584, 237);
    c.lineTo(584, 251);
    c.stroke();

    // Return door.
    fillRR(c, 0, 174, 44, 130, 5, '#111013');
    fillRR(c, 4, 180, 36, 124, 4, '#503626');
    c.fillStyle = 'rgba(221,181,112,0.65)';
    c.beginPath();
    c.arc(33, 244, 2.5, 0, Math.PI * 2);
    c.fill();

    // Fireflies.
    for (let i = 0; i < 12; i += 1) {
      const x = 64 + ((i * 73) % 550);
      const y = 126 + ((i * 47) % 156);
      const a = 0.24 + ((i * 13) % 30) / 100;
      c.fillStyle = radial(c, x, y, 9, [
        [0, `rgba(242,218,132,${a})`],
        [1, 'rgba(242,218,132,0)'],
      ]);
      c.beginPath();
      c.arc(x, y, 9, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = `rgba(255,239,176,${a + 0.25})`;
      c.beginPath();
      c.arc(x, y, 1.2, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = linear(c, 0, 206, 0, 276, [
      [0, 'rgba(144,201,195,0)'],
      [0.5, 'rgba(144,201,195,0.075)'],
      [1, 'rgba(144,201,195,0)'],
    ]);
    c.fillRect(0, 206, W, 70);
    c.fillStyle = radial(c, 320, 302, 168, [
      [0, 'rgba(155,206,190,0.09)'],
      [1, 'rgba(155,206,190,0)'],
    ]);
    c.fillRect(140, 204, 360, 154);
    vignette(c, 0.5);
  });
}

export function ashArchiveBackground(): string {
  return create(W, H, (c) => {
    c.fillStyle = linear(c, 0, 0, 0, H, [
      [0, '#141522'],
      [0.55, '#1d1925'],
      [1, '#191216'],
    ]);
    c.fillRect(0, 0, W, H);

    // Fluted wall.
    c.fillStyle = 'rgba(255,255,255,0.018)';
    c.fillRect(0, 0, W, 260);
    c.strokeStyle = 'rgba(255,255,255,0.035)';
    c.lineWidth = 1;
    for (let x = 18; x < W; x += 52) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, 252);
      c.stroke();
    }

    // Left bookcase.
    fillRR(c, 0, 22, 210, 232, 4, '#21191a');
    fillRR(c, 8, 30, 194, 216, 3, '#100e12');
    c.strokeStyle = 'rgba(218,182,120,0.14)';
    c.strokeRect(13, 35, 184, 206);
    const colors = ['#70515b', '#4f6c64', '#846a46', '#535a7a', '#6d5942'];
    for (let row = 0; row < 5; row += 1) {
      const y = 77 + row * 40;
      fillRR(c, 11, y, 188, 5, 2, '#5d4632');
      for (let i = 0; i < 10; i += 1) {
        const bh = 20 + ((i * 9 + row * 7) % 15);
        const bw = 6 + ((i + row) % 4);
        c.fillStyle = colors[(i + row) % colors.length];
        c.globalAlpha = 0.85;
        fillRR(c, 19 + i * 17, y - bh, bw, bh, 1.4, c.fillStyle as string);
        c.globalAlpha = 1;
      }
    }
    c.fillStyle = '#6b5740';
    c.fillRect(10, 248, 190, 6);

    // A library ladder adds a human scale to the shelves.
    c.strokeStyle = '#5b422e';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(162, 252);
    c.lineTo(184, 76);
    c.moveTo(194, 252);
    c.lineTo(208, 76);
    c.stroke();
    c.strokeStyle = 'rgba(207,166,103,0.28)';
    c.lineWidth = 1.2;
    for (let i = 0; i < 7; i += 1) {
      const t = i / 6;
      c.beginPath();
      c.moveTo(164 + t * 20, 246 - t * 164);
      c.lineTo(195 + t * 12, 246 - t * 164);
      c.stroke();
    }

    // Right shelf / cabinet.
    fillRR(c, 430, 40, 86, 210, 3, '#21191a');
    fillRR(c, 436, 46, 74, 196, 2, '#100e12');
    for (let row = 0; row < 4; row += 1) {
      const y = 92 + row * 42;
      c.fillStyle = '#58422f';
      c.fillRect(439, y, 68, 4);
      for (let i = 0; i < 4; i += 1) {
        c.fillStyle = colors[(i + row + 2) % colors.length];
        c.fillRect(444 + i * 15, y - 20 - (i % 3) * 3, 7, 20 + (i % 3) * 3);
      }
    }

    // Arched window.
    c.fillStyle = '#0a1220';
    c.beginPath();
    c.moveTo(254, 224);
    c.lineTo(254, 84);
    c.quadraticCurveTo(320, 18, 386, 84);
    c.lineTo(386, 224);
    c.closePath();
    c.fill();
    c.save();
    c.beginPath();
    c.moveTo(262, 218);
    c.lineTo(262, 90);
    c.quadraticCurveTo(320, 30, 378, 90);
    c.lineTo(378, 218);
    c.closePath();
    c.clip();
    c.fillStyle = linear(c, 0, 26, 0, 224, [
      [0, '#101f3a'],
      [1, '#18283e'],
    ]);
    c.fillRect(250, 20, 140, 208);
    moon(c, 344, 98, 16);
    stars(c, 8, 120, 3, 132);
    c.restore();
    c.strokeStyle = '#57432e';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(254, 220);
    c.lineTo(254, 84);
    c.quadraticCurveTo(320, 18, 386, 84);
    c.lineTo(386, 220);
    c.stroke();
    c.strokeStyle = 'rgba(219,184,126,0.3)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(320, 25);
    c.lineTo(320, 220);
    c.moveTo(255, 148);
    c.lineTo(385, 148);
    c.stroke();

    // Floor and rug.
    c.fillStyle = linear(c, 0, 292, 0, H, [
      [0, '#32231f'],
      [1, '#130f0f'],
    ]);
    c.fillRect(0, 292, W, H - 292);
    c.strokeStyle = 'rgba(255,230,190,0.035)';
    for (let y = 310; y < H; y += 20) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(W, y);
      c.stroke();
    }
    c.fillStyle = 'rgba(71,36,51,0.55)';
    c.beginPath();
    c.ellipse(320, 332, 132, 18, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(214,174,104,0.2)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.ellipse(320, 332, 118, 14, 0, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = linear(c, 320, 218, 320, 330, [
      [0, 'rgba(143,169,216,0.07)'],
      [1, 'rgba(143,169,216,0)'],
    ]);
    c.beginPath();
    c.moveTo(266, 218);
    c.lineTo(374, 218);
    c.lineTo(444, 334);
    c.lineTo(196, 334);
    c.closePath();
    c.fill();
    c.fillStyle = radial(c, 320, 306, 170, [
      [0, 'rgba(137,165,218,0.08)'],
      [1, 'rgba(137,165,218,0)'],
    ]);
    c.fillRect(140, 150, 360, 210);

    // Desk.
    shadow(c, 320, 326, 136, 12, 0.44);
    fillRR(c, 210, 246, 220, 16, 4, '#5a3e2b');
    fillRR(c, 224, 262, 12, 62, 2, '#2b1c18');
    fillRR(c, 404, 262, 12, 62, 2, '#2b1c18');
    c.fillStyle = '#78583c';
    c.fillRect(212, 243, 216, 3);
    // Ledger.
    c.save();
    c.translate(250, 224);
    c.rotate(-0.05);
    fillRR(c, 0, 0, 68, 23, 3, '#d8c7a4');
    c.fillStyle = '#b8a27d';
    c.fillRect(5, 6, 54, 1.5);
    c.fillRect(5, 11, 48, 1.5);
    c.fillRect(5, 16, 36, 1.5);
    c.restore();
    // Lamp.
    c.strokeStyle = '#7b8e89';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(320, 244);
    c.lineTo(320, 216);
    c.stroke();
    c.fillStyle = '#4f8b72';
    c.beginPath();
    c.moveTo(302, 216);
    c.quadraticCurveTo(320, 200, 338, 216);
    c.lineTo(330, 226);
    c.lineTo(310, 226);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(125,224,180,0.16)';
    c.beginPath();
    c.arc(320, 228, 44, 0, Math.PI * 2);
    c.fill();
    // Case file.
    c.save();
    c.translate(362, 229);
    c.rotate(0.04);
    fillRR(c, 0, 0, 58, 21, 3, '#17151b');
    c.strokeStyle = 'rgba(223,196,147,0.45)';
    c.lineWidth = 1;
    c.strokeRect(3, 3, 52, 15);
    c.fillStyle = '#d8c7a4';
    c.fillRect(10, 7, 38, 2);
    c.fillRect(10, 12, 26, 1.5);
    c.restore();
    // Small stack of reference books.
    c.fillStyle = '#6b5141';
    c.fillRect(228, 224, 20, 4);
    c.fillStyle = '#4d6270';
    c.fillRect(230, 220, 16, 4);
    c.fillStyle = '#7b5d42';
    c.fillRect(392, 226, 18, 4);
    candle(c, 230, 246, 18);
    candle(c, 414, 246, 18);

    // Garden door.
    fillRR(c, 0, 170, 42, 134, 4, '#111013');
    fillRR(c, 4, 176, 34, 126, 3, '#4b3425');
    c.fillStyle = 'rgba(221,181,112,0.7)';
    c.beginPath();
    c.arc(33, 243, 2.5, 0, Math.PI * 2);
    c.fill();

    // Grotto door.
    fillRR(c, 532, 150, 88, 156, 6, '#12141c');
    fillRR(c, 540, 158, 72, 148, 4, '#1b2e32');
    c.strokeStyle = 'rgba(117,199,188,0.3)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(576, 190);
    c.lineTo(587, 230);
    c.lineTo(576, 270);
    c.lineTo(565, 230);
    c.closePath();
    c.stroke();
    c.fillStyle = radial(c, 576, 230, 30, [
      [0, 'rgba(79,209,197,0.24)'],
      [1, 'rgba(79,209,197,0)'],
    ]);
    c.beginPath();
    c.arc(576, 230, 30, 0, Math.PI * 2);
    c.fill();

    vignette(c, 0.55);
  });
}

export function crystalGrottoBackground(): string {
  return create(W, H, (c) => {
    c.fillStyle = linear(c, 0, 0, 0, H, [
      [0, '#07121b'],
      [0.5, '#0a2026'],
      [1, '#071719'],
    ]);
    c.fillRect(0, 0, W, H);

    // Smooth cave ceiling and side masses.
    c.fillStyle = '#0e2029';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(W, 0);
    c.lineTo(W, 62);
    c.quadraticCurveTo(538, 86, 472, 64);
    c.quadraticCurveTo(390, 40, 322, 66);
    c.quadraticCurveTo(240, 94, 170, 62);
    c.quadraticCurveTo(90, 30, 0, 86);
    c.closePath();
    c.fill();
    c.fillStyle = '#0a1a20';
    c.beginPath();
    c.moveTo(0, 70);
    c.quadraticCurveTo(50, 130, 26, 232);
    c.lineTo(0, 260);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(W, 70);
    c.quadraticCurveTo(W - 44, 132, W - 22, 242);
    c.lineTo(W, 264);
    c.closePath();
    c.fill();

    // Thin rim light on the cave lip.
    c.strokeStyle = 'rgba(104,185,190,0.12)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, 88);
    c.quadraticCurveTo(92, 32, 172, 64);
    c.quadraticCurveTo(246, 96, 323, 68);
    c.quadraticCurveTo(392, 42, 474, 66);
    c.quadraticCurveTo(542, 88, 640, 64);
    c.stroke();

    // Broad mineral planes keep the cave readable without adding noise.
    c.fillStyle = 'rgba(58,113,124,0.09)';
    c.beginPath();
    c.moveTo(0, 108);
    c.lineTo(88, 176);
    c.lineTo(54, 260);
    c.lineTo(0, 276);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(116,85,156,0.07)';
    c.beginPath();
    c.moveTo(W, 100);
    c.lineTo(W - 84, 166);
    c.lineTo(W - 40, 254);
    c.lineTo(W, 276);
    c.closePath();
    c.fill();

    // Crystal clusters at the edges.
    const cluster = (x: number, y: number, scale: number, tint: string) => {
      c.save();
      c.translate(x, y);
      c.scale(scale, scale);
      c.fillStyle = radial(c, 0, -28, 58, [
        [0, 'rgba(79,209,197,0.16)'],
        [1, 'rgba(79,209,197,0)'],
      ]);
      c.beginPath();
      c.arc(0, -28, 58, 0, Math.PI * 2);
      c.fill();
      crystal(c, -18, 0, 12, 36, tint);
      crystal(c, 0, 0, 14, 56, tint);
      crystal(c, 18, 0, 11, 30, '#9db4ff');
      crystal(c, 30, 0, 9, 22, tint);
      c.restore();
    };
    cluster(84, 294, 1.15, '#4fd1c5');
    cluster(146, 282, 0.72, '#7fc9d0');
    cluster(540, 288, 1.1, '#b18be0');
    cluster(592, 274, 0.66, '#4fd1c5');

    // A tall central formation gives the grotto a focal point behind the altar.
    c.save();
    c.globalAlpha = 0.55;
    c.fillStyle = radial(c, 320, 214, 132, [
      [0, 'rgba(105,235,219,0.28)'],
      [1, 'rgba(105,235,219,0)'],
    ]);
    c.beginPath();
    c.arc(320, 214, 132, 0, Math.PI * 2);
    c.fill();
    crystal(c, 320, 254, 58, 132, '#4fd1c5');
    crystal(c, 284, 256, 32, 92, '#83d9d4');
    crystal(c, 356, 256, 30, 84, '#a993e6');
    c.restore();
    c.strokeStyle = 'rgba(168,246,235,0.16)';
    c.lineWidth = 1.2;
    for (let i = 0; i < 3; i += 1) {
      c.beginPath();
      c.moveTo(304 + i * 16, 204 + i * 8);
      c.lineTo(292 + i * 18, 118 + i * 6);
      c.stroke();
    }

    // Moon pool on the left, matching its hotspot.
    c.fillStyle = '#06161a';
    c.beginPath();
    c.ellipse(118, 276, 72, 24, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = radial(c, 118, 274, 60, [
      [0, 'rgba(138,236,224,0.34)'],
      [0.55, 'rgba(68,174,174,0.16)'],
      [1, 'rgba(68,174,174,0)'],
    ]);
    c.beginPath();
    c.ellipse(118, 274, 62, 18, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(167,231,227,0.32)';
    c.lineWidth = 1.2;
    for (let i = 0; i < 3; i += 1) {
      c.beginPath();
      c.ellipse(118, 274, 28 + i * 12, 7 + i * 3, 0, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = 'rgba(237,255,252,0.72)';
    c.beginPath();
    c.arc(102, 271, 1.6, 0, Math.PI * 2);
    c.arc(132, 278, 1.2, 0, Math.PI * 2);
    c.fill();
    // Fine reflected light on the pool surface.
    c.strokeStyle = 'rgba(182,244,235,0.2)';
    c.lineWidth = 0.8;
    for (let i = 0; i < 4; i += 1) {
      c.beginPath();
      c.moveTo(88 + i * 12, 280 - i * 2);
      c.quadraticCurveTo(102 + i * 7, 284 - i * 2, 134 - i * 5, 279 + i);
      c.stroke();
    }

    // Altar.
    shadow(c, 320, 324, 84, 12, 0.48);
    fillRR(c, 262, 268, 116, 56, 6, linear(c, 0, 268, 0, 324, [
      [0, '#2b4348'],
      [1, '#182b30'],
    ]));
    fillRR(c, 250, 256, 140, 16, 5, '#4e7478');
    c.fillStyle = 'rgba(188,240,233,0.28)';
    c.fillRect(258, 260, 124, 2);
    fillRR(c, 276, 312, 12, 12, 2, '#15272b');
    fillRR(c, 352, 312, 12, 12, 2, '#15272b');
    c.fillStyle = radial(c, 320, 238, 118, [
      [0, 'rgba(79,209,197,0.3)'],
      [0.5, 'rgba(79,209,197,0.1)'],
      [1, 'rgba(79,209,197,0)'],
    ]);
    c.beginPath();
    c.arc(320, 238, 118, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 4; i += 1) {
      const x = 284 + i * 24;
      const h = 32 + (i % 2) * 12;
      c.fillStyle = 'rgba(79,209,197,0.22)';
      c.beginPath();
      c.ellipse(x, 250, 9, 4, 0, 0, Math.PI * 2);
      c.fill();
      crystal(c, x, 252, 12, h, i % 2 ? '#9db4ff' : '#4fd1c5');
    }
    c.fillStyle = radial(c, 320, 236, 150, [
      [0, 'rgba(112,235,218,0.1)'],
      [1, 'rgba(112,235,218,0)'],
    ]);
    c.beginPath();
    c.arc(320, 236, 150, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = radial(c, 320, 324, 150, [
      [0, 'rgba(105,235,219,0.1)'],
      [1, 'rgba(105,235,219,0)'],
    ]);
    c.beginPath();
    c.ellipse(320, 324, 150, 28, 0, 0, Math.PI * 2);
    c.fill();

    // Rune circle on the floor.
    c.strokeStyle = 'rgba(115,220,207,0.24)';
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(320, 322, 118, 26, 0, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(157,180,255,0.14)';
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(320, 322, 98, 20, 0, 0, Math.PI * 2);
    c.stroke();

    // Phoenix door.
    fillRR(c, 534, 146, 88, 160, 6, '#0c1215');
    fillRR(c, 542, 154, 72, 152, 4, '#192923');
    c.strokeStyle = 'rgba(224,183,102,0.55)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(578, 208);
    c.bezierCurveTo(556, 194, 552, 178, 578, 172);
    c.bezierCurveTo(604, 178, 600, 194, 578, 208);
    c.stroke();
    c.beginPath();
    c.moveTo(578, 177);
    c.lineTo(578, 202);
    c.stroke();
    c.fillStyle = 'rgba(240,180,41,0.08)';
    c.fillRect(544, 156, 68, 148);

    // Return door.
    fillRR(c, 0, 168, 44, 136, 4, '#0b1112');
    fillRR(c, 4, 174, 36, 130, 3, '#3c392c');
    c.fillStyle = 'rgba(221,181,112,0.62)';
    c.beginPath();
    c.arc(33, 240, 2.4, 0, Math.PI * 2);
    c.fill();

    // Low mist.
    c.fillStyle = linear(c, 0, 300, 0, H, [
      [0, 'rgba(130,210,205,0)'],
      [1, 'rgba(130,210,205,0.07)'],
    ]);
    c.fillRect(0, 300, W, 60);
    for (let i = 0; i < 16; i += 1) {
      const x = 180 + ((i * 61) % 290);
      const y = 118 + ((i * 43) % 174);
      c.fillStyle = `rgba(169,243,232,${0.1 + ((i * 13) % 16) / 100})`;
      c.beginPath();
      c.arc(x, y + Math.sin(i) * 4, i % 4 === 0 ? 1.2 : 0.7, 0, Math.PI * 2);
      c.fill();
    }
    vignette(c, 0.58);
  });
}

export function phoenixCircleBackground(): string {
  return create(W, H, (c) => {
    c.fillStyle = linear(c, 0, 0, 0, 295, [
      [0, '#050916'],
      [0.48, '#12182e'],
      [1, '#2a2338'],
    ]);
    c.fillRect(0, 0, W, H);
    stars(c, 42, 280, 11);
    moon(c, 506, 62, 33);

    c.fillStyle = 'rgba(84,69,112,0.14)';
    c.beginPath();
    c.moveTo(0, 238);
    c.lineTo(70, 190);
    c.lineTo(142, 224);
    c.lineTo(228, 176);
    c.lineTo(318, 222);
    c.lineTo(398, 184);
    c.lineTo(490, 226);
    c.lineTo(570, 188);
    c.lineTo(640, 232);
    c.lineTo(640, 280);
    c.lineTo(0, 280);
    c.closePath();
    c.fill();

    // Horizon forest and ridge.
    c.fillStyle = 'rgba(92,69,100,0.12)';
    c.beginPath();
    c.ellipse(320, 272, 330, 54, 0, 0, Math.PI * 2);
    c.fill();
    forestBand(c, 250, '#0b1020', 82, 6);
    forestBand(c, 258, '#0d1225', 58, 14);

    // Standing stones.
    standingStone(c, 78, 302, 44, 130);
    standingStone(c, 196, 294, 34, 106);
    standingStone(c, 444, 294, 32, 102);
    standingStone(c, 562, 302, 46, 132);

    // Ground and ritual circle.
    c.fillStyle = linear(c, 0, 284, 0, H, [
      [0, '#211e28'],
      [1, '#0a0a10'],
    ]);
    c.fillRect(0, 284, W, H - 284);
    c.strokeStyle = 'rgba(226,174,86,0.46)';
    c.lineWidth = 2.4;
    c.beginPath();
    c.ellipse(320, 330, 220, 40, 0, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(226,174,86,0.2)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.ellipse(320, 330, 164, 29, 0, 0, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const x = 320 + Math.cos(a) * 194;
      const y = 330 + Math.sin(a) * 36;
      c.fillStyle = 'rgba(240,190,104,0.8)';
      c.beginPath();
      c.arc(x, y, 2, 0, Math.PI * 2);
      c.fill();
    }

    // Bonfire behind the table.
    c.fillStyle = radial(c, 320, 276, 132, [
      [0, 'rgba(255,157,72,0.34)'],
      [1, 'rgba(255,157,72,0)'],
    ]);
    c.fillRect(182, 154, 276, 190);
    c.fillStyle = '#4f2b1e';
    c.beginPath();
    c.ellipse(320, 284, 34, 8, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#d1743a';
    c.beginPath();
    c.moveTo(320, 284);
    c.quadraticCurveTo(292, 252, 316, 214);
    c.quadraticCurveTo(322, 240, 336, 226);
    c.quadraticCurveTo(352, 256, 320, 284);
    c.fill();
    c.fillStyle = '#f7d184';
    c.beginPath();
    c.moveTo(320, 281);
    c.quadraticCurveTo(304, 256, 320, 238);
    c.quadraticCurveTo(336, 258, 320, 281);
    c.fill();

    // Tarot table.
    shadow(c, 320, 322, 90, 10, 0.48);
    fillRR(c, 246, 258, 148, 12, 4, '#4a2f42');
    fillRR(c, 258, 270, 10, 44, 2, '#2b1b27');
    fillRR(c, 372, 270, 10, 44, 2, '#2b1b27');
    c.fillStyle = '#765070';
    c.fillRect(248, 254, 144, 3);
    c.save();
    c.translate(286, 236);
    c.rotate(-0.08);
    fillRR(c, 0, 0, 17, 25, 2, '#30436f');
    c.strokeStyle = 'rgba(226,198,137,0.5)';
    c.lineWidth = 1;
    c.strokeRect(2.5, 2.5, 12, 20);
    c.restore();
    fillRR(c, 309, 232, 17, 25, 2, '#a8783d');
    c.strokeStyle = 'rgba(255,239,204,0.55)';
    c.strokeRect(311.5, 234.5, 12, 20);
    c.save();
    c.translate(330, 237);
    c.rotate(0.08);
    fillRR(c, 0, 0, 17, 25, 2, '#3e2f60');
    c.strokeStyle = 'rgba(226,198,137,0.5)';
    c.strokeRect(2.5, 2.5, 12, 20);
    c.restore();
    candle(c, 366, 250, 16);

    // Phoenix sigil.
    c.strokeStyle = 'rgba(239,185,93,0.26)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(320, 156);
    c.bezierCurveTo(286, 132, 268, 108, 320, 92);
    c.bezierCurveTo(372, 108, 354, 132, 320, 156);
    c.stroke();
    c.beginPath();
    c.moveTo(320, 100);
    c.lineTo(320, 148);
    c.stroke();
    c.strokeStyle = 'rgba(147,178,180,0.12)';
    c.lineWidth = 1.2;
    for (let i = 0; i < 10; i += 1) {
      const x = 24 + i * 66;
      const h = 10 + (i % 3) * 5;
      c.beginPath();
      c.moveTo(x, 344);
      c.quadraticCurveTo(x + 2, 344 - h, x + 6, 344 - h * 1.2);
      c.moveTo(x + 6, 344);
      c.quadraticCurveTo(x + 10, 342 - h, x + 13, 342 - h * 0.8);
      c.stroke();
    }
    // Embers drifting from the ritual fire.
    for (let i = 0; i < 18; i += 1) {
      const x = 296 + ((i * 43) % 58);
      const y = 208 - ((i * 31) % 118);
      const a = 0.18 + ((i * 17) % 36) / 100;
      c.fillStyle = `rgba(255,190,105,${a})`;
      c.beginPath();
      c.arc(x + Math.sin(i) * 8, y, i % 5 === 0 ? 1.5 : 0.8, 0, Math.PI * 2);
      c.fill();
    }
    vignette(c, 0.58);
  });
}

function icon(draw: (c: Ctx) => void): string {
  return create(48, 48, (c) => {
    c.clearRect(0, 0, 48, 48);
    c.fillStyle = radial(c, 24, 22, 27, [
      [0, 'rgba(244,205,135,0.08)'],
      [1, 'rgba(244,205,135,0)'],
    ]);
    c.fillRect(0, 0, 48, 48);
    draw(c);
  });
}

export function sisterhoodIcons() {
  const stroke = '#dce7ef';
  return {
    moonstone: icon((c) => {
      c.fillStyle = radial(c, 24, 25, 23, [
        [0, 'rgba(151,188,255,0.32)'],
        [1, 'rgba(151,188,255,0)'],
      ]);
      c.beginPath();
      c.arc(24, 25, 23, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = linear(c, 16, 9, 34, 40, [
        [0, '#e9f1ff'],
        [0.46, '#aabfff'],
        [1, '#7088da'],
      ]);
      c.beginPath();
      c.moveTo(24, 6);
      c.lineTo(37, 20);
      c.lineTo(31, 39);
      c.lineTo(17, 39);
      c.lineTo(11, 20);
      c.closePath();
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.42)';
      c.beginPath();
      c.moveTo(24, 10);
      c.lineTo(30, 21);
      c.lineTo(23, 33);
      c.lineTo(20, 20);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(235,245,255,0.55)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(17, 39);
      c.lineTo(21, 22);
      c.lineTo(31, 39);
      c.stroke();
    }),
    shears: icon((c) => {
      c.strokeStyle = stroke;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(13, 8);
      c.lineTo(31, 30);
      c.moveTo(35, 8);
      c.lineTo(17, 30);
      c.stroke();
      c.fillStyle = '#dfb65e';
      c.beginPath();
      c.arc(11, 37, 5.5, 0, Math.PI * 2);
      c.arc(37, 37, 5.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#2a2118';
      c.beginPath();
      c.arc(11, 37, 2.2, 0, Math.PI * 2);
      c.arc(37, 37, 2.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#a9824a';
      c.beginPath();
      c.arc(24, 27, 2.4, 0, Math.PI * 2);
      c.fill();
    }),
    rosemary: icon((c) => {
      c.strokeStyle = '#86a883';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(14, 42);
      c.quadraticCurveTo(23, 24, 34, 7);
      c.stroke();
      for (let i = 0; i < 6; i += 1) {
        const x = 17 + i * 3;
        const y = 36 - i * 5;
        leaf(c, x - 4, y, 2.2, 6, -0.65, '#9cbc98');
        leaf(c, x + 6, y - 2, 2.2, 6, 0.65, '#7c9e7b');
      }
      c.fillStyle = '#c7d7b8';
      c.beginPath();
      c.arc(34, 7, 2, 0, Math.PI * 2);
      c.fill();
    }),
    lavender: icon((c) => {
      c.strokeStyle = '#789577';
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(24, 43);
      c.lineTo(24, 22);
      c.stroke();
      c.fillStyle = '#a98bd0';
      for (let i = 0; i < 5; i += 1) {
        leaf(c, 24 + (i % 2 ? 3 : -3), 20 - i * 4, 2.7, 4.8, 0.4, i % 2 ? '#b398d7' : '#9b7fc3');
      }
      leaf(c, 17, 33, 2.8, 7, -0.55, '#8eac86');
      leaf(c, 31, 33, 2.8, 7, 0.55, '#8eac86');
    }),
    mugwort: icon((c) => {
      c.strokeStyle = '#789577';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(24, 43);
      c.quadraticCurveTo(20, 28, 26, 9);
      c.stroke();
      c.fillStyle = '#8fae87';
      for (let i = 0; i < 4; i += 1) {
        const y = 13 + i * 7;
        c.beginPath();
        c.moveTo(24, y + 5);
        c.lineTo(12, y - 2);
        c.lineTo(20, y + 8);
        c.closePath();
        c.fill();
        c.beginPath();
        c.moveTo(24, y + 5);
        c.lineTo(36, y - 2);
        c.lineTo(28, y + 8);
        c.closePath();
        c.fill();
      }
      c.fillStyle = 'rgba(221,235,213,0.5)';
      c.beginPath();
      c.ellipse(24, 27, 2, 9, 0.2, 0, Math.PI * 2);
      c.fill();
    }),
    herbBundle: icon((c) => {
      c.strokeStyle = '#7f9d7d';
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(13, 41);
      c.quadraticCurveTo(18, 20, 22, 7);
      c.moveTo(20, 42);
      c.quadraticCurveTo(25, 20, 31, 6);
      c.stroke();
      c.fillStyle = '#a58bc8';
      for (let i = 0; i < 3; i += 1) {
        leaf(c, 18 + i * 5, 14 - i * 2, 2.2, 4.8, 0.4, '#a58bc8');
      }
      c.fillStyle = '#8fae87';
      leaf(c, 28, 22, 2.6, 6, 0.5, '#8fae87');
      leaf(c, 14, 27, 2.6, 6, -0.5, '#8fae87');
      c.strokeStyle = '#d0a862';
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(13, 31);
      c.quadraticCurveTo(24, 25, 35, 31);
      c.stroke();
    }),
    moonBlend: icon((c) => {
      c.fillStyle = '#ded5c4';
      c.beginPath();
      c.moveTo(8, 24);
      c.quadraticCurveTo(24, 34, 40, 24);
      c.lineTo(35, 39);
      c.quadraticCurveTo(24, 44, 13, 39);
      c.closePath();
      c.fill();
      c.fillStyle = linear(c, 12, 23, 36, 30, [
        [0, '#7fa58d'],
        [1, '#5a8074'],
      ]);
      c.beginPath();
      c.ellipse(24, 25, 14, 5, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#b69ad9';
      c.beginPath();
      c.arc(18, 24, 2.6, 0, Math.PI * 2);
      c.arc(29, 26, 2, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(220,235,255,0.45)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(22, 15);
      c.quadraticCurveTo(18, 9, 22, 4);
      c.moveTo(30, 15);
      c.quadraticCurveTo(26, 9, 30, 4);
      c.stroke();
    }),
    moonTea: icon((c) => {
      c.fillStyle = '#ded5c4';
      c.beginPath();
      c.moveTo(10, 20);
      c.lineTo(34, 20);
      c.lineTo(31, 39);
      c.quadraticCurveTo(22, 44, 13, 39);
      c.closePath();
      c.fill();
      c.fillStyle = '#aabfff';
      c.beginPath();
      c.ellipse(22, 21, 11, 3, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#b9c9ff';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(35, 24);
      c.quadraticCurveTo(43, 26, 39, 34);
      c.quadraticCurveTo(37, 38, 31, 37);
      c.stroke();
      c.strokeStyle = 'rgba(220,235,255,0.5)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(18, 14);
      c.quadraticCurveTo(14, 8, 18, 4);
      c.moveTo(26, 14);
      c.quadraticCurveTo(22, 8, 26, 4);
      c.stroke();
    }),
    ashenPage: icon((c) => {
      c.fillStyle = '#e6dcc2';
      c.beginPath();
      c.moveTo(10, 6);
      c.lineTo(36, 6);
      c.lineTo(38, 40);
      c.lineTo(12, 38);
      c.closePath();
      c.fill();
      c.fillStyle = '#c9bda2';
      c.fillRect(14, 12, 20, 2);
      c.fillRect(14, 18, 20, 2);
      c.fillRect(14, 24, 14, 2);
      c.strokeStyle = '#9b7fbf';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(24, 28);
      c.lineTo(30, 34);
      c.lineTo(18, 34);
      c.closePath();
      c.stroke();
      c.fillStyle = 'rgba(80,70,60,0.22)';
      c.beginPath();
      c.moveTo(10, 6);
      c.lineTo(38, 6);
      c.lineTo(36, 10);
      c.lineTo(12, 10);
      c.closePath();
      c.fill();
    }),
    phoenixFeather: icon((c) => {
      c.save();
      c.translate(24, 24);
      c.rotate(-0.5);
      c.fillStyle = linear(c, -8, -20, 8, 20, [
        [0, '#f0b429'],
        [0.55, '#d87a3c'],
        [1, '#8d3f36'],
      ]);
      c.beginPath();
      c.moveTo(0, -20);
      c.quadraticCurveTo(13, -8, 5, 20);
      c.quadraticCurveTo(-8, 8, 0, -20);
      c.fill();
      c.fillStyle = 'rgba(255,230,167,0.52)';
      c.beginPath();
      c.moveTo(0, -16);
      c.quadraticCurveTo(8, -4, 3, 14);
      c.quadraticCurveTo(-4, 2, 0, -16);
      c.fill();
      c.strokeStyle = '#5f302d';
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(0, -18);
      c.lineTo(2, 22);
      c.stroke();
      c.restore();
    }),
  };
}
