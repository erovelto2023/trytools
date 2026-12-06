"use client";

import type { ReactNode } from "react";
import type { DesignSpec } from "@/lib/word-search/types";
import type { DoublePuzzle } from "@/lib/double/types";
import { doubleLayout } from "@/lib/double/layout";
import { wrapClueText } from "@/lib/crossword/layout";
import { tintColor } from "@/lib/word-search/generator";

const FONT_FAMILY: Record<DesignSpec["font"], string> = {
  helvetica: "Helvetica, Arial, sans-serif",
  times: "'Times New Roman', Times, serif",
  courier: "'Courier New', Courier, monospace",
};

/** SVG rendition of a double puzzle page, mirroring the PDF layout. */
export default function DoubleArt({
  puzzle,
  design,
  solution,
}: {
  puzzle: DoublePuzzle;
  design: DesignSpec;
  solution: boolean;
}) {
  const spec = puzzle.spec;
  const layout = doubleLayout(puzzle, design, spec.title, spec.subtitle);
  const font = FONT_FAMILY[design.font];
  const border = tintColor(design.gridColor, 0.35);
  const muted = tintColor(design.gridColor, 0.3);

  const titleChars = Math.max(10, Math.floor(layout.title.w / (layout.titleFontSize * 0.55)));
  const titleLines = wrapClueText(spec.title || "Double Puzzle", titleChars).slice(0, 3);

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

  layout.entries.forEach((entry) => {
    const text = solution ? entry.word.answer : entry.word.scrambled;
    const highlight = solution ? entry.answerKeyIndex : entry.keyIndex;
    const advance = entry.wordFontSize * 0.66 + entry.wordFontSize * 0.16;
    const baseline = entry.y + entry.wordFontSize * 1.02;

    nodes.push(
      <text
        key={`word-${entry.index}`}
        x={entry.x + 0.05}
        y={baseline}
        fontSize={entry.wordFontSize}
        fill={design.gridColor}
        letterSpacing={entry.wordFontSize * 0.16}
      >
        {text}
      </text>
    );

    if (highlight >= 0 && entry.word.keyLetter) {
      const centreX = entry.x + 0.05 + highlight * advance + entry.wordFontSize * 0.32;
      const centreY = baseline - entry.wordFontSize * 0.37;
      const rx = entry.wordFontSize * 0.5;
      const ry = entry.wordFontSize * 0.56;

      nodes.push(
        <ellipse
          key={`circle-${entry.index}`}
          cx={centreX}
          cy={centreY}
          rx={rx}
          ry={ry}
          fill="none"
          stroke={border}
          strokeWidth={0.01}
        />
      );

      if (entry.word.slot !== null) {
        nodes.push(
          <text
            key={`slot-${entry.index}`}
            x={centreX}
            y={centreY - ry - entry.clueFontSize * 0.42}
            fontSize={entry.clueFontSize * 0.86}
            fontWeight={700}
            fill={design.titleColor}
            textAnchor="middle"
          >
            {entry.word.slot}
          </text>
        );
      }
    }

    entry.clueLines.forEach((line, index) => {
      nodes.push(
        <text
          key={`clue-${entry.index}-${index}`}
          x={entry.x + 0.05}
          y={entry.y + entry.wordFontSize * 1.7 + index * entry.clueFontSize * 1.3}
          fontSize={entry.clueFontSize}
          fill={muted}
        >
          {line}
        </text>
      );
    });
  });

  if (layout.phrase) {
    const phrase = layout.phrase;
    nodes.push(
      <text
        key="phrase-heading"
        x={phrase.rect.x}
        y={phrase.rect.y + phrase.headingSize * 0.92}
        fontSize={phrase.headingSize}
        fontWeight={700}
        fill={design.titleColor}
      >
        FINAL PHRASE
      </text>,
      <text
        key="phrase-hint"
        x={phrase.rect.x}
        y={phrase.rect.y + phrase.headingSize * 1.15 + phrase.headingSize * 0.62}
        fontSize={phrase.headingSize * 0.62}
        fill={border}
      >
        Write the circled letters in the numbered blanks.
      </text>
    );

    phrase.rows.forEach((row, rowIndex) => {
      row.blanks.forEach((blank, blankIndex) => {
        nodes.push(
          <rect
            key={`blank-${rowIndex}-${blankIndex}`}
            x={blank.x}
            y={blank.y + blank.size * 0.36}
            width={blank.size}
            height={blank.size}
            fill="none"
            stroke={border}
            strokeWidth={0.012}
          />
        );
        nodes.push(
          <text
            key={`blank-number-${rowIndex}-${blankIndex}`}
            x={blank.x + 0.015}
            y={blank.y + blank.size * 0.32}
            fontSize={phrase.numberSize}
            fill={tintColor(design.gridColor, 0.2)}
          >
            {blank.number}
          </text>
        );
        if (solution) {
          nodes.push(
            <text
              key={`blank-letter-${rowIndex}-${blankIndex}`}
              x={blank.x + blank.size / 2}
              y={blank.y + blank.size * 0.36 + blank.size * 0.72}
              fontSize={blank.size * 0.55}
              fontWeight={700}
              fill={design.gridColor}
              textAnchor="middle"
            >
              {blank.letter}
            </text>
          );
        }
      });
    });
  }

  return <g fontFamily={font}>{nodes}</g>;
}
