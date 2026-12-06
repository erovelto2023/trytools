"use client";

import type { ReactNode } from "react";
import type { DesignSpec } from "@/lib/word-search/types";
import type { NumberBlocksPuzzle } from "@/lib/numberblocks/types";
import { numberBlocksLayout } from "@/lib/numberblocks/layout";
import { ANSWER_NOTE } from "@/lib/numberblocks/presets";
import { wrapClueText } from "@/lib/crossword/layout";
import { tintColor } from "@/lib/word-search/generator";

const FONT_FAMILY: Record<DesignSpec["font"], string> = {
  helvetica: "Helvetica, Arial, sans-serif",
  times: "'Times New Roman', Times, serif",
  courier: "'Courier New', Courier, monospace",
};

/** SVG rendition of the number block grid, mirroring the PDF layout. */
export default function NumberBlocksArt({
  puzzle,
  design,
  solution,
}: {
  puzzle: NumberBlocksPuzzle;
  design: DesignSpec;
  solution: boolean;
}) {
  const spec = puzzle.spec;
  const layout = numberBlocksLayout(puzzle, design, spec.title, spec.subtitle, solution);
  const font = FONT_FAMILY[design.font];
  const border = tintColor(design.gridColor, 0.45);
  const totalFill = tintColor(design.gridColor, 0.9);

  const titleChars = Math.max(10, Math.floor(layout.title.w / (layout.titleFontSize * 0.55)));
  const titleLines = wrapClueText(spec.title || "Number Blocks", titleChars).slice(0, 3);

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

  layout.cells.forEach((line, row) => {
    line.forEach((rect, column) => {
      nodes.push(
        <rect
          key={`cell-${row}-${column}`}
          x={rect.x}
          y={rect.y}
          width={rect.w}
          height={rect.h}
          fill="#ffffff"
          stroke={border}
          strokeWidth={Math.max(0.008, layout.cell * 0.022)}
        />
      );

      const reveal = solution || puzzle.given[row][column];
      if (!reveal) return;
      nodes.push(
        <text
          key={`number-${row}-${column}`}
          x={rect.x + rect.w / 2}
          y={rect.y + rect.h / 2 + layout.numberFont * 0.36}
          fontSize={layout.numberFont}
          fontWeight={solution ? 400 : 700}
          fill={design.gridColor}
          textAnchor="middle"
        >
          {puzzle.grid[row][column]}
        </text>
      );
    });
  });

  layout.rowTotals.forEach((rect, row) => {
    nodes.push(
      <rect key={`row-total-bg-${row}`} x={rect.x} y={rect.y} width={rect.w} height={rect.h} fill={totalFill} stroke={border} strokeWidth={0.012} />,
      <text
        key={`row-total-${row}`}
        x={rect.x + rect.w / 2}
        y={rect.y + rect.h / 2 + layout.totalFont * 0.36}
        fontSize={layout.totalFont}
        fontWeight={700}
        fill={design.gridColor}
        textAnchor="middle"
      >
        {puzzle.rowSums[row]}
      </text>
    );
  });

  layout.colTotals.forEach((rect, column) => {
    nodes.push(
      <rect
        key={`col-total-bg-${column}`}
        x={rect.x}
        y={rect.y}
        width={rect.w}
        height={rect.h}
        fill={totalFill}
        stroke={border}
        strokeWidth={0.012}
      />,
      <text
        key={`col-total-${column}`}
        x={rect.x + rect.w / 2}
        y={rect.y + rect.h / 2 + layout.totalFont * 0.36}
        fontSize={layout.totalFont}
        fontWeight={700}
        fill={design.gridColor}
        textAnchor="middle"
      >
        {puzzle.colSums[column]}
      </text>
    );
  });

  nodes.push(
    <rect
      key="corner"
      x={layout.corner.x}
      y={layout.corner.y}
      width={layout.corner.w}
      height={layout.corner.h}
      fill={totalFill}
      stroke={border}
      strokeWidth={0.012}
    />,
    <text
      key="corner-symbol"
      x={layout.corner.x + layout.corner.w / 2}
      y={layout.corner.y + layout.corner.h / 2 + layout.totalFont * 0.36}
      fontSize={layout.totalFont}
      fill={tintColor(design.gridColor, 0.35)}
      textAnchor="middle"
    >
      Σ
    </text>
  );

  if (layout.solutionNote) {
    nodes.push(
      <text
        key="solution-note"
        x={layout.solutionNote.x + layout.solutionNote.w / 2}
        y={layout.solutionNote.y + layout.solutionNoteFont}
        fontSize={layout.solutionNoteFont}
        fill={tintColor(design.gridColor, 0.35)}
        textAnchor="middle"
      >
        {ANSWER_NOTE}
      </text>
    );
  }

  return <g fontFamily={font}>{nodes}</g>;
}
