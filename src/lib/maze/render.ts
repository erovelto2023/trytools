import type { HexMaze, Maze, RoundMaze, ShapeMaze, SquareMaze } from "./generate";

/**
 * Draw one printable maze page on a canvas. The same drawing feeds the screen
 * preview, the PNG file and the PDF, so all three always match.
 * Every length below is in inches: the canvas is scaled to the output DPI.
 */

export const MAZE_PAPERS = {
  letter: { value: "letter", label: "Letter", detail: '8.5" x 11"', width: 8.5, height: 11 },
  a4: {
    value: "a4",
    label: "A4",
    detail: "210 x 297 mm",
    width: 210 / 25.4,
    height: 297 / 25.4,
  },
  square: {
    value: "square",
    label: "Square",
    detail: '8.5" x 8.5"',
    width: 8.5,
    height: 8.5,
  },
  "8x10": { value: "8x10", label: "8 x 10", detail: '8" x 10"', width: 8, height: 10 },
  "6x9": { value: "6x9", label: "6 x 9", detail: '6" x 9"', width: 6, height: 9 },
} as const;

export type MazePaper = keyof typeof MAZE_PAPERS;

/** Layer 1: the shape of the grid. */
export type MazeFill = "square" | "diamond";

/** Layer 2: what the walls look like they are made of. */
export type MazeTexture =
  | "solid"
  | "brick"
  | "stone"
  | "wood"
  | "hedge"
  | "fur"
  | "scales"
  | "candy"
  | "metal"
  | "water"
  | "ice"
  | "sand"
  | "chocolate"
  | "cookie"
  | "honeycomb";

/** Layer 3: how the walls are drawn. */
export type MazeRender =
  | "flat"
  | "bold"
  | "hand"
  | "dashed"
  | "ghost"
  | "hollow"
  | "comic"
  | "extruded"
  | "pixel"
  | "neon"
  | "watercolor"
  | "metallic"
  | "blueprint"
  | "chalk";

export const MAZE_TEXTURE_LABELS: Record<MazeTexture, string> = {
  solid: "Solid",
  brick: "Brick",
  stone: "Stone",
  wood: "Wood",
  hedge: "Hedge",
  fur: "Fur",
  scales: "Fish scales",
  candy: "Candy stripe",
  metal: "Metal",
  water: "Water",
  ice: "Ice",
  sand: "Sand",
  chocolate: "Chocolate",
  cookie: "Cookie",
  honeycomb: "Honeycomb",
};

export const MAZE_RENDER_LABELS: Record<MazeRender, string> = {
  flat: "Solid line",
  bold: "Bold",
  hand: "Hand drawn",
  dashed: "Dashed",
  ghost: "Ghost",
  hollow: "Hollow",
  comic: "Comic",
  extruded: "3D raised",
  pixel: "Pixel",
  neon: "Neon glow",
  watercolor: "Watercolour",
  metallic: "Gold foil",
  blueprint: "Blueprint",
  chalk: "Chalkboard",
};

export const MAZE_TEXTURE_VALUES = Object.keys(MAZE_TEXTURE_LABELS) as MazeTexture[];
export const MAZE_RENDER_VALUES = Object.keys(MAZE_RENDER_LABELS) as MazeRender[];

/** The wall ink used when a picture sits behind the maze. */
export type MazeWallTone = "ink" | "white" | "cream";

export type MazeArt = {
  image: CanvasImageSource;
  /** 0.3 to 1. */
  opacity: number;
  tone?: MazeWallTone;
  /**
   * The square of the picture that holds the subject, as 0 to 1 fractions. The
   * page puts this square under the maze, so the walls follow the subject.
   */
  crop?: { x: number; y: number; w: number; h: number };
};

export type MazePageSettings = {
  paper: MazePaper;
  title: string;
  subtitle: string;
  instructions: string;
  showMarkers: boolean;
  /** The grid of a square maze. */
  fill?: MazeFill;
  /** The material of the walls. */
  texture?: MazeTexture;
  /** How the walls are drawn. */
  render?: MazeRender;
  /** Any wall colour, as a CSS colour. It wins over the picture wall tone. */
  wallColor?: string;
  /** Wall width, 0.5 to 2.5. Default 1. */
  wallScale?: number;
  /** Outer border width, 0.5 to 2. Default 1. */
  borderScale?: number;
  /** A picture behind the maze, for a photo maze. */
  art?: MazeArt;
};

const WALL_TONES: Record<MazeWallTone, string> = {
  ink: "#111827",
  white: "#ffffff",
  cream: "#fff4d6",
};

export type MazeDrawOptions = {
  /** Draw the route from start to finish. */
  solution: boolean;
  /** Print the small "Answer key" note in the corner. */
  answerLabel?: boolean;
};

const SANS = 'Arial, Helvetica, "Helvetica Neue", sans-serif';
const INK = "#111827";
const MUTED = "#6b7280";
const ROUTE = "#2563eb";
const START = "#15803d";
const FINISH = "#b91c1c";

function setFont(
  context: CanvasRenderingContext2D,
  points: number,
  weight: "400" | "700" = "400",
  style: "normal" | "italic" = "normal"
) {
  context.font = `${style} ${weight} ${points / 72}px ${SANS}`;
}

function drawText(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  align: CanvasTextAlign = "center"
) {
  context.textAlign = align;
  context.textBaseline = "alphabetic";
  context.fillText(text, x, y);
}

/** Fit a heading on one line by making it smaller. */
function fittedSize(context: CanvasRenderingContext2D, text: string, maxWidth: number): number {
  let size = 26;
  while (size > 14) {
    setFont(context, size, "700");
    if (context.measureText(text).width <= maxWidth) return size;
    size -= 1;
  }
  return size;
}

