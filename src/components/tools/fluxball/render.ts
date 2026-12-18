import {
  BALL_R,
  CORE_R,
  FLIPPER_DEFS,
  LANE_X,
  ORBIT_R,
  PLAY_H,
  PLAY_W,
  SPINNER_R,
  TARGET_R,
  VIEW_H,
  VIEW_W,
  hashText,
  type Point,
  type RunState,
  type Segment,
  type TableDef,
} from "@/lib/fluxball/engine";

export { VIEW_H, VIEW_W };

function hasActive(g: RunState, id: string): boolean {
  return g.effects.some((effect) => effect.id === id);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function glow(ctx: CanvasRenderingContext2D, color: string, blur: number): void {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}

function noGlow(ctx: CanvasRenderingContext2D): void {
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
}

type ThemeBackdrop = { stars: { x: number; y: number; r: number; a: number }[] };

const backdropCache = new Map<string, ThemeBackdrop>();

function backdropFor(table: TableDef): ThemeBackdrop {
  const cached = backdropCache.get(table.id);
  if (cached) return cached;
  let seed = hashText(`fluxball-bg:${table.id}`) || 7;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const stars: ThemeBackdrop["stars"] = [];
  for (let i = 0; i < 46; i++) {
    stars.push({
      x: 20 + rand() * (PLAY_W - 40),
      y: 36 + rand() * (PLAY_H - 80),
      r: 0.6 + rand() * 1.5,
      a: 0.12 + rand() * 0.3,
    });
  }
  const data = { stars };
  backdropCache.set(table.id, data);
  return data;
}

function drawBackground(ctx: CanvasRenderingContext2D, g: RunState, time: number, reduceMotion: boolean): void {
  const p = g.table.palette;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, p.top);
  grad.addColorStop(0.55, p.bottom);
  grad.addColorStop(1, "#03050c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Soft table glow behind the bumpers and top lanes.
  const halo = ctx.createRadialGradient(185, 210, 10, 185, 230, 320);
  halo.addColorStop(0, hexToRgba(p.glow, 0.22));
  halo.addColorStop(0.55, hexToRgba(p.glow, 0.06));
  halo.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Theme arcs in the corners (decorative, low contrast).
  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.strokeStyle = p.glow;
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(14, 620, 110 + i * 34, -Math.PI * 0.46, -Math.PI * 0.04);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(390, 620, 110 + i * 34, Math.PI * 1.04, Math.PI * 1.46);
    ctx.stroke();
  }
  ctx.restore();

  // Stars / dust specks.
  for (const star of backdropFor(g.table).stars) {
    ctx.fillStyle = `rgba(255,255,255,${star.a})`;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Moving scan glow when motion is allowed.
  if (!reduceMotion) {
    const sweep = ((time * 0.05) % 1) * (VIEW_H + 160) - 80;
    const sweepGrad = ctx.createLinearGradient(0, sweep - 60, 0, sweep + 60);
    sweepGrad.addColorStop(0, "rgba(255,255,255,0)");
    sweepGrad.addColorStop(0.5, hexToRgba(p.glow, 0.05));
    sweepGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sweepGrad;
    ctx.fillRect(16, sweep - 60, PLAY_W - 32, 120);
  }

  // Drain pit at the bottom.
  const drain = ctx.createLinearGradient(0, 600, 0, PLAY_H);
  drain.addColorStop(0, "rgba(0,0,0,0)");
  drain.addColorStop(1, "rgba(0,0,0,0.72)");
  ctx.fillStyle = drain;
  ctx.fillRect(14, 600, PLAY_W - 28, 100);

  // Launch lane tint.
  const lane = ctx.createLinearGradient(356, 0, 392, 0);
  lane.addColorStop(0, hexToRgba(p.accent, 0.16));
  lane.addColorStop(1, hexToRgba(p.accent, 0.04));
  ctx.fillStyle = lane;
  ctx.fillRect(356, 128, 34, 544);

  // Table name watermark at the base of the playfield.
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.font = "700 9px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = p.wall;
  ctx.fillText("FLUXBALL 2030", 185, 696);
  ctx.restore();
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

function drawSegments(ctx: CanvasRenderingContext2D, segments: Segment[], color: string, glowColor: string, width: number): void {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (const s of segments) {
    ctx.moveTo(s.ax, s.ay);
    ctx.lineTo(s.bx, s.by);
  }
  ctx.strokeStyle = hexToRgba(glowColor, 0.35);
  ctx.lineWidth = width + 7;
  glow(ctx, glowColor, 14);
  ctx.stroke();
  noGlow(ctx);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.62)";
  ctx.lineWidth = Math.max(1.1, width * 0.32);
  ctx.stroke();
  ctx.restore();
}

function drawSlingshot(
  ctx: CanvasRenderingContext2D,
  points: [Point, Point, Point],
  palette: TableDef["palette"],
  flash: boolean
): void {
  const [a, b, c] = points;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.closePath();
  const fill = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  fill.addColorStop(0, hexToRgba(palette.accent, flash ? 0.4 : 0.18));
  fill.addColorStop(1, hexToRgba(palette.accent, flash ? 0.6 : 0.05));
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = flash ? 3.2 : 2.2;
  glow(ctx, palette.accent, flash ? 20 : 10);
  ctx.stroke();
  noGlow(ctx);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawOrbitMarker(
  ctx: CanvasRenderingContext2D,
  center: Point,
  color: string,
  label: string,
  cooling: boolean,
  time: number,
  reduceMotion: boolean
): void {
  ctx.save();
  ctx.translate(center.x, center.y);
  const pulse = reduceMotion ? 0.6 : 0.55 + 0.35 * Math.sin(time * 3.4 + center.x);
  ctx.globalAlpha = cooling ? 0.28 : 0.95;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  glow(ctx, color, 10);
  ctx.beginPath();
  ctx.arc(0, 0, 14, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  noGlow(ctx);
  ctx.strokeStyle = hexToRgba(color, 0.35 + pulse * 0.3);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 19, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  // Arrow chevron.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(6, 3);
  ctx.lineTo(0, 0.5);
  ctx.lineTo(-6, 3);
  ctx.closePath();
  ctx.fill();
  ctx.font = "700 8px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = hexToRgba("#ffffff", 0.78);
  ctx.fillText(label, 0, 30);
  ctx.restore();
}

function drawTargets(ctx: CanvasRenderingContext2D, g: RunState, time: number, reduceMotion: boolean): void {
  const palette = g.table.palette;
  const clearing = g.bankReset > 0;
  for (const target of g.targets) {
    ctx.save();
    ctx.translate(target.x, target.y);
    const w = 26;
    const h = 13;
    if (!target.down) {
      const pulse = reduceMotion || clearing ? 0 : 0.5 + 0.5 * Math.sin(time * 4 + target.x);
      glow(ctx, palette.target, 8 + pulse * 6);
      roundRect(ctx, -w / 2, -h / 2, w, h, 5);
      const fill = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      fill.addColorStop(0, "#ffffff");
      fill.addColorStop(0.28, palette.target);
      fill.addColorStop(1, hexToRgba(palette.target, 0.7));
      ctx.fillStyle = fill;
      ctx.fill();
      noGlow(ctx);
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = 1;
      roundRect(ctx, -w / 2 + 1, -h / 2 + 1, w - 2, h - 2, 4);
      ctx.stroke();
    } else {
      roundRect(ctx, -w / 2, -h / 2, w, h, 5);
      ctx.fillStyle = "rgba(255,255,255,0.05)";
      ctx.fill();
      ctx.strokeStyle = hexToRgba(palette.target, clearing ? 0.9 : 0.35);
      ctx.lineWidth = 1.2;
      ctx.setLineDash(clearing ? [] : [3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
}

function drawSpinner(ctx: CanvasRenderingContext2D, g: RunState, reduceMotion: boolean): void {
  const s = g.spinner;
  const palette = g.table.palette;
  const active = s.timer > 0;
  ctx.save();
  ctx.translate(s.x, s.y);
  // Side posts.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * (SPINNER_R + 6), 0, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(palette.orb, 0.85);
    glow(ctx, palette.orb, 8);
    ctx.fill();
    noGlow(ctx);
  }
  ctx.rotate(reduceMotion ? 0.4 : s.angle);
  ctx.strokeStyle = active ? "#ffffff" : hexToRgba(palette.orb, s.cooldown > 0 ? 0.4 : 0.85);
  ctx.lineWidth = active ? 3 : 2;
  glow(ctx, palette.orb, active ? 16 : 8);
  ctx.beginPath();
  ctx.moveTo(-SPINNER_R + 3, 0);
  ctx.lineTo(SPINNER_R - 3, 0);
  ctx.moveTo(0, -SPINNER_R * 0.52);
  ctx.lineTo(0, SPINNER_R * 0.52);
  ctx.stroke();
  noGlow(ctx);
  ctx.rotate(-(reduceMotion ? 0.4 : s.angle));
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fillStyle = palette.orb;
  ctx.fill();
  ctx.font = "700 8px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fillText("SPINNER", 0, SPINNER_R + 15);
  ctx.restore();
}

function drawCore(ctx: CanvasRenderingContext2D, g: RunState, time: number, reduceMotion: boolean): void {
  const core = g.table.core;
  const palette = g.table.palette;
  const boss = g.boss.active;
  const mastered = g.mastered;
  const cooldown = boss ? 0 : g.jackpotCooldown;
  const ready = cooldown <= 0;
  let color = boss ? "#ff5470" : mastered ? "#fde047" : palette.core;
  ctx.save();
  ctx.translate(core.x, core.y);
  const pulse = reduceMotion ? 0.5 : 0.5 + 0.5 * Math.sin(time * (boss ? 7 : 3.6));

  if (boss || mastered) {
    ctx.beginPath();
    ctx.arc(0, 0, CORE_R + 6 + pulse * 5, 0, Math.PI * 2);
    ctx.strokeStyle = hexToRgba(color, ready ? 0.45 + pulse * 0.3 : 0.16);
    ctx.lineWidth = 2;
    glow(ctx, color, 14);
    ctx.stroke();
    noGlow(ctx);
  }

  // Rotating diamond body.
  ctx.save();
  ctx.rotate(Math.PI / 4);
  const size = CORE_R * 0.92;
  roundRect(ctx, -size, -size, size * 2, size * 2, 4);
  const fill = ctx.createLinearGradient(-size, -size, size, size);
  fill.addColorStop(0, "#ffffff");
  fill.addColorStop(0.35, color);
  fill.addColorStop(1, hexToRgba(color, 0.55));
  ctx.fillStyle = fill;
  ctx.globalAlpha = ready ? 1 : 0.5;
  glow(ctx, color, ready ? 16 : 5);
  ctx.fill();
  noGlow(ctx);
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  ctx.globalAlpha = 1;
  ctx.font = "800 9px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#0b1020";
  ctx.fillText(boss ? "!" : mastered ? "S" : "J", 0, 3.2);

  // Boss health bar above the core.
  if (boss) {
    const w = 56;
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    roundRect(ctx, -w / 2, -CORE_R - 22, w, 6, 3);
    ctx.fill();
    const frac = g.boss.maxHp > 0 ? g.boss.hp / g.boss.maxHp : 0;
    ctx.fillStyle = "#ff5470";
    roundRect(ctx, -w / 2, -CORE_R - 22, Math.max(2, w * frac), 6, 3);
    ctx.fill();
  }
  ctx.restore();
}

function drawBumpers(ctx: CanvasRenderingContext2D, g: RunState): void {
  const palette = g.table.palette;
  for (const bumper of g.bumpers) {
    ctx.save();
    ctx.translate(bumper.x, bumper.y);
    const active = bumper.cooldown > 0;
    const r = bumper.r;

    // Outer pulse.
    if (bumper.pulse > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, r + (1 - bumper.pulse) * 16, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(palette.bumper, bumper.pulse * 0.75);
      ctx.lineWidth = 2.5;
      glow(ctx, palette.bumper, 14);
      ctx.stroke();
      noGlow(ctx);
    }

    const fill = ctx.createRadialGradient(-4, -5, 2, 0, 0, r);
    fill.addColorStop(0, active ? "#ffffff" : hexToRgba(palette.bumper, 0.95));
    fill.addColorStop(0.45, active ? palette.bumper : hexToRgba(palette.bumper, 0.55));
    fill.addColorStop(1, hexToRgba("#04060f", 0.92));
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    glow(ctx, palette.bumper, active ? 22 : 12);
    ctx.fill();
    noGlow(ctx);

    ctx.strokeStyle = active ? "#ffffff" : palette.bumper;
    ctx.lineWidth = active ? 3 : 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.72)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();
  }
}

function drawFlippers(ctx: CanvasRenderingContext2D, g: RunState): void {
  const palette = g.table.palette;
  const tilted = g.tiltLock > 0;
  for (let i = 0; i < 2; i++) {
    const def = FLIPPER_DEFS[i];
    const flipper = g.flippers[i];
    const tipX = def.pivot.x + Math.cos(flipper.angle) * def.length;
    const tipY = def.pivot.y + Math.sin(flipper.angle) * def.length;
    const color = tilted ? "#7c8598" : palette.flipper;
    ctx.save();
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(def.pivot.x, def.pivot.y);
    ctx.lineTo(tipX, tipY);
    ctx.strokeStyle = hexToRgba(color, 0.35);
    ctx.lineWidth = def.radius * 2 + 8;
    glow(ctx, color, 14);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = def.radius * 2;
    ctx.stroke();
    noGlow(ctx);
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(def.pivot.x, def.pivot.y, def.radius + 1.5, 0, Math.PI * 2);
    ctx.fillStyle = "#0b1020";
    ctx.fill();
    ctx.strokeStyle = palette.wall;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

function drawPlunger(ctx: CanvasRenderingContext2D, g: RunState): void {
  const palette = g.table.palette;
  const ball = g.balls.find((b) => b.awaiting);
  ctx.save();
  // Floor bar at the lane base.
  ctx.strokeStyle = hexToRgba(palette.wall, 0.85);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(356, 672);
  ctx.lineTo(390, 672);
  ctx.stroke();
  if (ball) {
    // Charge track to the right of the lane.
    ctx.translate(LANE_X, 674);
    const charge = g.plungerCharge;
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    roundRect(ctx, -11, 0, 22, 5, 2.5);
    ctx.fill();
    if (charge > 0) {
      ctx.fillStyle = palette.accent;
      glow(ctx, palette.accent, 8);
      roundRect(ctx, -11, 0, Math.max(2, 22 * charge), 5, 2.5);
      ctx.fill();
      noGlow(ctx);
    }
    // Plunger head.
    const drop = 8 + charge * 14;
    ctx.fillStyle = hexToRgba(palette.accent, 0.85);
    roundRect(ctx, -9, drop, 18, 6, 2.5);
    ctx.fill();
    // Spring coil.
    ctx.strokeStyle = hexToRgba(palette.accent, 0.45);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-6, 2);
    for (let i = 1; i <= 4; i++) {
      ctx.lineTo(i % 2 === 0 ? -6 : 6, 2 + i * ((drop - 4) / 4) * 0.4);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawBalls(ctx: CanvasRenderingContext2D, g: RunState, reduceMotion: boolean): void {
  const palette = g.table.palette;
  for (const ball of g.balls) {
    if (!reduceMotion) {
      for (let i = 0; i < ball.trail.length; i++) {
        const p = ball.trail[i];
        const frac = (i + 1) / ball.trail.length;
        ctx.beginPath();
        ctx.arc(p.x, p.y, BALL_R * (0.35 + frac * 0.5), 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(palette.glow, frac * 0.24);
        ctx.fill();
      }
    }
    ctx.save();
    // Outer glow ring so the ball is easy to see on busy tables.
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R + 3.5, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(palette.glow, 0.22);
    ctx.fill();

    const grad = ctx.createRadialGradient(ball.x - 3, ball.y - 3.5, 1, ball.x, ball.y, BALL_R);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.5, "#e8f3ff");
    grad.addColorStop(0.82, "#9fb4cc");
    grad.addColorStop(1, "#4a5d75");
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    glow(ctx, palette.glow, 14);
    ctx.fill();
    noGlow(ctx);
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(ball.x - 2.8, ball.y - 3.2, 2.1, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.fill();
    ctx.restore();
  }
}

function drawFx(ctx: CanvasRenderingContext2D, g: RunState): void {
  for (const fx of g.fx) {
    const t = Math.max(0, fx.life / fx.max);
    if (fx.kind === "text" && fx.text) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 1.6);
      ctx.font = `800 ${fx.size}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(3,6,16,0.86)";
      ctx.strokeText(fx.text, fx.x, fx.y);
      ctx.fillStyle = fx.color;
      ctx.fillText(fx.text, fx.x, fx.y);
      ctx.restore();
    } else if (fx.kind === "ring") {
      ctx.save();
      ctx.globalAlpha = t * 0.8;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.size * (1.15 - t * 0.85), 0, Math.PI * 2);
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 2.2;
      glow(ctx, fx.color, 10);
      ctx.stroke();
      noGlow(ctx);
      ctx.restore();
    } else if (fx.kind === "spark") {
      ctx.save();
      ctx.globalAlpha = t;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.size * (0.4 + t * 0.6), 0, Math.PI * 2);
      ctx.fillStyle = fx.color;
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawTilt(ctx: CanvasRenderingContext2D, g: RunState): void {
  if (g.tilt <= 0) return;
  const pct = Math.min(1, g.tilt / 100);
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  roundRect(ctx, 20, 668, 86, 6, 3);
  ctx.fill();
  ctx.fillStyle = pct >= 0.66 ? "#ff5470" : "#fbbf24";
  roundRect(ctx, 20, 668, Math.max(2, 86 * pct), 6, 3);
  ctx.fill();
  ctx.font = "700 8px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = pct >= 0.66 ? "#ff8fa3" : "rgba(255,255,255,0.6)";
  ctx.fillText(g.tiltLock > 0 ? "TILT LOCK" : "TILT", 110, 674.5);
  ctx.restore();
}

export type RenderOptions = {
  reduceMotion?: boolean;
  time?: number;
  colorBlind?: boolean;
};

/** Okabe-Ito safe colours for the parts that must be told apart. */
function colorBlindPalette(p: TableDef["palette"]): TableDef["palette"] {
  return {
    ...p,
    wall: "#e6f1ff",
    glow: "#cbd5e1",
    accent: "#009e73",
    bumper: "#56b4e9",
    flipper: "#cc79a7",
    target: "#e69f00",
    orb: "#f0e442",
    core: "#f0e442",
  };
}

/** Pulsing rings show which parts complete the active mission. */
function drawMissionHints(ctx: CanvasRenderingContext2D, g: RunState, time: number, reduceMotion: boolean): void {
  const palette = g.table.palette;
  const active = g.missions.find((m) => !m.done);
  if (!active && !g.boss.active) return;
  const pulse = reduceMotion ? 0.4 : 0.3 + 0.22 * Math.sin(time * 4);
  const ring = (x: number, y: number, r: number, color: string): void => {
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };
  if (g.boss.active) {
    ring(g.table.core.x, g.table.core.y, CORE_R + 10, "#ff8fa3");
    return;
  }
  if (!active) return;
  if (active.kind === "targets") {
    for (const t of g.targets) if (!t.down) ring(t.x, t.y, TARGET_R + 8, palette.target);
  } else if (active.kind === "bumpers") {
    for (const b of g.bumpers) ring(b.x, b.y, b.r + 8, palette.bumper);
  } else if (active.kind === "orbit") {
    for (const o of g.table.orbits) ring(o.x, o.y, ORBIT_R - 1, palette.orb);
  } else if (active.kind === "spinner") {
    ring(g.spinner.x, g.spinner.y, SPINNER_R + 8, palette.orb);
  } else if (active.kind === "jackpot") {
    ring(g.table.core.x, g.table.core.y, CORE_R + 10, palette.core);
  }
}

/** One visible special part per fixed table. */
function drawTableSpecials(ctx: CanvasRenderingContext2D, g: RunState, time: number, reduceMotion: boolean): void {
  const special = g.table.special;
  if (!special) return;
  const p = g.table.palette;
  const pulse = reduceMotion ? 0.75 : 0.62 + 0.3 * Math.sin(time * 3.4);
  const label = (text: string, x: number, y: number, color: string): void => {
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.font = "800 8px ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "rgba(3,6,16,0.8)";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  };
  if (special === "kickback") {
    ctx.save();
    ctx.globalAlpha = g.kickbackReady ? pulse : 0.2;
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(38, 628);
    ctx.lineTo(102, 620);
    ctx.stroke();
    ctx.restore();
    label("KICKBACK", 70, 644, p.accent);
  } else if (special === "double-ramp") {
    label("2× RAMP", g.table.orbits[1].x, g.table.orbits[1].y - 28, p.orb);
  } else if (special === "hot-bumpers") {
    label("HOT ×1.5", 185, 130, p.bumper);
  } else if (special === "shore-save") {
    ctx.save();
    ctx.globalAlpha = g.saveTimer > 0 ? 0.9 : 0.35;
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(185, 690, 54, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.restore();
    label("SHORE SAVE", 185, 672, p.accent);
  } else if (special === "high-jackpot") {
    label("32.5K", g.table.core.x, g.table.core.y + 30, p.core);
  } else if (special === "flux-boost") {
    label("FLUX +25%", g.spinner.x, g.spinner.y + 30, p.orb);
  }
}

export function drawGame(ctx: CanvasRenderingContext2D, g: RunState, options: RenderOptions = {}): void {
  const reduceMotion = options.reduceMotion ?? false;
  const time = options.time ?? 0;
  const view = options.colorBlind
    ? { ...g, table: { ...g.table, palette: colorBlindPalette(g.table.palette) } }
    : g;
  const palette = view.table.palette;

  ctx.save();
  drawBackground(ctx, view, time, reduceMotion);

  // Static walls.
  const walls = g.geometry.segments.filter((s) => s.kind === "wall");
  drawSegments(ctx, walls, palette.wall, palette.glow, 4.2);

  // One-way gate at the top of the launch lane.
  ctx.save();
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = hexToRgba(palette.accent, 0.7);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const gate of g.geometry.gates) {
    ctx.moveTo(gate.ax, gate.ay);
    ctx.lineTo(gate.bx, gate.by);
  }
  ctx.stroke();
  ctx.restore();

  // Slingshots.
  const leftFlash = g.slingCooldown[0] > 0.1;
  const rightFlash = g.slingCooldown[1] > 0.1;
  drawSlingshot(ctx, [{ x: 34, y: 512 }, { x: 90, y: 562 }, { x: 34, y: 584 }], palette, leftFlash);
  drawSlingshot(ctx, [{ x: 336, y: 512 }, { x: 280, y: 562 }, { x: 336, y: 584 }], palette, rightFlash);

  // Top markers and features.
  drawOrbitMarker(ctx, view.table.orbits[0], palette.orb, "LOOP", view.orbitCooldown[0] > 0, time, reduceMotion);
  drawOrbitMarker(ctx, view.table.orbits[1], palette.orb, "RAMP", view.orbitCooldown[1] > 0, time, reduceMotion);

  drawTableSpecials(ctx, view, time, reduceMotion);
  drawMissionHints(ctx, view, time, reduceMotion);
  drawTargets(ctx, view, time, reduceMotion);
  drawSpinner(ctx, view, reduceMotion);
  drawCore(ctx, view, time, reduceMotion);
  drawBumpers(ctx, view);
  drawPlunger(ctx, view);
  drawFlippers(ctx, view);
  drawBalls(ctx, view, reduceMotion);
  drawFx(ctx, view);
  drawTilt(ctx, view);

  // Border frame around the whole view.
  ctx.strokeStyle = hexToRgba(palette.wall, 0.38);
  ctx.lineWidth = 1;
  roundRect(ctx, 0.5, 0.5, VIEW_W - 1, VIEW_H - 1, 10);
  ctx.stroke();

  // Active power tint (visual feedback for modes).
  if (hasActive(view, "chaos")) {
    ctx.fillStyle = "rgba(249,115,22,0.05)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  } else if (hasActive(view, "slowtime")) {
    ctx.fillStyle = "rgba(96,165,250,0.06)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  ctx.restore();
}
