/**
 * Boss art for Federation Quest. Every boss kind has its own shape, so no two
 * bosses look the same. The hit box from bossBox() is the canvas for each
 * painter: x0..x0+W and y0..y0+H, centred on cx, cy. Bosses point left, and
 * their orbs leave from the left edge at chest height.
 */

import { BOSSES, VIEW_W, type BossKind } from "@/lib/federationquest/content";
import { bossBox, bossCenterY, type RunState } from "@/lib/federationquest/engine";

const TAU = Math.PI * 2;

export const BOSS_LOOK: Record<BossKind, { hull: string; plate: string; eye: string; glow: string }> = {
  command: { hull: "#475569", plate: "#94a3b8", eye: "#fde047", glow: "#f97316" },
  drill: { hull: "#57534e", plate: "#a8a29e", eye: "#fbbf24", glow: "#fb923c" },
  guardian: { hull: "#334155", plate: "#94a3b8", eye: "#22d3ee", glow: "#38bdf8" },
  inferno: { hull: "#7f1d1d", plate: "#f97316", eye: "#fde047", glow: "#fb923c" },
  magma: { hull: "#7c2d12", plate: "#fb923c", eye: "#fde047", glow: "#fdba74" },
  reactor: { hull: "#78350f", plate: "#fbbf24", eye: "#22d3ee", glow: "#f59e0b" },
  hive: { hull: "#7c2d12", plate: "#d97706", eye: "#a3e635", glow: "#84cc16" },
  crystal: { hull: "#5b21b6", plate: "#c4b5fd", eye: "#f0abfc", glow: "#e879f9" },
  commander: { hull: "#4c1d95", plate: "#a78bfa", eye: "#fb7185", glow: "#c084fc" },
  armada: { hull: "#1e3a8a", plate: "#7dd3fc", eye: "#fbbf24", glow: "#38bdf8" },
  fortress: { hull: "#4c1d29", plate: "#fca5a5", eye: "#fef08a", glow: "#ef4444" },
  overlord: { hull: "#3b0764", plate: "#d8b4fe", eye: "#fde047", glow: "#e879f9" },
};

type Look = { hull: string; plate: string; eye: string; glow: string };

/* ------------------------------ draw helpers ------------------------------ */

function hexA(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = Number.parseInt(full, 16);
  if (!Number.isFinite(n)) return `rgba(255,255,255,${alpha})`;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.1, r), 0, TAU);
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
}

function ellipseRot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot: number
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
}

function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - ry);
  ctx.lineTo(x + rx, y);
  ctx.lineTo(x, y + ry);
  ctx.lineTo(x - rx, y);
  ctx.closePath();
}

function poly(ctx: CanvasRenderingContext2D, pts: number[][]): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, alpha = 0.5): void {
  if (radius <= 0 || alpha <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, hexA(color, Math.min(1, alpha)));
  g.addColorStop(1, hexA(color, 0));
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

function outline(ctx: CanvasRenderingContext2D, color: string, width: number, alpha = 0.9): void {
  ctx.strokeStyle = hexA(color, alpha);
  ctx.lineWidth = width;
  ctx.stroke();
}

/** The glowing weak point shared by the machine bosses. */
function reactorEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  look: Look,
  pulse: number
): void {
  glow(ctx, x, y, r * 2.2, look.glow, 0.6 * pulse);
  circle(ctx, x, y, r);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  outline(ctx, look.plate, Math.max(2, r * 0.14));
  circle(ctx, x, y, r * (0.5 + 0.12 * pulse));
  ctx.fillStyle = look.eye;
  ctx.fill();
  circle(ctx, x - r * 0.2, y - r * 0.2, r * 0.2);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.fill();
}

/* --------------------------------- painters -------------------------------- */

type BossPainter = {
  ctx: CanvasRenderingContext2D;
  x0: number;
  y0: number;
  W: number;
  H: number;
  cx: number;
  cy: number;
  look: Look;
  time: number;
  bob: number;
  phase: number;
  awake: boolean;
  calm: boolean;
};

/** 1. Frontier Command Ship: a battleship with a pointed prow and three cannons. */
function paintCommand(p: BossPainter): void {
  const { ctx, x0, y0, W, H, cx, cy, look, time, phase, awake } = p;
  // Engine block and glowing thrusters at the back.
  rr(ctx, x0 + W * 0.8, cy - 30, W * 0.2, 60, 10);
  ctx.fillStyle = look.plate;
  ctx.fill();
  for (const dy of [-18, 0, 18]) {
    glow(ctx, x0 + W + 4, cy + dy, 16, look.glow, awake ? 0.6 : 0.3);
    circle(ctx, x0 + W, cy + dy, 5.5);
    ctx.fillStyle = look.eye;
    ctx.fill();
  }
  // Bridge tower and antenna.
  rr(ctx, cx - 22, y0 - 14, 44, 38, 7);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 2.5);
  rr(ctx, cx - 13, y0 - 5, 26, 11, 3);
  ctx.fillStyle = hexA(look.eye, 0.85);
  ctx.fill();
  ctx.strokeStyle = look.plate;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx + 16, y0 - 14);
  ctx.lineTo(cx + 26, y0 - 38);
  ctx.stroke();
  glow(ctx, cx + 26, y0 - 38, 8, look.eye, 0.8);
  circle(ctx, cx + 26, y0 - 38, 3);
  ctx.fillStyle = look.eye;
  ctx.fill();
  // Main hull: a broad battleship with a sloped prow to the left.
  poly(ctx, [
    [x0 - 4, y0 + 26],
    [x0 + W * 0.16, y0 + 2],
    [x0 + W * 0.84, y0 + 16],
    [x0 + W, y0 + 34],
    [x0 + W, y0 + H - 34],
    [x0 + W * 0.84, y0 + H - 16],
    [x0 + W * 0.16, y0 + H - 2],
    [x0 - 4, y0 + H - 26],
    [x0 + W * 0.08, cy + 26],
    [x0 + W * 0.08, cy - 26],
  ]);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 3);
  // Deck strip and plate seams.
  ctx.strokeStyle = hexA(look.plate, 0.45);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x0 + W * 0.2, y0 + 18);
  ctx.lineTo(x0 + W * 0.84, y0 + 29);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0 + W * 0.2, y0 + H - 18);
  ctx.lineTo(x0 + W * 0.84, y0 + H - 29);
  ctx.stroke();
  for (const fx of [0.36, 0.52, 0.68]) {
    ctx.beginPath();
    ctx.moveTo(x0 + W * fx, y0 + 16);
    ctx.lineTo(x0 + W * fx, y0 + H - 16);
    ctx.stroke();
  }
  // Three cannons on the prow.
  for (const dy of [-36, 0, 36]) {
    rr(ctx, x0 - 36, cy + dy - 9, 60, 18, 6);
    ctx.fillStyle = look.plate;
    ctx.fill();
    outline(ctx, "#0f172a", 2, 0.6);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(x0 - 38, cy + dy - 5, 12, 10);
    if (phase >= 1) glow(ctx, x0 - 40, cy + dy, 12, look.glow, 0.8);
  }
  // Reactor behind the cannons.
  reactorEye(ctx, cx + 12, cy, 20, look, 0.8 + 0.2 * Math.sin(time * (awake ? 7 : 2.4)));
}

