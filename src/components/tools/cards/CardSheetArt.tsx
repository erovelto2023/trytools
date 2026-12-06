import type { DesignSpec } from "@/lib/word-search/types";
import { tintColor } from "@/lib/word-search/generator";
import type { LabShape, LabTone } from "@/lib/wordlab/types";
import type { CardOp, CardSheet, CardTone } from "@/lib/cards/types";

const FONT_FAMILY: Record<DesignSpec["font"], string> = {
  helvetica: "Helvetica, Arial, sans-serif",
  times: "'Times New Roman', Times, serif",
  courier: "'Courier New', Courier, monospace",
};

function hex(design: DesignSpec, tone: CardTone | undefined): string | undefined {
  if (!tone || tone === "none") return undefined;
  if (tone === "ink") return design.gridColor;
  if (tone === "accent") return design.titleColor;
  if (tone === "white") return "#ffffff";
  if (tone === "soft") return tintColor(design.gridColor, 0.35);
  if (tone === "line") return tintColor(design.gridColor, 0.65);
  return tintColor(design.gridColor, 0.9);
}

function shapeHex(design: DesignSpec, tone: LabTone | undefined): string | undefined {
  if (!tone || tone === "none") return undefined;
  if (tone === "ink") return design.gridColor;
  if (tone === "accent") return design.titleColor;
  if (tone === "white") return "#ffffff";
  return tintColor(design.gridColor, tone === "light" ? 0.85 : 0.55);
}

export function CardShapeArt({
  shapes,
  rect,
  design,
}: {
  shapes: LabShape[];
  rect: { x: number; y: number; w: number; h: number };
  design: DesignSpec;
}) {
  const sx = rect.w / 100;
  const sy = rect.h / 100;
  const unit = Math.min(sx, sy);
  const font = FONT_FAMILY[design.font];

  return (
    <g>
      {shapes.map((shape, index) => {
        if (shape.kind === "rect") {
          return (
            <rect
              key={index}
              x={rect.x + shape.x * sx}
              y={rect.y + shape.y * sy}
              width={shape.w * sx}
              height={shape.h * sy}
              rx={shape.rx ? shape.rx * unit : undefined}
              fill={shapeHex(design, shape.fill) ?? "none"}
              stroke={shapeHex(design, shape.stroke) ?? "none"}
              strokeWidth={shape.stroke ? Math.max(0.003, (shape.width ?? 1) * unit) : undefined}
            />
          );
        }
        if (shape.kind === "circle") {
          return (
            <ellipse
              key={index}
              cx={rect.x + shape.cx * sx}
              cy={rect.y + shape.cy * sy}
              rx={shape.r * sx}
              ry={shape.r * sy}
              fill={shapeHex(design, shape.fill) ?? "none"}
              stroke={shapeHex(design, shape.stroke) ?? "none"}
              strokeWidth={shape.stroke ? Math.max(0.003, (shape.width ?? 1) * unit) : undefined}
            />
          );
        }
        if (shape.kind === "line") {
          return (
            <line
              key={index}
              x1={rect.x + shape.x1 * sx}
              y1={rect.y + shape.y1 * sy}
              x2={rect.x + shape.x2 * sx}
              y2={rect.y + shape.y2 * sy}
              stroke={shapeHex(design, shape.stroke ?? "ink") ?? design.gridColor}
              strokeWidth={Math.max(0.003, (shape.width ?? 1) * unit)}
            />
          );
        }
        if (shape.kind === "polygon") {
          return (
            <polygon
              key={index}
              points={shape.points.map(([x, y]) => `${(rect.x + x * sx).toFixed(3)},${(rect.y + y * sy).toFixed(3)}`).join(" ")}
              fill={shapeHex(design, shape.fill) ?? "none"}
              stroke={shapeHex(design, shape.stroke) ?? "none"}
              strokeWidth={shape.stroke ? Math.max(0.003, (shape.width ?? 1) * unit) : undefined}
              strokeLinejoin="round"
            />
          );
        }
        return (
          <text
            key={index}
            x={rect.x + shape.x * sx}
            y={rect.y + shape.y * sy}
            fontSize={Math.max(0.04, (shape.size ?? 4) * unit)}
            fontFamily={font}
            fontWeight={shape.bold ? 700 : 400}
            fill={shapeHex(design, shape.tone ?? "ink")}
            textAnchor={shape.align === "center" ? "middle" : shape.align === "right" ? "end" : "start"}
            dominantBaseline="middle"
          >
            {shape.text}
          </text>
        );
      })}
    </g>
  );
}

