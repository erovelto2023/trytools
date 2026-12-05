/**
 * Small painterly tarot illustrations generated on canvas. They are deliberately
 * symbolic rather than literal: a strong silhouette, a luminous focal symbol,
 * atmospheric depth and a restrained gold frame line.
 */

const W = 180;
const H = 270;
const SCALE = 2;
type Ctx = CanvasRenderingContext2D;

function create(draw: (c: Ctx) => void): string {
  const canvas = document.createElement('canvas');
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const c = canvas.getContext('2d');
  if (!c) return '';
  c.imageSmoothingEnabled = true;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.scale(SCALE, SCALE);
  draw(c);
  return canvas.toDataURL('image/jpeg', 0.88);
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

function hash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  return value >>> 0;
}

function rand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function stars(c: Ctx, seed: number, count = 30, maxY = 190): void {
  for (let i = 0; i < count; i += 1) {
    const x = rand(seed + i * 3.1) * W;
    const y = rand(seed + i * 7.7) * maxY;
    const r = 0.35 + rand(seed + i * 9.3) * 1.1;
    c.fillStyle = i % 6 === 0 ? 'rgba(255,225,170,0.8)' : 'rgba(222,236,255,0.55)';
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
}

function clouds(c: Ctx, seed: number, color: string): void {
  c.save();
  c.fillStyle = color;
  for (let i = 0; i < 5; i += 1) {
    const x = 12 + rand(seed + i) * 164;
    const y = 60 + rand(seed + i + 20) * 100;
    c.beginPath();
    c.ellipse(x, y, 24 + rand(seed + i + 8) * 36, 5 + rand(seed + i + 11) * 7, rand(seed + i + 5) * 0.3, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function mountains(c: Ctx, base: number, color: string, seed: number): void {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, base);
  c.lineTo(0, base - 20);
  let x = 0;
  while (x < W) {
    const peak = base - 26 - rand(seed + x) * 48;
    c.lineTo(x + 18, peak);
    c.lineTo(x + 36, base - 16 - rand(seed + x + 2) * 20);
    x += 36;
  }
  c.lineTo(W, base);
  c.closePath();
  c.fill();
}

function robe(c: Ctx, x: number, y: number, scale: number, color: string, staff = false): void {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-9, 0);
  c.quadraticCurveTo(-6, -18, 0, -22);
  c.quadraticCurveTo(7, -18, 10, 0);
  c.closePath();
  c.fill();
  c.beginPath();
  c.arc(0, -26, 4.2, 0, Math.PI * 2);
  c.fill();
  if (staff) {
    c.strokeStyle = color;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(10, -34);
    c.lineTo(12, 0);
    c.stroke();
    c.fillStyle = 'rgba(255,220,150,0.8)';
    c.beginPath();
    c.arc(10, -36, 2.2, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function flames(c: Ctx, x: number, y: number, scale: number, color: string): void {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.fillStyle = color;
  for (let i = 0; i < 5; i += 1) {
    c.beginPath();
    c.moveTo(-8 + i * 4, 0);
    c.quadraticCurveTo(-11 + i * 4, -14 - (i % 2) * 6, -5 + i * 4, -25 - (i % 3) * 5);
    c.quadraticCurveTo(0 + i * 4, -12, -3 + i * 4, 0);
    c.closePath();
    c.fill();
  }
  c.restore();
}

function sun(c: Ctx, x: number, y: number, r: number, color: string): void {
  c.fillStyle = radial(c, x, y, r * 2.6, [
    [0, 'rgba(255,225,150,0.5)'],
    [1, 'rgba(255,190,80,0)'],
  ]);
  c.beginPath();
  c.arc(x, y, r * 2.6, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(255,239,190,0.7)';
  c.lineWidth = 1.2;
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    c.beginPath();
    c.moveTo(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.25);
    c.lineTo(x + Math.cos(a) * r * 1.55, y + Math.sin(a) * r * 1.55);
    c.stroke();
  }
}

function moon(c: Ctx, x: number, y: number, r: number, color: string): void {
  c.fillStyle = radial(c, x, y, r * 2.2, [
    [0, 'rgba(210,228,255,0.38)'],
    [1, 'rgba(190,214,255,0)'],
  ]);
  c.beginPath();
  c.arc(x, y, r * 2.2, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(31,40,70,0.35)';
  c.beginPath();
  c.arc(x + r * 0.45, y - r * 0.12, r * 0.2, 0, Math.PI * 2);
  c.arc(x - r * 0.28, y + r * 0.35, r * 0.14, 0, Math.PI * 2);
  c.fill();
}

function star(c: Ctx, x: number, y: number, r: number, color: string): void {
  c.fillStyle = radial(c, x, y, r * 3, [
    [0, 'rgba(255,227,170,0.4)'],
    [1, 'rgba(255,210,140,0)'],
  ]);
  c.beginPath();
  c.arc(x, y, r * 3, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    const radius = i % 2 === 0 ? r : r * 0.34;
    c.lineTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
  }
  c.closePath();
  c.fill();
}

function tower(c: Ctx, x: number, y: number, color: string, accent: string): void {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x - 17, y);
  c.lineTo(x - 14, y - 62);
  c.lineTo(x + 14, y - 62);
  c.lineTo(x + 17, y);
  c.closePath();
  c.fill();
  c.fillStyle = accent;
  c.beginPath();
  c.moveTo(x - 22, y - 62);
  c.lineTo(x - 16, y - 78);
  c.lineTo(x - 5, y - 66);
  c.lineTo(x + 3, y - 82);
  c.lineTo(x + 12, y - 66);
  c.lineTo(x + 22, y - 76);
  c.lineTo(x + 18, y - 60);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(255,204,90,0.9)';
  c.fillRect(x - 3, y - 48, 6, 10);
  c.strokeStyle = 'rgba(255,231,170,0.85)';
  c.lineWidth = 1.7;
  c.beginPath();
  c.moveTo(x + 8, y - 106);
  c.lineTo(x - 6, y - 88);
  c.lineTo(x + 2, y - 91);
  c.lineTo(x - 10, y - 72);
  c.stroke();
}

function wheel(c: Ctx, x: number, y: number, r: number, color: string): void {
  c.strokeStyle = color;
  c.lineWidth = 3;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 1;
  c.beginPath();
  c.arc(x, y, r * 0.65, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    c.beginPath();
    c.moveTo(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2);
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    c.stroke();
  }
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r * 0.1, 0, Math.PI * 2);
  c.fill();
}

function scales(c: Ctx, x: number, y: number, color: string): void {
  c.strokeStyle = color;
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(x, y - 38);
  c.lineTo(x, y + 22);
  c.moveTo(x - 26, y - 22);
  c.lineTo(x + 26, y - 22);
  c.stroke();
  c.beginPath();
  c.moveTo(x - 26, y - 22);
  c.lineTo(x - 34, y + 2);
  c.moveTo(x - 26, y - 22);
  c.lineTo(x - 18, y + 2);
  c.moveTo(x + 26, y - 22);
  c.lineTo(x + 18, y + 2);
  c.moveTo(x + 26, y - 22);
  c.lineTo(x + 34, y + 2);
  c.stroke();
  c.beginPath();
  c.arc(x - 26, y + 4, 10, 0, Math.PI);
  c.arc(x + 26, y + 4, 10, 0, Math.PI);
  c.stroke();
}

function sword(c: Ctx, x: number, y: number, length: number, color: string): void {
  c.strokeStyle = color;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(x, y + length * 0.55);
  c.lineTo(x, y - length * 0.45);
  c.stroke();
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x, y - length * 0.55);
  c.lineTo(x, y - length * 0.45);
  c.moveTo(x - 12, y + length * 0.22);
  c.lineTo(x + 12, y + length * 0.22);
  c.stroke();
}

function cup(c: Ctx, x: number, y: number, scale: number, color: string): void {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-12, -18);
  c.quadraticCurveTo(0, 16, 12, -18);
  c.closePath();
  c.fill();
  c.fillRect(-2, 8, 4, 12);
  c.fillRect(-10, 20, 20, 3);
  c.strokeStyle = color;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, -14, 12, 0.15, Math.PI - 0.15);
  c.stroke();
  c.restore();
}

function wand(c: Ctx, x: number, y: number, scale: number, color: string): void {
  c.save();
  c.translate(x, y);
  c.rotate(-0.5);
  c.scale(scale, scale);
  c.strokeStyle = color;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(0, 34);
  c.lineTo(0, -20);
  c.stroke();
  c.fillStyle = color;
  c.beginPath();
  c.arc(0, -24, 5, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function pentacle(c: Ctx, x: number, y: number, r: number, color: string): void {
  c.strokeStyle = color;
  c.lineWidth = 1.4;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
    const px = x + Math.cos(a) * r * 0.78;
    const py = y + Math.sin(a) * r * 0.78;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.stroke();
}

function eye(c: Ctx, x: number, y: number, color: string): void {
  c.strokeStyle = color;
  c.lineWidth = 1.7;
  c.beginPath();
  c.moveTo(x - 34, y);
  c.quadraticCurveTo(x, y - 24, x + 34, y);
  c.quadraticCurveTo(x, y + 24, x - 34, y);
  c.stroke();
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, 7, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(12,10,18,0.8)';
  c.beginPath();
  c.arc(x, y, 3, 0, Math.PI * 2);
  c.fill();
}

function crown(c: Ctx, x: number, y: number, color: string): void {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x - 28, y + 10);
  c.lineTo(x - 24, y - 16);
  c.lineTo(x - 10, y - 2);
  c.lineTo(x, y - 26);
  c.lineTo(x + 10, y - 2);
  c.lineTo(x + 24, y - 16);
  c.lineTo(x + 28, y + 10);
  c.closePath();
  c.fill();
}

function lantern(c: Ctx, x: number, y: number, color: string): void {
  c.strokeStyle = color;
  c.lineWidth = 2;
  c.strokeRect(x - 12, y - 16, 24, 28);
  c.beginPath();
  c.moveTo(x - 15, y - 16);
  c.lineTo(x, y - 32);
  c.lineTo(x + 15, y - 16);
  c.stroke();
  c.fillStyle = 'rgba(255,216,130,0.85)';
  c.beginPath();
  c.arc(x, y + 2, 7, 0, Math.PI * 2);
  c.fill();
}

function key(c: Ctx, x: number, y: number, color: string): void {
  c.strokeStyle = color;
  c.lineWidth = 3;
  c.beginPath();
  c.arc(x, y - 24, 8, 0, Math.PI * 2);
  c.moveTo(x, y - 16);
  c.lineTo(x, y + 28);
  c.moveTo(x, y + 16);
  c.lineTo(x + 10, y + 16);
  c.moveTo(x, y + 24);
  c.lineTo(x + 7, y + 24);
  c.stroke();
}

function pillars(c: Ctx, x: number, y: number, color: string): void {
  c.fillStyle = color;
  c.fillRect(x - 38, y - 44, 9, 74);
  c.fillRect(x + 29, y - 44, 9, 74);
  c.fillRect(x - 46, y - 52, 25, 8);
  c.fillRect(x + 21, y - 52, 25, 8);
  c.fillRect(x - 46, y + 30, 25, 8);
  c.fillRect(x + 21, y + 30, 25, 8);
  c.strokeStyle = color;
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(x, y - 12, 18, Math.PI, Math.PI * 2);
  c.stroke();
}

function tree(c: Ctx, x: number, y: number, color: string): void {
  c.strokeStyle = color;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(x, y + 32);
  c.quadraticCurveTo(x - 6, y, x, y - 40);
  c.moveTo(x, y - 4);
  c.lineTo(x - 20, y - 26);
  c.moveTo(x, y + 8);
  c.lineTo(x + 22, y - 16);
  c.stroke();
}

function wreath(c: Ctx, x: number, y: number, r: number, color: string): void {
  c.strokeStyle = color;
  c.lineWidth = 3;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    c.beginPath();
    c.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, 6, 2.8, a, 0, Math.PI * 2);
    c.stroke();
  }
}