/** 2. The Rock Breaker: a round drilling ship wrapped in rock armor. */
function paintDrill(p: BossPainter): void {
  const { ctx, x0, y0, W, H, cx, cy, look, time, bob, phase, awake } = p;
  const R = Math.min(W, H) * 0.36;
  // Rock armor chunks around the hull.
  for (let i = 0; i < 7; i++) {
    const a = i * (TAU / 7) + 0.3;
    const rx = cx + W * 0.12 + Math.cos(a) * R * 1.28;
    const ry = cy + Math.sin(a) * R * 1.12;
    const s = 20 + (i % 3) * 6;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(a * 0.7);
    poly(ctx, [
      [-s, -s * 0.5],
      [-s * 0.2, -s],
      [s, -s * 0.4],
      [s * 0.8, s * 0.7],
      [-s * 0.3, s],
      [-s, s * 0.4],
    ]);
    ctx.fillStyle = i % 2 === 0 ? look.hull : hexA(look.plate, 0.85);
    ctx.fill();
    outline(ctx, "#1c1917", 2.5, 0.6);
    ctx.restore();
  }
  // Spinning drill cone on the front (left).
  const baseX = x0 + W * 0.34;
  poly(ctx, [
    [baseX, cy - 46],
    [x0 - 64, cy],
    [baseX, cy + 46],
  ]);
  ctx.fillStyle = look.plate;
  ctx.fill();
  outline(ctx, "#292524", 3, 0.8);
  // Spiral grooves that move down the cone.
  ctx.save();
  poly(ctx, [
    [baseX, cy - 46],
    [x0 - 64, cy],
    [baseX, cy + 46],
  ]);
  ctx.clip();
  ctx.strokeStyle = hexA("#292524", 0.7);
  ctx.lineWidth = 4;
  for (let i = 0; i < 7; i++) {
    const t = (i / 7 + (bob * 0.9) % (1 / 7) + 1) % 1;
    const px = baseX - t * (baseX - x0 + 64);
    const half = 46 * (1 - t);
    ctx.beginPath();
    ctx.moveTo(px, cy - half);
    ctx.lineTo(px - 14, cy);
    ctx.lineTo(px, cy + half);
    ctx.stroke();
  }
  ctx.restore();
  glow(ctx, x0 - 62, cy, phase >= 1 ? 26 : 14, look.glow, awake ? 0.8 : 0.4);
  circle(ctx, x0 - 60, cy, 5);
  ctx.fillStyle = look.eye;
  ctx.fill();
  // Metal collar between the drill and the hull.
  circle(ctx, cx + W * 0.12, cy, R);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 4);
  circle(ctx, cx + W * 0.12, cy, R * 0.74);
  ctx.strokeStyle = hexA(look.plate, 0.6);
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    circle(ctx, cx + W * 0.12 + Math.cos(a) * R * 0.87, cy + Math.sin(a) * R * 0.87, 3.4);
    ctx.fillStyle = look.eye;
    ctx.fill();
  }
  // Exhaust stacks on top.
  for (const dx of [W * 0.1, W * 0.24]) {
    rr(ctx, cx + dx - 8, y0 + 2, 16, 34, 5);
    ctx.fillStyle = look.plate;
    ctx.fill();
    outline(ctx, "#292524", 2, 0.7);
    const puff = (bob * 0.9 + dx) % 1;
    circle(ctx, cx + dx, y0 - 4 - puff * 18, 6 + puff * 7);
    ctx.fillStyle = hexA("#e7e5e4", 0.45 * (1 - puff));
    ctx.fill();
  }
  reactorEye(ctx, cx + W * 0.12, cy, 18, look, 0.8 + 0.2 * Math.sin(time * (awake ? 6 : 2.2)));
}

/** 3. Station Guardian: a tall defense robot with swinging cannon arms and a shield. */
function paintGuardian(p: BossPainter): void {
  const { ctx, x0, y0, W, H, cx, cy, look, time, phase, awake } = p;
  // Hover base.
  rr(ctx, cx - 42, y0 + H - 24, 84, 28, 12);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 2.5);
  glow(ctx, cx, y0 + H + 4, 26, look.glow, awake ? 0.55 : 0.25);
  // Torso.
  rr(ctx, cx - W * 0.34, y0 + H * 0.22, W * 0.68, H * 0.56, 14);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 3);
  // Chest plates.
  ctx.strokeStyle = hexA(look.plate, 0.45);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - W * 0.28, y0 + H * 0.36);
  ctx.lineTo(cx + W * 0.28, y0 + H * 0.36);
  ctx.moveTo(cx - W * 0.28, y0 + H * 0.68);
  ctx.lineTo(cx + W * 0.28, y0 + H * 0.68);
  ctx.stroke();
  // Head with visor and antenna.
  rr(ctx, cx - 26, y0 + 4, 52, 36, 9);
  ctx.fillStyle = look.plate;
  ctx.fill();
  outline(ctx, "#0f172a", 2.5, 0.6);
  rr(ctx, cx - 18, y0 + 14, 36, 10, 4);
  ctx.fillStyle = look.eye;
  ctx.fill();
  glow(ctx, cx, y0 + 19, 18, look.eye, 0.5);
  ctx.strokeStyle = look.plate;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + 12, y0 + 4);
  ctx.lineTo(cx + 20, y0 - 18);
  ctx.stroke();
  // Swinging cannon arms.
  for (const s of [-1, 1]) {
    const px = cx + s * W * 0.42;
    const py = y0 + H * 0.28;
    const ang = Math.PI / 2 + s * (0.35 + Math.sin(time * 1.9 + (s > 0 ? 0 : 1.4)) * 0.3) + (s < 0 ? -0.55 : 0.55);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(s > 0 ? ang - Math.PI / 2 + 0.45 : ang - Math.PI / 2 - 0.45);
    rr(ctx, -11, 0, 22, 54, 8);
    ctx.fillStyle = look.plate;
    ctx.fill();
    outline(ctx, "#0f172a", 2.5, 0.6);
    rr(ctx, -14, 46, 28, 26, 6);
    ctx.fillStyle = look.hull;
    ctx.fill();
    outline(ctx, look.plate, 2);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-8, 70, 16, 7);
    ctx.restore();
    // Shoulder joint.
    circle(ctx, px, py, 17);
    ctx.fillStyle = look.hull;
    ctx.fill();
    outline(ctx, look.plate, 3);
  }
  // Energy shield arc in front. It flickers out in the last phase.
  const shield = phase >= 1 ? 0.35 + 0.25 * Math.sin(time * 14) : 0.55 + 0.25 * Math.sin(time * 4);
  ctx.strokeStyle = hexA(look.glow, shield);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(cx, cy, W * 0.66, H * 0.58, 0, Math.PI * 0.62, Math.PI * 1.38);
  ctx.stroke();
  ctx.strokeStyle = hexA(look.glow, shield * 0.5);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, W * 0.72, H * 0.64, 0, Math.PI * 0.7, Math.PI * 1.3);
  ctx.stroke();
  reactorEye(ctx, cx, cy + 4, 21, look, 0.8 + 0.2 * Math.sin(time * (awake ? 7 : 2.4)));
}