function wrapInches(
  context: CanvasRenderingContext2D,
  text: string,
  points: number,
  maxWidth: number,
  maxLines: number
): string[] {
  setFont(context, points);
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (!line || context.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines.slice(0, maxLines);
}

function marker(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  label: string,
  color: string
) {
  context.save();
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = "#ffffff";
  context.fill();
  context.lineWidth = radius * 0.22;
  context.strokeStyle = color;
  context.stroke();
  context.fillStyle = color;
  setFont(context, (radius * 72) / 1.05, "700");
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(label, x, y + radius * 0.04);
  context.restore();
}

type WallSegment = { x1: number; y1: number; x2: number; y2: number; edge: boolean };

/** The page colours for the two dark styles. */
function pageTone(render?: MazeRender) {
  if (render === "blueprint") {
    return { bg: "#0b2a4a", ink: "#eef3fb", muted: "#b9c9dd", walls: "#ffffff" };
  }
  if (render === "chalk") {
    return { bg: "#17352a", ink: "#f1f6f2", muted: "#cfe0d4", walls: "#ffffff" };
  }
  return { bg: "#ffffff", ink: INK, muted: MUTED, walls: undefined as string | undefined };
}

/** A stable number from 0 to 1, so a texture never moves between draws. */
function grain(index: number, axis: number): number {
  const value = Math.sin(index * 12.9898 + axis * 78.233) * 43758.5453;
  return Math.abs(value - Math.floor(value));
}

/** Layer 2: the material, painted only on the walls. */
function paintTexture(
  context: CanvasRenderingContext2D,
  texture: MazeTexture,
  box: { left: number; top: number; side: number },
  segments: WallSegment[],
  widthOf: (segment: WallSegment) => number,
  cell: number
) {
  const { left, top, side } = box;
  if (texture === "solid") return;
  context.save();
  context.globalCompositeOperation = "source-atop";

  switch (texture) {
    case "brick":
      context.strokeStyle = "rgba(255,255,255,0.9)";
      for (const segment of segments) {
        const width = widthOf(segment);
        context.lineWidth = Math.max(0.007, width * 0.24);
        const dx = segment.x2 - segment.x1;
        const dy = segment.y2 - segment.y1;
        const length = Math.hypot(dx, dy) || 1;
        const nx = -dy / length;
        const ny = dx / length;
        const step = Math.max(cell * 0.7, 0.3);
        for (let along = step; along < length; along += step) {
          const t = along / length;
          const px = segment.x1 + dx * t;
          const py = segment.y1 + dy * t;
          context.beginPath();
          context.moveTo(px - nx * width * 0.62, py - ny * width * 0.62);
          context.lineTo(px + nx * width * 0.62, py + ny * width * 0.62);
          context.stroke();
        }
      }
      break;
    case "stone":
      for (let index = 0; index < 220; index += 1) {
        context.fillStyle = index % 3 === 0 ? "rgba(0,0,0,0.25)" : "rgba(255,255,255,0.4)";
        context.beginPath();
        context.arc(
          left + grain(index, 1) * side,
          top + grain(index, 2) * side,
          0.014 + grain(index, 3) * 0.026,
          0,
          Math.PI * 2
        );
        context.fill();
      }
      break;
    case "wood":
      for (let index = 0; index < 9; index += 1) {
        const y = top + ((index + 0.5) / 9) * side;
        context.strokeStyle = index % 2 === 0 ? "rgba(90,55,25,0.35)" : "rgba(255,235,205,0.35)";
        context.lineWidth = 0.015;
        context.beginPath();
        for (let step = 0; step <= 20; step += 1) {
          const x = left + (step / 20) * side;
          const wave = Math.sin(step * 0.9 + index) * side * 0.012;
          if (step === 0) context.moveTo(x, y + wave);
          else context.lineTo(x, y + wave);
        }
        context.stroke();
      }
      break;
    case "hedge":
      context.fillStyle = "rgba(47,125,58,0.55)";
      context.fillRect(left, top, side, side);
      for (let index = 0; index < 260; index += 1) {
        context.fillStyle = index % 2 === 0 ? "rgba(120,180,90,0.5)" : "rgba(24,80,40,0.45)";
        context.beginPath();
        context.arc(
          left + grain(index, 4) * side,
          top + grain(index, 5) * side,
          0.01 + grain(index, 6) * 0.022,
          0,
          Math.PI * 2
        );
        context.fill();
      }
      break;
    case "fur":
      context.strokeStyle = "rgba(255,255,255,0.4)";
      context.lineWidth = 0.01;
      for (let index = 0; index < 420; index += 1) {
        const x = left + grain(index, 7) * side;
        const y = top + grain(index, 8) * side;
        const length = 0.035 + grain(index, 9) * 0.05;
        const angle = -Math.PI / 2 + (grain(index, 10) - 0.5) * 1.4;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
        context.stroke();
      }
      break;
    case "scales": {
      context.strokeStyle = "rgba(255,255,255,0.42)";
      context.lineWidth = 0.008;
      const step = 0.11;
      let row = 0;
      for (let y = top + step; y < top + side; y += step) {
        const offset = row % 2 === 0 ? 0 : step / 2;
        for (let x = left + offset; x < left + side; x += step) {
          context.beginPath();
          context.arc(x, y, step * 0.52, Math.PI * 1.05, Math.PI * 1.95);
          context.stroke();
        }
        row += 1;
      }
      break;
    }
    case "candy":
      context.strokeStyle = "rgba(220,38,38,0.55)";
      context.lineWidth = 0.07;
      context.beginPath();
      for (let along = -side; along < side; along += 0.2) {
        context.moveTo(left + along, top);
        context.lineTo(left + along + side, top + side);
      }
      context.stroke();
      break;
    case "metal": {
      const shine = context.createLinearGradient(left, top, left, top + side);
      shine.addColorStop(0, "rgba(255,255,255,0.75)");
      shine.addColorStop(0.35, "rgba(180,190,200,0.35)");
      shine.addColorStop(0.55, "rgba(255,255,255,0.55)");
      shine.addColorStop(1, "rgba(60,70,80,0.35)");
      context.fillStyle = shine;
      context.fillRect(left, top, side, side);
      break;
    }
    case "water":
      for (let index = 0; index < 8; index += 1) {
        const y = top + ((index + 0.5) / 8) * side;
        context.strokeStyle = index % 2 === 0 ? "rgba(147,197,253,0.6)" : "rgba(30,64,175,0.35)";
        context.lineWidth = 0.012;
        context.beginPath();
        for (let step = 0; step <= 24; step += 1) {
          const x = left + (step / 24) * side;
          const wave = Math.sin(step * 0.7 + index * 0.8) * 0.03;
          if (step === 0) context.moveTo(x, y + wave);
          else context.lineTo(x, y + wave);
        }
        context.stroke();
      }
      break;
    case "ice":
      context.strokeStyle = "rgba(255,255,255,0.45)";
      context.lineWidth = 0.01;
      for (let index = 0; index < 90; index += 1) {
        const x = left + grain(index, 11) * side;
        const y = top + grain(index, 12) * side;
        const length = 0.05 + grain(index, 13) * 0.09;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + length, y + length * 0.6);
        context.stroke();
      }
      break;
    case "sand":
      for (let index = 0; index < 900; index += 1) {
        context.fillStyle = index % 4 === 0 ? "rgba(255,255,255,0.4)" : "rgba(120,80,20,0.3)";
        context.fillRect(left + grain(index, 14) * side, top + grain(index, 15) * side, 0.008, 0.008);
      }
      break;
    case "chocolate":
      context.fillStyle = "rgba(92,51,23,0.45)";
      context.fillRect(left, top, side, side);
      context.strokeStyle = "rgba(255,220,180,0.35)";
      context.lineWidth = 0.014;
      for (let index = 0; index < 10; index += 1) {
        const y = top + ((index + 0.5) / 10) * side;
        context.beginPath();
        context.moveTo(left, y);
        context.lineTo(left + side, y);
        context.stroke();
      }
      break;
    case "cookie":
      context.fillStyle = "rgba(196,140,72,0.45)";
      context.fillRect(left, top, side, side);
      for (let index = 0; index < 120; index += 1) {
        context.fillStyle = "rgba(60,32,12,0.6)";
        context.beginPath();
        context.arc(left + grain(index, 16) * side, top + grain(index, 17) * side, 0.012, 0, Math.PI * 2);
        context.fill();
      }
      break;
    case "honeycomb": {
      context.strokeStyle = "rgba(255,190,20,0.6)";
      context.lineWidth = 0.012;
      const step = 0.16;
      for (let y = top; y < top + side; y += step) {
        for (let x = left; x < left + side; x += step) {
          const cx = x + step / 2;
          const cy = y + step / 2;
          context.beginPath();
          for (let corner = 0; corner < 6; corner += 1) {
            const angle = (Math.PI / 3) * corner;
            const px = cx + Math.cos(angle) * step * 0.5;
            const py = cy + Math.sin(angle) * step * 0.5;
            if (corner === 0) context.moveTo(px, py);
            else context.lineTo(px, py);
          }
          context.closePath();
          context.stroke();
        }
      }
      break;
    }
    default:
      break;
  }
  context.restore();
}

