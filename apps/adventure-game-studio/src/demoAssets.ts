import type { CharacterAnimation, CharacterSprites, Dir } from './types';
import { emptyCharacterSprites } from './lib/sprites';

export type CharacterStyle = 'bob' | 'bun' | 'short' | 'long' | 'hood' | 'cat';

type Palette = {
  skin: string;
  shirt: string;
  hair: string;
  accent: string;
  coat?: string;
  style?: CharacterStyle;
};

type Ctx = CanvasRenderingContext2D;

const DIRS: Dir[] = ['down', 'left', 'right', 'up'];
const SCALE = 3;

function image(width: number, height: number, draw: (c: Ctx) => void, scale = SCALE): string {
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const c = canvas.getContext('2d');
  if (!c) return '';
  c.imageSmoothingEnabled = true;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.scale(scale, scale);
  draw(c);
  return canvas.toDataURL('image/png');
}

function mix(hex: string, amount: number): string {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.split('').map((part) => part + part).join('') : value;
  const number = Number.parseInt(full, 16);
  if (!Number.isFinite(number)) return hex;
  const r = (number >> 16) & 255;
  const g = (number >> 8) & 255;
  const b = number & 255;
  const target = amount < 0 ? 0 : 255;
  const ratio = Math.abs(amount);
  const channel = (base: number) => Math.round(base + (target - base) * ratio).toString(16).padStart(2, '0');
  return `#${channel(r)}${channel(g)}${channel(b)}`;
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

function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string): void {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string): void {
  const radius = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + radius, y);
  c.arcTo(x + w, y, x + w, y + h, radius);
  c.arcTo(x + w, y + h, x, y + h, radius);
  c.arcTo(x, y + h, x, y, radius);
  c.arcTo(x, y, x + w, y, radius);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}

function limb(c: Ctx, x1: number, y1: number, x2: number, y2: number, width: number, color: string): void {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
}

function headHair(c: Ctx, palette: Palette, dir: Dir, x: number, top: number, headR: number): void {
  const hair = palette.hair;
  const style = palette.style ?? 'short';
  const coat = palette.coat ?? palette.shirt;

  if (style === 'hood') {
    c.fillStyle = coat;
    c.beginPath();
    c.moveTo(x - headR * 1.45, top + headR * 1.7);
    c.quadraticCurveTo(x - headR * 1.35, top - headR * 0.8, x, top - headR * 0.95);
    c.quadraticCurveTo(x + headR * 1.35, top - headR * 0.8, x + headR * 1.45, top + headR * 1.7);
    c.quadraticCurveTo(x + headR * 0.7, top + headR * 1.15, x, top + headR * 1.15);
    c.quadraticCurveTo(x - headR * 0.7, top + headR * 1.15, x - headR * 1.45, top + headR * 1.7);
    c.fill();
    c.strokeStyle = mix(coat, 0.18);
    c.lineWidth = 1;
    c.stroke();
    return;
  }

  c.fillStyle = hair;
  if (style === 'bun') {
    c.beginPath();
    c.arc(x, top + 1, headR * 0.94, Math.PI, Math.PI * 2);
    c.fill();
    c.fillRect(x - headR * 0.9, top, headR * 1.8, headR * 0.3);
    ellipse(c, dir === 'left' ? x + headR * 0.7 : dir === 'right' ? x - headR * 0.7 : x, top - headR * 0.42, headR * 0.4, headR * 0.4, hair);
  } else if (style === 'long') {
    c.beginPath();
    c.arc(x, top + 1, headR, Math.PI, Math.PI * 2);
    c.fill();
    c.fillRect(x - headR, top, headR * 2, headR * 0.45);
    c.fillRect(x - headR * 1.1, top + headR * 0.2, headR * 0.34, headR * 1.55);
    c.fillRect(x + headR * 0.76, top + headR * 0.2, headR * 0.34, headR * 1.55);
  } else if (style === 'bob') {
    c.beginPath();
    c.arc(x, top + 1, headR, Math.PI, Math.PI * 2);
    c.fill();
    c.fillRect(x - headR, top, headR * 2, headR * 0.4);
    c.beginPath();
    c.moveTo(x - headR * 1.08, top + headR * 0.15);
    c.lineTo(x - headR * 0.82, top + headR * 1.18);
    c.quadraticCurveTo(x, top + headR * 1.35, x + headR * 0.82, top + headR * 1.18);
    c.lineTo(x + headR * 1.08, top + headR * 0.15);
    c.closePath();
    c.fill();
  } else {
    c.beginPath();
    c.arc(x, top + 1, headR * 1.01, Math.PI, Math.PI * 2);
    c.fill();
    c.fillRect(x - headR * 0.98, top, headR * 1.96, headR * 0.34);
    c.beginPath();
    c.moveTo(x - headR, top + headR * 0.1);
    c.quadraticCurveTo(x - headR * 1.02, top + headR * 0.95, x - headR * 0.72, top + headR * 1.15);
    c.lineTo(x - headR * 0.52, top + headR * 0.6);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(x + headR, top + headR * 0.1);
    c.quadraticCurveTo(x + headR * 1.02, top + headR * 0.95, x + headR * 0.72, top + headR * 1.15);
    c.lineTo(x + headR * 0.52, top + headR * 0.6);
    c.closePath();
    c.fill();
  }

  // A soft highlight keeps the hair from reading as a flat cap.
  c.fillStyle = 'rgba(255,255,255,0.12)';
  c.beginPath();
  c.ellipse(x - headR * 0.3, top + headR * 0.18, headR * 0.46, headR * 0.16, -0.35, 0, Math.PI * 2);
  c.fill();
}