function trumpets(c: Ctx, x: number, y: number, color: string): void {
  c.strokeStyle = color;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x - 34, y + 20);
  c.lineTo(x + 18, y - 24);
  c.moveTo(x + 18, y - 24);
  c.lineTo(x + 34, y - 38);
  c.moveTo(x + 18, y - 24);
  c.lineTo(x + 26, y - 8);
  c.stroke();
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x + 34, y - 38);
  c.lineTo(x + 44, y - 48);
  c.lineTo(x + 38, y - 28);
  c.closePath();
  c.fill();
}

function symbol(c: Ctx, kind: string, x: number, y: number, color: string, accent: string): void {
  switch (kind) {
    case 'sun':
      sun(c, x, y, 30, color);
      break;
    case 'moon':
      moon(c, x, y - 12, 26, color);
      break;
    case 'star':
      star(c, x, y - 6, 28, color);
      break;
    case 'tower':
      tower(c, x, y + 28, color, accent);
      break;
    case 'wheel':
      wheel(c, x, y, 34, color);
      break;
    case 'scales':
      scales(c, x, y, color);
      break;
    case 'sword':
      sword(c, x, y, 76, color);
      break;
    case 'cup':
      cup(c, x, y, 2.2, color);
      break;
    case 'wand':
      wand(c, x, y, 2.4, color);
      break;
    case 'pentacle':
      pentacle(c, x, y, 34, color);
      break;
    case 'eye':
      eye(c, x, y, color);
      break;
    case 'crown':
      crown(c, x, y, color);
      break;
    case 'lantern':
      lantern(c, x, y, color);
      break;
    case 'key':
      key(c, x, y, color);
      break;
    case 'pillars':
      pillars(c, x, y, color);
      break;
    case 'tree':
      tree(c, x, y, color);
      break;
    case 'wreath':
      wreath(c, x, y, 32, color);
      break;
    case 'trumpet':
      trumpets(c, x, y, color);
      break;
    case 'flame':
      flames(c, x, y + 22, 2.2, color);
      break;
    case 'infinity':
      c.strokeStyle = color;
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(x - 18, y, 19, 12, 0.2, 0, Math.PI * 2);
      c.ellipse(x + 18, y, 19, 12, -0.2, 0, Math.PI * 2);
      c.stroke();
      break;
    case 'lion':
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y + 4, 30, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = accent;
      c.beginPath();
      c.arc(x, y + 6, 14, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(16,12,20,0.65)';
      c.beginPath();
      c.arc(x - 5, y + 2, 2, 0, Math.PI * 2);
      c.arc(x + 5, y + 2, 2, 0, Math.PI * 2);
      c.fill();
      break;
    default:
      c.strokeStyle = color;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y, 30, 0, Math.PI * 2);
      c.stroke();
  }
}

