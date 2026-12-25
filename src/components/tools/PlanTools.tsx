"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Eraser, Plus, RotateCw, Trash2 } from "lucide-react";
import { ErrorNote, Hint, Input, Segmented, Select, Stat, ToolPanel } from "./ui";
import {
  FURNITURE_PRESETS,
  GROUP_COLORS,
  MONTHS,
  PLANTS,
  SNAP_STEP,
  addItem,
  bedSummary,
  createBed,
  createStarterLayout,
  findOverlaps,
  formatArea,
  formatLength,
  itemsOverlap,
  layoutSummary,
  monthSchedule,
  monthsLabel,
  moveItem,
  placeItem,
  plantById,
  plantCounts,
  presetById,
  resizeBed,
  rotateItem,
  setCell,
  starterBed,
  type Bed,
  type LayoutItem,
  type Plant,
  type Room,
  type UnitSystem,
} from "@/lib/plan-tools";

/* ------------------------------------------------------------------ */
/* 86. Room Layout Planner                                             */
/* ------------------------------------------------------------------ */

const UNIT_OPTIONS = [
  { value: "m", label: "Metres" },
  { value: "ft", label: "Feet" },
];

const ROOM_PAD = 0.3;
const NUDGE = SNAP_STEP;

function clampRoom(value: number, fallback: number): number {
  return Math.min(20, Math.max(1.5, Number.isFinite(value) ? value : fallback));
}