/** Layers 2 and 3: paint the walls with the chosen material and look. */
function paintWalls(
  context: CanvasRenderingContext2D,
  segments: WallSegment[],
  box: { left: number; top: number; side: number },
  style: {
    color: string;
    wallWidth: number;
    borderWidth: number;
    texture: MazeTexture;
    render: MazeRender;
    cell: number;
    dpi: number;
    paperBg: string;
  }
) {
  const { left, top, side } = box;
  const pad = Math.max(0.15, style.wallWidth * 3);
  const size = side + pad * 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(size * style.dpi));
  canvas.height = canvas.width;
  const layer = canvas.getContext("2d");
  if (!layer) return;
  layer.setTransform(style.dpi, 0, 0, style.dpi, 0, 0);
  layer.translate(pad, pad);

  const local: WallSegment[] = segments.map((segment) => ({
    x1: segment.x1 - left,
    y1: segment.y1 - top,
    x2: segment.x2 - left,
    y2: segment.y2 - top,
    edge: segment.edge,
  }));
  const widthOf = (segment: WallSegment) => (segment.edge ? style.borderWidth : style.wallWidth);

  const trace = (segment: WallSegment, offset = 0) => {
    layer.beginPath();
    if (style.render === "pixel") {
      const step = Math.max(0.05, style.cell * 0.5);
      const snap = (value: number) => Math.round(value / step) * step;
      layer.moveTo(snap(segment.x1) + offset, snap(segment.y1) + offset);
      layer.lineTo(snap(segment.x2) + offset, snap(segment.y2) + offset);
      return;
    }
    if (style.render === "hand") {
      const dx = segment.x2 - segment.x1;
      const dy = segment.y2 - segment.y1;
      const length = Math.hypot(dx, dy) || 1;
      const nx = -dy / length;
      const ny = dx / length;
      const amp = Math.min(0.012, style.cell * 0.045);
      const steps = Math.max(2, Math.round(length / 0.14));
      layer.moveTo(segment.x1 + offset, segment.y1 + offset);
      for (let step = 1; step < steps; step += 1) {
        const t = step / steps;
        const wobble = Math.sin(segment.x1 * 13.7 + segment.y1 * 8.3 + step * 2.9) * amp;
        layer.lineTo(
          segment.x1 + dx * t + nx * wobble + offset,
          segment.y1 + dy * t + ny * wobble + offset
        );
      }
      layer.lineTo(segment.x2 + offset, segment.y2 + offset);
      return;
    }
    layer.moveTo(segment.x1 + offset, segment.y1 + offset);
    layer.lineTo(segment.x2 + offset, segment.y2 + offset);
  };

  const strokeAll = (color: string | CanvasGradient, offset = 0, scaleWidth = 1) => {
    layer.strokeStyle = color;
    layer.lineCap = style.render === "pixel" ? "butt" : "round";
    layer.lineJoin = "round";
    for (const segment of local) {
      layer.lineWidth = widthOf(segment) * scaleWidth;
      trace(segment, offset);
      layer.stroke();
    }
  };

  if (style.render === "extruded") {
    strokeAll("rgba(0,0,0,0.38)", 0.06);
  }

  layer.save();
  if (style.render === "neon" || style.render === "watercolor") {
    layer.shadowColor = style.color;
    layer.shadowBlur = style.wallWidth * style.dpi * (style.render === "neon" ? 2.4 : 1.1);
  }
  if (style.render === "dashed") layer.setLineDash([0.075, 0.055]);
  if (style.render === "ghost") layer.globalAlpha = 0.38;

  if (style.render === "metallic") {
    const shine = layer.createLinearGradient(0, 0, size, size);
    shine.addColorStop(0, "#fde68a");
    shine.addColorStop(0.45, "#d97706");
    shine.addColorStop(0.7, "#fef3c7");
    shine.addColorStop(1, "#b45309");
    strokeAll(shine);
  } else {
    strokeAll(style.color);
  }

  if (style.render === "hollow") {
    layer.setLineDash([]);
    layer.shadowBlur = 0;
    layer.globalAlpha = 1;
    layer.strokeStyle = style.paperBg;
    for (const segment of local) {
      layer.lineWidth = widthOf(segment) * 0.52;
      trace(segment);
      layer.stroke();
    }
  }

  if (style.render === "neon") {
    /* A bright core makes the glow read as a light tube. */
    layer.shadowBlur = 0;
    strokeAll("rgba(255,255,255,0.9)", 0, 0.38);
  }
  layer.restore();

  const textureBox = { left: 0, top: 0, side };
  paintTexture(layer, style.texture, textureBox, local, widthOf, style.cell);
  context.drawImage(canvas, left - pad, top - pad, size, size);
}