function smallSuit(c: Ctx, kind: string, x: number, y: number, scale: number, color: string): void {
  if (kind === 'cup') cup(c, x, y, scale, color);
  else if (kind === 'wand') wand(c, x, y, scale, color);
  else if (kind === 'sword') sword(c, x, y, 40 * scale, color);
  else if (kind === 'pentacle') pentacle(c, x, y, 15 * scale, color);
  else symbol(c, kind, x, y, color, color);
}

function majorKind(label: string): string {
  const map: Record<string, string> = {
    'The Fool': 'star',
    'The Magician': 'infinity',
    'The High Priestess': 'pillars',
    'The Empress': 'crown',
    'The Emperor': 'crown',
    'The Hierophant': 'key',
    'The Lovers': 'wreath',
    'The Chariot': 'wheel',
    Strength: 'lion',
    'The Hermit': 'lantern',
    'Wheel of Fortune': 'wheel',
    Justice: 'scales',
    'The Hanged Man': 'tree',
    Death: 'flame',
    Temperance: 'cup',
    'The Devil': 'key',
    'The Tower': 'tower',
    'The Star': 'star',
    'The Moon': 'moon',
    'The Sun': 'sun',
    Judgement: 'trumpet',
    'The World': 'wreath',
  };
  return map[label] ?? 'star';
}