function figure(c: Ctx, palette: Palette, dir: Dir, frame: number, width = 48, height = 72): void {
  if (palette.style === 'cat') {
    catFigure(c, palette, dir, frame, width, height);
    return;
  }
  const x = width / 2;
  const baseline = height - 3;
  const swing = frame === 1 ? 2.2 : frame === 2 ? -2.2 : 0;
  const bob = frame === 1 ? -0.6 : 0;
  const coat = palette.coat ?? mix(palette.shirt, -0.3);
  const pants = mix(coat, -0.2);
  const skin = palette.skin;
  const headR = 8.8;
  const headY = 20 + bob;

  ellipse(c, x, baseline, 13, 3.1, 'rgba(0,0,0,0.24)');

  // Legs and shoes.
  const hipY = 52 + bob;
  const stride = swing;
  limb(c, x - 4.2, hipY, x - 4.8 - stride, baseline - 1, 5.6, pants);
  limb(c, x + 4.2, hipY, x + 4.8 + stride, baseline - 1, 5.6, pants);
  rr(c, x - 7.4 - stride, baseline - 4, 7, 3.3, 1.6, mix(pants, -0.45));
  rr(c, x + 0.4 + stride, baseline - 4, 7, 3.3, 1.6, mix(pants, -0.45));

  // Coat silhouette.
  c.fillStyle = linear(c, x - 8, 30, x + 9, 56, [
    [0, mix(coat, 0.12)],
    [0.58, coat],
    [1, mix(coat, -0.24)],
  ]);
  c.beginPath();
  c.moveTo(x - 7.6, 31 + bob);
  c.quadraticCurveTo(x, 28 + bob, x + 7.6, 31 + bob);
  c.lineTo(x + 8.4, 48 + bob);
  c.quadraticCurveTo(x + 9.8, 56 + bob, x + 10.2, 56 + bob);
  c.lineTo(x - 10.2, 56 + bob);
  c.quadraticCurveTo(x - 9.8, 56 + bob, x - 8.4, 48 + bob);
  c.closePath();
  c.fill();

  // Coat folds and a cool rim light separate the silhouette from the room.
  c.strokeStyle = 'rgba(10,10,18,0.22)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x - 3.6, 34 + bob);
  c.quadraticCurveTo(x - 4.8, 43 + bob, x - 7, 53 + bob);
  c.moveTo(x + 3.8, 35 + bob);
  c.quadraticCurveTo(x + 5.2, 44 + bob, x + 7.4, 53 + bob);
  c.stroke();
  c.strokeStyle = 'rgba(187,217,255,0.28)';
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(x - 7.8, 34 + bob);
  c.quadraticCurveTo(x - 8.8, 43 + bob, x - 9.2, 51 + bob);
  c.stroke();

  // Shirt / inner panel.
  c.fillStyle = palette.shirt;
  c.beginPath();
  c.moveTo(x - 5.2, 31 + bob);
  c.quadraticCurveTo(x, 33 + bob, x + 5.2, 31 + bob);
  c.lineTo(x + 4.2, 48 + bob);
  c.lineTo(x, 51 + bob);
  c.lineTo(x - 4.2, 48 + bob);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.08)';
  c.beginPath();
  c.moveTo(x, 33 + bob);
  c.lineTo(x + 4.2, 48 + bob);
  c.lineTo(x, 51 + bob);
  c.closePath();
  c.fill();
  c.strokeStyle = palette.accent;
  c.lineWidth = 0.7;
  c.beginPath();
  c.moveTo(x, 36 + bob);
  c.lineTo(x, 48 + bob);
  c.stroke();

  // Belt / accent.
  c.strokeStyle = palette.accent;
  c.lineWidth = 1.8;
  c.beginPath();
  c.moveTo(x - 5.2, 45.5 + bob);
  c.lineTo(x + 5.2, 45.5 + bob);
  c.stroke();
  c.fillStyle = palette.accent;
  c.beginPath();
  c.arc(x, 45.5 + bob, 1.1, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(255,248,219,0.7)';
  c.beginPath();
  c.arc(x - 0.3, 45.2 + bob, 0.35, 0, Math.PI * 2);
  c.fill();

  // Arms.
  const armSwing = dir === 'left' ? -1.2 : dir === 'right' ? 1.2 : 0;
  limb(c, x - 7.4, 33 + bob, x - 9 + armSwing - stride * 0.5, 49 + bob, 3.7, coat);
  limb(c, x + 7.4, 33 + bob, x + 9 + armSwing + stride * 0.5, 49 + bob, 3.7, coat);
  ellipse(c, x - 9 + armSwing - stride * 0.5, 50.5 + bob, 2, 2, skin);
  ellipse(c, x + 9 + armSwing + stride * 0.5, 50.5 + bob, 2, 2, skin);

  // Neck and head.
  rr(c, x - 2.2, 26 + bob, 4.4, 6, 1.8, skin);
  ellipse(c, x, headY, headR, headR * 1.08, skin);
  ellipse(c, x - 2.2, headY + 2.4, 4.6, 3.2, 'rgba(255,255,255,0.07)');

  headHair(c, palette, dir, x, headY - headR * 0.92, headR);

  // Keep the hair as a frame rather than a mask over the face.
  if ((palette.style ?? 'short') !== 'hood') {
    c.fillStyle = skin;
    c.beginPath();
    c.ellipse(x, headY + 1.4, headR * 0.78, headR * 0.92, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.06)';
    c.beginPath();
    c.ellipse(x - 2, headY - 0.5, headR * 0.42, headR * 0.22, -0.3, 0, Math.PI * 2);
    c.fill();
  }

  // Face.
  c.fillStyle = mix(palette.hair, -0.55);
  if (dir === 'left') {
    ellipse(c, x - 4.4, headY + 1.6, 1.1, 1.3, c.fillStyle as string);
    c.strokeStyle = mix(palette.skin, -0.3);
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(x - 7.8, headY + 4);
    c.lineTo(x - 5.6, headY + 4.2);
    c.stroke();
  } else if (dir === 'right') {
    ellipse(c, x + 4.4, headY + 1.6, 1.1, 1.3, c.fillStyle as string);
    c.strokeStyle = mix(palette.skin, -0.3);
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(x + 7.8, headY + 4);
    c.lineTo(x + 5.6, headY + 4.2);
    c.stroke();
  } else if (dir === 'down') {
    ellipse(c, x - 3.3, headY + 1.6, 1, 1.25, c.fillStyle as string);
    ellipse(c, x + 3.3, headY + 1.6, 1, 1.25, c.fillStyle as string);
    c.strokeStyle = mix(palette.skin, -0.28);
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(x, headY + 3);
    c.lineTo(x, headY + 4.4);
    c.stroke();
    c.strokeStyle = mix(palette.hair, -0.4);
    c.beginPath();
    c.moveTo(x - 2.2, headY + 6);
    c.quadraticCurveTo(x, headY + 7, x + 2.2, headY + 6);
    c.stroke();
  }

  // Face modelling: a cheek shadow and a small nose highlight.
  c.fillStyle = 'rgba(84,38,42,0.08)';
  c.beginPath();
  c.ellipse(x + 5.6, headY + 3.2, 3.2, 4.8, -0.2, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.16)';
  c.beginPath();
  c.ellipse(x - 4.2, headY - 1.2, 3.8, 2.4, -0.4, 0, Math.PI * 2);
  c.fill();
}

