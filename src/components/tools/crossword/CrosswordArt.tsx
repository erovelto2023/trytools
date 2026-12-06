"use client";

import type { ReactNode } from "react";
import type { DesignSpec } from "@/lib/word-search/types";
import type { CrosswordPuzzle } from "@/lib/crossword/types";
import { crosswordLayout, wrapClueText } from "@/lib/crossword/layout";
import { tintColor } from "@/lib/word-search/generator";

const FONT_FAMILY: Record<DesignSpec["font"], string> = {
  helvetica: "Helvetica, Arial, sans-serif",
  times: "'Times New Roman', Times, serif",
  courier: "'Courier New', Courier, monospace",
};

/** SVG rendition of a crossword page, mirroring the PDF layout. */
export default function CrosswordArt({
  puzzle,
  design,
  solution,
}: {
  puzzle: CrosswordPuzzle;
  design: DesignSpec;
  solution: boolean;
}) {
  const spec = puzzle.spec;
  const layout = crosswordLayout(puzzle, design, spec.title, spec.subtitle);
  const font = FONT_FAMILY[design.font];
  const border = tintColor(design.gridColor, 0.35);
  const numberInk = tintColor(design.gridColor, 0.1);

  const titleLines = wrapClueText(
    spec.title || "Crossword",
    Math.max(10, Math.floor(layout.title.w / (layout.titleFontSize * 0.55)))
  );

  const clueColumns: { heading: string; entries: typeof layout.across; rect: { x: number; y: number; w: number; h: number } }[] =
    layout.clues
      ? [
          { heading: "ACROSS", entries: layout.across, rect: layout.clues.across },
          { heading: "DOWN", entries: layout.down, rect: layout.clues.down },
        ]
      : [];

  return (
    <g fontFamily={font}>
      {layout.header && design.headerImage ? (
        <image
          href={design.headerImage}
          x={layout.header.x}
          y={layout.header.y}
          width={layout.header.w}
          height={layout.header.h}
          preserveAspectRatio="xMidYMid meet"
        />
      ) : null}

      {titleLines.slice(0, 3).map((line, index) => (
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
      ))}

      {layout.subtitle && spec.subtitle.trim() ? (
        <text
          x={layout.subtitle.x + layout.subtitle.w / 2}
          y={layout.subtitle.y + layout.subtitleFontSize * 0.95}
          fontSize={layout.subtitleFontSize}
          fill={design.titleColor}
          textAnchor="middle"
        >
          {spec.subtitle}
        </text>
      ) : null}

      {layout.instructions ? (
        <g fill={tintColor(design.gridColor, 0.35)}>
          {wrapClueText(
            design.instructionsText,
            Math.max(20, Math.floor(layout.instructions.w / (layout.instructionFontSize * 0.52)))
          )
            .slice(0, 2)
            .map((line, index) => (
              <text
                key={`hint-${index}`}
                x={layout.instructions!.x + layout.instructions!.w / 2}
                y={layout.instructions!.y + layout.instructionFontSize * 0.95 + index * layout.instructionFontSize * 1.45}
                fontSize={layout.instructionFontSize}
                textAnchor="middle"
              >
                {line}
              </text>
            ))}
        </g>
      ) : null}

      {Array.from({ length: puzzle.rows }, (_, row) =>
        Array.from({ length: puzzle.cols }, (_, col) => {
          const cell = puzzle.cells[row]?.[col];
          if (!cell?.letter) return null;
          const x = layout.grid.x + col * layout.cell;
          const y = layout.grid.y + row * layout.cell;
          return (
            <g key={`cell-${row}-${col}`}>
              <rect
                x={x}
                y={y}
                width={layout.cell}
                height={layout.cell}
                fill="#ffffff"
                stroke={border}
                strokeWidth={0.012}
              />
              {cell.number ? (
                <text x={x + layout.cell * 0.08} y={y + layout.cell * 0.34} fontSize={Math.max(0.045, layout.cell * 0.26)} fill={numberInk}>
                  {cell.number}
                </text>
              ) : null}
              {solution ? (
                <text
                  x={x + layout.cell / 2}
                  y={y + layout.cell * 0.76}
                  fontSize={Math.max(0.05, layout.cell * 0.58)}
                  fontWeight={700}
                  fill={design.gridColor}
                  textAnchor="middle"
                >
                  {cell.letter}
                </text>
              ) : null}
            </g>
          );
        })
      )}

      {clueColumns.map(({ heading, entries, rect }) => {
        let cursor = rect.y + layout.clueHeadingSize * 1.55;
        const nodes: ReactNode[] = [];
        for (const entry of entries) {
          for (const line of entry.lines) {
            if (cursor + layout.clueLineHeight > rect.y + rect.h + 0.02) break;
            nodes.push(
              <text
                key={`clue-${heading}-${entry.number}-${cursor.toFixed(3)}`}
                x={rect.x}
                y={cursor + layout.clueLineHeight * 0.78}
                fontSize={layout.clueFontSize}
                fill={design.gridColor}
              >
                {line}
              </text>
            );
            cursor += layout.clueLineHeight;
          }
          cursor += layout.clueFontSize * 0.34;
        }

        return (
          <g key={`clues-${heading}`}>
            <text
              x={rect.x}
              y={rect.y + layout.clueHeadingSize * 0.92}
              fontSize={layout.clueHeadingSize}
              fontWeight={700}
              fill={design.titleColor}
            >
              {heading}
            </text>
            <line
              x1={rect.x}
              y1={rect.y + layout.clueHeadingSize * 1.15}
              x2={rect.x + rect.w}
              y2={rect.y + layout.clueHeadingSize * 1.15}
              stroke={border}
              strokeWidth={0.008}
            />
            {nodes}
          </g>
        );
      })}
    </g>
  );
}