function suitKind(suit: string): string {
  if (suit === 'Wands') return 'wand';
  if (suit === 'Cups') return 'cup';
  if (suit === 'Swords') return 'sword';
  if (suit === 'Pentacles') return 'pentacle';
  return 'star';
}

function suitMood(suit: string): { sky: string[]; mid: string; ground: string; accent: string } {
  if (suit === 'Wands') {
    return { sky: ['#2b0f18', '#7b2c2a', '#d1743a'], mid: '#b7432f', ground: '#1b0d12', accent: '#f0b429' };
  }
  if (suit === 'Cups') {
    return { sky: ['#081427', '#17435c', '#4b9bb0'], mid: '#3c8499', ground: '#08141c', accent: '#8fe6e6' };
  }
  if (suit === 'Swords') {
    return { sky: ['#11172c', '#35466b', '#9db4d6'], mid: '#8099c4', ground: '#0b0d18', accent: '#dce7ef' };
  }
  if (suit === 'Pentacles') {
    return { sky: ['#0c1714', '#2e5140', '#8c9b5d'], mid: '#657a44', ground: '#0b100c', accent: '#d7c27a' };
  }
  return { sky: ['#0b1024', '#26224b', '#7c5f86'], mid: '#8a6c97', ground: '#0a0a12', accent: '#f0b429' };
}

