"use client";

import type { ReactNode } from "react";
import type { DesignSpec } from "@/lib/word-search/types";
import type { FallenPuzzle } from "@/lib/fallen/types";
import { fallenLayout } from "@/lib/fallen/layout";
import { wrapClueText } from "@/lib/crossword/layout";
import { tintColor } from "@/lib/word-search/generator";

const FONT_FAMILY: Record<DesignSpec["font"], string> = {
  helvetica: "Helvetica, Arial, sans-serif",
  times: "'Times New Roman', Times, serif",
  courier: "'Courier New', Courier, monospace",
};

/** SVG rendition of a fallen phrase billboard, mirroring the PDF layout. */
export default function FallenArt({
  puzzle,
  design,
  solution,
}: {
  puzzle: FallenPuzzle;
  design: DesignSpec;
  solution: boolean;
}) {
  const spec = puzzle.spec;
  const layout = fallenLayout(puzzle, design, spec.title, spec.subtitle, solution);
  const font = FONT_FAMILY[design.font];
  const border = tintColor(design.gridColor, 0.35);
  const { grid } = layout;
  const cell = grid.cell;

  const titleChars = Math.max(10, Math.floor(layout.title.w / (layout.titleFontSize * 0.55)));
  const titleLines = wrapClueText(spec.title || "Fallen Phrase", titleChars).slice(0, 3);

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

  if (layout.subtitle && spec.subtitle.trim()) {
    nodes.push(
      <text
        key="subtitle"
        x={layout.subtitle.x + layout.subtitle.w / 2}
        y={layout.subtitle.y + layout.subtitleFontSize * 0.95}
        fontSize={layout.subtitleFontSize}
        fill={design.titleColor}
        textAnchor="middle"
      >
        {spec.subtitle}
      </text>
    );
  }

  if (layout.instructions) {
    const chars = Math.max(20, Math.floor(layout.instructions.w / (layout.instructionFontSize * 0.52)));
    wrapClueText(design.instructionsText, chars)
      .slice(0, 2)
      .forEach((line, index) => {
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
  }

  puzzle.cells.forEach((cellData) => {
    const x = grid.x + cellData.column * cell;
    const y = grid.y + cellData.row * cell;

    // Spaces print as solid black squares; row-end padding is not drawn.
    if (cellData.kind === "space") {
      nodes.push(
        <rect
          key={`gap-${cellData.row}-${cellData.column}`}
          x={x}
          y={y}
          width={cell}
          height={cell}
          fill="#111111"
        />
      );
      return;
    }
    if (cellData.kind === "empty") {
      nodes.push(
        <rect
          key={`gap-${cellData.row}-${cellData.column}`}
          x={x}
          y={y}
          width={cell}
          height={cell}
          fill={tintColor(design.gridColor, 0.95)}
        />
      );
      return;
    }

    nodes.push(
      <rect
        key={`cell-${cellData.row}-${cellData.column}`}
        x={x}
        y={y}
        width={cell}
        height={cell}
        fill="#ffffff"
        stroke={border}
        strokeWidth={0.01}
      />
    );

    const print = cellData.kind === "punct" || cellData.revealed || solution;
    if (print) {
      nodes.push(
        <text
          key={`char-${cellData.row}-${cellData.column}`}
          x={x + cell / 2}
          y={y + cell * 0.72}
          fontSize={cell * 0.52}
          fontWeight={cellData.revealed || solution ? 700 : 400}
          fill={cellData.kind === "punct" ? tintColor(design.gridColor, 0.25) : design.gridColor}
          textAnchor="middle"
        >
          {cellData.char}
        </text>
      );
    }
  });

  layout.piles.forEach((pile) => {
    pile.letters.forEach((letter, index) => {
      nodes.push(
        <text
          key={`pile-${pile.column}-${index}`}
          x={pile.centerX}
          y={pile.top + index * pile.lineHeight}
          fontSize={pile.fontSize}
          fill={tintColor(design.gridColor, 0.2)}
          textAnchor="middle"
        >
          {letter}
        </text>
      );
    });
  });

  return <g fontFamily={font}>{nodes}</g>;
}