function drawSquare(
  context: CanvasRenderingContext2D,
  maze: SquareMaze,
  options: MazeBox
) {
  const { left, top, side, solution, showMarkers } = options;
  const cell = side / maze.cols;
  const cellHeight = side / maze.rows;
  const gap = Math.min(cell, cellHeight) * 0.26;
  const base = Math.max(0.018, Math.min(0.055, Math.min(cell, cellHeight) * 0.1));
  const render = options.render ?? "flat";
  const widthScale = render === "bold" ? 1.9 : render === "comic" ? 1.6 : 1;
  const wallWidth = base * widthScale * Math.max(0.4, options.wallScale ?? 1);
  const borderWidth = base * widthScale * Math.max(0.4, options.borderScale ?? 1);
  const segments: { x1: number; y1: number; x2: number; y2: number; edge: boolean }[] = [];
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    segments.push({ x1, y1, x2, y2, edge: true });
  };
  const inner = (x1: number, y1: number, x2: number, y2: number) => {
    segments.push({ x1, y1, x2, y2, edge: false });
  };

  /* The outer border, with a gap at the entrance and at the exit. */
  line(left, top, left + cell / 2 - gap / 2, top);
  line(left + cell / 2 + gap / 2, top, left + side, top);
  line(left, top + side, left + side - cell / 2 - gap / 2, top + side);
  line(left + side - cell / 2 + gap / 2, top + side, left + side, top + side);
  line(left, top, left, top + side);
  line(left + side, top, left + side, top + side);

  for (let row = 0; row < maze.rows; row += 1) {
    for (let col = 0; col < maze.cols; col += 1) {
      const walls = maze.cells[row]![col]!.open;
      const x = left + col * cell;
      const y = top + row * cellHeight;
      if (row > 0 && !walls[0]) inner(x, y, x + cell, y);
      if (col > 0 && !walls[3]) inner(x, y, x, y + cellHeight);
    }
  }

  paintWalls(
    context,
    segments,
    { left, top, side },
    {
      color: options.wallColor ?? INK,
      wallWidth,
      borderWidth,
      texture: options.texture ?? "solid",
      render,
      cell: Math.min(cell, cellHeight),
      dpi: options.dpi ?? 300,
      paperBg: options.paperBg ?? "#ffffff",
    }
  );

  context.save();
  if (solution && maze.path.length > 0) {
    context.strokeStyle = ROUTE;
    context.lineWidth = Math.max(0.026, Math.min(cell, cellHeight) * 0.16);
    context.beginPath();
    context.moveTo(left + cell / 2, top - gap);
    for (const step of maze.path) {
      context.lineTo(left + (step.col + 0.5) * cell, top + (step.row + 0.5) * cellHeight);
    }
    context.lineTo(left + side - cell / 2, top + side + gap);
    context.stroke();
  }

  if (showMarkers) {
    const radius = Math.min(0.17, cell * 0.34);
    marker(context, left + cell / 2, top - 0.26, radius, "S", START);
    marker(context, left + side - cell / 2, top + side + 0.26, radius, "E", FINISH);
  }
  context.restore();
}

function drawRound(
  context: CanvasRenderingContext2D,
  maze: RoundMaze,
  options: MazeBox
) {
  const { left, top, side, solution, showMarkers } = options;
  const centerX = left + side / 2;
  const centerY = top + side / 2;
  const radius = side / 2;
  const band = radius / (maze.rings + 1);
  const span = (Math.PI * 2) / maze.sectors;
  /* Sector 0 sits at the top of the page. */
  const angleAt = (sector: number) => -Math.PI / 2 + sector * span;
  const sectorStart = (sector: number) => angleAt(sector) - span / 2;

  context.save();
  context.strokeStyle = options.wallColor ?? INK;
  context.lineWidth =
    Math.max(0.018, Math.min(0.05, band * 0.2)) * Math.max(0.4, options.wallScale ?? 1);
  context.lineCap = "butt";

  const arc = (at: number, from: number, to: number) => {
    context.beginPath();
    context.arc(centerX, centerY, at, from, to);
    context.stroke();
  };

  /* Outer wall with a gap at the top for the entrance. */
  for (let sector = 0; sector < maze.sectors; sector += 1) {
    const from = sectorStart(sector);
    const to = from + span;
    if (sector === 0) {
      arc(radius, from, from + span * 0.32);
      arc(radius, to - span * 0.32, to);
    } else {
      arc(radius, from, to);
    }
  }

  /* Wall around the centre. */
  for (let sector = 0; sector < maze.sectors; sector += 1) {
    if (maze.hubOpen[sector]) continue;
    const from = sectorStart(sector);
    arc(band, from, from + span);
  }

  /* Walls between rings. */
  for (let ring = 2; ring <= maze.rings; ring += 1) {
    for (let sector = 0; sector < maze.sectors; sector += 1) {
      if (maze.cells[ring]![sector]!.in) continue;
      const from = sectorStart(sector);
      arc(ring * band, from, from + span);
    }
  }

  /* Walls between neighbours in the same ring. */
  for (let ring = 1; ring <= maze.rings; ring += 1) {
    for (let sector = 0; sector < maze.sectors; sector += 1) {
      if (maze.cells[ring]![sector]!.ccw) continue;
      const angle = sectorStart(sector);
      context.beginPath();
      context.moveTo(centerX + Math.cos(angle) * ring * band, centerY + Math.sin(angle) * ring * band);
      context.lineTo(
        centerX + Math.cos(angle) * (ring + 1) * band,
        centerY + Math.sin(angle) * (ring + 1) * band
      );
      context.stroke();
    }
  }

  if (solution && maze.path.length > 0) {
    context.strokeStyle = ROUTE;
    context.lineWidth = Math.max(0.026, band * 0.3);
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(centerX, centerY - radius);
    for (const step of maze.path) {
      if (step.ring === 0) {
        context.lineTo(centerX, centerY);
        continue;
      }
      const at = (step.ring + 0.5) * band;
      const angle = angleAt(step.sector);
      context.lineTo(centerX + Math.cos(angle) * at, centerY + Math.sin(angle) * at);
    }
    context.stroke();
  }

  if (showMarkers) {
    const size = Math.min(0.17, band * 0.7);
    marker(context, centerX, centerY - radius - 0.24, size, "S", START);
    marker(context, centerX, centerY, Math.min(0.13, band * 0.45), "E", FINISH);
  }
  context.restore();
}

