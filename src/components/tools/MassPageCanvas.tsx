"use client";

import { useEffect, useRef, useState } from "react";
import {
  MASS_PAGE_FONTS,
  type MassCustomFont,
  type MassPageElement,
} from "@/lib/mass-elimination/types";

type Props = {
  elements: MassPageElement[];
  accent: string;
  /** Trim width divided by trim height. */
  aspect: number;
  /** Trim width in inches. */
  printWidth: number;
  fontFamily?: string;
  /** Font files the author uploaded. */
  fonts?: MassCustomFont[];
  /** Register names for a names block. */
  names?: string[];
  /** Full-page colour, or empty for white. */
  background?: string;
  /** Round drag and resize to this step in percent. 0 turns snapping off. */
  snapStep?: number;
  /** Let a page image show through instead of a white sheet. */
  transparent?: boolean;
  interactive?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onChangeElement?: (id: string, patch: Partial<MassPageElement>) => void;
  /** Called when the author double-clicks a text item to change its words. */
  onEditText?: (id: string) => void;
  /** Called when a drag or resize starts, so the parent can group it into one undo step. */
  onGestureStart?: () => void;
  /** Called when a drag or resize ends. */
  onGestureEnd?: () => void;
  className?: string;
};

/** Families already added to the browser, so each file loads one time. */
const loadedFontFamilies = new Set<string>();