/** 4. Inferno Destroyer: a wide wedge ship with flame vents and a furnace mouth. */
function paintInferno(p: BossPainter): void {
  const { ctx, x0, y0, W, H, cx, cy, look, time, phase, awake, calm } = p;
  // Flame plumes on the back deck.
  for (let i = 0; i < 3; i++) {
    const fx = x0 + W * (0.5 + i * 0.17);
    const flick = calm ? 0 : Math.sin(time * 13 + i * 2.1) * 8;
    rr(ctx, fx - 9, y0 + 2, 18, 18, 4);
    ctx.fillStyle = look.plate;
    ctx.fill();
    poly(ctx, [
      [fx - 8, y0 + 2],
      [fx + flick * 0.4, y0 - 26 - Math.abs(flick)],
      [fx + 8, y0 + 2],
    ]);
    ctx.fillStyle = phase >= 1 ? "#fef08a" : "#fb923c";
    ctx.fill();
    glow(ctx, fx, y0 - 8, 22, look.glow, awake ? 0.6 : 0.3);
  }
  // Wide wedge hull pointing left.
  poly(ctx, [
    [x0 - 8, cy],
    [x0 + W * 0.36, y0 + 8],
    [x0 + W, y0 + 26],
    [x0 + W - 12, y0 + H - 26],
    [x0 + W * 0.36, y0 + H - 8],
  ]);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 3);
  // Armour cracks that glow like lava.
  ctx.strokeStyle = hexA(look.eye, 0.55 + 0.25 * Math.sin(time * 5));
  ctx.lineWidth = 2.5;
  for (const dy of [-24, 26]) {
    ctx.beginPath();
    ctx.moveTo(x0 + W * 0.46, cy + dy);
    ctx.lineTo(x0 + W * 0.62, cy + dy - 6);
    ctx.lineTo(x0 + W * 0.74, cy + dy + 4);
    ctx.lineTo(x0 + W * 0.9, cy + dy - 4);
    ctx.stroke();
  }
  // Bottom fin.
  poly(ctx, [
    [cx + 6, y0 + H - 8],
    [cx + 30, y0 + H + 16],
    [cx + 44, y0 + H - 8],
  ]);
  ctx.fillStyle = look.plate;
  ctx.fill();
  // Furnace mouth: the weak point, where the plasma orbs come out.
  rr(ctx, x0 + W * 0.12, cy - 30, 54, 60, 12);
  ctx.fillStyle = "#1c0508";
  ctx.fill();
  outline(ctx, look.plate, 3);
  const hot = 0.75 + 0.25 * Math.sin(time * (awake ? 11 : 3));
  for (let i = 0; i < 4; i++) {
    rr(ctx, x0 + W * 0.12 + 7 + i * 11, cy - 22, 6, 44, 3);
    ctx.fillStyle = hexA(phase >= 1 ? "#fef08a" : look.eye, hot);
    ctx.fill();
  }
  glow(ctx, x0 + W * 0.12 + 27, cy, 46, look.glow, 0.6 * hot);
  // Side plate seams.
  ctx.strokeStyle = hexA(look.plate, 0.4);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x0 + W * 0.44, y0 + 20);
  ctx.lineTo(x0 + W * 0.44, y0 + H - 20);
  ctx.stroke();
}

/** 5. The Magma Beast: a hunched creature of rock and lava with horns and a molten heart. */
function paintMagma(p: BossPainter): void {
  const { ctx, x0, y0, W, H, cx, cy, look, time, phase, awake } = p;
  // Dorsal spikes along the back.
  for (let i = 0; i < 3; i++) {
    const sx = x0 + W * (0.44 + i * 0.18);
    const sh = 22 + i * 6;
    poly(ctx, [
      [sx - 12, y0 + 22],
      [sx, y0 + 22 - sh],
      [sx + 12, y0 + 22],
    ]);
    ctx.fillStyle = look.hull;
    ctx.fill();
    outline(ctx, look.plate, 2.5);
    glow(ctx, sx, y0 + 22 - sh, 12, look.glow, awake ? 0.6 : 0.3);
  }
  // Hunched back and belly.
  ctx.beginPath();
  ctx.moveTo(x0 + W * 0.3, y0 + 28);
  ctx.quadraticCurveTo(x0 + W * 0.62, y0 - 4, x0 + W, y0 + 34);
  ctx.quadraticCurveTo(x0 + W + 4, cy + 24, x0 + W * 0.8, y0 + H - 4);
  ctx.quadraticCurveTo(x0 + W * 0.52, y0 + H + 6, x0 + W * 0.34, y0 + H - 16);
  ctx.closePath();
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 3.5);
  // Back armour ridges.
  ctx.strokeStyle = hexA(look.plate, 0.55);
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    const rx = x0 + W * (0.56 + i * 0.14);
    ctx.beginPath();
    ctx.moveTo(rx, y0 + 26);
    ctx.quadraticCurveTo(rx + 12, cy - 8, rx + 2, cy + 26);
    ctx.stroke();
  }
  // Head with two big horns.
  const hx = x0 + W * 0.24;
  const hy = cy + 6;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(hx + 10, hy - 34);
    ctx.quadraticCurveTo(hx - 18 + s * 10, hy - 78, hx - 40 + s * 8, hy - 70 - s * 14);
    ctx.quadraticCurveTo(hx - 20, hy - 58, hx + 26, hy - 34);
    ctx.closePath();
    ctx.fillStyle = phase >= 1 ? look.plate : look.hull;
    ctx.fill();
    outline(ctx, look.plate, 2.5);
  }
  rr(ctx, hx - 36, hy - 34, 82, 66, 18);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 3.5);
  // Jaw with molten teeth.
  rr(ctx, hx - 38, hy + 20, 58, 20, 8);
  ctx.fillStyle = "#1c0508";
  ctx.fill();
  outline(ctx, look.plate, 2.5);
  for (let i = 0; i < 4; i++) {
    poly(ctx, [
      [hx - 34 + i * 13, hy + 20],
      [hx - 28 + i * 13, hy + 34],
      [hx - 22 + i * 13, hy + 20],
    ]);
    ctx.fillStyle = look.eye;
    ctx.fill();
  }
  glow(ctx, hx - 10, hy + 30, 26, look.glow, awake ? 0.7 : 0.35);
  // Eye.
  circle(ctx, hx - 2, hy - 8, 13);
  ctx.fillStyle = "#1c0508";
  ctx.fill();
  outline(ctx, look.plate, 2.5);
  circle(ctx, hx - 2, hy - 8, 7);
  ctx.fillStyle = look.eye;
  ctx.fill();
  ctx.fillStyle = "#1c0508";
  ctx.fillRect(hx - 6, hy - 15, 4, 14);
  // Molten cracks and the lava heart.
  ctx.strokeStyle = hexA(look.glow, 0.6 + 0.3 * Math.sin(time * 4));
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + 26, y0 + 36);
  ctx.lineTo(cx + 40, cy);
  ctx.lineTo(cx + 24, cy + 22);
  ctx.lineTo(cx + 44, y0 + H - 10);
  ctx.stroke();
  const pulse = 0.8 + 0.2 * Math.sin(time * (awake ? 6 : 2.2));
  glow(ctx, cx + 12, cy + 8, 42, look.glow, 0.7 * pulse);
  circle(ctx, cx + 12, cy + 8, 20);
  ctx.fillStyle = "#1c0508";
  ctx.fill();
  outline(ctx, look.plate, 3);
  circle(ctx, cx + 12, cy + 8, 12 + 2 * pulse);
  ctx.fillStyle = look.eye;
  ctx.fill();
  // Front claw.
  poly(ctx, [
    [x0 + W * 0.34, y0 + H - 22],
    [x0 + W * 0.2, y0 + H - 2],
    [x0 + W * 0.42, y0 + H - 6],
  ]);
  ctx.fillStyle = look.plate;
  ctx.fill();
  outline(ctx, look.hull, 2.5);
}

