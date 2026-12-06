"use client";

import type { ReactNode } from "react";
import type { DesignSpec } from "@/lib/word-search/types";
import type { CryptogramPuzzle } from "@/lib/cryptogram/types";
import { cryptogramLayout } from "@/lib/cryptogram/layout";
import { wrapClueText } from "@/lib/crossword/layout";
import { tintColor } from "@/lib/word-search/generator";

const FONT_FAMILY: Record<DesignSpec["font"], string> = {
  helvetica: "Helvetica, Arial, sans-serif",
  times: "'Times New Roman', Times, serif",
  courier: "'Courier New', Courier, monospace",
};

/** SVG rendition of the cryptogram, mirroring the PDF layout. */
export default function CryptogramArt({
  puzzle,
  design,
  solution,
}: {
  puzzle: CryptogramPuzzle;
  design: DesignSpec;
  solution: boolean;
}) {
  const spec = puzzle.spec;
  const layout = cryptogramLayout(puzzle, design, spec.title, spec.subtitle, solution);
  const font = FONT_FAMILY[design.font];
  const border = tintColor(design.gridColor, 0.4);

  const titleChars = Math.max(10, Math.floor(layout.title.w / (layout.titleFontSize * 0.55)));
  const titleLines = wrapClueText(spec.title || "Cryptogram", titleChars).slice(0, 3);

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

  layout.cells.forEach((cell, index) => {
    if (cell.box) {
      nodes.push(
        <rect
          key={`box-${index}`}
          x={cell.box.x}
          y={cell.box.y}
          width={cell.box.w}
          height={cell.box.h}
          fill="#ffffff"
          stroke={border}
          strokeWidth={0.008}
        />
      );
    }

    if (cell.cipher) {
      nodes.push(
        <text
          key={`cipher-${index}`}
          x={cell.x + layout.cellW / 2 - layout.cellGap / 2}
          y={cell.y}
          fontSize={layout.cipherFont}
          fill={tintColor(design.gridColor, 0.3)}
          textAnchor="middle"
        >
          {cell.cipher}
        </text>
      );

      if (cell.given && cell.box) {
        nodes.push(
          <text
            key={`given-${index}`}
            x={cell.box.x + cell.box.w / 2}
            y={cell.box.y + cell.box.h * 0.76}
            fontSize={layout.boxH * 0.74}
            fontWeight={700}
            fill={design.gridColor}
            textAnchor="middle"
          >
            {cell.char}
          </text>
        );
      }
    } else {
      nodes.push(
        <text
          key={`char-${index}`}
          x={cell.x + layout.cellW / 2}
          y={cell.y}
          fontSize={layout.cipherFont}
          fill={design.gridColor}
          textAnchor="middle"
        >
          {cell.char}
        </text>
      );
    }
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

  if (layout.keyLabel && layout.key) {
    nodes.push(
      <text
        key="key-label"
        x={layout.keyLabel.x + layout.keyLabel.w / 2}
        y={layout.keyLabel.y + layout.key.fontSize}
        fontSize={layout.key.fontSize}
        fontWeight={700}
        fill={tintColor(design.gridColor, 0.35)}
        textAnchor="middle"
      >
        Cipher key
      </text>
    );

    layout.key.entries.forEach((entry) => {
      nodes.push(
        <text
          key={`key-${entry.letter}`}
          x={entry.x}
          y={entry.y}
          fontSize={layout.key!.fontSize}
          fill={tintColor(design.gridColor, 0.25)}
          textAnchor="middle"
        >
          {entry.letter} = {entry.symbol}
        </text>
      );
    });
  }

  return <g fontFamily={font}>{nodes}</g>;
}