/** Corner order for a pointy-top hex: top, then clockwise. */
function hexCorners(centerX: number, centerY: number, size: number) {
  return Array.from({ length: 6 }, (_, index) => {
    const angle = ((-90 + 60 * index) * Math.PI) / 180;
    return { x: centerX + Math.cos(angle) * size, y: centerY + Math.sin(angle) * size };
  });
}

/** The two corners of each wall: east, north-east, north-west, west, south-west, south-east. */
const HEX_WALLS: [number, number][] = [
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 0],
  [0, 1],
];

function drawHex(
  context: CanvasRenderingContext2D,
  maze: HexMaze,
  options: MazeBox
) {
  const { left, top, side, solution, showMarkers } = options;
  const hexWidth = Math.sqrt(3);
  const size = Math.min(
    side / (hexWidth * (maze.cols + 0.5)),
    side / (1.5 * (maze.rows - 1) + 2)
  );
  const boardWidth = hexWidth * size * (maze.cols + 0.5);
  const boardHeight = 1.5 * size * (maze.rows - 1) + 2 * size;
  const startX = left + (side - boardWidth) / 2;
  const startY = top + (side - boardHeight) / 2;
  const center = (row: number, col: number) => ({
    x: startX + hexWidth * size * (col + 0.5 * (row % 2)) + (hexWidth * size) / 2,
    y: startY + size + 1.5 * size * row,
  });

  context.save();
  context.strokeStyle = options.wallColor ?? INK;
  context.lineWidth =
    Math.max(0.016, Math.min(0.05, size * 0.16)) * Math.max(0.4, options.wallScale ?? 1);
  context.lineCap = "round";
  context.lineJoin = "round";

  for (let row = 0; row < maze.rows; row += 1) {
    for (let col = 0; col < maze.cols; col += 1) {
      const point = center(row, col);
      const corners = hexCorners(point.x, point.y, size);
      for (let wall = 0; wall < 6; wall += 1) {
        if (maze.cells[row]![col]!.open[wall]) continue;
        /* Leave the top-left wall open at the start and the bottom-right wall at the end. */
        if (row === 0 && col === 0 && wall === 2) continue;
        if (row === maze.rows - 1 && col === maze.cols - 1 && wall === 5) continue;
        const [from, to] = HEX_WALLS[wall]!;
        context.beginPath();
        context.moveTo(corners[from]!.x, corners[from]!.y);
        context.lineTo(corners[to]!.x, corners[to]!.y);
        context.stroke();
      }
    }
  }

  const startPoint = center(0, 0);
  const endPoint = center(maze.rows - 1, maze.cols - 1);
  const reach = size * 0.866;
  const entry = {
    x: startPoint.x + Math.cos((120 * Math.PI) / 180) * (reach + size * 0.5),
    y: startPoint.y + Math.sin((120 * Math.PI) / 180) * (reach + size * 0.5),
  };
  const leave = {
    x: endPoint.x + Math.cos((300 * Math.PI) / 180) * (reach + size * 0.5),
    y: endPoint.y + Math.sin((300 * Math.PI) / 180) * (reach + size * 0.5),
  };

  if (solution && maze.path.length > 0) {
    context.strokeStyle = ROUTE;
    context.lineWidth = Math.max(0.024, size * 0.22);
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(entry.x, entry.y);
    for (const step of maze.path) {
      const point = center(step.row, step.col);
      context.lineTo(point.x, point.y);
    }
    context.lineTo(leave.x, leave.y);
    context.stroke();
  }

  if (showMarkers) {
    const radius = Math.min(0.17, size * 0.7);
    marker(context, entry.x, entry.y, radius, "S", START);
    marker(context, leave.x, leave.y, radius, "E", FINISH);
  }
  context.restore();
}

const STEP_ROW_DIAMOND = [-1, 0, 1, 0];
const STEP_COL_DIAMOND = [0, 1, 0, -1];