const round = (value: number) => Math.round(value * 10) / 10;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export default function MassPageCanvas({
  elements,
  accent,
  aspect,
  printWidth,
  fontFamily = "\"Times New Roman\", Times, serif",
  fonts = [],
  names,
  background = "",
  snapStep = 0,
  transparent = false,
  interactive = false,
  selectedId = null,
  onSelect,
  onChangeElement,
  onEditText,
  onGestureStart,
  onGestureEnd,
  className = "",
}: Props) {
  const pageRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [, forceFontRefresh] = useState(0);

  useEffect(() => {
    let cancelled = false;
    for (const font of fonts) {
      const family = `mass-font-${font.id}`;
      if (loadedFontFamilies.has(family)) continue;
      loadedFontFamilies.add(family);
      try {
        const face = new FontFace(family, `url(${font.src})`);
        face
          .load()
          .then((ready) => {
            document.fonts.add(ready);
            if (!cancelled) forceFontRefresh((tick) => tick + 1);
          })
          .catch(() => loadedFontFamilies.delete(family));
      } catch {
        loadedFontFamilies.delete(family);
      }
    }
    return () => {
      cancelled = true;
    };
  }, [fonts]);
  const dragRef = useRef<{
    id: string;
    mode: "move" | "resize";
    startX: number;
    startY: number;
    origin: MassPageElement;
  } | null>(null);

  useEffect(() => {
    const node = pageRef.current;
    if (!node) return;
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width ?? 0;
      setWidth(next);
    });
    observer.observe(node);
    setWidth(node.getBoundingClientRect().width);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!interactive) return;
    function onMove(event: PointerEvent) {
      const drag = dragRef.current;
      const rect = pageRef.current?.getBoundingClientRect();
      if (!drag || !rect || !onChangeElement) return;
      const dx = ((event.clientX - drag.startX) / rect.width) * 100;
      const dy = ((event.clientY - drag.startY) / rect.height) * 100;
      const snap = (value: number) =>
        snapStep > 0 ? Math.round(value / snapStep) * snapStep : round(value);
      if (drag.mode === "move") {
        onChangeElement(drag.id, {
          x: snap(clamp(drag.origin.x + dx, 0, 100 - drag.origin.w)),
          y: snap(clamp(drag.origin.y + dy, 0, 100 - drag.origin.h)),
        });
      } else {
        onChangeElement(drag.id, {
          w: snap(clamp(drag.origin.w + dx, 3, 100 - drag.origin.x)),
          h: snap(clamp(drag.origin.h + dy, 1, 100 - drag.origin.y)),
        });
      }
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
  }, [interactive, onChangeElement, onGestureEnd, snapStep]);

  function startDrag(
    event: React.PointerEvent,
    element: MassPageElement,
    mode: "move" | "resize"
  ) {
    if (!interactive) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect?.(element.id);
    if (element.locked) return;
    onGestureStart?.();
    dragRef.current = {
      id: element.id,
      mode,
      startX: event.clientX,
      startY: event.clientY,
      origin: element,
    };
  }

  const scale = width > 0 ? width / printWidth : 6;
  const padPx = 0.05 * scale;
  const strokePx = (value: number) => Math.max(1, (value * scale) / 72);

  return (
    <div
      ref={pageRef}
      className={`relative overflow-hidden ${transparent ? "" : "bg-white"} ${className}`}
      style={{ aspectRatio: `${aspect}`, fontFamily, backgroundColor: background || undefined }}
      onPointerDown={() => onSelect?.(null)}
    >
      {elements.map((element) => {
        const selected = interactive && selectedId === element.id;
        const fontSizePx = ((element.fontSize ?? 12) * scale) / 72;
        const customFamily =
          element.fontId && fonts.some((font) => font.id === element.fontId)
            ? `"mass-font-${element.fontId}", ${fontFamily}`
            : null;
        return (
          <div
            key={element.id}
            className={`absolute ${
              interactive && !element.locked ? "cursor-move" : ""
            } ${selected ? "ring-2 ring-sky-500" : ""}`}
            style={{
              left: `${element.x}%`,
              top: `${element.y}%`,
              width: `${element.w}%`,
              height: `${element.h}%`,
              touchAction: interactive ? "none" : undefined,
            }}
            onPointerDown={(event) => startDrag(event, element, "move")}
            onDoubleClick={(event) => {
              if (!interactive || element.type !== "text" || !onEditText) return;
              event.stopPropagation();
              onEditText(element.id);
            }}
          >
            <div
              className="pointer-events-none h-full w-full"
              style={{ opacity: element.opacity ?? 1 }}
            >
              {element.type === "text" || element.type === "names" ? (
                <div
                  className="flex h-full w-full flex-col overflow-hidden whitespace-pre-wrap"
                  style={{
                    fontSize: `${fontSizePx}px`,
                    lineHeight: element.lineHeight ?? 1.35,
                    padding: `${padPx}px`,
                    color: element.color || "#25201a",
                    backgroundColor:
                      element.type === "names"
                        ? element.fill || undefined
                        : element.highlight || undefined,
                    fontFamily:
                      customFamily ??
                      (element.fontFamily
                        ? (MASS_PAGE_FONTS.find((font) => font.value === element.fontFamily)
                            ?.stack ?? fontFamily)
                        : undefined),
                    fontWeight: customFamily ? 400 : element.bold ? 700 : 400,
                    fontStyle: customFamily ? "normal" : element.italic ? "italic" : "normal",
                    textAlign: element.align ?? "left",
                    justifyContent:
                      element.valign === "middle"
                        ? "center"
                        : element.valign === "bottom"
                          ? "flex-end"
                          : "flex-start",
                    opacity:
                      element.type === "names"
                        ? names && names.length
                          ? 1
                          : 0.35
                        : element.text
                          ? 1
                          : 0.35,
                  }}
                >
                  <span>
                    {element.type === "names"
                      ? names && names.length
                        ? names.join(" ")
                        : "Names"
                      : element.text || (interactive ? "Text" : "")}
                  </span>
                </div>
              ) : null}
              {element.type === "image" ? (
                element.src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={element.src}
                    alt=""
                    draggable={false}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center border border-dashed text-[9px] text-slate-400"
                    style={{ borderColor: "#cbd5e1" }}
                  >
                    Image
                  </div>
                )
              ) : null}
              {element.type === "line" ? (
                element.dash === "dashed" || element.dash === "dotted" ? (
                  <div
                    className="absolute right-0 left-0 top-1/2 -translate-y-1/2"
                    style={{
                      height: 0,
                      borderTop: `${strokePx(element.strokeWidth ?? 1)}px ${
                        element.dash
                      } ${element.color || accent}`,
                    }}
                  />
                ) : (
                  <div
                    className="absolute right-0 left-0 top-1/2 -translate-y-1/2"
                    style={{
                      height: `${strokePx(element.strokeWidth ?? 1)}px`,
                      backgroundColor: element.color || accent,
                    }}
                  />
                )
              ) : null}
              {element.type === "box" ? (
                <div
                  className="h-full w-full"
                  style={{
                    backgroundColor: element.fill || "transparent",
                    border: element.borderColor
                      ? `${strokePx(element.strokeWidth ?? 1)}px ${
                          element.dash === "dashed" || element.dash === "dotted"
                            ? element.dash
                            : "solid"
                        } ${element.borderColor}`
                      : "none",
                    borderRadius: `${((element.radius ?? 0) * scale) / 72}px`,
                  }}
                />
              ) : null}
            </div>
            {selected && !element.locked ? (
              <button
                type="button"
                aria-label="Resize element"
                className="absolute -right-1.5 -bottom-1.5 z-10 h-3 w-3 cursor-se-resize rounded-sm border border-white bg-sky-500 shadow"
                onPointerDown={(event) => startDrag(event, element, "resize")}
              />
            ) : null}
          </div>
        );
      })}
      {elements.length === 0 && !transparent ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-[10px] text-slate-300">
          Empty page
        </div>
      ) : null}
    </div>
  );
}