function Op({ op, design }: { op: CardOp; design: DesignSpec }) {
  const font = FONT_FAMILY[design.font];

  if (op.kind === "text") {
    return (
      <text
        x={op.x}
        y={op.y}
        fontSize={op.size}
        fontFamily={font}
        fontWeight={op.bold ? 700 : 400}
        fontStyle={op.italic ? "italic" : undefined}
        fill={hex(design, op.tone ?? "ink")}
        textAnchor={op.align === "center" ? "middle" : op.align === "right" ? "end" : "start"}
        transform={op.rotate ? `rotate(${op.rotate} ${op.x} ${op.y})` : undefined}
      >
        {op.text}
      </text>
    );
  }
  if (op.kind === "rect") {
    return (
      <rect
        x={op.x}
        y={op.y}
        width={op.w}
        height={op.h}
        rx={op.rx}
        fill={hex(design, op.fill) ?? "none"}
        stroke={hex(design, op.stroke) ?? "none"}
        strokeWidth={op.stroke ? op.width ?? 0.008 : undefined}
      />
    );
  }
  if (op.kind === "line") {
    return (
      <line
        x1={op.x1}
        y1={op.y1}
        x2={op.x2}
        y2={op.y2}
        stroke={hex(design, op.tone ?? "ink")}
        strokeWidth={op.width ?? 0.008}
        strokeDasharray={op.dash ? op.dash.join(" ") : undefined}
        strokeLinecap="round"
      />
    );
  }
  if (op.kind === "circle") {
    return (
      <circle
        cx={op.cx}
        cy={op.cy}
        r={op.r}
        fill={hex(design, op.fill) ?? "none"}
        stroke={hex(design, op.stroke) ?? "none"}
        strokeWidth={op.stroke ? op.width ?? 0.008 : undefined}
      />
    );
  }
  if (op.kind === "polygon") {
    return (
      <polygon
        points={op.points.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(" ")}
        fill={hex(design, op.fill) ?? "none"}
        stroke={hex(design, op.stroke) ?? "none"}
        strokeWidth={op.stroke ? op.width ?? 0.008 : undefined}
        strokeLinejoin="round"
      />
    );
  }
  return <CardShapeArt shapes={op.shapes} rect={op.rect} design={design} />;
}

/** Card ops only, for embedding in another page's SVG (books and boards). */
export function CardOpsGroup({ ops, design }: { ops: CardOp[]; design: DesignSpec }) {
  return (
    <g>
      {ops.map((op, index) => (
        <Op key={index} op={op} design={design} />
      ))}
    </g>
  );
}

export function CardSheetGroup({ sheet, design }: { sheet: CardSheet; design: DesignSpec }) {
  return <CardOpsGroup ops={sheet.ops} design={design} />;
}

export default function CardSheetArt({ sheet, design }: { sheet: CardSheet; design: DesignSpec }) {
  return (
    <svg
      viewBox={`0 0 ${sheet.pageW} ${sheet.pageH}`}
      className="block h-auto w-full"
      role="img"
      aria-label={sheet.kind === "backs" ? "Card back sheet preview" : "Card sheet preview"}
    >
      <rect x={0} y={0} width={sheet.pageW} height={sheet.pageH} fill={design.background || "#ffffff"} />
      <CardSheetGroup sheet={sheet} design={design} />
    </svg>
  );
}