/** 6. The Reactor Titan: a mech with two coil shoulders and an open plasma chamber. */
function paintReactor(p: BossPainter): void {
  const { ctx, x0, y0, W, H, cx, cy, look, time, bob, awake } = p;
  // Legs.
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + s * 40, y0 + H - 36);
    ctx.rotate(s * 0.16);
    rr(ctx, -15, 0, 30, H * 0.3, 8);
    ctx.fillStyle = look.hull;
    ctx.fill();
    outline(ctx, look.plate, 2.5);
    rr(ctx, -22, H * 0.36, 44, 14, 6);
    ctx.fillStyle = look.plate;
    ctx.fill();
    ctx.restore();
  }
  // Coil shoulders.
  for (const s of [-1, 1]) {
    const bx = cx + s * W * 0.36 - 20;
    rr(ctx, bx, y0 + 6, 40, H * 0.52, 12);
    ctx.fillStyle = look.hull;
    ctx.fill();
    outline(ctx, look.plate, 3);
    for (let i = 0; i < 5; i++) {
      rr(ctx, bx - 3, y0 + 16 + i * (H * 0.09), 46, 6, 3);
      ctx.fillStyle = hexA(look.plate, 0.85);
      ctx.fill();
    }
    const capPulse = 0.7 + 0.3 * Math.sin(time * 7 + s);
    glow(ctx, bx + 20, y0 + 4, 24, look.glow, capPulse);
    rr(ctx, bx + 8, y0 - 4, 24, 12, 5);
    ctx.fillStyle = look.eye;
    ctx.fill();
    // Pipe to the chamber.
    ctx.strokeStyle = hexA(look.plate, 0.85);
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(bx + (s < 0 ? 40 : 0), y0 + H * 0.56);
    ctx.quadraticCurveTo(cx + s * 30, cy + 16, cx + s * 14, cy + 6);
    ctx.stroke();
  }
  // Central reactor chamber.
  circle(ctx, cx, cy + 6, 48);
  ctx.fillStyle = "#1c1917";
  ctx.fill();
  outline(ctx, look.plate, 4);
  const pulse = 0.75 + 0.25 * Math.sin(time * (awake ? 8 : 2.5));
  glow(ctx, cx, cy + 6, 56, look.glow, 0.65 * pulse);
  circle(ctx, cx, cy + 6, 30);
  ctx.fillStyle = hexA(look.glow, 0.3);
  ctx.fill();
  reactorEye(ctx, cx, cy + 6, 22, look, pulse);
  // Rotating containment rings.
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.translate(cx, cy + 6);
    ctx.rotate(bob * (i === 0 ? 0.9 : -0.6));
    ctx.strokeStyle = hexA(look.eye, i === 0 ? 0.8 : 0.5);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 40 + i * 6, 26 + i * 10, 0, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.restore();
  }
  // Small head dome with one eye.
  rr(ctx, cx - 22, y0 - 12, 44, 26, 10);
  ctx.fillStyle = look.plate;
  ctx.fill();
  outline(ctx, "#1c1917", 2.5, 0.7);
  circle(ctx, cx, y0 + 1, 5.5);
  ctx.fillStyle = look.eye;
  ctx.fill();
  // Electric arcs that crackle around the core.
  ctx.strokeStyle = hexA("#fef9c3", awake ? 0.75 : 0.3);
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a = time * 3.1 + i * 2.1;
    const r0 = 50;
    const r1 = 66 + Math.sin(time * 21 + i) * 6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + 6 + Math.sin(a) * r0 * 0.7);
    ctx.lineTo(cx + Math.cos(a + 0.12) * ((r0 + r1) / 2), cy + 6 + Math.sin(a + 0.12) * ((r0 + r1) / 2) * 0.7);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + 6 + Math.sin(a) * r1 * 0.7);
    ctx.stroke();
  }
  void x0;
}

/** 7. The Hive Mother: a living sac with a clutch of glowing eggs and swaying tentacles. */
function paintHive(p: BossPainter): void {
  const { ctx, x0, y0, W, H, cx, cy, look, time, bob, awake } = p;
  // Tentacles under the body.
  ctx.strokeStyle = look.hull;
  ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const tx = x0 + W * (0.2 + i * 0.15);
    const sway = Math.sin(bob * 2.4 + i * 1.2) * 12;
    ctx.lineWidth = 11 - Math.abs(i - 2) * 1.5;
    ctx.beginPath();
    ctx.moveTo(tx, y0 + H - 14);
    ctx.quadraticCurveTo(tx + sway * 0.5, y0 + H + 16, tx + sway, y0 + H + 34);
    ctx.stroke();
    circle(ctx, tx + sway, y0 + H + 34, 5 - Math.abs(i - 2));
    ctx.fillStyle = look.plate;
    ctx.fill();
  }
  // Spore pods on top.
  for (let i = 0; i < 3; i++) {
    const sx = cx - 34 + i * 34;
    const pulse = 0.85 + 0.15 * Math.sin(time * 3 + i * 1.7);
    circle(ctx, sx, y0 + 10, 13 * pulse);
    ctx.fillStyle = look.plate;
    ctx.fill();
    outline(ctx, look.hull, 2.5);
    circle(ctx, sx, y0 + 10, 6);
    ctx.fillStyle = look.eye;
    ctx.fill();
  }
  // Overlapping sac lobes.
  ellipse(ctx, cx + 6, cy + 2, W * 0.42, H * 0.42);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 3.5);
  circle(ctx, cx - W * 0.24, cy - 10, H * 0.26);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 3);
  circle(ctx, cx + W * 0.3, cy + 8, H * 0.24);
  ctx.fillStyle = hexA(look.hull, 0.95);
  ctx.fill();
  outline(ctx, look.plate, 3);
  // Veins across the sac.
  ctx.strokeStyle = hexA(look.plate, 0.45);
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(cx - W * 0.3, cy - 30 + i * 30);
    ctx.quadraticCurveTo(cx, cy - 44 + i * 30, cx + W * 0.36, cy - 26 + i * 30);
    ctx.stroke();
  }
  // Acid maw on the front (left).
  const mx = x0 + 6;
  const open = awake ? 1 : 0.55;
  ellipse(ctx, mx + 8, cy + 4, 20, 26 * open);
  ctx.fillStyle = "#1a1204";
  ctx.fill();
  outline(ctx, look.plate, 3);
  for (let i = 0; i < 3; i++) {
    const ty = cy - 14 + i * 14;
    poly(ctx, [
      [mx - 8, ty - 5],
      [mx + 6, ty],
      [mx - 8, ty + 5],
    ]);
    ctx.fillStyle = look.eye;
    ctx.fill();
  }
  glow(ctx, mx + 4, cy + 4, 34, look.glow, awake ? 0.6 : 0.3);
  // Glowing egg clutch in the middle: the weak point.
  const eggPulse = 0.8 + 0.2 * Math.sin(time * (awake ? 6 : 2.4));
  for (const [dx, dy, r] of [
    [-22, 8, 15],
    [12, -10, 13],
    [18, 18, 14],
    [-4, 28, 11],
  ] as const) {
    const ex = cx + dx;
    const ey = cy + dy;
    glow(ctx, ex, ey, r * 2.1, look.glow, 0.55 * eggPulse);
    ellipse(ctx, ex, ey, r * 0.8, r);
    ctx.fillStyle = hexA(look.eye, 0.55 + 0.3 * eggPulse);
    ctx.fill();
    outline(ctx, look.plate, 2.5);
    ellipse(ctx, ex - r * 0.2, ey - r * 0.3, r * 0.22, r * 0.3);
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.fill();
  }
}

