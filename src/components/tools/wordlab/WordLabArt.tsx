"use client";

import type { ReactNode } from "react";
import type { DesignSpec } from "@/lib/word-search/types";
import type { LabPage, LabTone } from "@/lib/wordlab/types";
import { labLayout, type PlacedBlock } from "@/lib/wordlab/layout";
import { tintColor } from "@/lib/word-search/generator";

const FONT_FAMILY: Record<DesignSpec["font"], string> = {
  helvetica: "Helvetica, Arial, sans-serif",
  times: "'Times New Roman', Times, serif",
  courier: "'Courier New', Courier, monospace",
};

/** SVG rendition of a Word Lab worksheet, mirroring the PDF layout. */
export default function WordLabArt({
  page,
  design,
  solution,
}: {
  page: LabPage;
  design: DesignSpec;
  solution: boolean;
}) {
  const layout = labLayout(page, design, solution);
  const font = FONT_FAMILY[design.font];
  const border = tintColor(design.gridColor, 0.45);
  const soft = tintColor(design.gridColor, 0.55);
  const tone = (value: LabTone | undefined) => {
    if (!value || value === "none") return "none";
    if (value === "ink") return design.gridColor;
    if (value === "accent") return design.titleColor;
    if (value === "white") return "#ffffff";
    return tintColor(design.gridColor, value === "light" ? 0.88 : 0.55);
  };

  const titleLines = layout.titleLines;
  const nodes: ReactNode[] = [];

  if (layout.header && design.headerImage) {
    nodes.push(
      <image
        key="header"
        href={design.headerImage}
        x={layout.header.x}
        y={layout.header.y}
        width={layout.header.w}
        height={layout.header.h}
        preserveAspectRatio="xMidYMid meet"
      />
    );
  }

  titleLines.forEach((line, index) => {
    nodes.push(
      <text
        key={`title-${index}`}
        x={layout.title.x + layout.title.w / 2}
        y={layout.title.y + layout.titleFontSize * 0.92 + index * layout.titleFontSize * 1.18}
        fontSize={layout.titleFontSize}
        fontWeight={700}
        fill={design.titleColor}
        textAnchor="middle"
      >
        {line}
      </text>
    );
  });

  layout.subtitleLines.forEach((line, index) => {
    nodes.push(
      <text
        key={`subtitle-${index}`}
        x={layout.subtitle!.x + layout.subtitle!.w / 2}
        y={layout.subtitle!.y + layout.subtitleFontSize * 1.0 + index * layout.subtitleFontSize * 1.35}
        fontSize={layout.subtitleFontSize}
        fill={design.titleColor}
        textAnchor="middle"
      >
        {line}
      </text>
    );
  });

  layout.noteLines.forEach((line, index) => {
    nodes.push(
      <text
        key={`note-${index}`}
        x={layout.note!.x + layout.note!.w / 2}
        y={layout.note!.y + layout.noteFontSize + index * layout.noteFontSize * 1.45}
        fontSize={layout.noteFontSize}
        fontWeight={700}
        fill={tintColor(design.gridColor, 0.3)}
        textAnchor="middle"
      >
        {line}
      </text>
    );
  });

  layout.instructionLines.forEach((line, index) => {
    nodes.push(
      <text
        key={`instructions-${index}`}
        x={layout.instructions!.x + layout.instructions!.w / 2}
        y={layout.instructions!.y + layout.instructionFontSize * 0.95 + index * layout.instructionFontSize * 1.45}
        fontSize={layout.instructionFontSize}
        fill={tintColor(design.gridColor, 0.35)}
        textAnchor="middle"
      >
        {line}
      </text>
    );
  });

  const drawBlock = (block: PlacedBlock, key: number) => {
    if (block.type === "text") {
      return block.lines.map((line, index) => (
        <text
          key={`text-${key}-${index}`}
          x={line.x}
          y={line.y}
          fontSize={line.size}
          fontWeight={line.bold ? 700 : 400}
          fill={design.gridColor}
          textAnchor={line.align === "center" ? "middle" : "start"}
        >
          {line.text}
        </text>
      ));
    }

    if (block.type === "bank") {
      return [
        <rect
          key={`bank-${key}`}
          x={block.rect.x}
          y={block.rect.y}
          width={block.rect.w}
          height={block.rect.h}
          fill="none"
          stroke={soft}
          strokeWidth={0.01}
        />,
        block.title ? (
          <text
            key={`bank-title-${key}`}
            x={block.title.x}
            y={block.title.y}
            fontSize={block.title.size}
            fontWeight={700}
            fill={design.gridColor}
          >
            {block.title.text}
          </text>
        ) : null,
        ...block.lines.map((line, index) => (
          <text key={`bank-line-${key}-${index}`} x={line.x} y={line.y} fontSize={line.size} fill={design.gridColor}>
            {line.text}
          </text>
        )),
      ];
    }

    if (block.type === "grid") {
      return block.rows.flatMap((row, rowIndex) =>
        row.flatMap((cell, columnIndex) => {
          const items: ReactNode[] = [
            <rect
              key={`cell-${key}-${rowIndex}-${columnIndex}`}
              x={cell.rect.x}
              y={cell.rect.y}
              width={cell.rect.w}
              height={cell.rect.h}
              fill={cell.style === "shaded" ? tintColor(design.gridColor, 0.85) : "#ffffff"}
              stroke={border}
              strokeWidth={block.thickEvery && (rowIndex % block.thickEvery === 0 || columnIndex % block.thickEvery === 0) ? 0.026 : 0.01}
            />,
          ];
          if (cell.style === "circle") {
            items.push(
              <ellipse
                key={`circle-${key}-${rowIndex}-${columnIndex}`}
                cx={cell.rect.x + cell.rect.w / 2}
                cy={cell.rect.y + cell.rect.h / 2}
                rx={cell.rect.w * 0.36}
                ry={cell.rect.h * 0.36}
                fill="none"
                stroke={design.gridColor}
                strokeWidth={0.015}
              />
            );
          }
          if (cell.text) {
            items.push(
              <text
                key={`cell-text-${key}-${rowIndex}-${columnIndex}`}
                x={cell.rect.x + cell.rect.w / 2}
                y={cell.rect.y + cell.rect.h / 2 + cell.size * 0.36}
                fontSize={cell.size}
                fill={design.gridColor}
                textAnchor="middle"
              >
                {cell.text}
              </text>
            );
          }
          if (cell.sub) {
            items.push(
              <text
                key={`cell-sub-${key}-${rowIndex}-${columnIndex}`}
                x={cell.rect.x + block.cell * 0.08}
                y={cell.rect.y + block.cell * 0.24}
                fontSize={cell.subSize ?? cell.size * 0.5}
                fill={tintColor(design.gridColor, 0.3)}
              >
                {cell.sub}
              </text>
            );
          }
          return items;
        })
      );
    }

    if (block.type === "figure") {
      const { rect } = block;
      const sx = rect.w / 100;
      const sy = rect.h / 100;
      const unit = Math.min(sx, sy);
      return block.shapes.map((shape, index) => {
        if (shape.kind === "rect") {
          return (
            <rect
              key={`figure-${key}-${index}`}
              x={rect.x + shape.x * sx}
              y={rect.y + shape.y * sy}
              width={shape.w * sx}
              height={shape.h * sy}
              rx={(shape.rx ?? 0) * unit}
              fill={tone(shape.fill)}
              stroke={tone(shape.stroke)}
              strokeWidth={(shape.width ?? 1) * unit}
            />
          );
        }
        if (shape.kind === "circle") {
          return (
            <circle
              key={`figure-${key}-${index}`}
              cx={rect.x + shape.cx * sx}
              cy={rect.y + shape.cy * sy}
              r={shape.r * unit}
              fill={tone(shape.fill)}
              stroke={tone(shape.stroke)}
              strokeWidth={(shape.width ?? 1) * unit}
            />
          );
        }
        if (shape.kind === "line") {
          return (
            <line
              key={`figure-${key}-${index}`}
              x1={rect.x + shape.x1 * sx}
              y1={rect.y + shape.y1 * sy}
              x2={rect.x + shape.x2 * sx}
              y2={rect.y + shape.y2 * sy}
              stroke={tone(shape.stroke ?? "ink")}
              strokeWidth={(shape.width ?? 1) * unit}
              strokeLinecap="round"
            />
          );
        }
        if (shape.kind === "polygon") {
          return (
            <polygon
              key={`figure-${key}-${index}`}
              points={shape.points.map(([x, y]) => `${rect.x + x * sx},${rect.y + y * sy}`).join(" ")}
              fill={tone(shape.fill)}
              stroke={tone(shape.stroke)}
              strokeWidth={(shape.width ?? 1) * unit}
            />
          );
        }
        return (
          <text
            key={`figure-${key}-${index}`}
            x={rect.x + shape.x * sx}
            y={rect.y + shape.y * sy}
            fontSize={(shape.size ?? 4) * unit}
            fontWeight={shape.bold ? 700 : 400}
            fill={tone(shape.tone ?? "ink")}
            textAnchor={shape.align === "center" ? "middle" : shape.align === "right" ? "end" : "start"}
            dominantBaseline="middle"
          >
            {shape.text}
          </text>
        );
      });
    }

    if (block.type === "table") {
      const items: ReactNode[] = [];
      if (block.header) {
        block.header.cells.forEach((cell, index) => {
          cell.lines.forEach((line, lineIndex) => {
            items.push(
              <text
                key={`thead-${key}-${index}-${lineIndex}`}
                x={line.x}
                y={line.y}
                fontSize={line.size}
                fontWeight={700}
                fill={tintColor(design.gridColor, 0.2)}
              >
                {line.text}
              </text>
            );
          });
        });
        const last = block.header.cells[block.header.cells.length - 1];
        if (last) {
          items.push(
            <line
              key={`thead-rule-${key}`}
              x1={block.x}
              y1={block.y + block.header.height}
              x2={last.x + last.w}
              y2={block.y + block.header.height}
              stroke={soft}
              strokeWidth={0.008}
            />
          );
        }
      }

      block.rows.forEach((row, rowIndex) => {
        row.cells.forEach((cell, cellIndex) => {
          if (row.blanks[cellIndex]) {
            items.push(
              <line
                key={`blank-${key}-${rowIndex}-${cellIndex}`}
                x1={cell.x + 0.03}
                y1={row.y + row.h - 0.04}
                x2={cell.x + cell.w - 0.03}
                y2={row.y + row.h - 0.04}
                stroke={soft}
                strokeWidth={0.006}
              />
            );
          } else {
            cell.lines.forEach((line, lineIndex) => {
              items.push(
                <text
                  key={`cell-${key}-${rowIndex}-${cellIndex}-${lineIndex}`}
                  x={line.x}
                  y={line.y}
                  fontSize={line.size}
                  fill={design.gridColor}
                >
                  {line.text}
                </text>
              );
            });
          }
        });
      });
      return items;
    }

    return null;
  };

  layout.blocks.forEach((block, index) => {
    nodes.push(...[drawBlock(block, index)].flat(3).filter(Boolean) as ReactNode[]);
  });

  return <g fontFamily={font}>{nodes}</g>;
}