export function RoomLayoutPlanner() {
  const [widthText, setWidthText] = useState("4");
  const [depthText, setDepthText] = useState("3.5");
  const [unit, setUnit] = useState<UnitSystem>("m");
  const [items, setItems] = useState<LayoutItem[]>(() => createStarterLayout());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [presetId, setPresetId] = useState("sofa");
  const nextId = useRef(1);

  const w = Number(widthText);
  const d = Number(depthText);
  const sizeOk = widthText.trim() !== "" && depthText.trim() !== "" && Number.isFinite(w) && Number.isFinite(d) && w >= 1.5 && w <= 20 && d >= 1.5 && d <= 20;
  const roomWidth = clampRoom(w, 4);
  const roomDepth = clampRoom(d, 3.5);
  const room = useMemo<Room>(() => ({ width: roomWidth, depth: roomDepth }), [roomWidth, roomDepth]);

  const roomRef = useRef(room);
  roomRef.current = room;
  const svgRef = useRef<SVGSVGElement>(null);

  /* Keep every item inside the room when the room gets smaller. */
  useEffect(() => {
    setItems((current) => {
      const next = current.map((item) => placeItem(item, room));
      const same = next.every(
        (item, index) =>
          item.x === current[index]!.x &&
          item.y === current[index]!.y &&
          item.width === current[index]!.width &&
          item.depth === current[index]!.depth
      );
      return same ? current : next;
    });
  }, [room]);

  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    itemX: number;
    itemY: number;
    scale: number;
  } | null>(null);

  useEffect(() => {
    function handleMove(event: globalThis.PointerEvent) {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = (event.clientX - drag.startX) * drag.scale;
      const dy = (event.clientY - drag.startY) * drag.scale;
      setItems((current) =>
        current.map((item) =>
          item.id === drag.id ? moveItem(item, roomRef.current, drag.itemX + dx, drag.itemY + dy) : item
        )
      );
    }
    function handleUp() {
      dragRef.current = null;
    }
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };
  }, []);

  const selected = items.find((item) => item.id === selectedId) ?? null;
  const overlaps = useMemo(() => findOverlaps(items), [items]);
  const overlapIds = useMemo(() => {
    const ids = new Set<string>();
    for (const [a, b] of overlaps) {
      ids.add(a.id);
      ids.add(b.id);
    }
    return ids;
  }, [overlaps]);
  const summary = useMemo(() => layoutSummary(items, room), [items, room]);

  function startDrag(event: PointerEvent<SVGGElement>, item: LayoutItem) {
    event.stopPropagation();
    event.preventDefault();
    setSelectedId(item.id);
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    dragRef.current = {
      id: item.id,
      startX: event.clientX,
      startY: event.clientY,
      itemX: item.x,
      itemY: item.y,
      scale: (roomRef.current.width + ROOM_PAD * 2) / rect.width,
    };
  }

  function addFurniture() {
    const preset = presetById(presetId);
    if (!preset) return;
    const id = `item-${nextId.current}`;
    nextId.current += 1;
    let item = addItem(preset, room, id);
    const offsets: Array<[number, number]> = [
      [0, 0],
      [0.2, 0.2],
      [-0.2, 0.2],
      [0.2, -0.2],
      [-0.2, -0.2],
      [0.4, 0],
      [-0.4, 0],
      [0, 0.4],
      [0, -0.4],
    ];
    for (const [ox, oy] of offsets) {
      const candidate = moveItem(item, room, item.x + ox, item.y + oy);
      const clash = items.some(
        (other) => !other.floor && !candidate.floor && itemsOverlap(candidate, other)
      );
      if (!clash) {
        item = candidate;
        break;
      }
    }
    setItems((current) => [...current, item]);
    setSelectedId(id);
  }

  function rotateSelected() {
    if (!selectedId) return;
    setItems((current) =>
      current.map((item) => (item.id === selectedId ? rotateItem(item, roomRef.current) : item))
    );
  }

  function removeItem(id: string) {
    setItems((current) => current.filter((item) => item.id !== id));
    setSelectedId((current) => (current === id ? null : current));
  }

  function nudgeItem(id: string, dx: number, dy: number) {
    setItems((current) =>
      current.map((item) =>
        item.id === id ? moveItem(item, roomRef.current, item.x + dx, item.y + dy) : item
      )
    );
  }

  function handleKeyDown(event: KeyboardEvent<SVGGElement>, item: LayoutItem) {
    const step = event.shiftKey ? SNAP_STEP * 5 : NUDGE;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      nudgeItem(item.id, -step, 0);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      nudgeItem(item.id, step, 0);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      nudgeItem(item.id, 0, -step);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      nudgeItem(item.id, 0, step);
    } else if (event.key === "r" || event.key === "R") {
      event.preventDefault();
      setSelectedId(item.id);
      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id ? rotateItem(entry, roomRef.current) : entry
        )
      );
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      removeItem(item.id);
    }
  }

  function clearRoom() {
    setItems([]);
    setSelectedId(null);
  }

  const pad = ROOM_PAD;
  const vbW = room.width + pad * 2;
  const vbD = room.depth + pad * 2;
  const gridLines: Array<{ key: string; x1: number; y1: number; x2: number; y2: number }> = [];
  for (let x = 0.5; x < room.width - 1e-9; x += 0.5) {
    gridLines.push({ key: `v${x}`, x1: x, y1: 0, x2: x, y2: room.depth });
  }
  for (let y = 0.5; y < room.depth - 1e-9; y += 0.5) {
    gridLines.push({ key: `h${y}`, x1: 0, y1: y, x2: room.width, y2: y });
  }

  return (
    <ToolPanel>
      <div className="grid gap-5 lg:grid-cols-[290px_minmax(0,1fr)]">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Room width (m)"
              type="number"
              min={1.5}
              max={20}
              step={0.1}
              value={widthText}
              onChange={(event) => setWidthText(event.target.value)}
            />
            <Input
              label="Room depth (m)"
              type="number"
              min={1.5}
              max={20}
              step={0.1}
              value={depthText}
              onChange={(event) => setDepthText(event.target.value)}
            />
          </div>
          {!sizeOk && <ErrorNote message="Enter room sizes from 1.5 to 20 m." />}

          <div>
            <p className="label">Show sizes in</p>
            <Segmented
              label="Show sizes in"
              options={UNIT_OPTIONS}
              value={unit}
              onChange={(value) => setUnit(value as UnitSystem)}
            />
          </div>

          <div>
            <Select
              label="Furniture"
              value={presetId}
              onChange={(event) => setPresetId(event.target.value)}
              options={FURNITURE_PRESETS.map((preset) => ({
                value: preset.id,
                label: `${preset.name} — ${formatLength(preset.width, unit)} × ${formatLength(preset.depth, unit)}`,
              }))}
            />
            <button type="button" className="btn-secondary mt-2 w-full" onClick={addFurniture}>
              <Plus className="h-4 w-4" /> Add to room
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Selected item
            </p>
            {selected ? (
              <>
                <p className="mt-1 text-sm font-semibold break-words text-slate-800">
                  {selected.name}{" "}
                  <span className="font-normal text-slate-500">
                    · {formatLength(selected.width, unit)} × {formatLength(selected.depth, unit)}
                  </span>
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" className="btn-secondary" onClick={rotateSelected}>
                    <RotateCw className="h-4 w-4" /> Rotate 90°
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => removeItem(selected.id)}
                  >
                    <Trash2 className="h-4 w-4" /> Remove
                  </button>
                </div>
              </>
            ) : (
              <p className="mt-1 text-[12px] leading-5 text-slate-500">
                Tap an item in the room to select it, then drag it or use the buttons. Arrow keys
                nudge the selected item.
              </p>
            )}
          </div>

          <button
            type="button"
            className="btn-secondary w-full"
            onClick={clearRoom}
            disabled={items.length === 0}
          >
            Clear room
          </button>
        </div>

        <div>
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-2">
            <svg
              ref={svgRef}
              viewBox={`${-pad} ${-pad} ${vbW} ${vbD}`}
              className="block h-auto w-full touch-none select-none"
              style={{ aspectRatio: `${vbW} / ${vbD}` }}
              role="img"
              aria-label="Room layout plan"
              onPointerDown={(event) => {
                const target = event.target as Element;
                if (!target.closest("g[role='button']")) setSelectedId(null);
              }}
            >
              <rect
                x={0}
                y={0}
                width={room.width}
                height={room.depth}
                rx={0.06}
                className="fill-white stroke-slate-300"
                strokeWidth={0.04}
              />
              {gridLines.map((line) => (
                <line
                  key={line.key}
                  x1={line.x1}
                  y1={line.y1}
                  x2={line.x2}
                  y2={line.y2}
                  className="stroke-slate-200"
                  strokeWidth={0.015}
                />
              ))}
              <text
                x={room.width - 0.05}
                y={room.depth - 0.08}
                textAnchor="end"
                fontSize={0.13}
                className="pointer-events-none fill-current text-slate-400"
              >
                {formatLength(room.width, unit)} × {formatLength(room.depth, unit)}
              </text>

              {items.map((item) => {
                const color = GROUP_COLORS[item.group];
                const isOverlap = overlapIds.has(item.id);
                const isSelected = item.id === selectedId;
                const font = Math.max(
                  0.085,
                  Math.min(0.2, (item.width - 0.08) / Math.max(1, item.short.length * 0.56), item.depth * 0.42)
                );
                return (
                  <g
                    key={item.id}
                    transform={`translate(${item.x} ${item.y})`}
                    tabIndex={0}
                    role="button"
                    aria-pressed={isSelected}
                    aria-label={`${item.name}, ${formatLength(item.width, unit)} by ${formatLength(
                      item.depth,
                      unit
                    )}${isOverlap ? ", overlapping" : ""}`}
                    onPointerDown={(event) => startDrag(event, item)}
                    onFocus={() => setSelectedId(item.id)}
                    onKeyDown={(event) => handleKeyDown(event, item)}
                    className="cursor-grab outline-none active:cursor-grabbing"
                  >
                    <rect
                      width={item.width}
                      height={item.depth}
                      rx={0.05}
                      fill={color}
                      fillOpacity={item.floor ? 0.16 : 0.3}
                      stroke={isOverlap ? "#ef4444" : color}
                      strokeWidth={isOverlap ? 0.055 : 0.025}
                      strokeDasharray={item.floor ? "0.1 0.07" : undefined}
                    />
                    {isSelected && (
                      <rect
                        x={-0.035}
                        y={-0.035}
                        width={item.width + 0.07}
                        height={item.depth + 0.07}
                        rx={0.06}
                        fill="none"
                        stroke="#0052ff"
                        strokeWidth={0.045}
                        strokeDasharray="0.12 0.08"
                      />
                    )}
                    <text
                      x={item.width / 2}
                      y={item.depth / 2}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={font}
                      fontWeight={600}
                      className="pointer-events-none fill-current text-slate-800 select-none"
                    >
                      {item.short}
                    </text>
                  </g>
                );
              })}
            </svg>

            {items.length === 0 && (
              <p className="pointer-events-none absolute inset-x-0 bottom-4 text-center text-[12px] text-slate-500">
                Add furniture from the list to start.
              </p>
            )}
          </div>

          {overlaps.length > 0 && (
            <div className="mt-3">
              <ErrorNote
                message={`Overlapping items: ${overlaps
                  .map(([a, b]) => `${a.name} and ${b.name}`)
                  .join("; ")}. Move one of them apart.`}
              />
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Room area" value={formatArea(summary.roomArea, unit)} />
            <Stat label="Furniture" value={formatArea(summary.usedArea, unit)} />
            <Stat label="Free floor" value={formatArea(summary.freeArea, unit)} />
            <Stat label="Floor used" value={`${summary.usedPercent}%`} />
          </div>

          <div className="mt-3">
            <Hint>
              Drag items to move them. They snap to a {formatLength(SNAP_STEP, unit)} grid and stay
              inside the room. Arrow keys nudge the selected item, R turns it, Delete removes it. Each
              grid square is 0.5 m. Rugs lie under furniture, so they do not count as overlaps or
              floor use.
            </Hint>
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 89. Garden Planner                                                  */
/* ------------------------------------------------------------------ */

const ROW_OPTIONS = [2, 3, 4, 5, 6, 7, 8].map((value) => ({ value: String(value), label: `${value} rows` }));
const COL_OPTIONS = [4, 5, 6, 7, 8, 9, 10, 11, 12].map((value) => ({
  value: String(value),
  label: `${value} columns`,
}));

function plantChip(plant: Plant) {
  return (
    <span
      aria-hidden="true"
      className="h-3 w-3 shrink-0 rounded-full border"
      style={{ backgroundColor: plant.color, borderColor: plant.stroke }}
    />
  );
}

export function GardenPlanner() {
  const [rows, setRows] = useState(4);
  const [cols, setCols] = useState(8);
  const [bed, setBed] = useState<Bed>(() => starterBed());
  const [tool, setTool] = useState("tomato");
  const paintingRef = useRef(false);

  useEffect(() => {
    function stopPainting() {
      paintingRef.current = false;
    }
    window.addEventListener("pointerup", stopPainting);
    window.addEventListener("pointercancel", stopPainting);
    return () => {
      window.removeEventListener("pointerup", stopPainting);
      window.removeEventListener("pointercancel", stopPainting);
    };
  }, []);

  const counts = useMemo(() => plantCounts(bed), [bed]);
  const summary = useMemo(() => bedSummary(bed), [bed]);
  const schedule = useMemo(() => monthSchedule(bed), [bed]);
  const selectedPlant = tool === "eraser" ? undefined : plantById(tool);

  function place(row: number, col: number) {
    setBed((current) => setCell(current, row, col, tool === "eraser" ? null : tool));
  }

  function changeRows(value: string) {
    const next = Number(value);
    if (!Number.isFinite(next)) return;
    setRows(next);
    setBed((current) => resizeBed(current, next, cols));
  }

  function changeCols(value: string) {
    const next = Number(value);
    if (!Number.isFinite(next)) return;
    setCols(next);
    setBed((current) => resizeBed(current, rows, next));
  }

  function clearBed() {
    setBed(createBed(rows, cols));
  }

  const busyMonths = schedule.filter((month) => month.tasks.length > 0);

  return (
    <ToolPanel>
      <div className="grid gap-5 lg:grid-cols-[290px_minmax(0,1fr)]">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Bed columns"
              value={String(cols)}
              onChange={(event) => changeCols(event.target.value)}
              options={COL_OPTIONS}
            />
            <Select
              label="Bed rows"
              value={String(rows)}
              onChange={(event) => changeRows(event.target.value)}
              options={ROW_OPTIONS}
            />
          </div>

          <div>
            <p className="label">Plants and tools</p>
            <div className="flex flex-wrap gap-1.5">
              {PLANTS.map((plant) => {
                const active = tool === plant.id;
                return (
                  <button
                    key={plant.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTool(plant.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium transition ${
                      active
                        ? "border-brand-500 bg-brand-50 text-brand-700"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {plantChip(plant)}
                    {plant.name}
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={tool === "eraser"}
                onClick={() => setTool("eraser")}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium transition ${
                  tool === "eraser"
                    ? "border-brand-500 bg-brand-50 text-brand-700"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                <Eraser className="h-3.5 w-3.5" /> Eraser
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Selected tool
            </p>
            {selectedPlant ? (
              <>
                <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-slate-800">
                  {plantChip(selectedPlant)}
                  {selectedPlant.name}
                  <span className="text-[11px] font-normal text-slate-500">
                    {selectedPlant.group}
                  </span>
                </p>
                <p className="mt-1.5 text-[12px] leading-5 text-slate-600">
                  Sow: {monthsLabel(selectedPlant.sow)}
                  {selectedPlant.plantOut.length > 0 &&
                    ` · Plant out: ${monthsLabel(selectedPlant.plantOut)}`}{" "}
                  · Harvest: {monthsLabel(selectedPlant.harvest)}
                </p>
                <p className="mt-1 text-[12px] text-slate-500">Spacing: {selectedPlant.spacing}</p>
              </>
            ) : (
              <p className="mt-1 text-[12px] leading-5 text-slate-500">
                Eraser: click or drag over cells to clear them.
              </p>
            )}
          </div>

          <button
            type="button"
            className="btn-secondary w-full"
            onClick={clearBed}
            disabled={summary.used === 0}
          >
            Clear bed
          </button>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-800">
              Garden bed · {cols} × {rows} cells
            </p>
            <p className="text-[12px] text-slate-500">
              {summary.used} of {summary.cells} cells planted · {summary.free} free
            </p>
          </div>

          <div
            className="mt-2 grid touch-none gap-1.5 select-none"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            onPointerLeave={() => {
              paintingRef.current = false;
            }}
          >
            {bed.map((cells, row) =>
              cells.map((value, col) => {
                const plant = plantById(value);
                return (
                  <button
                    key={`${row}-${col}`}
                    type="button"
                    aria-label={`Cell row ${row + 1} column ${col + 1}: ${plant ? plant.name : "empty"}`}
                    title={plant ? plant.name : `Row ${row + 1}, column ${col + 1}`}
                    onPointerDown={(event) => {
                      event.preventDefault();
                      paintingRef.current = true;
                      place(row, col);
                    }}
                    onPointerEnter={() => {
                      if (paintingRef.current) place(row, col);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        place(row, col);
                      }
                    }}
                    className={`flex aspect-square touch-none items-center justify-center rounded-lg border text-[11px] font-bold transition select-none ${
                      plant
                        ? "shadow-xs"
                        : "border-dashed border-slate-300 bg-slate-50 text-slate-400 hover:border-brand-300 hover:bg-brand-50"
                    }`}
                    style={
                      plant
                        ? { backgroundColor: plant.color, borderColor: plant.stroke, color: "#1f2937" }
                        : undefined
                    }
                  >
                    {plant ? plant.short : ""}
                  </button>
                );
              })
            )}
          </div>

          <div className="mt-3">
            {counts.length === 0 ? (
              <p className="text-[12px] text-slate-500">
                Pick a plant above, then click or drag on the bed to start planting.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {counts.map(({ id, plant, count }) => (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[12px] text-slate-700"
                  >
                    {plantChip(plant)}
                    {plant.name} × {count}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="mt-5">
            <p className="text-sm font-semibold text-slate-800">Planting calendar</p>
            <p className="text-[12px] text-slate-500">
              Months are a guide for a mild Northern Hemisphere climate.
            </p>

            {counts.length === 0 ? (
              <p className="mt-2 rounded-xl border border-dashed border-slate-300 px-3 py-4 text-center text-[12px] text-slate-500">
                Add plants to the bed to see the calendar.
              </p>
            ) : (
              <>
                <div className="mt-2 overflow-hidden rounded-xl border border-slate-200">
                  <div className="grid grid-cols-[62px_repeat(12,minmax(0,1fr))] items-center gap-x-0.5 bg-slate-50 px-2 py-1.5">
                    <span className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                      Plant
                    </span>
                    {MONTHS.map((month, index) => (
                      <span
                        key={month}
                        title={month}
                        className="text-center text-[10px] font-medium text-slate-500"
                      >
                        {MONTHS[index]!.slice(0, 1)}
                      </span>
                    ))}
                  </div>
                  {counts.map(({ plant }) => (
                    <div
                      key={plant.id}
                      className="grid grid-cols-[62px_repeat(12,minmax(0,1fr))] items-center gap-x-0.5 border-t border-slate-100 px-2 py-1"
                    >
                      <span className="truncate text-[11px] font-medium text-slate-700">
                        {plant.name}
                      </span>
                      {Array.from({ length: 12 }, (_, index) => {
                        const month = index + 1;
                        const sow = plant.sow.includes(month);
                        const out = plant.plantOut.includes(month);
                        const harvest = plant.harvest.includes(month);
                        const title = [
                          sow ? "Sow" : "",
                          out ? "Plant out" : "",
                          harvest ? "Harvest" : "",
                        ]
                          .filter(Boolean)
                          .join(", ");
                        return (
                          <span
                            key={month}
                            title={`${plant.name} · ${MONTHS[index]}: ${title || "No task"}`}
                            className="flex h-5 flex-col items-stretch justify-center gap-0.5"
                          >
                            {sow && <span className="h-1 rounded-full bg-emerald-500" />}
                            {out && <span className="h-1 rounded-full bg-sky-500" />}
                            {harvest && <span className="h-1 rounded-full bg-amber-400" />}
                          </span>
                        );
                      })}
                    </div>
                  ))}
                </div>

                <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-4 rounded-full bg-emerald-500" /> Sow
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-4 rounded-full bg-sky-500" /> Plant out
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-4 rounded-full bg-amber-400" /> Harvest
                  </span>
                </div>

                <p className="mt-2 text-[12px] text-slate-500">
                  Busy months:{" "}
                  {busyMonths.map((month) => `${month.label} (${month.tasks.length})`).join(" · ")}
                </p>
              </>
            )}
          </div>

          <div className="mt-3">
            <Hint>
              One cell is about 30 cm (1 ft). Click or drag to paint cells with the selected plant,
              or use the eraser. Leave extra cells between large plants; the spacing for the
              selected plant shows on the left. Months are a guide only, so check your local last
              frost date.
            </Hint>
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}