/** The same square maze, turned 45 degrees so every cell is a diamond. */
function drawDiamond(context: CanvasRenderingContext2D, maze: SquareMaze, options: MazeBox) {
  const { left, top, side, solution, showMarkers } = options;
  const cell = side / (Math.max(maze.cols, maze.rows) * Math.SQRT2);
  const centerX = left + side / 2;
  const centerY = top + side / 2;
  const reach = cell / Math.SQRT2;
  const position = (row: number, col: number) => {
    const u = (col + 0.5 - maze.cols / 2) * cell;
    const v = (row + 0.5 - maze.rows / 2) * cell;
    return { x: centerX + (u - v) * Math.SQRT1_2, y: centerY + (u + v) * Math.SQRT1_2 };
  };
  /* Corner order: top, right, bottom, left. */
  const corners = (row: number, col: number) => {
    const at = position(row, col);
    return [
      { x: at.x, y: at.y - reach },
      { x: at.x + reach, y: at.y },
      { x: at.x, y: at.y + reach },
      { x: at.x - reach, y: at.y },
    ];
  };
  const WALL_CORNERS: [number, number][] = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
  ];

  context.save();
  context.strokeStyle = options.wallColor ?? INK;
  context.lineWidth =
    Math.max(0.018, Math.min(0.05, cell * 0.14)) * Math.max(0.4, options.wallScale ?? 1);
  context.lineCap = "round";
  context.lineJoin = "round";

  const inside = (row: number, col: number) =>
    row >= 0 && row < maze.rows && col >= 0 && col < maze.cols;
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  };
  const start = maze.path[0];
  const end = maze.path[maze.path.length - 1];

  for (let row = 0; row < maze.rows; row += 1) {
    for (let col = 0; col < maze.cols; col += 1) {
      const walls = maze.cells[row]![col]!.open;
      const points = corners(row, col);
      for (let direction = 0; direction < 4; direction += 1) {
        const open = walls[direction];
        const neighbourRow = row + STEP_ROW_DIAMOND[direction]!;
        const neighbourCol = col + STEP_COL_DIAMOND[direction]!;
        if (open && inside(neighbourRow, neighbourCol)) continue;
        if (!open && inside(neighbourRow, neighbourCol)) {
          /* Each inner wall is shared. Draw it once, from the cell before it. */
          if (direction !== 1 && direction !== 2) continue;
        }
        if (!inside(neighbourRow, neighbourCol)) {
          if (start && start.row === row && start.col === col && direction === 0) continue;
          if (end && end.row === row && end.col === col && direction === 2) continue;
        }
        const [from, to] = WALL_CORNERS[direction]!;
        line(points[from]!.x, points[from]!.y, points[to]!.x, points[to]!.y);
      }
    }
  }

  if (solution && start && end) {
    context.strokeStyle = ROUTE;
    context.lineWidth = Math.max(0.024, cell * 0.3);
    context.lineJoin = "round";
    const first = position(start.row, start.col);
    const last = position(end.row, end.col);
    context.beginPath();
    context.moveTo(first.x + reach * 0.9, first.y - reach * 0.9);
    for (const step of maze.path) {
      const point = position(step.row, step.col);
      context.lineTo(point.x, point.y);
    }
    context.lineTo(last.x - reach * 0.9, last.y + reach * 0.9);
    context.stroke();
  }

  if (showMarkers && start && end) {
    const radius = Math.min(0.17, reach * 0.7);
    const first = position(start.row, start.col);
    const last = position(end.row, end.col);
    marker(context, first.x + reach * 1.35, first.y - reach * 1.35, radius, "S", START);
    marker(context, last.x - reach * 1.35, last.y + reach * 1.35, radius, "E", FINISH);
  }
  context.restore();
}

/** A maze cut to a silhouette: walls follow the shape outline. */
function drawShape(
  context: CanvasRenderingContext2D,
  maze: ShapeMaze,
  options: MazeBox
) {
  const { left, top, side, solution, showMarkers } = options;
  const cell = side / maze.cols;
  const cellHeight = side / maze.rows;
  const gap = Math.min(cell, cellHeight) * 0.26;
  const inside = (row: number, col: number) =>
    row >= 0 && row < maze.rows && col >= 0 && col < maze.cols && maze.mask[row]![col] === true;
  const start = maze.path[0];
  const end = maze.path[maze.path.length - 1];

  context.save();
  context.strokeStyle = options.wallColor ?? INK;
  context.lineWidth =
    Math.max(0.018, Math.min(0.055, Math.min(cell, cellHeight) * 0.1)) *
    Math.max(0.4, options.wallScale ?? 1);
  context.lineCap = "round";
  context.lineJoin = "round";

  const line = (x1: number, y1: number, x2: number, y2: number) => {
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  };

  for (let row = 0; row < maze.rows; row += 1) {
    for (let col = 0; col < maze.cols; col += 1) {
      if (!inside(row, col)) continue;
      const x = left + col * cell;
      const y = top + row * cellHeight;
      const walls = maze.cells[row]![col]!.open;

      if (!inside(row - 1, col)) {
        /* The entry sits above the start cell. */
        if (!(start && start.row === row && start.col === col)) line(x, y, x + cell, y);
      } else if (!walls[0]) {
        line(x, y, x + cell, y);
      }

      if (!inside(row, col - 1)) {
        line(x, y, x, y + cellHeight);
      } else if (!walls[3]) {
        line(x, y, x, y + cellHeight);
      }

      if (!inside(row, col + 1)) line(x + cell, y, x + cell, y + cellHeight);

      if (!inside(row + 1, col)) {
        /* The exit sits below the finish cell. */
        if (!(end && end.row === row && end.col === col)) line(x, y + cellHeight, x + cell, y + cellHeight);
      }
    }
  }

  if (solution && start && end) {
    context.strokeStyle = ROUTE;
    context.lineWidth = Math.max(0.026, Math.min(cell, cellHeight) * 0.16);
    context.beginPath();
    context.moveTo(left + (start.col + 0.5) * cell, top + start.row * cellHeight - gap);
    for (const step of maze.path) {
      context.lineTo(left + (step.col + 0.5) * cell, top + (step.row + 0.5) * cellHeight);
    }
    context.lineTo(left + (end.col + 0.5) * cell, top + (end.row + 1) * cellHeight + gap);
    context.stroke();
  }

  if (showMarkers && start && end) {
    const radius = Math.min(0.17, cell * 0.34);
    marker(context, left + (start.col + 0.5) * cell, top + start.row * cellHeight - 0.26, radius, "S", START);
    marker(
      context,
      left + (end.col + 0.5) * cell,
      top + (end.row + 1) * cellHeight + 0.26,
      radius,
      "E",
      FINISH
    );
  }
  context.restore();
}

/** A square maze drawn as a network of round pipes: grey walls with a white bore. */
function drawPipe(
  context: CanvasRenderingContext2D,
  maze: SquareMaze,
  options: MazeBox
) {
  const { left, top, side, solution, showMarkers } = options;
  const cell = side / maze.cols;
  const cellHeight = side / maze.rows;
  const center = (row: number, col: number) => ({
    x: left + (col + 0.5) * cell,
    y: top + (row + 0.5) * cellHeight,
  });
  const bore = Math.min(cell, cellHeight) * 0.4;
  const ring = bore * 0.42;

  const segments: { x1: number; y1: number; x2: number; y2: number }[] = [];
  for (let row = 0; row < maze.rows; row += 1) {
    for (let col = 0; col < maze.cols; col += 1) {
      const point = center(row, col);
      if (maze.cells[row]![col]!.open[1] && col + 1 < maze.cols) {
        const next = center(row, col + 1);
        segments.push({ x1: point.x, y1: point.y, x2: next.x, y2: next.y });
      }
      if (maze.cells[row]![col]!.open[2] && row + 1 < maze.rows) {
        const next = center(row + 1, col);
        segments.push({ x1: point.x, y1: point.y, x2: next.x, y2: next.y });
      }
    }
  }
  const startPoint = center(0, 0);
  const endPoint = center(maze.rows - 1, maze.cols - 1);
  segments.push({ x1: startPoint.x, y1: top - ring, x2: startPoint.x, y2: startPoint.y });
  segments.push({ x1: endPoint.x, y1: endPoint.y, x2: endPoint.x, y2: top + side + ring });

  context.save();
  context.lineCap = "round";
  const stroke = (width: number, color: string) => {
    context.strokeStyle = color;
    context.lineWidth = width;
    for (const segment of segments) {
      context.beginPath();
      context.moveTo(segment.x1, segment.y1);
      context.lineTo(segment.x2, segment.y2);
      context.stroke();
    }
  };
  stroke(bore + ring * 2, "#475569");
  stroke(bore, "#ffffff");

  if (solution && maze.path.length > 0) {
    context.strokeStyle = ROUTE;
    context.lineWidth = Math.max(0.022, bore * 0.34);
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(startPoint.x, top - ring);
    for (const step of maze.path) {
      const point = center(step.row, step.col);
      context.lineTo(point.x, point.y);
    }
    context.lineTo(endPoint.x, top + side + ring);
    context.stroke();
  }

  if (showMarkers) {
    const radius = Math.min(0.17, cell * 0.32);
    marker(context, startPoint.x, top - bore - ring, radius, "S", START);
    marker(context, endPoint.x, top + side + bore + ring, radius, "E", FINISH);
  }
  context.restore();
}

