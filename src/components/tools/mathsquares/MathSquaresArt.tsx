"use client";

import type { ReactNode } from "react";
import type { DesignSpec } from "@/lib/word-search/types";
import type { MathSquarePuzzle } from "@/lib/mathsquares/types";
import { mathSquaresLayout } from "@/lib/mathsquares/layout";
import { ANSWER_NOTE, operatorGlyph } from "@/lib/mathsquares/presets";
import { wrapClueText } from "@/lib/crossword/layout";
import { tintColor } from "@/lib/word-search/generator";

const FONT_FAMILY: Record<DesignSpec["font"], string> = {
  helvetica: "Helvetica, Arial, sans-serif",
  times: "'Times New Roman', Times, serif",
  courier: "'Courier New', Courier, monospace",
};

/** SVG rendition of a math squares board, mirroring the PDF layout. */
export default function MathSquaresArt({
  puzzle,
  design,
  solution,
}: {
  puzzle: MathSquarePuzzle;
  design: DesignSpec;
  solution: boolean;
}) {
  const spec = puzzle.spec;
  const layout = mathSquaresLayout(puzzle, design, spec.title, spec.subtitle, solution);
  const font = FONT_FAMILY[design.font];
  const border = tintColor(design.gridColor, 0.35);
  const totalFill = tintColor(design.gridColor, 0.88);
  const numberSize = layout.cell * 0.5;
  const operatorSize = Math.min(layout.cell * 0.62, layout.gap * 1.15);

  const titleChars = Math.max(10, Math.floor(layout.title.w / (layout.titleFontSize * 0.55)));
  const titleLines = wrapClueText(spec.title || "Math Squares", titleChars).slice(0, 3);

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

  if (layout.answerNote) {
    const chars = Math.max(24, Math.floor(layout.answerNote.w / (layout.answerNoteFontSize * 0.5)));
    wrapClueText(ANSWER_NOTE, chars)
      .slice(0, 2)
      .forEach((line, index) => {
        nodes.push(
          <text
            key={`answer-note-${index}`}
            x={layout.answerNote!.x + layout.answerNote!.w / 2}
            y={layout.answerNote!.y + layout.answerNoteFontSize * 0.95 + index * layout.answerNoteFontSize * 1.4}
            fontSize={layout.answerNoteFontSize}
            fill={tintColor(design.gridColor, 0.4)}
            textAnchor="middle"
          >
            {line}
          </text>
        );
      });
  }

  puzzle.cells.forEach((line, row) => {
    line.forEach((value, column) => {
      const rect = layout.cells[row][column];
      nodes.push(
        <rect
          key={`cell-${row}-${column}`}
          x={rect.x}
          y={rect.y}
          width={rect.w}
          height={rect.h}
          fill="#ffffff"
          stroke={border}
          strokeWidth={0.01}
        />
      );
      if (!puzzle.given[row][column] && !solution) return;
      nodes.push(
        <text
          key={`value-${row}-${column}`}
          x={rect.x + rect.w / 2}
          y={rect.y + rect.h / 2 + numberSize * 0.34}
          fontSize={numberSize}
          fontWeight={puzzle.given[row][column] ? 700 : 400}
          fill={design.gridColor}
          textAnchor="middle"
        >
          {value}
        </text>
      );
    });
  });

  layout.rowTotals.forEach((rect, row) => {
    nodes.push(
      <g key={`row-total-${row}`}>
        <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} fill={totalFill} stroke={border} strokeWidth={0.01} />
        <text
          x={rect.x + rect.w / 2}
          y={rect.y + rect.h / 2 + numberSize * 0.34}
          fontSize={numberSize}
          fontWeight={700}
          fill={design.gridColor}
          textAnchor="middle"
        >
          {puzzle.rowTotals[row]}
        </text>
      </g>
    );
  });

  layout.colTotals.forEach((rect, column) => {
    nodes.push(
      <g key={`col-total-${column}`}>
        <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} fill={totalFill} stroke={border} strokeWidth={0.01} />
        <text
          x={rect.x + rect.w / 2}
          y={rect.y + rect.h / 2 + numberSize * 0.34}
          fontSize={numberSize}
          fontWeight={700}
          fill={design.gridColor}
          textAnchor="middle"
        >
          {puzzle.colTotals[column]}
        </text>
      </g>
    );
  });

  puzzle.rowOps.forEach((ops, row) => {
    ops.forEach((op, column) => {
      const rect = layout.rowGaps[row][column];
      nodes.push(
        <text
          key={`row-op-${row}-${column}`}
          x={rect.x + rect.w / 2}
          y={rect.y + rect.h / 2 + operatorSize * 0.34}
          fontSize={operatorSize}
          fontWeight={700}
          fill={tintColor(design.gridColor, 0.15)}
          textAnchor="middle"
        >
          {operatorGlyph(op)}
        </text>
      );
    });
  });

  puzzle.colOps.forEach((ops, column) => {
    ops.forEach((op, row) => {
      const rect = layout.colGaps[column][row];
      nodes.push(
        <text
          key={`col-op-${column}-${row}`}
          x={rect.x + rect.w / 2}
          y={rect.y + rect.h / 2 + operatorSize * 0.34}
          fontSize={operatorSize}
          fontWeight={700}
          fill={tintColor(design.gridColor, 0.15)}
          textAnchor="middle"
        >
          {operatorGlyph(op)}
        </text>
      );
    });
  });

  return <g fontFamily={font}>{nodes}</g>;
}
