"use client";

import type { DesignSpec, Puzzle } from "@/lib/word-search/types";
import { capsulePoints, listWordsFor, placementGeometry, tintColor } from "@/lib/word-search/generator";
import CrosswordArt from "@/components/tools/crossword/CrosswordArt";
import DoubleArt from "@/components/tools/double/DoubleArt";
import FallenArt from "@/components/tools/fallen/FallenArt";
import MathSquaresArt from "@/components/tools/mathsquares/MathSquaresArt";
import LetterTilesArt from "@/components/tools/lettertiles/LetterTilesArt";
import CryptogramArt from "@/components/tools/cryptogram/CryptogramArt";
import NumberBlocksArt from "@/components/tools/numberblocks/NumberBlocksArt";
import WordLabArt from "@/components/tools/wordlab/WordLabArt";
import { CardOpsGroup, CardSheetGroup } from "@/components/tools/cards/CardSheetArt";
import { layoutFor, pageSizeFor, letterFor } from "@/lib/word-search/layout";
import { paletteFor } from "@/lib/word-search/presets";
import { decorativeShapes } from "@/lib/word-search/patterns";
import type { PdfPage } from "@/lib/word-search/pdf";

const FONT_FAMILY: Record<DesignSpec["font"], string> = {
  helvetica: "Helvetica, Arial, sans-serif",
  times: "'Times New Roman', Times, serif",
  courier: "'Courier New', Courier, monospace",
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function wrapText(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
    if (lines.length === maxLines) break;
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines.length ? lines : [text];
}

function Border({ design, width, height, margin }: { design: DesignSpec; width: number; height: number; margin: number }) {
  if (design.border === "none") return null;
  const inset = margin * 0.5;
  const color = design.borderColor;
  const common = { fill: "none", stroke: color };

  if (design.border === "frame") {
    return <rect x={inset} y={inset} width={width - inset * 2} height={height - inset * 2} {...common} strokeWidth={0.018} />;
  }
  if (design.border === "double") {
    return (
      <g>
        <rect x={inset} y={inset} width={width - inset * 2} height={height - inset * 2} {...common} strokeWidth={0.022} />
        <rect
          x={inset + 0.07}
          y={inset + 0.07}
          width={width - (inset + 0.07) * 2}
          height={height - (inset + 0.07) * 2}
          {...common}
          strokeWidth={0.008}
        />
      </g>
    );
  }
  if (design.border === "rounded") {
    return (
      <rect
        x={inset}
        y={inset}
        width={width - inset * 2}
        height={height - inset * 2}
        rx={0.18}
        ry={0.18}
        {...common}
        strokeWidth={0.02}
      />
    );
  }
  if (design.border === "dots") {
    const dots = [];
    const step = 0.16;
    for (let x = inset; x <= width - inset + 0.001; x += step) {
      dots.push(<circle key={`t${x.toFixed(2)}`} cx={x} cy={inset} r={0.016} {...common} strokeWidth={0.009} />);
      dots.push(<circle key={`b${x.toFixed(2)}`} cx={x} cy={height - inset} r={0.016} {...common} strokeWidth={0.009} />);
    }
    for (let y = inset; y <= height - inset + 0.001; y += step) {
      dots.push(<circle key={`l${y.toFixed(2)}`} cx={inset} cy={y} r={0.016} {...common} strokeWidth={0.009} />);
      dots.push(<circle key={`r${y.toFixed(2)}`} cx={width - inset} cy={y} r={0.016} {...common} strokeWidth={0.009} />);
    }
    return <g>{dots}</g>;
  }
  if (design.border === "waves") {
    const points = (baseY: number) => {
      const list: string[] = [];
      const segments = 60;
      for (let index = 0; index <= segments; index += 1) {
        const x = inset + ((width - inset * 2) * index) / segments;
        const y = baseY + Math.sin((x / 0.5) * Math.PI * 2) * 0.035;
        list.push(`${x.toFixed(3)},${y.toFixed(3)}`);
      }
      return list.join(" ");
    };
    return (
      <g stroke={color} fill="none" strokeWidth={0.014}>
        <polyline points={points(inset + 0.05)} />
        <polyline points={points(height - inset - 0.05)} />
      </g>
    );
  }

  const zigzag = (baseY: number) => {
    const list: string[] = [];
    const size = 0.1;
    let flip = 0;
    for (let x = inset; x <= width - inset + 0.001; x += size) {
      list.push(`${x.toFixed(3)},${(baseY + (flip % 2 === 0 ? -size / 2 : size / 2)).toFixed(3)}`);
      flip += 1;
    }
    return list.join(" ");
  };
  return (
    <g stroke={color} fill="none" strokeWidth={0.014}>
      <polyline points={zigzag(inset + 0.04)} />
      <polyline points={zigzag(height - inset - 0.04)} />
    </g>
  );
}

function PatternArt({
  design,
  rect,
  pattern,
  seed,
}: {
  design: DesignSpec;
  rect: { x: number; y: number; w: number; h: number };
  pattern: Parameters<typeof decorativeShapes>[0];
  seed: number;
}) {
  const shapes = decorativeShapes(pattern, rect, seed);
  return (
    <g stroke={design.borderColor} fill="none" strokeWidth={0.012} strokeLinecap="round">
      {shapes.map((shape, index) => {
        if (shape.kind === "circle") {
          return <circle key={index} cx={shape.cx} cy={shape.cy} r={shape.r} />;
        }
        if (shape.kind === "line") {
          return <line key={index} x1={shape.x1} y1={shape.y1} x2={shape.x2} y2={shape.y2} />;
        }
        return (
          <polygon
            key={index}
            points={shape.points.map((point) => `${point.x.toFixed(3)},${point.y.toFixed(3)}`).join(" ")}
          />
        );
      })}
    </g>
  );
}

function PuzzleArt({ puzzle, design, solution }: { puzzle: Puzzle; design: DesignSpec; solution: boolean }) {
  const { spec, grid, mask } = puzzle;
  const shaped = (spec.shape?.kind ?? "rectangle") !== "rectangle";
  const words = listWordsFor(puzzle);
  const layout = layoutFor({
    design,
    rows: spec.rows,
    cols: spec.cols,
    words,
    title: spec.title,
    subtitle: spec.subtitle,
    listNote: solution && design.showMysteryAnswers && puzzle.mystery.length > 0,
  });
  const colors = paletteFor(design.palette);
  const font = FONT_FAMILY[design.font];
  const colorsByWord = new Map<string, number>();
  puzzle.placements.forEach((placement) => colorsByWord.set(placement.word, placement.colorIndex));

  return (
    <g>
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

      {layout.title
        ? wrapText(spec.title, Math.max(6, Math.floor(layout.title.w / (layout.titleFontSize * 0.58))), 3).map(
            (line, index) => (
              <text
                key={`title-${index}`}
                x={layout.title!.x + layout.title!.w / 2}
                y={layout.title!.y + layout.titleFontSize * 0.92 + index * layout.titleFontSize * 1.18}
                fontSize={layout.titleFontSize}
                fontFamily={font}
                fontWeight={700}
                fill={design.titleColor}
                textAnchor="middle"
              >
                {line}
              </text>
            )
          )
        : null}

      {layout.subtitle
        ? wrapText(
            spec.subtitle,
            Math.max(8, Math.floor(layout.subtitle.w / (layout.subtitleFontSize * 0.62))),
            2
          ).map((line, index) => (
            <text
              key={`subtitle-${index}`}
              x={layout.subtitle!.x + layout.subtitle!.w / 2}
              y={layout.subtitle!.y + layout.subtitleFontSize * 0.95 + index * layout.subtitleFontSize * 1.3}
              fontSize={layout.subtitleFontSize}
              fontFamily={font}
              fill={design.titleColor}
              textAnchor="middle"
            >
              {line}
            </text>
          ))
        : null}

      {layout.instructions && design.showInstructions
        ? wrapText(
            design.instructionsText,
            Math.max(20, Math.floor(layout.instructions.w / (0.1 * 0.58))),
            3
          ).map((line, index) => (
            <text
              key={`hint-${index}`}
              x={layout.instructions!.x + layout.instructions!.w / 2}
              y={layout.instructions!.y + 0.09 + index * 0.135}
              fontSize={0.1}
              fontFamily={font}
              fill={tintColor(design.gridColor, 0.35)}
              textAnchor="middle"
            >
              {line}
            </text>
          ))
        : null}

      {design.gridLines ? (
        <g stroke={tintColor(design.gridColor, 0.8)} strokeWidth={0.004} fill="none">
          {shaped
            ? grid.flatMap((row, rowIndex) =>
                row.map((_, colIndex) =>
                  mask[rowIndex]?.[colIndex] ? (
                    <rect
                      key={`cell-${rowIndex}-${colIndex}`}
                      x={layout.grid.x + colIndex * layout.cell}
                      y={layout.grid.y + rowIndex * layout.cell}
                      width={layout.cell}
                      height={layout.cell}
                    />
                  ) : null
                )
              )
            : [
                ...Array.from({ length: spec.rows + 1 }, (_, row) => (
                  <line
                    key={`row-${row}`}
                    x1={layout.grid.x}
                    y1={layout.grid.y + row * layout.cell}
                    x2={layout.grid.x + layout.grid.w}
                    y2={layout.grid.y + row * layout.cell}
                  />
                )),
                ...Array.from({ length: spec.cols + 1 }, (_, col) => (
                  <line
                    key={`col-${col}`}
                    x1={layout.grid.x + col * layout.cell}
                    y1={layout.grid.y}
                    x2={layout.grid.x + col * layout.cell}
                    y2={layout.grid.y + layout.grid.h}
                  />
                )),
              ]}
        </g>
      ) : null}

      {solution && design.solutionStyle !== "none" ? (
        <g>
          {puzzle.placements.map((placement, index) => {
            const geometry = placementGeometry(placement, layout.cell, layout.cell);
            const x1 = layout.grid.x + geometry.startX;
            const y1 = layout.grid.y + geometry.startY;
            const x2 = layout.grid.x + geometry.endX;
            const y2 = layout.grid.y + geometry.endY;
            const color = colors[placement.colorIndex % colors.length];

            if (design.solutionStyle === "highlight") {
              return (
                <line
                  key={`mark-${index}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={tintColor(color, 0.35)}
                  strokeWidth={layout.cell * 0.8}
                  strokeLinecap="round"
                />
              );
            }

            const points = capsulePoints(x1, y1, x2, y2, layout.cell * 0.48);
            return (
              <polygon
                key={`mark-${index}`}
                points={points.map((point) => `${point.x.toFixed(3)},${point.y.toFixed(3)}`).join(" ")}
                fill="none"
                stroke={color}
                strokeWidth={Math.max(0.014, layout.cell * 0.065)}
                strokeLinejoin="round"
              />
            );
          })}
        </g>
      ) : null}

      <g fontFamily={font} fontWeight={700} fill={design.gridColor} textAnchor="middle">
        {grid.map((row, rowIndex) =>
          row.map((letter, colIndex) =>
            letter && mask[rowIndex]?.[colIndex] ? (
              <text
                key={`${rowIndex}-${colIndex}`}
                x={layout.grid.x + (colIndex + 0.5) * layout.cell}
                y={layout.grid.y + (rowIndex + 0.5) * layout.cell + layout.cell * 0.02}
                fontSize={Math.max(0.03, layout.cell * 0.58)}
                dominantBaseline="middle"
              >
                {letterFor(letter, design)}
              </text>
            ) : null
          )
        )}
      </g>

      {layout.wordListNote && puzzle.mystery.length > 0 ? (
        <text
          x={layout.wordListNote.x}
          y={layout.wordListNote.y + layout.wordListNote.h * 0.7}
          fontSize={layout.wordListNote.h * 0.55}
          fontFamily={font}
          fontStyle="italic"
          fill={tintColor(design.gridColor, 0.2)}
        >
          {`Not in the grid: ${puzzle.mystery.join(", ")}`}
        </text>
      ) : null}

      {layout.wordList ? (
        <g fontFamily={font}>
          {words.map((word, index) => {
            const rows = Math.ceil(words.length / layout.wordListColumns);
            const column = Math.floor(index / rows);
            const row = index % rows;
            const rowHeight = layout.wordListFontSize * 1.85;
            const totalHeight = rows * rowHeight;
            const noteOffset = layout.wordListNote ? layout.wordListNote.h : 0;
            const areaHeight = layout.wordList!.h - noteOffset;
            const x = layout.wordList!.x + column * (layout.wordList!.w / layout.wordListColumns) + 0.03;
            const y =
              layout.wordList!.y +
              noteOffset +
              Math.max(0, (areaHeight - totalHeight) / 2) +
              rowHeight / 2 +
              row * rowHeight;
            const colorIndex = colorsByWord.get(word);

            return (
              <g key={`word-${word}-${index}`}>
                {solution && design.colorizeWordList && colorIndex !== undefined ? (
                  <rect
                    x={x - 0.06}
                    y={y - rowHeight * 0.42}
                    width={word.length * layout.wordListFontSize * 0.66 + 0.16}
                    height={rowHeight * 0.78}
                    fill={tintColor(colors[colorIndex % colors.length], 0.45)}
                  />
                ) : null}
                <text
                  x={x}
                  y={y}
                  fontSize={layout.wordListFontSize}
                  fill={design.gridColor}
                  dominantBaseline="middle"
                >
                  {word}
                </text>
              </g>
            );
          })}
        </g>
      ) : null}
    </g>
  );
}

export default function PagePreview({
  design,
  page,
  pageNumber = 1,
  totalPages = 1,
}: {
  design: DesignSpec;
  page: PdfPage;
  pageNumber?: number;
  totalPages?: number;
}) {
  const { width, height } = pageSizeFor(design);
  const margin = clamp(Math.min(width, height) * 0.072, 0.26, 0.65);
  const contentW = width - margin * 2;
  const font = FONT_FAMILY[design.font];

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-auto w-full"
        role="img"
        aria-label="Printable page preview"
      >
        <rect x={0} y={0} width={width} height={height} fill={design.background || "#ffffff"} />
        {design.backgroundImage ? (
          <image
            href={design.backgroundImage}
            x={0}
            y={0}
            width={width}
            height={height}
            preserveAspectRatio="none"
            opacity={design.backgroundImageOpacity}
          />
        ) : null}

        <Border design={design} width={width} height={height} margin={margin} />

        {page.kind === "puzzle" || page.kind === "solution" ? (
          <PuzzleArt puzzle={page.puzzle} design={design} solution={page.kind === "solution"} />
        ) : null}

        {page.kind === "cover" || page.kind === "title" ? (
          <g fontFamily={font}>
            {page.kind === "cover" ? (
              <PatternArt
                design={design}
                pattern="mandala"
                seed={11}
                rect={{ x: margin, y: height * 0.52, w: width - margin * 2, h: height * 0.34 }}
              />
            ) : null}
            {wrapText(page.title || "Word Search", Math.max(8, Math.floor((width - margin * 2) / (width * 0.09))), 4).map(
              (line, index) => (
                <text
                  key={index}
                  x={width / 2}
                  y={(page.kind === "cover" ? height * 0.16 : height * 0.28) + index * width * 0.108}
                  fontSize={clamp(width * 0.09, 0.2, 0.85)}
                  fontWeight={700}
                  fill={design.titleColor}
                  textAnchor="middle"
                >
                  {line}
                </text>
              )
            )}
            {page.subtitle ? (
              <text
                x={width / 2}
                y={(page.kind === "cover" ? height * 0.16 : height * 0.28) + clamp(width * 0.09, 0.2, 0.85) * 4 * 1.2 + 0.15}
                fontSize={clamp(width * 0.03, 0.09, 0.2)}
                fill={design.titleColor}
                textAnchor="middle"
              >
                {page.subtitle}
              </text>
            ) : null}
            {page.author ? (
              <text
                x={width / 2}
                y={height - margin - 0.2}
                fontSize={clamp(width * 0.028, 0.08, 0.18)}
                fill={design.titleColor}
                textAnchor="middle"
              >
                {page.author}
              </text>
            ) : null}
          </g>
        ) : null}

        {page.kind === "toc" ? (
          <g fontFamily={font} fill={design.titleColor}>
            <text
              x={width / 2}
              y={margin + 0.62}
              fontSize={clamp(width * 0.055, 0.14, 0.32)}
              fontWeight={700}
              textAnchor="middle"
            >
              Contents
            </text>
            {page.entries.slice(0, 26).map((entry, index) => {
              const fontSize = clamp(width * 0.028, 0.08, 0.15);
              const y = margin + 1.25 + index * fontSize * 2;
              return (
                <g key={`${entry.label}-${index}`}>
                  <text x={margin} y={y} fontSize={fontSize}>
                    {entry.label}
                  </text>
                  <text x={width - margin} y={y} fontSize={fontSize} textAnchor="end">
                    {entry.page}
                  </text>
                  <line
                    x1={margin}
                    y1={y + fontSize * 0.55}
                    x2={width - margin}
                    y2={y + fontSize * 0.55}
                    stroke={tintColor(design.gridColor, 0.6)}
                    strokeWidth={0.004}
                  />
                </g>
              );
            })}
          </g>
        ) : null}

        {page.kind === "decorate" ? (
          <g fontFamily={font}>
            {page.title ? (
              <text
                x={width / 2}
                y={margin + clamp(width * 0.06, 0.16, 0.4)}
                fontSize={clamp(width * 0.06, 0.16, 0.4)}
                fontWeight={700}
                fill={design.titleColor}
                textAnchor="middle"
              >
                {page.title}
              </text>
            ) : null}
            <PatternArt
              design={design}
              pattern={page.pattern ?? "mandala"}
              seed={23}
              rect={{ x: margin, y: margin + 1, w: width - margin * 2, h: height - margin * 2 - 1.6 }}
            />
            {page.note ? (
              <text
                x={width / 2}
                y={height - margin - 0.5}
                fontSize={clamp(width * 0.028, 0.08, 0.16)}
                fill={tintColor(design.titleColor, 0.3)}
                textAnchor="middle"
              >
                {page.note}
              </text>
            ) : null}
          </g>
        ) : null}

        {page.kind === "mystery" ? (
          <g fontFamily={font}>
            <text
              x={width / 2}
              y={margin + 0.32}
              fontSize={clamp(width * 0.05, 0.14, 0.3)}
              fontWeight={700}
              fill={design.titleColor}
              textAnchor="middle"
            >
              {page.title || "Collect the words"}
            </text>
            {page.note
              ? wrapText(page.note, Math.max(24, Math.floor(contentW / (0.09 * 0.58))), 2).map((line, index) => (
                  <text
                    key={`mystery-note-${index}`}
                    x={width / 2}
                    y={margin + 0.72 + index * 0.14}
                    fontSize={0.095}
                    fill={tintColor(design.gridColor, 0.25)}
                    textAnchor="middle"
                  >
                    {line}
                  </text>
                ))
              : null}
            {page.entries.slice(0, 22).map((entry, index) => {
              const fontSize = clamp(width * 0.028, 0.08, 0.15);
              const rowHeight = clamp(height * 0.05, 0.26, 0.44);
              const y = margin + 1.25 + index * rowHeight;
              if (y > height - margin - 0.4) return null;
              return (
                <g key={`mystery-row-${index}`}>
                  <text x={margin} y={y} fontSize={fontSize} fill={design.gridColor}>
                    {`${index + 1}. ${entry.label || "Puzzle"}`}
                  </text>
                  <line
                    x1={margin + contentW * 0.58}
                    y1={y + fontSize * 0.35}
                    x2={width - margin}
                    y2={y + fontSize * 0.35}
                    stroke={tintColor(design.gridColor, 0.5)}
                    strokeWidth={0.006}
                  />
                </g>
              );
            })}
          </g>
        ) : null}

        {page.kind === "answers" ? (
          <g fontFamily={font}>
            <text
              x={width / 2}
              y={margin + 0.32}
              fontSize={clamp(width * 0.05, 0.14, 0.3)}
              fontWeight={700}
              fill={design.titleColor}
              textAnchor="middle"
            >
              {page.title || "Mystery answer key"}
            </text>
            {page.entries.slice(0, 22).map((entry, index) => {
              const fontSize = clamp(width * 0.027, 0.078, 0.14);
              const rowHeight = fontSize * 2;
              const y = margin + 1.05 + index * rowHeight;
              if (y > height - margin - 1.1) return null;
              return (
                <text key={`answer-row-${index}`} x={margin} y={y} fontSize={fontSize} fill={design.gridColor}>
                  {`${index + 1}. ${entry.label || "Puzzle"} — ${entry.words.join(", ") || "—"}`}
                </text>
              );
            })}
            {page.answer.trim() ? (
              <g>
                <rect
                  x={margin}
                  y={height - margin - 0.95}
                  width={contentW}
                  height={0.72}
                  rx={0.1}
                  fill={tintColor(design.gridColor, 0.88)}
                />
                <text x={margin + 0.16} y={height - margin - 0.78} fontSize={0.09} fontWeight={700} fill={tintColor(design.gridColor, 0.2)}>
                  Final answer
                </text>
                <text
                  x={width / 2}
                  y={height - margin - 0.5}
                  fontSize={clamp(width * 0.036, 0.1, 0.2)}
                  fontWeight={700}
                  fill={design.titleColor}
                  textAnchor="middle"
                >
                  {page.answer.trim()}
                </text>
              </g>
            ) : null}
          </g>
        ) : null}

        {page.kind === "crossword" || page.kind === "crosswordSolution" ? (
          <CrosswordArt puzzle={page.puzzle} design={design} solution={page.kind === "crosswordSolution"} />
        ) : null}

        {page.kind === "doublePuzzle" || page.kind === "doubleSolution" ? (
          <DoubleArt puzzle={page.puzzle} design={design} solution={page.kind === "doubleSolution"} />
        ) : null}

        {page.kind === "fallenPuzzle" || page.kind === "fallenSolution" ? (
          <FallenArt puzzle={page.puzzle} design={design} solution={page.kind === "fallenSolution"} />
        ) : null}

        {page.kind === "mathSquaresPuzzle" || page.kind === "mathSquaresSolution" ? (
          <MathSquaresArt
            puzzle={page.puzzle}
            design={design}
            solution={page.kind === "mathSquaresSolution"}
          />
        ) : null}

        {page.kind === "letterTilesPuzzle" || page.kind === "letterTilesSolution" ? (
          <LetterTilesArt
            puzzle={page.puzzle}
            design={design}
            solution={page.kind === "letterTilesSolution"}
          />
        ) : null}

        {page.kind === "cryptogramPuzzle" || page.kind === "cryptogramSolution" ? (
          <CryptogramArt
            puzzle={page.puzzle}
            design={design}
            solution={page.kind === "cryptogramSolution"}
          />
        ) : null}

        {page.kind === "numberBlocksPuzzle" || page.kind === "numberBlocksSolution" ? (
          <NumberBlocksArt
            puzzle={page.puzzle}
            design={design}
            solution={page.kind === "numberBlocksSolution"}
          />
        ) : null}

        {page.kind === "labPuzzle" || page.kind === "labSolution" ? (
          <WordLabArt page={page.page} design={design} solution={page.kind === "labSolution"} />
        ) : null}

        {page.kind === "cardFronts" || page.kind === "cardBacks" ? (
          <CardSheetGroup sheet={page.sheet} design={design} />
        ) : null}

        {page.kind === "board" ? <CardOpsGroup ops={page.sheet.ops} design={design} /> : null}

        {design.watermarkText || design.watermarkImage ? (
          <g opacity={design.watermarkOpacity}>
            {design.watermarkText ? (
              <text
                x={width / 2}
                y={height / 2}
                fontSize={clamp(width * 0.09, 0.2, 0.7)}
                fontFamily={font}
                fontWeight={700}
                fill={design.titleColor}
                textAnchor="middle"
                transform={`rotate(35 ${width / 2} ${height / 2})`}
              >
                {design.watermarkText}
              </text>
            ) : null}
            {design.watermarkImage ? (
              <image
                href={design.watermarkImage}
                x={width * 0.225}
                y={height * 0.35}
                width={width * 0.55}
                height={height * 0.3}
                preserveAspectRatio="xMidYMid meet"
              />
            ) : null}
          </g>
        ) : null}

        {design.footerText || design.pageNumbers ? (
          <g fontFamily={font} fontSize={clamp(height * 0.019, 0.07, 0.13)} fill={tintColor(design.gridColor, 0.4)}>
            {design.footerText ? (
              <text x={margin} y={height - margin + 0.19}>
                {design.footerText}
              </text>
            ) : null}
            {design.pageNumbers ? (
              <text x={width - margin} y={height - margin + 0.19} textAnchor="end">
                {pageNumber} / {totalPages}
              </text>
            ) : null}
          </g>
        ) : null}
      </svg>
    </div>
  );
}