/** 8. Crystal Overlord: a faceted prism with three floating shard sections. */
function paintCrystal(p: BossPainter): void {
  const { ctx, x0, y0, W, H, cx, cy, look, time, bob, phase, awake } = p;
  // Floating shard sections that orbit the core.
  const spread = phase >= 1 ? 1.22 : 1;
  for (let i = 0; i < 3; i++) {
    const a = i * (TAU / 3) - 0.5 + bob * (phase >= 1 ? 0.9 : 0.45);
    const sx = cx + Math.cos(a) * W * 0.56 * spread;
    const sy = cy + Math.sin(a) * H * 0.46 * spread;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a * 0.6 + Math.sin(time * 1.4 + i) * 0.2);
    poly(ctx, [
      [0, -30],
      [11, -8],
      [8, 22],
      [0, 32],
      [-9, 18],
      [-11, -10],
    ]);
    ctx.fillStyle = look.hull;
    ctx.fill();
    outline(ctx, look.plate, 3);
    poly(ctx, [
      [0, -30],
      [11, -8],
      [2, -2],
    ]);
    ctx.fillStyle = hexA(look.plate, 0.6);
    ctx.fill();
    glow(ctx, 0, 0, 28, look.glow, awake ? 0.45 : 0.22);
    ctx.restore();
  }
  // Central prism.
  const top = y0 - 10;
  const bot = y0 + H + 10;
  poly(ctx, [
    [cx, top],
    [cx + W * 0.34, y0 + H * 0.24],
    [cx + W * 0.28, y0 + H * 0.8],
    [cx, bot],
    [cx - W * 0.28, y0 + H * 0.8],
    [cx - W * 0.34, y0 + H * 0.24],
  ]);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 4);
  // Facets.
  poly(ctx, [
    [cx, top],
    [cx - W * 0.34, y0 + H * 0.24],
    [cx - W * 0.28, y0 + H * 0.8],
    [cx, bot],
  ]);
  ctx.fillStyle = hexA(look.plate, 0.32);
  ctx.fill();
  poly(ctx, [
    [cx, top],
    [cx + W * 0.34, y0 + H * 0.24],
    [cx, y0 + H * 0.36],
  ]);
  ctx.fillStyle = hexA(look.plate, 0.5);
  ctx.fill();
  ctx.strokeStyle = hexA(look.plate, 0.65);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - W * 0.34, y0 + H * 0.24);
  ctx.lineTo(cx, y0 + H * 0.36);
  ctx.lineTo(cx + W * 0.34, y0 + H * 0.24);
  ctx.moveTo(cx, y0 + H * 0.36);
  ctx.lineTo(cx, bot);
  ctx.stroke();
  // Inner core: a glowing diamond.
  const pulse = 0.8 + 0.2 * Math.sin(time * (awake ? 6 : 2.4));
  glow(ctx, cx, cy + 4, 52, look.glow, 0.65 * pulse);
  diamond(ctx, cx, cy + 4, 20, 30);
  ctx.fillStyle = "#1e1b4b";
  ctx.fill();
  outline(ctx, look.plate, 3);
  diamond(ctx, cx, cy + 4, 11 * pulse, 18 * pulse);
  ctx.fillStyle = look.eye;
  ctx.fill();
  diamond(ctx, cx - 3, cy - 4, 4, 7);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fill();
  // Drifting sparkles.
  if (!p.calm) {
    for (let i = 0; i < 4; i++) {
      const a = time * 1.3 + i * 1.57;
      circle(ctx, cx + Math.cos(a) * W * 0.44, cy + Math.sin(a * 1.3) * H * 0.4, 2.4);
      ctx.fillStyle = hexA(look.eye, 0.8);
      ctx.fill();
    }
  }
  void x0;
}

/** 9. The Hive Commander: an alien warrior with a tall crest and two blade arms. */
function paintCommander(p: BossPainter): void {
  const { ctx, y0, H, cx, cy, look, time, phase, awake } = p;
  const W = p.W;
  const x0 = p.x0;
  // Legs with claw feet.
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + s * 34, y0 + H - 44);
    ctx.rotate(s * 0.3);
    rr(ctx, -14, 0, 28, 40, 9);
    ctx.fillStyle = look.hull;
    ctx.fill();
    outline(ctx, look.plate, 3);
    poly(ctx, [
      [-18, 38],
      [-30, 50],
      [-4, 46],
      [8, 50],
      [18, 38],
    ]);
    ctx.fillStyle = look.plate;
    ctx.fill();
    ctx.restore();
  }
  // Torso with ribbed chitin plates.
  poly(ctx, [
    [cx - W * 0.34, y0 + H * 0.26],
    [cx + W * 0.34, y0 + H * 0.26],
    [cx + W * 0.24, y0 + H - 36],
    [cx - W * 0.24, y0 + H - 36],
  ]);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 3.5);
  ctx.strokeStyle = hexA(look.plate, 0.55);
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const yy = y0 + H * 0.36 + i * 16;
    ctx.beginPath();
    ctx.moveTo(cx - W * 0.26 + i * 4, yy);
    ctx.quadraticCurveTo(cx, yy + 7, cx + W * 0.26 - i * 4, yy);
    ctx.stroke();
  }
  // Shoulder spikes.
  for (const s of [-1, 1]) {
    poly(ctx, [
      [cx + s * W * 0.3, y0 + H * 0.26],
      [cx + s * W * 0.52, y0 + H * 0.08],
      [cx + s * W * 0.4, y0 + H * 0.34],
    ]);
    ctx.fillStyle = look.plate;
    ctx.fill();
    outline(ctx, look.hull, 2.5);
  }
  // Tall swept crest and head.
  poly(ctx, [
    [cx - 22, y0 + H * 0.22],
    [cx - 16, y0 - 4],
    [cx + 6, y0 - 30],
    [cx + 44, y0 - 34],
    [cx + 16, y0 - 12],
    [cx + 26, y0 + H * 0.22],
  ]);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 3.5);
  poly(ctx, [
    [cx - 2, y0 - 2],
    [cx + 8, y0 - 24],
    [cx + 38, y0 - 30],
    [cx + 14, y0 - 12],
  ]);
  ctx.fillStyle = hexA(look.plate, 0.6);
  ctx.fill();
  rr(ctx, cx - 24, y0 + H * 0.18, 50, 30, 9);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 3);
  // Three burning eyes.
  for (const [dx, dy] of [
    [-12, 0],
    [0, -3],
    [12, 0],
  ] as const) {
    glow(ctx, cx + dx, y0 + H * 0.18 + dy + 12, 12, look.eye, awake ? 0.7 : 0.35);
    circle(ctx, cx + dx, y0 + H * 0.18 + dy + 12, 4.2);
    ctx.fillStyle = look.eye;
    ctx.fill();
  }
  // Two blade arms reaching forward (left).
  for (const [i, sy] of [[0, y0 + H * 0.36], [1, y0 + H * 0.5]] as const) {
    const swing = Math.sin(time * 2 + i * 1.6) * 8;
    const ex = x0 + 18 + swing;
    const ey = sy + 10;
    ctx.strokeStyle = look.plate;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx - W * 0.2, sy);
    ctx.quadraticCurveTo(cx - W * 0.32, sy - 12, ex + 14, ey - 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ex + 14, ey - 10);
    ctx.quadraticCurveTo(ex - 18, ey - 34, ex - 40, ey - 36);
    ctx.quadraticCurveTo(ex - 8, ey - 14, ex - 2, ey + 12);
    ctx.closePath();
    ctx.fillStyle = phase >= 1 ? look.eye : look.plate;
    ctx.fill();
    outline(ctx, look.hull, 2.5);
    glow(ctx, ex - 30, ey - 28, 16, look.glow, awake ? 0.55 : 0.25);
  }
  // Heart core.
  const pulse = 0.8 + 0.2 * Math.sin(time * (awake ? 8 : 2.6));
  glow(ctx, cx, cy + 6, 34, look.glow, 0.6 * pulse);
  circle(ctx, cx, cy + 6, 15);
  ctx.fillStyle = "#1e1b4b";
  ctx.fill();
  outline(ctx, look.plate, 3);
  circle(ctx, cx, cy + 6, 8 * pulse);
  ctx.fillStyle = look.eye;
  ctx.fill();
}