function catFigure(c: Ctx, palette: Palette, dir: Dir, frame: number, width = 48, height = 72): void {
  const x = width / 2;
  const baseline = height - 4;
  const bob = frame === 1 ? -1.2 : 0;
  const fur = palette.hair;
  const edge = mix(fur, 0.2);
  const glow = palette.accent;
  ellipse(c, x, baseline, 12, 2.8, 'rgba(0,0,0,0.3)');

  // Tail.
  c.strokeStyle = fur;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(x + 9, 52 + bob);
  c.bezierCurveTo(x + 23, 48 + bob, x + 25, 34 + bob, x + 16, 28 + bob);
  c.stroke();

  // Legs.
  const stride = frame === 1 ? 1.5 : frame === 2 ? -1.5 : 0;
  c.strokeStyle = mix(fur, -0.2);
  c.lineWidth = 3.4;
  c.beginPath();
  c.moveTo(x - 5, 56 + bob);
  c.lineTo(x - 6 - stride, baseline);
  c.moveTo(x + 5, 56 + bob);
  c.lineTo(x + 6 + stride, baseline);
  c.stroke();

  // Body.
  c.fillStyle = linear(c, x - 12, 40, x + 12, 62, [
    [0, edge],
    [0.45, fur],
    [1, mix(fur, -0.3)],
  ]);
  c.beginPath();
  c.ellipse(x, 51 + bob, 11, 13, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.08)';
  c.beginPath();
  c.ellipse(x - 3, 46 + bob, 4, 6, -0.3, 0, Math.PI * 2);
  c.fill();

  // Head.
  c.fillStyle = fur;
  c.beginPath();
  c.ellipse(x, 31 + bob, 11, 10, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = mix(fur, 0.1);
  c.beginPath();
  c.moveTo(x - 10, 25 + bob);
  c.lineTo(x - 8, 14 + bob);
  c.lineTo(x - 2, 22 + bob);
  c.closePath();
  c.moveTo(x + 10, 25 + bob);
  c.lineTo(x + 8, 14 + bob);
  c.lineTo(x + 2, 22 + bob);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(255,180,190,0.24)';
  c.beginPath();
  c.ellipse(x - 6, 27 + bob, 2.2, 4, 0.2, 0, Math.PI * 2);
  c.ellipse(x + 6, 27 + bob, 2.2, 4, -0.2, 0, Math.PI * 2);
  c.fill();

  // Eyes and face.
  c.fillStyle = glow;
  if (dir === 'up') {
    c.fillStyle = 'rgba(255,255,255,0.12)';
    c.beginPath();
    c.ellipse(x, 38 + bob, 6, 2, 0, 0, Math.PI * 2);
    c.fill();
  } else if (dir === 'left') {
    c.beginPath();
    c.ellipse(x - 4, 31 + bob, 3.2, 2.4, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#0b0810';
    c.beginPath();
    c.ellipse(x - 4, 31 + bob, 1.1, 2, 0, 0, Math.PI * 2);
    c.fill();
  } else if (dir === 'right') {
    c.beginPath();
    c.ellipse(x + 4, 31 + bob, 3.2, 2.4, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#0b0810';
    c.beginPath();
    c.ellipse(x + 4, 31 + bob, 1.1, 2, 0, 0, Math.PI * 2);
    c.fill();
  } else {
    c.beginPath();
    c.ellipse(x - 4, 31 + bob, 3.2, 2.6, 0, 0, Math.PI * 2);
    c.ellipse(x + 4, 31 + bob, 3.2, 2.6, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#0b0810';
    c.beginPath();
    c.ellipse(x - 4, 31 + bob, 1.2, 2.2, 0, 0, Math.PI * 2);
    c.ellipse(x + 4, 31 + bob, 1.2, 2.2, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.beginPath();
    c.arc(x - 4.8, 30 + bob, 0.7, 0, Math.PI * 2);
    c.arc(x + 3.2, 30 + bob, 0.7, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = glow;
  c.beginPath();
  c.arc(x, 36 + bob, 1.3, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.22)';
  c.lineWidth = 0.7;
  c.beginPath();
  c.moveTo(x - 8, 36 + bob);
  c.lineTo(x - 15, 34 + bob);
  c.moveTo(x - 8, 38 + bob);
  c.lineTo(x - 15, 39 + bob);
  c.moveTo(x + 8, 36 + bob);
  c.lineTo(x + 15, 34 + bob);
  c.moveTo(x + 8, 38 + bob);
  c.lineTo(x + 15, 39 + bob);
  c.stroke();
  c.strokeStyle = glow;
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(x, 41 + bob, 5, 0.15, Math.PI - 0.15);
  c.stroke();
}

function spriteSet(palette: Palette): CharacterSprites {
  const sprites = emptyCharacterSprites();
  for (const dir of DIRS) {
    sprites[dir].idle = image(48, 72, (c) => figure(c, palette, dir, 0), 2);
    sprites[dir].walk = [0, 1, 2, 1].map((frame) => image(48, 72, (c) => figure(c, palette, dir, frame), 2));
  }
  return sprites;
}

function portraitHair(c: Ctx, palette: Palette): void {
  const hair = palette.hair;
  const style = palette.style ?? 'short';
  const accent = mix(hair, 0.18);
  if (style === 'hood') {
    c.fillStyle = palette.coat ?? palette.shirt;
    c.beginPath();
    c.moveTo(14, 92);
    c.quadraticCurveTo(12, 24, 48, 14);
    c.quadraticCurveTo(84, 24, 82, 92);
    c.quadraticCurveTo(68, 76, 48, 76);
    c.quadraticCurveTo(28, 76, 14, 92);
    c.fill();
    c.strokeStyle = mix(palette.coat ?? palette.shirt, 0.15);
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = palette.skin;
    c.beginPath();
    c.ellipse(48, 45, 20, 25, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.08)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.ellipse(48, 45, 20, 25, 0, 0, Math.PI * 2);
    c.stroke();
    return;
  }
  c.fillStyle = hair;
  c.beginPath();
  c.arc(48, 38, 25, Math.PI, Math.PI * 2);
  c.fill();
  c.fillRect(23, 38, 50, 7);
  if (style === 'bun') {
    c.beginPath();
    c.arc(48, 13, 12, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = accent;
    c.beginPath();
    c.ellipse(45, 10, 5, 3, -0.4, 0, Math.PI * 2);
    c.fill();
  } else if (style === 'long') {
    c.beginPath();
    c.moveTo(23, 40);
    c.quadraticCurveTo(14, 66, 20, 88);
    c.lineTo(32, 82);
    c.quadraticCurveTo(26, 60, 30, 42);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(73, 40);
    c.quadraticCurveTo(82, 66, 76, 88);
    c.lineTo(64, 82);
    c.quadraticCurveTo(70, 60, 66, 42);
    c.closePath();
    c.fill();
  } else if (style === 'bob') {
    c.beginPath();
    c.moveTo(23, 38);
    c.lineTo(20, 65);
    c.quadraticCurveTo(26, 71, 33, 68);
    c.lineTo(31, 40);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(73, 38);
    c.lineTo(76, 65);
    c.quadraticCurveTo(70, 71, 63, 68);
    c.lineTo(65, 40);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(24, 38);
    c.quadraticCurveTo(48, 27, 72, 38);
    c.lineTo(65, 43);
    c.quadraticCurveTo(48, 34, 31, 43);
    c.closePath();
    c.fill();
  } else {
    c.beginPath();
    c.moveTo(23, 40);
    c.quadraticCurveTo(20, 54, 26, 60);
    c.lineTo(32, 46);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(73, 40);
    c.quadraticCurveTo(76, 54, 70, 60);
    c.lineTo(64, 46);
    c.closePath();
    c.fill();
  }
  c.fillStyle = 'rgba(255,255,255,0.12)';
  c.beginPath();
  c.ellipse(39, 24, 13, 4.5, -0.45, 0, Math.PI * 2);
  c.fill();
}

function portraitLegacy(palette: Palette): string {
  return image(96, 96, (c) => {
    c.fillStyle = c.createRadialGradient(48, 38, 4, 48, 48, 62);
    const glow = c.fillStyle as CanvasGradient;
    glow.addColorStop(0, `${palette.accent}33`);
    glow.addColorStop(0.6, 'rgba(18,16,24,0.82)');
    glow.addColorStop(1, 'rgba(9,9,14,0.98)');
    c.fillRect(0, 0, 96, 96);

    c.fillStyle = palette.coat ?? mix(palette.shirt, -0.3);
    c.beginPath();
    c.moveTo(12, 96);
    c.quadraticCurveTo(16, 72, 48, 69);
    c.quadraticCurveTo(80, 72, 84, 96);
    c.closePath();
    c.fill();
    c.fillStyle = palette.shirt;
    c.beginPath();
    c.moveTo(38, 70);
    c.lineTo(48, 83);
    c.lineTo(58, 70);
    c.quadraticCurveTo(48, 66, 38, 70);
    c.fill();

    rr(c, 42, 59, 12, 14, 5, palette.skin);

    c.fillStyle = palette.skin;
    c.beginPath();
    c.ellipse(48, 43, 23, 27, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.07)';
    c.beginPath();
    c.ellipse(37, 34, 7, 9, -0.4, 0, Math.PI * 2);
    c.fill();

    portraitHair(c, palette);

    // Eyes, brows, nose and mouth.
    c.fillStyle = mix(palette.hair, -0.55);
    c.beginPath();
    c.ellipse(39, 44, 2, 2.4, 0, 0, Math.PI * 2);
    c.ellipse(57, 44, 2, 2.4, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.beginPath();
    c.arc(39.7, 43.2, 0.7, 0, Math.PI * 2);
    c.arc(57.7, 43.2, 0.7, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = mix(palette.hair, -0.25);
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(34, 37);
    c.quadraticCurveTo(39, 34, 44, 37);
    c.moveTo(52, 37);
    c.quadraticCurveTo(57, 34, 62, 37);
    c.stroke();
    c.strokeStyle = mix(palette.skin, -0.3);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(48, 47);
    c.lineTo(46, 53);
    c.quadraticCurveTo(48, 54, 50, 53);
    c.stroke();
    c.strokeStyle = mix(palette.skin, -0.35);
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(42, 58);
    c.quadraticCurveTo(48, 61, 54, 58);
    c.stroke();

    c.strokeStyle = palette.accent;
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(36, 77);
    c.quadraticCurveTo(48, 86, 60, 77);
    c.stroke();
    c.fillStyle = palette.accent;
    c.beginPath();
    c.arc(48, 84, 1.6, 0, Math.PI * 2);
    c.fill();
  });
}

function portraitDetailed(palette: Palette): string {
  return image(128, 128, (c) => {
    const coat = palette.coat ?? mix(palette.shirt, -0.3);
    const accent = palette.accent;
    const skin = palette.skin;
    const skinShadow = mix(skin, -0.26);
    const skinLight = mix(skin, 0.18);
    const hair = palette.hair;
    const style = palette.style ?? 'short';
    const eyeColor = mix(accent, -0.18);

    const bg = c.createLinearGradient(0, 0, 0, 128);
    bg.addColorStop(0, '#141b2a');
    bg.addColorStop(0.62, '#10131e');
    bg.addColorStop(1, '#080a10');
    c.fillStyle = bg;
    c.fillRect(0, 0, 128, 128);

    const halo = c.createRadialGradient(64, 42, 6, 64, 52, 62);
    halo.addColorStop(0, `${accent}35`);
    halo.addColorStop(0.58, `${accent}10`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = halo;
    c.fillRect(0, 0, 128, 128);

    // Painterly bokeh behind the shoulders.
    for (let i = 0; i < 11; i += 1) {
      const x = 14 + ((i * 37) % 102);
      const y = 18 + ((i * 29) % 74);
      c.fillStyle = i % 3 === 0 ? `${accent}12` : 'rgba(196,218,255,0.035)';
      c.beginPath();
      c.arc(x, y, 3 + (i % 4) * 2.4, 0, Math.PI * 2);
      c.fill();
    }

    // Shoulders and cloak.
    const cloak = c.createLinearGradient(24, 84, 104, 132);
    cloak.addColorStop(0, mix(coat, 0.1));
    cloak.addColorStop(0.52, coat);
    cloak.addColorStop(1, mix(coat, -0.35));
    c.fillStyle = cloak;
    c.beginPath();
    c.moveTo(6, 128);
    c.quadraticCurveTo(12, 98, 42, 84);
    c.quadraticCurveTo(64, 76, 86, 84);
    c.quadraticCurveTo(116, 98, 122, 128);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(217,235,255,0.18)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(30, 93);
    c.quadraticCurveTo(21, 111, 18, 128);
    c.moveTo(98, 93);
    c.quadraticCurveTo(107, 111, 110, 128);
    c.stroke();

    // Inner shirt and collar.
    c.fillStyle = palette.shirt;
    c.beginPath();
    c.moveTo(45, 84);
    c.lineTo(64, 112);
    c.lineTo(83, 84);
    c.quadraticCurveTo(64, 78, 45, 84);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.06)';
    c.beginPath();
    c.moveTo(64, 86);
    c.lineTo(78, 94);
    c.lineTo(64, 112);
    c.closePath();
    c.fill();
    c.strokeStyle = accent;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(51, 85);
    c.quadraticCurveTo(64, 95, 77, 85);
    c.stroke();

    // Neck.
    c.fillStyle = skinShadow;
    rr(c, 56, 69, 16, 23, 7, skinShadow);
    c.fillStyle = skin;
    rr(c, 58, 70, 13, 20, 6, skin);
    c.fillStyle = 'rgba(78,38,42,0.16)';
    c.beginPath();
    c.ellipse(64, 72, 9, 4, 0, 0, Math.PI * 2);
    c.fill();

    // Back hair / hood mass.
    if (style === 'hood') {
      const hood = c.createLinearGradient(28, 16, 96, 122);
      hood.addColorStop(0, mix(coat, 0.18));
      hood.addColorStop(0.55, coat);
      hood.addColorStop(1, mix(coat, -0.42));
      c.fillStyle = hood;
      c.beginPath();
      c.moveTo(24, 120);
      c.quadraticCurveTo(14, 54, 46, 22);
      c.quadraticCurveTo(64, 8, 82, 22);
      c.quadraticCurveTo(114, 54, 104, 120);
      c.quadraticCurveTo(88, 104, 64, 102);
      c.quadraticCurveTo(40, 104, 24, 120);
      c.closePath();
      c.fill();
      c.fillStyle = 'rgba(4,6,12,0.34)';
      c.beginPath();
      c.ellipse(64, 58, 32, 39, 0, 0, Math.PI * 2);
      c.fill();
    } else if (style === 'long') {
      c.fillStyle = mix(hair, -0.18);
      c.beginPath();
      c.moveTo(38, 42);
      c.quadraticCurveTo(16, 62, 22, 116);
      c.quadraticCurveTo(34, 122, 44, 108);
      c.quadraticCurveTo(34, 76, 45, 46);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(90, 42);
      c.quadraticCurveTo(112, 62, 106, 116);
      c.quadraticCurveTo(94, 122, 84, 108);
      c.quadraticCurveTo(94, 76, 83, 46);
      c.closePath();
      c.fill();
    } else if (style === 'bun') {
      c.fillStyle = mix(hair, -0.08);
      c.beginPath();
      c.ellipse(64, 20, 17, 14, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = mix(hair, 0.24);
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(64, 20, 12, 0.5, Math.PI * 1.7);
      c.stroke();
    } else if (style === 'bob') {
      c.fillStyle = mix(hair, -0.08);
      c.beginPath();
      c.moveTo(44, 52);
      c.quadraticCurveTo(34, 84, 42, 104);
      c.quadraticCurveTo(50, 110, 56, 100);
      c.quadraticCurveTo(47, 78, 48, 54);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(84, 52);
      c.quadraticCurveTo(94, 84, 86, 104);
      c.quadraticCurveTo(78, 110, 72, 100);
      c.quadraticCurveTo(81, 78, 80, 54);
      c.closePath();
      c.fill();
    }

    // Ears.
    c.fillStyle = skinShadow;
    c.beginPath();
    c.ellipse(39, 58, 5, 8, -0.12, 0, Math.PI * 2);
    c.ellipse(89, 58, 5, 8, 0.12, 0, Math.PI * 2);
    c.fill();

    // Face.
    const face = c.createRadialGradient(55, 42, 8, 64, 58, 44);
    face.addColorStop(0, skinLight);
    face.addColorStop(0.56, skin);
    face.addColorStop(1, skinShadow);
    c.fillStyle = face;
    c.beginPath();
    c.ellipse(64, 56, 25, 31, 0, 0, Math.PI * 2);
    c.fill();

    // Broad painterly light and shadow across the face.
    c.save();
    c.beginPath();
    c.ellipse(64, 56, 25, 31, 0, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = linear(c, 38, 0, 92, 0, [
      [0, 'rgba(255,226,198,0.16)'],
      [0.42, 'rgba(255,255,255,0)'],
      [1, 'rgba(39,22,35,0.24)'],
    ]);
    c.fillRect(36, 22, 58, 70);
    c.fillStyle = radial(c, 52, 48, 36, [
      [0, 'rgba(255,222,190,0.18)'],
      [1, 'rgba(255,222,190,0)'],
    ]);
    c.fillRect(36, 22, 58, 70);
    c.restore();

    if (style === 'hood') {
      c.fillStyle = radial(c, 64, 56, 42, [
        [0, 'rgba(8,10,18,0)'],
        [0.64, 'rgba(8,10,18,0.12)'],
        [1, 'rgba(8,10,18,0.52)'],
      ]);
      c.beginPath();
      c.ellipse(64, 56, 25, 31, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Jaw and cheek shading.
    c.fillStyle = 'rgba(98,46,48,0.11)';
    c.beginPath();
    c.ellipse(78, 67, 10, 15, -0.18, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,208,184,0.1)';
    c.beginPath();
    c.ellipse(52, 55, 7, 12, -0.24, 0, Math.PI * 2);
    c.fill();

    // Brows.
    c.strokeStyle = mix(hair, -0.18);
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(46, 44);
    c.quadraticCurveTo(53, 41.5, 60, 44);
    c.moveTo(68, 44);
    c.quadraticCurveTo(75, 41.5, 82, 44);
    c.stroke();

    // Eyes: almond whites, coloured irises, pupils and catchlights.
    for (const ex of [53, 75]) {
      c.fillStyle = '#e9e4dc';
      c.beginPath();
      c.ellipse(ex, 55.5, 5.4, 2.9, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = eyeColor;
      c.beginPath();
      c.arc(ex, 55.6, 2.4, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#16131a';
      c.beginPath();
      c.arc(ex, 55.6, 1.1, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.beginPath();
      c.arc(ex - 0.9, 54.5, 0.8, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = mix(hair, -0.35);
      c.lineWidth = 1.1;
      c.beginPath();
      c.arc(ex, 55.5, 5.4, Math.PI + 0.12, Math.PI * 2 - 0.12);
      c.stroke();
      c.strokeStyle = 'rgba(112,62,58,0.24)';
      c.lineWidth = 0.7;
      c.beginPath();
      c.arc(ex, 55.5, 5.4, 0.2, Math.PI - 0.2);
      c.stroke();
      c.strokeStyle = 'rgba(112,62,58,0.18)';
      c.beginPath();
      c.moveTo(ex - 4.7, 51.8);
      c.quadraticCurveTo(ex, 50.4, ex + 4.7, 51.8);
      c.stroke();
    }

    // Nose and mouth.
    c.strokeStyle = 'rgba(116,56,52,0.32)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(64, 58);
    c.quadraticCurveTo(61, 66, 65, 67);
    c.stroke();
    c.fillStyle = 'rgba(255,210,190,0.16)';
    c.beginPath();
    c.ellipse(64, 63, 2.2, 1.4, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = mix(skinShadow, -0.18);
    c.beginPath();
    c.moveTo(58, 74);
    c.quadraticCurveTo(64, 70.5, 70, 74);
    c.quadraticCurveTo(64, 79, 58, 74);
    c.fill();
    c.strokeStyle = 'rgba(76,32,38,0.45)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(59, 74);
    c.quadraticCurveTo(64, 76, 70, 74);
    c.stroke();
    c.fillStyle = 'rgba(255,223,205,0.22)';
    c.beginPath();
    c.ellipse(64, 76.2, 3.6, 1, 0, 0, Math.PI * 2);
    c.fill();

    // Front hair / hood brim.
    if (style === 'hood') {
      c.strokeStyle = 'rgba(206,224,255,0.18)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(32, 58);
      c.quadraticCurveTo(40, 18, 64, 14);
      c.quadraticCurveTo(88, 18, 96, 58);
      c.stroke();
      c.strokeStyle = 'rgba(4,6,12,0.42)';
      c.lineWidth = 5;
      c.beginPath();
      c.ellipse(64, 58, 31, 39, 0, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = 'rgba(188,214,242,0.12)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.ellipse(64, 56, 29, 37, 0, 0, Math.PI * 2);
      c.stroke();
    } else {
      c.fillStyle = linear(c, 40, 18, 88, 62, [
        [0, mix(hair, 0.2)],
        [0.52, hair],
        [1, mix(hair, -0.2)],
      ]);
      c.beginPath();
      c.moveTo(38, 52);
      c.quadraticCurveTo(38, 20, 64, 18);
      c.quadraticCurveTo(90, 20, 90, 52);
      if (style === 'bob' || style === 'short') {
        c.quadraticCurveTo(84, 38, 76, 35);
        c.quadraticCurveTo(68, 30, 60, 39);
        c.quadraticCurveTo(54, 32, 46, 41);
        c.quadraticCurveTo(42, 46, 38, 52);
      } else {
        c.quadraticCurveTo(84, 38, 76, 31);
        c.quadraticCurveTo(70, 27, 64, 34);
        c.quadraticCurveTo(58, 27, 52, 31);
        c.quadraticCurveTo(44, 38, 38, 52);
      }
      c.closePath();
      c.fill();
      c.strokeStyle = mix(hair, -0.36);
      c.lineWidth = 0.9;
      c.stroke();

      if (style === 'bob') {
        c.beginPath();
        c.moveTo(40, 43);
        c.quadraticCurveTo(50, 28, 62, 34);
        c.quadraticCurveTo(70, 26, 82, 35);
        c.quadraticCurveTo(88, 40, 90, 49);
        c.lineTo(83, 43);
        c.lineTo(79, 41);
        c.lineTo(74, 44);
        c.lineTo(68, 40);
        c.lineTo(62, 44);
        c.lineTo(55, 41);
        c.lineTo(48, 45);
        c.closePath();
        c.fillStyle = mix(hair, 0.04);
        c.fill();
      } else if (style === 'short') {
        c.fillStyle = mix(hair, 0.04);
        c.beginPath();
        c.moveTo(40, 42);
        c.lineTo(47, 33);
        c.lineTo(52, 38);
        c.lineTo(58, 30);
        c.lineTo(64, 36);
        c.lineTo(71, 29);
        c.lineTo(78, 37);
        c.lineTo(86, 32);
        c.lineTo(90, 47);
        c.lineTo(84, 42);
        c.lineTo(79, 44);
        c.lineTo(73, 40);
        c.lineTo(67, 43);
        c.lineTo(60, 39);
        c.lineTo(52, 44);
        c.lineTo(45, 40);
        c.closePath();
        c.fill();
      } else if (style === 'long' || style === 'bun') {
        c.strokeStyle = mix(hair, -0.3);
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(64, 27);
        c.quadraticCurveTo(63, 34, 62, 42);
        c.stroke();
      }
      c.fillStyle = 'rgba(255,255,255,0.12)';
      c.beginPath();
      c.ellipse(52, 27, 15, 2.8, -0.18, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = mix(hair, 0.24);
      c.lineWidth = 0.85;
      for (let i = 0; i < 6; i += 1) {
        c.beginPath();
        c.moveTo(43 + i * 8, 27 + (i % 2) * 2);
        c.quadraticCurveTo(47 + i * 7, 35, 54 + i * 7, 24);
        c.stroke();
      }

      // Side locks are drawn after the face so they frame the cheeks.
      c.fillStyle = linear(c, 34, 38, 50, 100, [
        [0, mix(hair, 0.12)],
        [0.55, hair],
        [1, mix(hair, -0.26)],
      ]);
      if (style === 'bob') {
        c.beginPath();
        c.moveTo(41, 39);
        c.quadraticCurveTo(33, 60, 36, 94);
        c.quadraticCurveTo(44, 99, 49, 89);
        c.quadraticCurveTo(42, 68, 46, 43);
        c.closePath();
        c.fill();
        c.beginPath();
        c.moveTo(87, 39);
        c.quadraticCurveTo(95, 60, 92, 94);
        c.quadraticCurveTo(84, 99, 79, 89);
        c.quadraticCurveTo(86, 68, 82, 43);
        c.closePath();
        c.fill();
      } else if (style === 'long') {
        c.beginPath();
        c.moveTo(42, 37);
        c.quadraticCurveTo(34, 58, 38, 108);
        c.quadraticCurveTo(46, 114, 51, 102);
        c.quadraticCurveTo(43, 72, 47, 40);
        c.closePath();
        c.fill();
        c.beginPath();
        c.moveTo(86, 37);
        c.quadraticCurveTo(94, 58, 90, 108);
        c.quadraticCurveTo(82, 114, 77, 102);
        c.quadraticCurveTo(85, 72, 81, 40);
        c.closePath();
        c.fill();
      } else if (style === 'bun') {
        c.beginPath();
        c.moveTo(40, 38);
        c.quadraticCurveTo(36, 50, 39, 68);
        c.quadraticCurveTo(45, 71, 48, 63);
        c.quadraticCurveTo(43, 49, 46, 39);
        c.closePath();
        c.fill();
        c.beginPath();
        c.moveTo(88, 38);
        c.quadraticCurveTo(92, 50, 89, 68);
        c.quadraticCurveTo(83, 71, 80, 63);
        c.quadraticCurveTo(85, 49, 82, 39);
        c.closePath();
        c.fill();
      } else {
        // Short, tousled side tufts.
        c.beginPath();
        c.moveTo(40, 37);
        c.lineTo(35, 51);
        c.lineTo(39, 50);
        c.lineTo(37, 64);
        c.quadraticCurveTo(45, 68, 48, 57);
        c.quadraticCurveTo(43, 47, 46, 38);
        c.closePath();
        c.fill();
        c.beginPath();
        c.moveTo(88, 37);
        c.lineTo(93, 51);
        c.lineTo(89, 50);
        c.lineTo(91, 64);
        c.quadraticCurveTo(83, 68, 80, 57);
        c.quadraticCurveTo(85, 47, 82, 38);
        c.closePath();
        c.fill();
      }
      c.strokeStyle = 'rgba(255,255,255,0.14)';
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(45, 46);
      c.quadraticCurveTo(40, 60, 42, 79);
      c.stroke();
      c.strokeStyle = mix(hair, -0.38);
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(41, 40);
      c.quadraticCurveTo(36, 62, 39, 88);
      c.moveTo(87, 40);
      c.quadraticCurveTo(92, 62, 89, 88);
      c.stroke();
    }

    // Rim light along the left side.
    c.strokeStyle = 'rgba(196,224,255,0.45)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(40, 36);
    c.quadraticCurveTo(34, 54, 39, 76);
    c.stroke();
    c.strokeStyle = 'rgba(255,214,164,0.26)';
    c.beginPath();
    c.moveTo(70, 86);
    c.quadraticCurveTo(88, 92, 96, 108);
    c.stroke();

    // Jewelry.
    c.strokeStyle = accent;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(64, 92, 8, 0.2, Math.PI - 0.2);
    c.stroke();
    c.fillStyle = accent;
    c.beginPath();
    c.arc(64, 100, 2.2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,247,216,0.85)';
    c.beginPath();
    c.arc(63.4, 99.4, 0.8, 0, Math.PI * 2);
    c.fill();
    if (style !== 'hood') {
      c.fillStyle = accent;
      c.beginPath();
      c.arc(38, 65, 1.8, 0, Math.PI * 2);
      c.arc(90, 65, 1.8, 0, Math.PI * 2);
      c.fill();
    }

    // Soft grain and vignette.
    for (let i = 0; i < 90; i += 1) {
      const x = (i * 47) % 128;
      const y = (i * 71) % 128;
      c.fillStyle = i % 3 ? 'rgba(255,238,210,0.022)' : 'rgba(170,200,245,0.03)';
      c.fillRect(x, y, 1.2, 1.2);
    }
    const vignette = c.createRadialGradient(64, 52, 20, 64, 60, 80);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(3,5,10,0.5)');
    c.fillStyle = vignette;
    c.fillRect(0, 0, 128, 128);
  });
}

function catPortrait(palette: Palette): string {
  return image(128, 128, (c) => {
    const fur = palette.hair;
    const glow = palette.accent;
    c.fillStyle = linear(c, 0, 0, 0, 128, [
      [0, '#10182a'],
      [0.6, '#0c111c'],
      [1, '#07090e'],
    ]);
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = radial(c, 64, 52, 64, [
      [0, `${glow}30`],
      [0.5, `${glow}0e`],
      [1, 'rgba(0,0,0,0)'],
    ]);
    c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 10; i += 1) {
      c.fillStyle = i % 3 === 0 ? `${glow}20` : 'rgba(220,235,255,0.06)';
      c.beginPath();
      c.arc(12 + ((i * 43) % 104), 14 + ((i * 31) % 92), 1 + (i % 3), 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = radial(c, 64, 66, 54, [
      [0, `${glow}18`],
      [1, 'rgba(0,0,0,0)'],
    ]);
    c.beginPath();
    c.arc(64, 66, 54, 0, Math.PI * 2);
    c.fill();

    // Chest and collar.
    c.fillStyle = linear(c, 32, 96, 96, 132, [
      [0, mix(fur, 0.16)],
      [0.55, fur],
      [1, mix(fur, -0.34)],
    ]);
    c.beginPath();
    c.moveTo(28, 132);
    c.quadraticCurveTo(34, 96, 64, 90);
    c.quadraticCurveTo(94, 96, 100, 132);
    c.closePath();
    c.fill();
    c.strokeStyle = glow;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(64, 94, 8, 0.1, Math.PI - 0.1);
    c.stroke();

    // Head and ears.
    c.fillStyle = fur;
    c.beginPath();
    c.ellipse(64, 64, 34, 31, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = mix(fur, 0.12);
    c.beginPath();
    c.moveTo(32, 48);
    c.lineTo(38, 15);
    c.lineTo(56, 38);
    c.closePath();
    c.moveTo(96, 48);
    c.lineTo(90, 15);
    c.lineTo(72, 38);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255,160,190,0.22)';
    c.beginPath();
    c.moveTo(38, 44);
    c.lineTo(40, 26);
    c.lineTo(49, 40);
    c.closePath();
    c.moveTo(90, 44);
    c.lineTo(88, 26);
    c.lineTo(79, 40);
    c.closePath();
    c.fill();

    // Muzzle.
    c.fillStyle = mix(fur, 0.18);
    c.beginPath();
    c.ellipse(64, 79, 19, 12, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = glow;
    c.beginPath();
    c.ellipse(50, 62, 7, 5.4, 0, 0, Math.PI * 2);
    c.ellipse(78, 62, 7, 5.4, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#0b0810';
    c.beginPath();
    c.ellipse(50, 62, 3, 5.2, 0, 0, Math.PI * 2);
    c.ellipse(78, 62, 3, 5.2, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.92)';
    c.beginPath();
    c.arc(48.4, 60, 1.5, 0, Math.PI * 2);
    c.arc(76.4, 60, 1.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = glow;
    c.beginPath();
    c.moveTo(60, 74);
    c.lineTo(68, 74);
    c.lineTo(64, 80);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.28)';
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(54, 82);
    c.quadraticCurveTo(64, 87, 74, 82);
    c.moveTo(62, 82);
    c.lineTo(58, 90);
    c.moveTo(66, 82);
    c.lineTo(70, 90);
    c.stroke();
    for (let i = 0; i < 3; i += 1) {
      c.beginPath();
      c.moveTo(46, 77 + i * 3);
      c.lineTo(19, 73 + i * 6);
      c.moveTo(82, 77 + i * 3);
      c.lineTo(109, 73 + i * 6);
      c.stroke();
    }
    c.strokeStyle = `${glow}88`;
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(64, 64, 43, 0.1, Math.PI * 0.9);
    c.stroke();
    c.fillStyle = radial(c, 64, 60, 86, [
      [0, 'rgba(0,0,0,0)'],
      [0.68, 'rgba(0,0,0,0)'],
      [1, 'rgba(2,4,8,0.56)'],
    ]);
    c.fillRect(0, 0, 128, 128);
  });
}

function portrait(palette: Palette): string {
  if (palette.style === 'cat') return catPortrait(palette);
  return image(128, 128, (c) => {
    const coat = palette.coat ?? mix(palette.shirt, -0.3);
    const accent = palette.accent;
    const skin = palette.skin;
    const skinShadow = mix(skin, -0.3);
    const hair = palette.hair;
    const style = palette.style ?? 'short';
    const eyeColor = mix(accent, -0.12);

    c.fillStyle = linear(c, 0, 0, 0, 128, [
      [0, '#151b2b'],
      [0.56, '#10131e'],
      [1, '#07090e'],
    ]);
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = radial(c, 62, 44, 64, [
      [0, `${accent}2e`],
      [0.58, `${accent}0d`],
      [1, 'rgba(0,0,0,0)'],
    ]);
    c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 9; i += 1) {
      c.fillStyle = i % 3 === 0 ? `${accent}0e` : 'rgba(200,220,255,0.035)';
      c.beginPath();
      c.arc(16 + ((i * 41) % 98), 18 + ((i * 31) % 78), 2.5 + (i % 3) * 2.2, 0, Math.PI * 2);
      c.fill();
    }

    // Cloak and shoulders.
    c.fillStyle = linear(c, 18, 82, 108, 130, [
      [0, mix(coat, 0.16)],
      [0.54, coat],
      [1, mix(coat, -0.4)],
    ]);
    c.beginPath();
    c.moveTo(4, 128);
    c.quadraticCurveTo(12, 96, 42, 83);
    c.quadraticCurveTo(64, 75, 86, 83);
    c.quadraticCurveTo(116, 96, 124, 128);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(219,234,255,0.16)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(36, 90);
    c.quadraticCurveTo(24, 108, 22, 128);
    c.moveTo(92, 90);
    c.quadraticCurveTo(104, 108, 106, 128);
    c.stroke();

    // Inner shirt, collar and pendant.
    c.fillStyle = palette.shirt;
    c.beginPath();
    c.moveTo(45, 83);
    c.lineTo(64, 112);
    c.lineTo(83, 83);
    c.quadraticCurveTo(64, 76, 45, 83);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.055)';
    c.beginPath();
    c.moveTo(64, 84);
    c.lineTo(78, 93);
    c.lineTo(64, 112);
    c.closePath();
    c.fill();
    c.strokeStyle = accent;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(51, 84);
    c.quadraticCurveTo(64, 94, 77, 84);
    c.stroke();

    // Neck.
    c.fillStyle = skinShadow;
    rr(c, 56, 68, 16, 23, 7, skinShadow);
    c.fillStyle = skin;
    rr(c, 58, 69, 13, 20, 6, skin);
    c.fillStyle = 'rgba(74,34,38,0.18)';
    c.beginPath();
    c.ellipse(64, 71, 9, 4, 0, 0, Math.PI * 2);
    c.fill();

    // Hair mass behind the head.
    if (style === 'hood') {
      c.fillStyle = linear(c, 30, 20, 96, 122, [
        [0, mix(coat, 0.22)],
        [0.6, coat],
        [1, mix(coat, -0.46)],
      ]);
      c.beginPath();
      c.moveTo(22, 122);
      c.quadraticCurveTo(12, 54, 46, 20);
      c.quadraticCurveTo(64, 6, 82, 20);
      c.quadraticCurveTo(116, 54, 106, 122);
      c.quadraticCurveTo(88, 102, 64, 100);
      c.quadraticCurveTo(40, 102, 22, 122);
      c.closePath();
      c.fill();
    } else if (style === 'long') {
      c.fillStyle = linear(c, 34, 36, 94, 120, [
        [0, mix(hair, 0.12)],
        [0.54, hair],
        [1, mix(hair, -0.32)],
      ]);
      c.beginPath();
      c.moveTo(38, 38);
      c.quadraticCurveTo(18, 62, 24, 118);
      c.quadraticCurveTo(38, 124, 48, 106);
      c.quadraticCurveTo(36, 74, 46, 42);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(90, 38);
      c.quadraticCurveTo(110, 62, 104, 118);
      c.quadraticCurveTo(90, 124, 80, 106);
      c.quadraticCurveTo(92, 74, 82, 42);
      c.closePath();
      c.fill();
    } else if (style === 'bob') {
      c.fillStyle = linear(c, 36, 30, 92, 106, [
        [0, mix(hair, 0.14)],
        [0.52, hair],
        [1, mix(hair, -0.3)],
      ]);
      c.beginPath();
      c.moveTo(38, 42);
      c.quadraticCurveTo(34, 76, 42, 102);
      c.quadraticCurveTo(54, 108, 60, 92);
      c.quadraticCurveTo(50, 72, 50, 44);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(90, 42);
      c.quadraticCurveTo(94, 76, 86, 102);
      c.quadraticCurveTo(74, 108, 68, 92);
      c.quadraticCurveTo(78, 72, 78, 44);
      c.closePath();
      c.fill();
    } else if (style === 'bun') {
      c.fillStyle = mix(hair, -0.08);
      c.beginPath();
      c.ellipse(64, 18, 18, 14, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = mix(hair, 0.28);
      c.lineWidth = 1.1;
      c.beginPath();
      c.arc(64, 18, 12, 0.45, Math.PI * 1.75);
      c.stroke();
    }

    // Ears.
    c.fillStyle = skinShadow;
    c.beginPath();
    c.ellipse(40, 58, 4.6, 7.6, -0.1, 0, Math.PI * 2);
    c.ellipse(88, 58, 4.6, 7.6, 0.1, 0, Math.PI * 2);
    c.fill();

    // Face.
    c.fillStyle = radial(c, 55, 42, 46, [
      [0, mix(skin, 0.18)],
      [0.58, skin],
      [1, skinShadow],
    ]);
    c.beginPath();
    c.ellipse(64, 56, 24, 31, 0, 0, Math.PI * 2);
    c.fill();
    c.save();
    c.beginPath();
    c.ellipse(64, 56, 24, 31, 0, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = linear(c, 40, 0, 92, 0, [
      [0, 'rgba(255,228,202,0.18)'],
      [0.44, 'rgba(255,255,255,0)'],
      [1, 'rgba(34,19,34,0.28)'],
    ]);
    c.fillRect(38, 22, 56, 70);
    c.restore();
    if (style === 'hood') {
      c.fillStyle = radial(c, 64, 58, 44, [
        [0, 'rgba(8,10,18,0)'],
        [0.62, 'rgba(8,10,18,0.18)'],
        [1, 'rgba(8,10,18,0.58)'],
      ]);
      c.beginPath();
      c.ellipse(64, 56, 24, 31, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Brows.
    c.strokeStyle = mix(hair, -0.16);
    c.lineWidth = 1.9;
    c.beginPath();
    c.moveTo(46, 45);
    c.quadraticCurveTo(53, 42.5, 60, 45);
    c.moveTo(68, 45);
    c.quadraticCurveTo(75, 42.5, 82, 45);
    c.stroke();

    // Minimal, painted eyes: a dark almond and a single catchlight.
    for (const ex of [53, 75]) {
      c.fillStyle = 'rgba(28,20,26,0.92)';
      c.beginPath();
      c.ellipse(ex, 55.8, 4.9, 2.1, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = eyeColor;
      c.beginPath();
      c.ellipse(ex, 55.8, 2.2, 1.55, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#100d14';
      c.beginPath();
      c.ellipse(ex, 55.8, 1.05, 1.25, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.78)';
      c.beginPath();
      c.arc(ex - 1, 54.8, 0.62, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = mix(hair, -0.38);
      c.lineWidth = 0.9;
      c.beginPath();
      c.arc(ex, 55.8, 4.9, Math.PI + 0.16, Math.PI * 2 - 0.16);
      c.stroke();
    }

    // Nose plane and mouth.
    c.fillStyle = 'rgba(102,48,48,0.14)';
    c.beginPath();
    c.ellipse(66, 63, 2.8, 4.2, -0.2, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(255,226,204,0.2)';
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(60, 59);
    c.quadraticCurveTo(61, 64, 64, 66);
    c.stroke();
    c.fillStyle = 'rgba(88,36,44,0.58)';
    c.beginPath();
    c.moveTo(59, 74);
    c.quadraticCurveTo(64, 71, 69, 74);
    c.quadraticCurveTo(64, 76, 59, 74);
    c.fill();
    c.fillStyle = 'rgba(192,104,104,0.26)';
    c.beginPath();
    c.ellipse(64, 76, 3.8, 1.1, 0, 0, Math.PI * 2);
    c.fill();

    // Hairline / hood opening.
    if (style === 'hood') {
      c.strokeStyle = 'rgba(4,6,12,0.45)';
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(64, 58, 30, 38, 0, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = 'rgba(190,214,242,0.14)';
      c.lineWidth = 1.1;
      c.beginPath();
      c.ellipse(64, 56, 28, 36, 0, 0, Math.PI * 2);
      c.stroke();
    } else {
      c.fillStyle = linear(c, 40, 20, 88, 58, [
        [0, mix(hair, 0.16)],
        [0.52, hair],
        [1, mix(hair, -0.24)],
      ]);
      if (style === 'bob' || style === 'short') {
        c.beginPath();
        c.moveTo(40, 48);
        c.quadraticCurveTo(42, 24, 64, 22);
        c.quadraticCurveTo(86, 24, 88, 48);
        c.quadraticCurveTo(82, 38, 74, 36);
        c.quadraticCurveTo(66, 31, 58, 38);
        c.quadraticCurveTo(50, 32, 44, 43);
        c.closePath();
        c.fill();
        c.beginPath();
        c.moveTo(42, 38);
        c.quadraticCurveTo(52, 28, 64, 34);
        c.quadraticCurveTo(76, 27, 88, 39);
        c.lineTo(82, 40);
        c.lineTo(76, 37);
        c.lineTo(68, 41);
        c.lineTo(60, 37);
        c.lineTo(52, 42);
        c.lineTo(46, 39);
        c.closePath();
        c.fill();
      } else {
        c.beginPath();
        c.moveTo(40, 48);
        c.quadraticCurveTo(42, 24, 64, 22);
        c.quadraticCurveTo(86, 24, 88, 48);
        c.quadraticCurveTo(82, 38, 76, 33);
        c.quadraticCurveTo(70, 29, 64, 37);
        c.quadraticCurveTo(58, 29, 52, 33);
        c.quadraticCurveTo(46, 38, 40, 48);
        c.closePath();
        c.fill();
      }
      c.strokeStyle = mix(hair, 0.3);
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(50, 27);
      c.quadraticCurveTo(57, 31, 62, 28);
      c.moveTo(70, 26);
      c.quadraticCurveTo(77, 31, 82, 29);
      c.stroke();
    }

    // A soft cheek highlight keeps the face from flattening into the hair.
    c.fillStyle = 'rgba(255,220,190,0.1)';
    c.beginPath();
    c.ellipse(51, 57, 7, 12, -0.24, 0, Math.PI * 2);
    c.fill();

    // Jewelry.
    c.strokeStyle = accent;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(64, 91, 8, 0.18, Math.PI - 0.18);
    c.stroke();
    c.fillStyle = accent;
    c.beginPath();
    c.arc(64, 99, 2.1, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,249,220,0.9)';
    c.beginPath();
    c.arc(63.4, 98.4, 0.75, 0, Math.PI * 2);
    c.fill();
    if (style !== 'hood') {
      c.fillStyle = accent;
      c.beginPath();
      c.arc(39, 64, 1.7, 0, Math.PI * 2);
      c.arc(89, 64, 1.7, 0, Math.PI * 2);
      c.fill();
    }

    c.fillStyle = radial(c, 64, 54, 86, [
      [0, 'rgba(0,0,0,0)'],
      [0.66, 'rgba(0,0,0,0)'],
      [1, 'rgba(2,4,8,0.52)'],
    ]);
    c.fillRect(0, 0, 128, 128);
  });
}

function animation(palette: Palette, id: string, name: string): CharacterAnimation {
  return {
    id,
    name,
    fps: 5,
    loop: true,
    frames: [0, 1, 2, 1].map((frame) =>
      image(48, 72, (c) => {
        figure(c, palette, 'down', frame);
        c.strokeStyle = palette.accent;
        c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(18, 40 - frame * 2);
        c.quadraticCurveTo(22, 32 - frame, 30, 34 + frame);
        c.stroke();
      }, 2),
    ),
  };
}

export interface CharacterArt {
  sprites: CharacterSprites;
  portrait: string;
  animations: CharacterAnimation[];
  talkAnimationId: string;
}

export function characterArt(key: string, palette: Palette): CharacterArt {
  const cat = palette.style === 'cat';
  return {
    sprites: spriteSet(palette),
    portrait: portrait(palette),
    animations: cat ? [] : [animation(palette, `${key}-talk`, `${key} gesture`)],
    talkAnimationId: cat ? '' : `${key}-talk`,
  };
}