export function tarotCardArt(label: string, suit: string, color = '#f0b429'): string {
  return create((c) => {
    const seed = hash(`${label}|${suit}`);
    const mood = suitMood(suit);
    const major = suit === 'Major Arcana';
    const accent = color || mood.accent;

    c.fillStyle = linear(c, 0, 0, 0, H, [
      [0, mood.sky[0]],
      [0.48, mood.sky[1]],
      [1, mood.sky[2]],
    ]);
    c.fillRect(0, 0, W, H);

    stars(c, seed, major ? 44 : 24, 170);
    clouds(c, seed, 'rgba(255,220,210,0.055)');

    // Luminous central field.
    c.fillStyle = radial(c, W / 2, 108, 92, [
      [0, `${accent}30`],
      [0.55, `${accent}10`],
      [1, 'rgba(0,0,0,0)'],
    ]);
    c.fillRect(0, 0, W, 215);

    mountains(c, 196, mood.ground, seed);
    c.fillStyle = 'rgba(7,8,14,0.42)';
    c.beginPath();
    c.moveTo(0, 206);
    c.quadraticCurveTo(50, 188, 90, 206);
    c.quadraticCurveTo(135, 222, 180, 198);
    c.lineTo(180, 270);
    c.lineTo(0, 270);
    c.closePath();
    c.fill();

    // Ground plane.
    c.fillStyle = linear(c, 0, 218, 0, 270, [
      [0, `${mood.ground}`],
      [1, '#05060a'],
    ]);
    c.beginPath();
    c.moveTo(0, 232);
    c.quadraticCurveTo(52, 222, 92, 236);
    c.quadraticCurveTo(138, 248, 180, 230);
    c.lineTo(180, 270);
    c.lineTo(0, 270);
    c.closePath();
    c.fill();

    if (major) {
      symbol(c, majorKind(label), W / 2, 108, accent, 'rgba(255,238,190,0.9)');
      robe(c, 48, 232, 1.45, 'rgba(5,6,10,0.72)', true);
      robe(c, 132, 238, 1.1, 'rgba(5,6,10,0.62)');
      if (label === 'The Sun') {
        for (let i = 0; i < 18; i += 1) {
          const x = 8 + ((i * 37) % 164);
          const y = 240 + ((i * 13) % 24);
          c.fillStyle = i % 3 === 0 ? '#f0b429' : '#d98b35';
          c.beginPath();
          c.arc(x, y, 2.2 + (i % 2), 0, Math.PI * 2);
          c.fill();
        }
      }
    } else {
      const kind = suitKind(suit);
      const rankMatch = label.match(/^(Ace|Two|Three|Four)/);
      const pips = rankMatch ? ({ Ace: 1, Two: 2, Three: 3, Four: 4 } as Record<string, number>)[rankMatch[1]] : 1;
      if (pips === 1) {
        symbol(c, kind, W / 2, 108, accent, 'rgba(255,238,190,0.9)');
      } else {
        const points = pips === 2
          ? [[67, 112], [113, 144]]
          : pips === 3
            ? [[90, 94], [65, 142], [115, 142]]
            : [[65, 102], [115, 102], [65, 150], [115, 150]];
        for (const [x, y] of points) smallSuit(c, kind, x, y, 1.05, accent);
      }
      robe(c, 54, 240, 1.2, 'rgba(5,6,10,0.58)');
    }

    // Thin ornamental arch and corner marks.
    c.strokeStyle = 'rgba(239,205,139,0.34)';
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(12, 258);
    c.lineTo(12, 30);
    c.quadraticCurveTo(90, 4, 168, 30);
    c.lineTo(168, 258);
    c.stroke();
    c.strokeStyle = 'rgba(239,205,139,0.18)';
    c.beginPath();
    c.moveTo(17, 254);
    c.lineTo(17, 34);
    c.quadraticCurveTo(90, 10, 163, 34);
    c.lineTo(163, 254);
    c.stroke();
    for (const [x, y] of [[12, 30], [168, 30], [12, 258], [168, 258]]) {
      c.fillStyle = 'rgba(245,214,150,0.52)';
      c.beginPath();
      c.arc(x, y, 1.5, 0, Math.PI * 2);
      c.fill();
    }

    // Painterly grain and vignette.
    for (let i = 0; i < 150; i += 1) {
      const x = rand(seed + i * 2.1) * W;
      const y = rand(seed + i * 5.3) * H;
      c.fillStyle = i % 4 === 0 ? 'rgba(255,230,190,0.025)' : 'rgba(160,190,235,0.02)';
      c.fillRect(x, y, 0.8, 0.8);
    }
    c.fillStyle = radial(c, W / 2, H / 2, 150, [
      [0, 'rgba(0,0,0,0)'],
      [0.65, 'rgba(0,0,0,0)'],
      [1, 'rgba(0,0,0,0.5)'],
    ]);
    c.fillRect(0, 0, W, H);
  });
}