/** 10. Armada Commander: a huge tiered battleship with turrets, shields and engines. */
function paintArmada(p: BossPainter): void {
  const { ctx, x0, y0, W, H, cx, cy, look, time, bob, phase, awake, calm } = p;
  // Engine nozzles at the back.
  for (const dy of [-30, 0, 30]) {
    rr(ctx, x0 + W - 14, cy + dy - 11, 26, 22, 7);
    ctx.fillStyle = look.hull;
    ctx.fill();
    outline(ctx, look.plate, 2.5);
    glow(ctx, x0 + W + 10, cy + dy, 16, look.glow, awake ? 0.65 : 0.3);
    circle(ctx, x0 + W + 8, cy + dy, 5);
    ctx.fillStyle = "#e0f2fe";
    ctx.fill();
  }
  // Turrets along the top and bottom.
  for (const [tx, ty] of [
    [0.3, 0],
    [0.5, 0],
    [0.7, 0],
    [0.38, 1],
    [0.62, 1],
  ] as const) {
    const bx = x0 + W * tx;
    const by = ty === 0 ? y0 + 2 : y0 + H - 2;
    rr(ctx, bx - 20, by - 8, 40, 16, 7);
    ctx.fillStyle = look.plate;
    ctx.fill();
    outline(ctx, "#0f172a", 2.5, 0.6);
    rr(ctx, bx - 34, by - 4, 20, 8, 3);
    ctx.fillStyle = look.hull;
    ctx.fill();
  }
  // Main hull, lower keel and stepped decks.
  poly(ctx, [
    [x0 - 10, cy],
    [x0 + W * 0.16, y0 + 24],
    [x0 + W * 0.9, y0 + 24],
    [x0 + W, y0 + 42],
    [x0 + W, y0 + H - 42],
    [x0 + W * 0.9, y0 + H - 24],
    [x0 + W * 0.2, y0 + H - 24],
    [x0 + W * 0.08, cy + 22],
  ]);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 3.5);
  // Stepped deck tiers.
  rr(ctx, x0 + W * 0.42, y0 + 8, W * 0.4, 20, 5);
  ctx.fillStyle = look.plate;
  ctx.fill();
  outline(ctx, "#0f172a", 2.5, 0.5);
  rr(ctx, x0 + W * 0.58, y0 - 8, W * 0.24, 20, 5);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 2.5);
  ctx.strokeStyle = look.plate;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x0 + W * 0.74, y0 - 8);
  ctx.lineTo(x0 + W * 0.78, y0 - 32);
  ctx.stroke();
  // Windows along the hull.
  ctx.fillStyle = hexA(look.eye, 0.85);
  for (let i = 0; i < 6; i++) ctx.fillRect(x0 + W * (0.3 + i * 0.09), cy - 6, 8, 5);
  // Big prow cannons.
  for (const s of [-1, 1]) {
    rr(ctx, x0 - 36, cy + s * 26 - 8, 48, 16, 5);
    ctx.fillStyle = look.plate;
    ctx.fill();
    outline(ctx, "#0f172a", 2, 0.6);
  }
  // Rotating shield bands.
  const shieldA = phase >= 1 ? 0.3 + 0.25 * Math.sin(time * 12) : 0.55 + 0.2 * Math.sin(time * 3.5);
  ctx.strokeStyle = hexA(look.glow, shieldA);
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(cx + 8, cy, W * 0.56, H * 0.62, Math.sin(bob * 0.5) * 0.05, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = hexA(look.plate, shieldA * 0.7);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx + 8, cy, W * 0.62, H * 0.44, -0.12 + Math.sin(bob * 0.4) * 0.08, 0, TAU);
  ctx.stroke();
  // Bridge core.
  reactorEye(ctx, cx + 8, cy, 19, look, 0.8 + 0.2 * Math.sin(time * (awake ? 7 : 2.4)));
  void calm;
}

/** 11. Fortress Guardian: a bunker with shield domes, a gate eye and a rotating laser ring. */
function paintFortress(p: BossPainter): void {
  const { ctx, x0, y0, W, H, cx, cy, look, time, bob, phase, awake } = p;
  // Rotating laser ring behind the bunker.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bob * 0.7);
  ctx.strokeStyle = hexA(look.glow, phase >= 1 ? 0.5 : 0.75);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, W * 0.64, H * 0.52, 0, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const px = Math.cos(a) * W * 0.64;
    const py = Math.sin(a) * H * 0.52;
    rr(ctx, px - 8, py - 6, 16, 12, 4);
    ctx.fillStyle = look.plate;
    ctx.fill();
    glow(ctx, px, py, 12, look.glow, awake ? 0.6 : 0.3);
  }
  ctx.restore();
  // Bunker block.
  rr(ctx, x0 + 12, y0 + 26, W - 24, H - 50, 10);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 3.5);
  // Crenellations along the top.
  for (let i = 0; i < 5; i++) {
    rr(ctx, x0 + 16 + i * ((W - 32) / 5) + 4, y0 + 8, (W - 32) / 5 - 8, 22, 4);
    ctx.fillStyle = look.plate;
    ctx.fill();
    outline(ctx, look.hull, 2.5);
  }
  // Base blocks.
  rr(ctx, x0 + 4, y0 + H - 28, 44, 28, 6);
  rr(ctx, x0 + W - 48, y0 + H - 28, 44, 28, 6);
  ctx.fillStyle = look.plate;
  ctx.fill();
  outline(ctx, look.hull, 2.5);
  // Hazard stripes along the bottom.
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? hexA("#fde047", 0.85) : "rgba(15,23,42,0.85)";
    ctx.fillRect(x0 + 50 + i * ((W - 100) / 8), y0 + H - 18, (W - 100) / 8, 8);
  }
  // Shield generator domes on the top corners.
  for (const s of [-1, 1]) {
    const gx = cx + s * (W * 0.36);
    const gy = y0 + 30;
    const on = phase >= 1 ? 0.4 + 0.3 * Math.sin(time * 15) : 0.8;
    glow(ctx, gx, gy, 26, look.glow, on * (awake ? 0.7 : 0.35));
    circle(ctx, gx, gy, 15);
    ctx.fillStyle = look.plate;
    ctx.fill();
    outline(ctx, look.hull, 3);
    circle(ctx, gx, gy, 7);
    ctx.fillStyle = hexA(look.eye, on);
    ctx.fill();
  }
  // Blast door with the gate eye.
  const gx = cx - 6;
  rr(ctx, gx - 40, cy - 34, 72, 68, 14);
  ctx.fillStyle = "#1f0a0d";
  ctx.fill();
  outline(ctx, look.plate, 3.5);
  const pulse = 0.8 + 0.2 * Math.sin(time * (awake ? 7 : 2.4));
  glow(ctx, gx - 4, cy, 40, look.glow, 0.6 * pulse);
  circle(ctx, gx - 4, cy, 21);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  outline(ctx, look.plate, 3);
  circle(ctx, gx - 4, cy, 11 * pulse + 2);
  ctx.fillStyle = look.eye;
  ctx.fill();
  ctx.fillStyle = "#1f0a0d";
  ctx.fillRect(gx - 9, cy - 14, 5, 28);
  // Gun ports on the front face.
  for (const dy of [-40, 40]) {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(x0 + 2, cy + dy - 5, 18, 10);
    glow(ctx, x0, cy + dy, 12, look.glow, awake && phase >= 1 ? 0.7 : 0.25);
  }
}

