"use client";

import { useEffect, useRef, useState } from "react";
import { measureTextFit } from "./fit";
import { htmlHasList, htmlToPlainText, parseHtml, type HtmlBlock } from "./html";
import {
  SLIDE_HEIGHT_IN,
  SLIDE_WIDTH_IN,
  clamp,
  fontStack,
  readableText,
  round2,
  type Slide,
  type SlideElement,
  type Theme,
} from "./types";

type Corner = "nw" | "ne" | "sw" | "se";

type Props = {
  slide: Slide;
  theme: Theme;
  /** Editors get handles, drag and a placeholder for an empty text box. */
  interactive?: boolean;
  selectedId?: string | null;
  editingId?: string | null;
  onSelect?: (id: string | null) => void;
  onChange?: (id: string, patch: Partial<SlideElement>) => void;
  onEditText?: (id: string) => void;
  onText?: (id: string, text: string) => void;
  onEndEdit?: () => void;
  /** The table cell that is open for typing. */
  editingCell?: { elementId: string; row: number; col: number } | null;
  onEditCell?: (id: string, row: number, col: number) => void;
  onCellText?: (id: string, row: number, col: number, text: string) => void;
  onEndCellEdit?: () => void;
  onGestureStart?: () => void;
  onGestureEnd?: () => void;
  /** Small screen readers label, such as "Slide 3". */
  label: string;
  className?: string;
};

const MIN_W = 4;
const MIN_H = 3;

function HtmlBlocks({
  blocks,
  accent,
  interactive,
}: {
  blocks: HtmlBlock[];
  accent: string;
  interactive: boolean;
}) {
  let previous: "ul" | "ol" | undefined;
  let number = 0;

  return (
    <>
      {blocks.map((block, index) => {
        if (block.list) number = block.list === previous ? number + 1 : 1;
        else number = 0;
        previous = block.list;

        const runs = block.runs.map((run, runIndex) => (
          <span
            key={runIndex}
            style={{
              fontWeight: run.bold ? 700 : undefined,
              fontStyle: run.italic ? "italic" : undefined,
              textDecoration: run.underline || run.href ? "underline" : undefined,
              color: run.href ? accent : undefined,
            }}
          >
            {run.href ? (
              <a
                href={run.href}
                rel="noreferrer"
                onClick={(event) => {
                  if (interactive) event.preventDefault();
                }}
              >
                {run.text}
              </a>
            ) : (
              run.text
            )}
          </span>
        ));

        if (!block.list) {
          return (
            <p key={index} style={{ margin: 0 }}>
              {runs}
            </p>
          );
        }

        return (
          <div key={index} style={{ display: "grid", gridTemplateColumns: "1.4em 1fr" }}>
            <span aria-hidden="true">{block.list === "ol" ? `${number}.` : "•"}</span>
            <span>{runs}</span>
          </div>
        );
      })}
    </>
  );
}