type MazeBox = {
  left: number;
  top: number;
  side: number;
  solution: boolean;
  showMarkers: boolean;
  /** The colour of the walls. Defaults to dark ink. */
  wallColor?: string;
  /** Wall width, 0.5 to 2.5. Default 1. */
  wallScale?: number;
  /** Outer border width, 0.5 to 2. Default 1. */
  borderScale?: number;
  texture?: MazeTexture;
  render?: MazeRender;
  /** The page colour under the walls. Hollow walls show it. */
  paperBg?: string;
  dpi?: number;
};

function drawAnyMaze(
  context: CanvasRenderingContext2D,
  maze: Maze,
  options: MazeBox,
  fill: MazeFill = "square"
) {
  if (maze.kind === "shape") {
    drawShape(context, maze, options);
  } else if (maze.kind === "hex") {
    drawHex(context, maze, options);
  } else if (maze.kind === "round") {
    drawRound(context, maze, options);
  } else if (maze.kind === "pipe") {
    drawPipe(context, maze, options);
  } else if (fill === "diamond") {
    drawDiamond(context, maze, options);
  } else {
    drawSquare(context, maze, options);
  }
}

/** Draw a full page on the canvas. */
export function drawMazePage(
  canvas: HTMLCanvasElement,
  maze: Maze,
  settings: MazePageSettings,
  options: MazeDrawOptions,
  dpi: number
): void {
  const paper = MAZE_PAPERS[settings.paper];
  const width = paper.width;
  const height = paper.height;
  const tone = pageTone(settings.render);
  canvas.width = Math.max(1, Math.round(width * dpi));
  canvas.height = Math.max(1, Math.round(height * dpi));
  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(dpi, 0, 0, dpi, 0, 0);
  context.fillStyle = tone.bg;
  context.fillRect(0, 0, width, height);

  /* Measure the heading first, so the picture can sit under the maze box. */
  const title = settings.title.trim();
  const subtitle = settings.subtitle.trim();
  const instructions = settings.instructions.trim();
  const instructionLines = instructions
    ? wrapInches(context, instructions, 9, width - 1.3, 2)
    : [];
  const instructionTop = height - 0.42 - (instructionLines.length - 1) * 0.16;

  const titleSize = title ? fittedSize(context, title, width - 1.1) : 0;
  const titleBaseline = 0.72 + titleSize / 72;
  const subtitleLines = subtitle ? wrapInches(context, subtitle, 11, width - 1.2, 1) : [];
  const subtitleBaseline = titleBaseline + (title ? 0.16 : 0) + 11 / 72;
  let cursor = 0.72;
  if (title) cursor += titleSize / 72 + 0.16;
  if (subtitle) cursor += 0.26;
  cursor += 0.12;

  const top = cursor;
  const bottom = height - (instructionLines.length > 0 ? 0.62 : 0.3);
  const side = Math.max(2, Math.min(width - 1.2, bottom - top - 0.55));
  const left = (width - side) / 2;
  const mazeTop = top + Math.max(0, (bottom - top - side) / 2);

  if (settings.art) {
    const art = settings.art;
    const source = art.image as HTMLImageElement;
    const imageWidth = source.naturalWidth || source.width || width;
    const imageHeight = source.naturalHeight || source.height || height;
    context.save();
    context.globalAlpha = Math.min(1, Math.max(0.05, art.opacity));
    const crop = art.crop;
    if (crop && crop.w > 0 && crop.h > 0) {
      /* The subject of the picture sits under the maze box, so the walls follow it. */
      const scale = side / (crop.w * imageWidth);
      context.drawImage(
        art.image,
        left - crop.x * imageWidth * scale,
        mazeTop - crop.y * imageHeight * scale,
        imageWidth * scale,
        imageHeight * scale
      );
    } else {
      const scale = Math.max(width / imageWidth, height / imageHeight);
      context.drawImage(
        art.image,
        (width - imageWidth * scale) / 2,
        (height - imageHeight * scale) / 2,
        imageWidth * scale,
        imageHeight * scale
      );
    }
    context.restore();

    /* Soft white fades keep the heading and the note readable on any picture. */
    const topFade = context.createLinearGradient(0, 0, 0, 1.5);
    topFade.addColorStop(0, "rgba(255,255,255,0.94)");
    topFade.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = topFade;
    context.fillRect(0, 0, width, 1.5);
    const bottomFade = context.createLinearGradient(0, height - 0.9, 0, height);
    bottomFade.addColorStop(0, "rgba(255,255,255,0)");
    bottomFade.addColorStop(1, "rgba(255,255,255,0.9)");
    context.fillStyle = bottomFade;
    context.fillRect(0, height - 0.9, width, 0.9);
  }

  if (title) {
    fittedSize(context, title, width - 1.1);
    context.fillStyle = tone.ink;
    drawText(context, title, width / 2, titleBaseline);
  }
  if (subtitle) {
    setFont(context, 11);
    context.fillStyle = tone.muted;
    drawText(context, subtitleLines[0] ?? "", width / 2, subtitleBaseline);
  }

  drawAnyMaze(
    context,
    maze,
    {
      left,
      top: mazeTop,
      side,
      solution: options.solution,
      showMarkers: settings.showMarkers,
      wallColor:
        tone.walls ??
        settings.wallColor ??
        (settings.art ? WALL_TONES[settings.art.tone ?? "white"] : undefined),
      texture: settings.texture,
      render: settings.render,
      paperBg: tone.bg,
      dpi,
      wallScale: settings.wallScale,
      borderScale: settings.borderScale,
    },
    settings.fill ?? "square"
  );

  if (instructionLines.length > 0) {
    setFont(context, 9);
    context.fillStyle = tone.muted;
    instructionLines.forEach((line, index) => {
      drawText(context, line, width / 2, instructionTop + index * 0.16);
    });
  }

  if (options.answerLabel) {
    setFont(context, 8, "700");
    context.fillStyle = tone.muted;
    drawText(context, "ANSWER KEY", width - 0.45, 0.5, "right");
  }
}

