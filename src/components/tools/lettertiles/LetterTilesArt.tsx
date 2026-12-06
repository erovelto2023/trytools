"use client";

import type { ReactNode } from "react";
import type { DesignSpec } from "@/lib/word-search/types";
import type { LetterTilesPuzzle } from "@/lib/lettertiles/types";
import { letterTilesLayout } from "@/lib/lettertiles/layout";
import { ANSWER_CAPTION } from "@/lib/lettertiles/pdf";
import { wrapClueText } from "@/lib/crossword/layout";
import { tintColor } from "@/lib/word-search/generator";

const FONT_FAMILY: Record<DesignSpec["font"], string> = {
  helvetica: "Helvetica, Arial, sans-serif",
  times: "'Times New Roman', Times, serif",
  courier: "'Courier New', Courier, monospace",
};

/** SVG rendition of the letter tiles board, mirroring the PDF layout. */
export default function LetterTilesArt({
  puzzle,
  design,
  solution,
}: {
  puzzle: LetterTilesPuzzle;
  design: DesignSpec;
  solution: boolean;
}) {
  const spec = puzzle.spec;
  const layout = letterTilesLayout(puzzle, design, spec.title, spec.subtitle, solution);
  const font = FONT_FAMILY[design.font];
  const border = tintColor(design.gridColor, 0.4);
  const letters = solution ? puzzle.tiles : puzzle.order.map((index) => puzzle.tiles[index]);

  const titleChars = Math.max(10, Math.floor(layout.title.w / (layout.titleFontSize * 0.55)));
  const titleLines = wrapClueText(spec.title || "Letter Tiles", titleChars).slice(0, 3);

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

  layout.tiles.forEach((rect, tileIndex) => {
    nodes.push(
      <rect
        key={`tile-${tileIndex}`}
        x={rect.x}
        y={rect.y}
        width={rect.w}
        height={rect.h}
        fill="#ffffff"
        stroke={border}
        strokeWidth={0.012}
      />
    );

    const text = letters[tileIndex] ?? "";
    Array.from(text).forEach((char, charIndex) => {
      if (char === " ") return;
      nodes.push(
        <text
          key={`tile-${tileIndex}-char-${charIndex}`}
          x={rect.x + layout.padX + (charIndex + 0.5) * layout.charW}
          y={rect.y + rect.h / 2 + layout.font * 0.34}
          fontSize={layout.font}
          fill={design.gridColor}
          textAnchor="middle"
        >
          {char}
        </text>
      );
    });
  });

  if (layout.answerCaption) {
    nodes.push(
      <text
        key="answer-caption"
        x={layout.answerCaption.x + layout.answerCaption.w / 2}
        y={layout.answerCaption.y + layout.answerCaptionFontSize * 0.95}
        fontSize={layout.answerCaptionFontSize}
        fill={tintColor(design.gridColor, 0.4)}
        textAnchor="middle"
      >
        {ANSWER_CAPTION}
      </text>
    );
  }

  (layout.answerTiles ?? []).forEach((rect, index) => {
    nodes.push(
      <rect
        key={`answer-${index}`}
        x={rect.x}
        y={rect.y}
        width={rect.w}
        height={rect.h}
        fill="none"
        stroke={border}
        strokeWidth={0.008}
      />
    );
  });

  if (layout.phrase) {
    const chars = Math.max(16, Math.floor(layout.phrase.w / (layout.phraseFontSize * 0.5)));
    wrapClueText(puzzle.phrase, chars).forEach((line, index) => {
      nodes.push(
        <text
          key={`phrase-${index}`}
          x={layout.phrase!.x + layout.phrase!.w / 2}
          y={layout.phrase!.y + index * layout.phraseFontSize * 1.5 + layout.phraseFontSize * 0.95}
          fontSize={layout.phraseFontSize}
          fontWeight={700}
          fill={tintColor(design.gridColor, 0.15)}
          textAnchor="middle"
        >
          {line}
        </text>
      );
    });
  }

  return <g fontFamily={font}>{nodes}</g>;
}