/** 12. The Galactic Overlord: mothership, exposed reactor form, then the battle suit. */
function paintOverlord(p: BossPainter): void {
  const { ctx, x0, y0, W, H, cx, cy, look, time, bob, phase, awake, calm } = p;
  if (phase === 0) {
    // Phase 1: the command mothership.
    const rx = W * 0.52;
    const ry = H * 0.34;
    // Antenna spires.
    for (const s of [-1, 1]) {
      ctx.strokeStyle = look.plate;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx + s * rx * 0.3, cy - ry * 0.7);
      ctx.lineTo(cx + s * rx * 0.42, y0 - 14);
      ctx.stroke();
      glow(ctx, cx + s * rx * 0.42, y0 - 14, 10, look.eye, awake ? 0.8 : 0.4);
      circle(ctx, cx + s * rx * 0.42, y0 - 14, 4);
      ctx.fillStyle = look.eye;
      ctx.fill();
    }
    // Saucer hull.
    ellipse(ctx, cx, cy, rx, ry);
    ctx.fillStyle = look.hull;
    ctx.fill();
    outline(ctx, look.plate, 4);
    // Rim lights.
    for (let i = 0; i < 9; i++) {
      const a = 0.25 + (i / 8) * (Math.PI - 0.5);
      const lx = cx + Math.cos(a) * rx * 0.86;
      const ly = cy + Math.sin(a) * ry * 0.82;
      const on = calm ? 0.6 : 0.45 + 0.4 * Math.sin(time * 5 + i * 1.1);
      circle(ctx, lx, ly, 3.6);
      ctx.fillStyle = hexA(look.eye, on);
      ctx.fill();
    }
    // Upper dome and the overlord's eye.
    ellipse(ctx, cx + 20, cy - ry * 0.72, 50, 30);
    ctx.fillStyle = look.plate;
    ctx.fill();
    outline(ctx, look.hull, 3);
    const pulse = 0.8 + 0.2 * Math.sin(time * (awake ? 6 : 2.2));
    glow(ctx, cx + 20, cy - ry * 0.72, 44, look.glow, 0.55 * pulse);
    ellipse(ctx, cx + 20, cy - ry * 0.72, 24 * pulse, 12);
    ctx.fillStyle = "#1e1b4b";
    ctx.fill();
    ellipse(ctx, cx + 20, cy - ry * 0.72, 12 * pulse, 6);
    ctx.fillStyle = look.eye;
    ctx.fill();
    // Front hangar and cannon pods.
    rr(ctx, x0 + 2, cy - 26, 42, 52, 10);
    ctx.fillStyle = "#1e1b4b";
    ctx.fill();
    outline(ctx, look.plate, 3);
    for (let i = 0; i < 4; i++) {
      rr(ctx, x0 + 8 + i * 9, cy - 20, 5, 40, 2.5);
      ctx.fillStyle = hexA(look.eye, 0.8);
      ctx.fill();
    }
    glow(ctx, x0 + 20, cy, 40, look.glow, 0.5 * pulse);
    reactorEye(ctx, cx + 20, cy + 6, 20, look, pulse);
    return;
  }
  if (phase === 1) {
    // Phase 2: the ship splits open and exposes its reactor; arms unfold.
    for (const s of [-1, 1]) {
      const swing = Math.sin(bob * 1.9 + (s > 0 ? 0 : Math.PI)) * 0.35;
      const ex = cx + s * (W * 0.56);
      const ey = cy + 20 + swing * 40;
      ctx.strokeStyle = look.plate;
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(cx + s * W * 0.3, cy - 6);
      ctx.lineTo(cx + s * W * 0.46, cy - 26 + swing * 20);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      for (let i = -1; i <= 1; i++) {
        ctx.strokeStyle = hexA(look.eye, 0.85);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex + s * 16, ey + i * 14 + 12);
        ctx.stroke();
      }
      circle(ctx, cx + s * W * 0.46, cy - 26 + swing * 20, 10);
      ctx.fillStyle = look.hull;
      ctx.fill();
      outline(ctx, look.plate, 2.5);
    }
    // Armoured shell halves.
    poly(ctx, [
      [cx - 30, y0 + 6],
      [cx - W * 0.42, y0 + 30],
      [cx - W * 0.38, y0 + H - 30],
      [cx - 30, y0 + H - 6],
      [cx - 44, cy],
    ]);
    ctx.fillStyle = look.hull;
    ctx.fill();
    outline(ctx, look.plate, 3.5);
    poly(ctx, [
      [cx + 30, y0 + 6],
      [cx + W * 0.42, y0 + 30],
      [cx + W * 0.38, y0 + H - 30],
      [cx + 30, y0 + H - 6],
      [cx + 44, cy],
    ]);
    ctx.fillStyle = look.hull;
    ctx.fill();
    outline(ctx, look.plate, 3.5);
    // Cables to the core.
    ctx.strokeStyle = hexA(look.glow, 0.75);
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + bob * 0.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34);
      ctx.lineTo(cx + Math.cos(a) * 66, cy + Math.sin(a) * 52);
      ctx.stroke();
    }
    // Exposed reactor.
    const pulse = 0.8 + 0.2 * Math.sin(time * (awake ? 8 : 2.6));
    glow(ctx, cx, cy, 82, look.glow, 0.75 * pulse);
    circle(ctx, cx, cy, 42);
    ctx.fillStyle = "#1e1b4b";
    ctx.fill();
    outline(ctx, look.plate, 4);
    circle(ctx, cx, cy, 26 * pulse);
    ctx.fillStyle = look.glow;
    ctx.fill();
    circle(ctx, cx, cy, 14 * pulse);
    ctx.fillStyle = "#fef9c3";
    ctx.fill();
    // Narrowed eye above the core.
    rr(ctx, cx - 20, y0 + 2, 40, 18, 8);
    ctx.fillStyle = look.plate;
    ctx.fill();
    rr(ctx, cx - 12, y0 + 8, 24, 6, 3);
    ctx.fillStyle = look.eye;
    ctx.fill();
    return;
  }
  // Phase 3: the battle suit.
  // Energy aura behind the suit.
  const aura = calm ? 0.35 : 0.4 + 0.25 * Math.sin(time * 6);
  ctx.strokeStyle = hexA(look.glow, aura);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, W * 0.56, H * 0.6, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = hexA(look.eye, aura * 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, W * 0.62, H * 0.5, 0.3, 0, TAU);
  ctx.stroke();
  // Legs.
  for (const s of [-1, 1]) {
    rr(ctx, cx + s * 44 - 24, y0 + H - 58, 48, 62, 12);
    ctx.fillStyle = look.hull;
    ctx.fill();
    outline(ctx, look.plate, 3.5);
    rr(ctx, cx + s * 44 - 28, y0 + H - 12, 56, 20, 8);
    ctx.fillStyle = look.plate;
    ctx.fill();
    outline(ctx, look.hull, 2.5);
    rr(ctx, cx + s * 44 - 18, y0 + H - 46, 36, 12, 5);
    ctx.fillStyle = look.eye;
    ctx.fill();
  }
  // Arms with energy blades.
  for (const s of [-1, 1]) {
    const swing = Math.sin(time * 2.2 + (s > 0 ? 0 : 1.8)) * 6;
    const sx = cx + s * W * 0.44;
    const sy = y0 + H * 0.34;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(s * 0.18 + swing * 0.02);
    rr(ctx, -17, 0, 34, 58, 12);
    ctx.fillStyle = look.plate;
    ctx.fill();
    outline(ctx, look.hull, 3);
    rr(ctx, -20, 50, 40, 34, 10);
    ctx.fillStyle = look.hull;
    ctx.fill();
    outline(ctx, look.plate, 3);
    ctx.restore();
    // Blade of light swinging forward.
    const bx = x0 + 12 + swing;
    const by = y0 + H * 0.5;
    glow(ctx, bx, by, 34, look.glow, awake ? 0.7 : 0.35);
    poly(ctx, [
      [sx - s * 14, sy + 66],
      [bx, by - 8],
      [bx + 6, by + 8],
      [sx - s * 6, sy + 84],
    ]);
    ctx.fillStyle = hexA(look.eye, 0.92);
    ctx.fill();
    outline(ctx, "#ffffff", 2, 0.7);
  }
  // Torso.
  poly(ctx, [
    [cx - W * 0.34, y0 + H * 0.26],
    [cx + W * 0.34, y0 + H * 0.26],
    [cx + W * 0.26, y0 + H - 50],
    [cx - W * 0.26, y0 + H - 50],
  ]);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 4);
  // Shoulder pauldrons with spikes.
  for (const s of [-1, 1]) {
    poly(ctx, [
      [cx + s * W * 0.24, y0 + H * 0.24],
      [cx + s * W * 0.52, y0 + H * 0.16],
      [cx + s * W * 0.6, y0 + H * 0.36],
      [cx + s * W * 0.3, y0 + H * 0.42],
    ]);
    ctx.fillStyle = look.plate;
    ctx.fill();
    outline(ctx, look.hull, 3);
    poly(ctx, [
      [cx + s * W * 0.42, y0 + H * 0.18],
      [cx + s * W * 0.56, y0 + H * 0.02],
      [cx + s * W * 0.52, y0 + H * 0.24],
    ]);
    ctx.fillStyle = look.hull;
    ctx.fill();
    outline(ctx, look.plate, 2.5);
  }
  // Head with horned helmet and burning eyes.
  poly(ctx, [
    [cx - 26, y0 + H * 0.26],
    [cx - 22, y0 + 10],
    [cx - 44, y0 - 20],
    [cx - 8, y0 + 2],
    [cx + 8, y0 + 2],
    [cx + 44, y0 - 20],
    [cx + 22, y0 + 10],
    [cx + 26, y0 + H * 0.26],
  ]);
  ctx.fillStyle = look.hull;
  ctx.fill();
  outline(ctx, look.plate, 3.5);
  rr(ctx, cx - 22, y0 + 16, 44, 26, 8);
  ctx.fillStyle = "#1e1b4b";
  ctx.fill();
  outline(ctx, look.plate, 2.5);
  const eyeGlow = awake ? 1 : 0.5;
  for (const s of [-1, 1]) {
    glow(ctx, cx + s * 10, y0 + 29, 12, look.eye, 0.7 * eyeGlow);
    ellipse(ctx, cx + s * 10, y0 + 29, 7, 3.5);
    ctx.fillStyle = look.eye;
    ctx.fill();
  }
  // Chest reactor.
  const pulse = 0.8 + 0.2 * Math.sin(time * (awake ? 8 : 2.6));
  glow(ctx, cx, cy + 4, 44, look.glow, 0.7 * pulse);
  diamond(ctx, cx, cy + 4, 20, 26);
  ctx.fillStyle = "#1e1b4b";
  ctx.fill();
  outline(ctx, look.plate, 3);
  diamond(ctx, cx, cy + 4, 11 * pulse, 16 * pulse);
  ctx.fillStyle = look.eye;
  ctx.fill();
}