export default function SlideCanvas({
  slide,
  theme,
  interactive = false,
  selectedId = null,
  editingId = null,
  onSelect,
  onChange,
  onEditText,
  onText,
  onEndEdit,
  editingCell = null,
  onEditCell,
  onCellText,
  onEndCellEdit,
  onGestureStart,
  onGestureEnd,
  label,
  className = "",
}: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    id: string;
    mode: "move" | "resize";
    corner: Corner;
    startX: number;
    startY: number;
    origin: SlideElement;
  } | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const observer = new ResizeObserver((entries) => {
      setWidth(entries[0]?.contentRect.width ?? 0);
    });
    observer.observe(node);
    setWidth(node.getBoundingClientRect().width);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!interactive) return;

    function onMove(event: PointerEvent) {
      const drag = dragRef.current;
      const rect = stageRef.current?.getBoundingClientRect();
      if (!drag || !rect || !onChange) return;
      const dx = ((event.clientX - drag.startX) / rect.width) * 100;
      const dy = ((event.clientY - drag.startY) / rect.height) * 100;
      const origin = drag.origin;

      if (drag.mode === "move") {
        onChange(drag.id, {
          x: round2(clamp(origin.x + dx, 0, 100 - origin.w)),
          y: round2(clamp(origin.y + dy, 0, 100 - origin.h)),
        });
        return;
      }

      let x = origin.x;
      let y = origin.y;
      let w = origin.w;
      let h = origin.h;

      if (drag.corner === "ne" || drag.corner === "se") {
        w = round2(clamp(origin.w + dx, MIN_W, 100 - origin.x));
      } else {
        const nextX = round2(clamp(origin.x + dx, 0, origin.x + origin.w - MIN_W));
        w = round2(origin.w + (origin.x - nextX));
        x = nextX;
      }

      if (drag.corner === "sw" || drag.corner === "se") {
        h = round2(clamp(origin.h + dy, MIN_H, 100 - origin.y));
      } else {
        const nextY = round2(clamp(origin.y + dy, 0, origin.y + origin.h - MIN_H));
        h = round2(origin.h + (origin.y - nextY));
        y = nextY;
      }

      onChange(drag.id, { x, y, w, h });
    }

    function onUp() {
      if (!dragRef.current) return;
      dragRef.current = null;
      onGestureEnd?.();
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [interactive, onChange, onGestureEnd]);

  function startDrag(event: React.PointerEvent, element: SlideElement, mode: "move" | "resize", corner: Corner = "se") {
    if (!interactive) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect?.(element.id);
    onGestureStart?.();
    dragRef.current = {
      id: element.id,
      mode,
      corner,
      startX: event.clientX,
      startY: event.clientY,
      origin: element,
    };
  }

  const unit = width > 0 ? width / SLIDE_WIDTH_IN : 96;
  const pt = (value: number) => (value * unit) / 72;
  const height = width > 0 ? (width / SLIDE_WIDTH_IN) * SLIDE_HEIGHT_IN : 0;

  return (
    <div
      ref={stageRef}
      role="img"
      aria-label={label}
      className={`relative overflow-hidden ${className}`}
      style={{
        aspectRatio: `${SLIDE_WIDTH_IN} / ${SLIDE_HEIGHT_IN}`,
        height: height || undefined,
        backgroundColor: slide.background || theme.bg,
      }}
      onPointerDown={() => onSelect?.(null)}
    >
      {slide.backgroundImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={slide.backgroundImage}
          alt=""
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
      ) : null}

      {slide.coverImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={slide.coverImage}
          alt=""
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
      ) : null}

      {slide.elements.map((element) => {
        const selected = interactive && selectedId === element.id;
        const editing = interactive && editingId === element.id;
        const htmlBlocks = element.type === "html" ? parseHtml(element.html ?? "") : null;
        const fit =
          element.type === "text"
            ? measureTextFit(element)
            : htmlBlocks
              ? measureTextFit({
                  text: htmlToPlainText(htmlBlocks),
                  font: element.font,
                  size: element.size ?? 16,
                  lineHeight: element.lineHeight,
                  w: element.w,
                  h: element.h,
                  bullets: htmlHasList(htmlBlocks),
                })
              : null;
        const textSize = (element.size ?? 20) * (fit?.scale ?? 1);
        const common = {
          left: `${element.x}%`,
          top: `${element.y}%`,
          width: `${element.w}%`,
          height: `${element.h}%`,
          opacity: element.opacity ?? 1,
        } as const;

        return (
          <div
            key={element.id}
            data-slide-element={element.type}
            className={`absolute ${interactive ? "cursor-move" : ""} ${
              selected ? "outline-2 outline-offset-2 outline-sky-500" : ""
            }`}
            style={{ ...common, touchAction: interactive ? "none" : undefined }}
            onPointerDown={(event) => startDrag(event, element, "move")}
            onDoubleClick={(event) => {
              if (!interactive) return;
              if (element.type !== "text" || !onEditText) return;
              event.stopPropagation();
              onEditText(element.id);
            }}
          >
            {element.type === "text" ? (
              editing ? (
                <textarea
                  autoFocus
                  value={element.text ?? ""}
                  aria-label="Slide text"
                  onFocus={(event) => event.currentTarget.select()}
                  onChange={(event) => onText?.(element.id, event.target.value)}
                  onBlur={() => onEndEdit?.()}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.stopPropagation();
                      onEndEdit?.();
                    }
                  }}
                  onPointerDown={(event) => event.stopPropagation()}
                  className="h-full w-full resize-none overflow-hidden border-0 bg-white/95 p-0 outline-none"
                  style={{
                    fontFamily: fontStack(element.font),
                    fontSize: `${pt(textSize)}px`,
                    lineHeight: element.lineHeight ?? 1.3,
                    fontWeight: element.bold ? 700 : 400,
                    fontStyle: element.italic ? "italic" : "normal",
                    textDecoration: element.underline ? "underline" : "none",
                    color: element.color ?? theme.ink,
                    textAlign: element.align ?? "left",
                  }}
                />
              ) : (
                <div
                  className="flex h-full w-full flex-col overflow-hidden whitespace-pre-wrap"
                  style={{
                    fontFamily: fontStack(element.font),
                    fontSize: `${pt(textSize)}px`,
                    lineHeight: element.lineHeight ?? 1.3,
                    fontWeight: element.bold ? 700 : 400,
                    fontStyle: element.italic ? "italic" : "normal",
                    textDecoration: element.underline ? "underline" : "none",
                    color: element.color ?? theme.ink,
                    textAlign: element.align ?? "left",
                    justifyContent:
                      element.valign === "middle" ? "center" : element.valign === "bottom" ? "flex-end" : "flex-start",
                    backgroundColor: element.fill || undefined,
                  }}
                >
                  {element.bullets ? (
                    <div>
                      {(element.text ?? "")
                        .split("\n")
                        .map((line, index) => (
                          <div
                            key={index}
                            style={{
                              display: "grid",
                              gridTemplateColumns: "1em 1fr",
                              columnGap: "0.3em",
                              textAlign: element.align ?? "left",
                            }}
                          >
                            <span aria-hidden="true">•</span>
                            <span>{line || "\u00a0"}</span>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <span>{element.text || (interactive ? "Double-click to type" : "")}</span>
                  )}
                </div>
              )
            ) : null}

            {element.type === "html" ? (
              <div
                className="flex h-full w-full flex-col overflow-hidden whitespace-pre-wrap"
                style={{
                  fontFamily: fontStack(element.font),
                  fontSize: `${pt(textSize)}px`,
                  lineHeight: element.lineHeight ?? 1.3,
                  color: element.color ?? theme.ink,
                  textAlign: element.align ?? "left",
                  justifyContent:
                    element.valign === "middle"
                      ? "center"
                      : element.valign === "bottom"
                        ? "flex-end"
                        : "flex-start",
                }}
              >
                <HtmlBlocks
                  blocks={htmlBlocks ?? []}
                  accent={theme.accent}
                  interactive={interactive}
                />
              </div>
            ) : null}

            {element.type === "shape" ? (
              <div
                className="h-full w-full"
                style={{
                  backgroundColor: element.fill || "transparent",
                  border: element.borderColor
                    ? `${Math.max(1, pt(element.borderWidth ?? 1))}px solid ${element.borderColor}`
                    : "none",
                  borderRadius: `${pt(element.radius ?? 0)}px`,
                }}
              />
            ) : null}

            {element.type === "image" ? (
              element.src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={element.src}
                  alt=""
                  draggable={false}
                  className="pointer-events-none h-full w-full"
                  style={{ objectFit: element.fit === "cover" ? "cover" : "contain" }}
                />
              ) : (
                <div className="grid h-full w-full place-items-center border border-dashed border-slate-400 bg-slate-100/70 text-center text-[11px] leading-4 text-slate-500">
                  <span>
                    Add a picture
                    {interactive ? <span className="block text-[10px] text-slate-400">Use the panel on the right</span> : null}
                  </span>
                </div>
              )
            ) : null}

            {element.type === "table" ? (
              <div className="h-full w-full overflow-hidden">
                <table
                  style={{
                    width: "100%",
                    height: "100%",
                    borderCollapse: "collapse",
                    tableLayout: "fixed",
                    fontFamily: fontStack(element.font),
                    fontSize: `${pt(element.size ?? 14)}px`,
                    color: element.color ?? theme.ink,
                  }}
                >
                  <tbody>
                    {(element.rows ?? []).map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.map((cell, cellIndex) => {
                          const header = rowIndex === 0;
                          const fill = header
                            ? element.headerFill ?? theme.accent
                            : element.stripe && rowIndex % 2 === 0
                              ? theme.surface
                              : "transparent";
                          const cellEditing =
                            interactive &&
                            editingCell?.elementId === element.id &&
                            editingCell.row === rowIndex &&
                            editingCell.col === cellIndex;
                          const padding = Math.max(2, pt(4));
                          return (
                            <td
                              key={cellIndex}
                              style={{
                                border: `${Math.max(1, pt(1))}px solid ${element.borderColor ?? theme.muted}`,
                                backgroundColor: fill,
                                color: header
                                  ? readableText(element.headerFill ?? theme.accent, theme.ink)
                                  : undefined,
                                fontWeight: header ? 600 : 400,
                                padding: `${padding}px`,
                                verticalAlign: "middle",
                                textAlign: element.align ?? "left",
                                overflow: "hidden",
                                position: "relative",
                              }}
                              onDoubleClick={(event) => {
                                if (!interactive || !onEditCell) return;
                                event.stopPropagation();
                                onEditCell(element.id, rowIndex, cellIndex);
                              }}
                            >
                              {cellEditing ? (
                                <textarea
                                  autoFocus
                                  value={cell}
                                  aria-label={`Table cell, row ${rowIndex + 1}, column ${cellIndex + 1}`}
                                  onFocus={(event) => event.currentTarget.select()}
                                  onChange={(event) =>
                                    onCellText?.(element.id, rowIndex, cellIndex, event.target.value)
                                  }
                                  onBlur={() => onEndCellEdit?.()}
                                  onKeyDown={(event) => {
                                    if (event.key === "Escape" || event.key === "Enter") {
                                      event.preventDefault();
                                      event.stopPropagation();
                                      onEndCellEdit?.();
                                      return;
                                    }
                                    if (event.key !== "Tab") return;
                                    event.preventDefault();
                                    event.stopPropagation();
                                    const tableRows = element.rows ?? [];
                                    const columns = Math.max(1, ...tableRows.map((item) => item.length));
                                    const count = columns * tableRows.length;
                                    if (!count) return;
                                    const step = event.shiftKey ? -1 : 1;
                                    const flat =
                                      (rowIndex * columns + cellIndex + step + count) % count;
                                    onEditCell?.(element.id, Math.floor(flat / columns), flat % columns);
                                  }}
                                  onPointerDown={(event) => event.stopPropagation()}
                                  className="absolute inset-0 resize-none overflow-hidden border-0 outline-none"
                                  style={{
                                    width: "100%",
                                    height: "100%",
                                    padding: `${padding}px`,
                                    backgroundColor: "rgba(255, 255, 255, 0.94)",
                                    fontFamily: fontStack(element.font),
                                    fontSize: `${pt(element.size ?? 14)}px`,
                                    fontWeight: header ? 600 : 400,
                                    textAlign: element.align ?? "left",
                                    /* The editor is white, so its text is always dark. */
                                    color: header ? theme.ink : element.color ?? theme.ink,
                                    boxShadow: "inset 0 0 0 2px rgb(14 165 233)",
                                  }}
                                />
                              ) : (
                                cell
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            {interactive && fit && !fit.fits ? (
              <span
                title="This text is too long for its box. Make the box bigger or the text shorter."
                className="absolute -top-2 -right-2 z-10 grid h-4 w-4 place-items-center rounded-full bg-rose-600 text-[9px] font-bold text-white shadow"
              >
                !
              </span>
            ) : null}

            {selected && !editing ? (
              <>
                {(["nw", "ne", "sw", "se"] as Corner[]).map((corner) => (
                  <button
                    key={corner}
                    type="button"
                    aria-label={`Resize from the ${corner} corner`}
                    className="absolute z-10 h-3 w-3 rounded-sm border border-white bg-sky-500 shadow"
                    style={{
                      left: corner.includes("w") ? -6 : undefined,
                      right: corner.includes("e") ? -6 : undefined,
                      top: corner.includes("n") ? -6 : undefined,
                      bottom: corner.includes("s") ? -6 : undefined,
                      cursor: `${corner}-resize`,
                    }}
                    onPointerDown={(event) => startDrag(event, element, "resize", corner)}
                  />
                ))}
              </>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