/** A maze alone on a clear canvas, for a cover badge. */
export function renderMazeBadge(
  maze: Maze,
  options: {
    wallColor: string;
    fill?: MazeFill;
    texture?: MazeTexture;
    render?: MazeRender;
    wallScale?: number;
  },
  dpi = 300
): HTMLCanvasElement {
  const inches = 3;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(inches * dpi);
  canvas.height = canvas.width;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.setTransform(dpi, 0, 0, dpi, 0, 0);
  drawAnyMaze(
    context,
    maze,
    {
      left: 0.06,
      top: 0.06,
      side: inches - 0.12,
      solution: false,
      showMarkers: false,
      wallColor: options.wallColor,
      wallScale: options.wallScale ?? 1,
      texture: options.texture,
      render: options.render,
      paperBg: "#ffffff",
      dpi,
    },
    options.fill ?? "square"
  );
  return canvas;
}

/** A finished page as a canvas at the given DPI. */
export function renderMazePageCanvas(
  maze: Maze,
  settings: MazePageSettings,
  options: MazeDrawOptions,
  dpi = 300
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  drawMazePage(canvas, maze, settings, options, dpi);
  return canvas;
}

/** The first page of a book: the title, a note of the maze count and the author. */
export function drawBookTitlePage(
  canvas: HTMLCanvasElement,
  settings: { paper: MazePaper; title: string; author: string; count: number },
  dpi = 300
): void {
  const paper = MAZE_PAPERS[settings.paper];
  const width = paper.width;
  const height = paper.height;
  canvas.width = Math.max(1, Math.round(width * dpi));
  canvas.height = Math.max(1, Math.round(height * dpi));
  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(dpi, 0, 0, dpi, 0, 0);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  const center = width / 2;

  setFont(context, 10, "700");
  context.fillStyle = MUTED;
  drawText(context, "MAZE BOOK", center, 1.05);

  const title = settings.title.trim() || "Maze Book";
  let size = 40;
  setFont(context, size, "700");
  while (size > 16 && context.measureText(title).width > width - 1.6) {
    size -= 2;
    setFont(context, size, "700");
  }
  const lines = wrapInches(context, title, size, width - 1.6, 2);
  const lineHeight = (size / 72) * 1.18;
  const firstLine = height * 0.36 - ((lines.length - 1) * lineHeight) / 2;
  context.fillStyle = INK;
  lines.forEach((line, index) => drawText(context, line, center, firstLine + index * lineHeight));

  const ruleY = firstLine + (lines.length - 1) * lineHeight + 0.3;
  context.strokeStyle = INK;
  context.lineWidth = 0.018;
  context.beginPath();
  context.moveTo(center - 1.1, ruleY);
  context.lineTo(center + 1.1, ruleY);
  context.stroke();

  setFont(context, 12);
  context.fillStyle = MUTED;
  drawText(context, `${settings.count} mazes`, center, ruleY + 0.42);

  if (settings.author.trim()) {
    setFont(context, 12, "700");
    context.fillStyle = INK;
    drawText(context, settings.author.trim(), center, height - 1.25);
  }
}

export type SolutionEntry = { maze: Maze; label: string };

/** One or more small solutions on a page, with the route drawn in. */
export function drawSolutionPage(
  canvas: HTMLCanvasElement,
  entries: SolutionEntry[],
  settings: { paper: MazePaper; perPage: 1 | 2 | 4; heading?: string },
  dpi = 300
): void {
  const paper = MAZE_PAPERS[settings.paper];
  const width = paper.width;
  const height = paper.height;
  canvas.width = Math.max(1, Math.round(width * dpi));
  canvas.height = Math.max(1, Math.round(height * dpi));
  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(dpi, 0, 0, dpi, 0, 0);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);

  setFont(context, 15, "700");
  context.fillStyle = INK;
  drawText(context, settings.heading ?? "Solutions", width / 2, 0.78);
  context.strokeStyle = "#d1d5db";
  context.lineWidth = 0.012;
  context.beginPath();
  context.moveTo(0.7, 0.92);
  context.lineTo(width - 0.7, 0.92);
  context.stroke();

  const perPage = settings.perPage;
  const cols = perPage === 4 ? 2 : 1;
  const rows = perPage === 1 ? 1 : 2;
  const marginX = 0.7;
  const top = 1.15;
  const bottom = 0.6;
  const gapX = 0.4;
  const gapY = 0.45;
  const cellWidth = (width - marginX * 2 - gapX * (cols - 1)) / cols;
  const cellHeight = (height - top - bottom - gapY * (rows - 1)) / rows;

  entries.slice(0, perPage).forEach((entry, index) => {
    const column = index % cols;
    const row = Math.floor(index / cols);
    const x = marginX + column * (cellWidth + gapX);
    const y = top + row * (cellHeight + gapY);
    const labelHeight = 0.3;
    const side = Math.max(1.4, Math.min(cellWidth, cellHeight - labelHeight));
    const left = x + (cellWidth - side) / 2;
    const mazeTop = y + Math.max(0, (cellHeight - labelHeight - side) / 2);
    drawAnyMaze(context, entry.maze, {
      left,
      top: mazeTop,
      side,
      solution: true,
      showMarkers: true,
    });
    setFont(context, 9);
    context.fillStyle = MUTED;
    drawText(context, entry.label, x + cellWidth / 2, y + cellHeight - 0.05);
  });
}