const PAINTERS: Record<BossKind, (p: BossPainter) => void> = {
  command: paintCommand,
  drill: paintDrill,
  guardian: paintGuardian,
  inferno: paintInferno,
  magma: paintMagma,
  reactor: paintReactor,
  hive: paintHive,
  crystal: paintCrystal,
  commander: paintCommander,
  armada: paintArmada,
  fortress: paintFortress,
  overlord: paintOverlord,
};

/** Draws the level boss in its arena, with its own look for each kind. */
export function drawBoss(ctx: CanvasRenderingContext2D, g: RunState, time: number, calm: boolean): void {
  const b = g.boss;
  if (!b) return;
  if (b.x < g.cameraX - 280 || b.x > g.cameraX + VIEW_W + 280) return;
  const look = BOSS_LOOK[b.kind];
  const restY = bossCenterY({ baseY: b.baseY, h: b.h, t: 0 });

  // Dead: one short burst of fire, then nothing.
  if (b.state === "dead") {
    if (b.t < 1.1) {
      const k = b.t / 1.1;
      const cx = b.x + Math.sin(b.t * 41) * 6;
      const cy = restY;
      ctx.save();
      ctx.globalAlpha = 1 - k;
      glow(ctx, cx, cy, 90 * (0.5 + k), look.glow, 0.7);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + b.t * 2;
        const rad = 20 + k * 90;
        circle(ctx, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.7, 16 * (1 - k) + 3);
        ctx.fillStyle = i % 2 === 0 ? "#fde047" : look.glow;
        ctx.fill();
      }
      ctx.strokeStyle = hexA("#ffffff", 0.8 * (1 - k));
      ctx.lineWidth = 4 * (1 - k) + 1;
      circle(ctx, cx, cy, 30 + k * 130);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  const box = bossBox(b);
  const cx = b.x;
  const cy = bossCenterY(b);
  const awake = b.state === "active";

  ctx.save();
  const painter: BossPainter = {
    ctx,
    x0: box.x,
    y0: box.y,
    W: box.w,
    H: box.h,
    cx,
    cy,
    look,
    time,
    bob: b.t,
    phase: b.phase,
    awake,
    calm,
  };
  glow(ctx, cx, cy, box.w * 0.66, look.glow, awake ? 0.3 : 0.15);
  PAINTERS[b.kind](painter);

  // Hit flash over the body box.
  if (b.hurt > 0) {
    ctx.globalAlpha = 0.28;
    rr(ctx, box.x, box.y, box.w, box.h, 22);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // One pip per phase, lit while that phase is still ahead.
  if (!calm) {
    const phases = BOSSES[b.kind].intervals.length;
    for (let i = 0; i < phases; i++) {
      circle(ctx, cx - (phases - 1) * 8 + i * 16, box.y - 16, 4.5);
      ctx.fillStyle = i >= b.phase ? look.eye : "rgba(15,23,42,0.75)";
      ctx.fill();
      outline(ctx, look.plate, 1.2);
    }
  }
  ctx.restore();
}
