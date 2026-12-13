"use client";

import { useMemo, useState } from "react";
import type { BattleView } from "@/lib/battleship/engine";

export type BattleAction =
  | { type: "place"; ships: { id: string; cells: number[] }[] }
  | { type: "fire"; square: number }
  | { type: "scan"; square: number }
  | { type: "broadside"; index: number; axis: "row" | "col" };

type Props = {
  view: BattleView;
  busy: boolean;
  yourColour: "w" | "b" | null;
  onAction: (action: BattleAction) => void;
};

type Placement = Record<string, number[]>;

function letter(row: number): string {
  return String.fromCharCode(65 + row);
}

/** The shared battleship board: place a fleet, then fire at the other sea. */
export default function BattleshipBoard({ view, busy, yourColour, onAction }: Props) {
  const { variant } = view;
  const size = variant.size;

  const [placement, setPlacement] = useState<Placement>({});
  const [shipId, setShipId] = useState(variant.fleet[0].id);
  const [vertical, setVertical] = useState(false);
  const [mode, setMode] = useState<"fire" | "scan" | "row" | "col">("fire");

  const placedCells = useMemo(() => new Set(Object.values(placement).flat()), [placement]);
  const current = variant.fleet.find((ship) => ship.id === shipId) ?? variant.fleet[0];
  const allPlaced = variant.fleet.every((ship) => placement[ship.id]?.length === ship.length);
  const placing = view.phase === "placing" && !view.ready;

  function cellsFor(start: number, length: number, upDown: boolean): number[] | null {
    const row = Math.floor(start / size);
    const col = start % size;
    const cells: number[] = [];

    for (let step = 0; step < length; step += 1) {
      const nextRow = row + (upDown ? step : 0);
      const nextCol = col + (upDown ? 0 : step);
      if (nextRow >= size || nextCol >= size) return null;
      const cell = nextRow * size + nextCol;
      if (placedCells.has(cell)) return null;
      cells.push(cell);
    }

    return cells;
  }

  function clickOwn(index: number) {
    if (!placing) return;

    /* Clicking a ship that is already down takes it back. */
    const owner = Object.entries(placement).find(([, cells]) => cells.includes(index));
    if (owner) {
      setPlacement((old) => {
        const next = { ...old };
        delete next[owner[0]];
        return next;
      });
      return;
    }

    const cells = cellsFor(index, current.length, vertical);
    if (!cells) return;
    const next = { ...placement, [current.id]: cells };
    setPlacement(next);

    const free = variant.fleet.find((ship) => !next[ship.id]);
    if (free) setShipId(free.id);
  }

  function randomise() {
    const taken = new Set<number>();
    const next: Placement = {};
    for (const ship of variant.fleet) {
      for (let tries = 0; tries < 400; tries += 1) {
        const upDown = Math.random() < 0.5;
        const start = Math.floor(Math.random() * size * size);
        const row = Math.floor(start / size);
        const col = start % size;
        if ((upDown && row + ship.length > size) || (!upDown && col + ship.length > size)) continue;
        const cells: number[] = [];
        for (let step = 0; step < ship.length; step += 1) {
          cells.push(upDown ? (row + step) * size + col : row * size + col + step);
        }
        if (cells.some((cell) => taken.has(cell))) continue;
        cells.forEach((cell) => taken.add(cell));
        next[ship.id] = cells;
        break;
      }
    }
    setPlacement(next);
    const free = variant.fleet.find((ship) => !next[ship.id]);
    if (free) setShipId(free.id);
  }

  function clickEnemy(index: number) {
    if (busy || !view.yourTurn || view.phase !== "battle") return;
    if (view.shots[index]) return;

    if (mode === "scan") {
      onAction({ type: "scan", square: index });
      setMode("fire");
      return;
    }
    if (mode === "row") {
      onAction({ type: "broadside", index: Math.floor(index / size), axis: "row" });
      setMode("fire");
      return;
    }
    if (mode === "col") {
      onAction({ type: "broadside", index: index % size, axis: "col" });
      setMode("fire");
      return;
    }
    onAction({ type: "fire", square: index });
  }

  const ownShips = placing
    ? variant.fleet.map((ship) => ({
        id: ship.id,
        name: ship.name,
        cells: placement[ship.id] ?? [],
        sunk: false,
      }))
    : view.yourFleet;

  const ownShipCells = new Set(ownShips.flatMap((ship) => ship.cells));
  const sunkCells = new Set(view.enemySunk.flatMap((ship) => ship.cells));
  const sunkNames = new Set(view.enemySunk.map((ship) => ship.id));

  const canFire = view.yourTurn && !busy && view.phase === "battle";

  return (
    <div className="space-y-4">
      {placing && (
        <div className="mx-auto max-w-[560px] rounded-xl bg-slate-50 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-auto text-[12px] font-medium text-slate-700">Place your fleet</p>
            <button
              type="button"
              onClick={() => setVertical((old) => !old)}
              className="btn-secondary h-8 px-2.5 text-xs"
            >
              {vertical ? "Vertical" : "Horizontal"}
            </button>
            <button type="button" onClick={randomise} className="btn-secondary h-8 px-2.5 text-xs">
              Random
            </button>
            <button
              type="button"
              onClick={() => setPlacement({})}
              className="btn-secondary h-8 px-2.5 text-xs"
            >
              Clear
            </button>
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {variant.fleet.map((ship) => {
              const done = (placement[ship.id] ?? []).length === ship.length;
              return (
                <button
                  key={ship.id}
                  type="button"
                  onClick={() => setShipId(ship.id)}
                  aria-pressed={ship.id === shipId}
                  className={`rounded-lg px-2 py-1 text-[11px] ring-1 ${
                    ship.id === shipId
                      ? "bg-brand-50 text-brand-700 ring-brand-300"
                      : done
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                        : "bg-white text-slate-600 ring-slate-200"
                  }`}
                >
                  {ship.name} · {ship.length}
                  {done ? " ✓" : ""}
                </button>
              );
            })}
          </div>

          <p className="mt-2 text-[11px] text-slate-500">
            Pick a ship, then click a square. Click a ship on the grid to take it back.
            {view.opponentReady ? " The other player is ready." : ""}
          </p>

          <button
            type="button"
            onClick={() =>
              onAction({
                type: "place",
                ships: variant.fleet.map((ship) => ({ id: ship.id, cells: placement[ship.id] ?? [] })),
              })
            }
            disabled={!allPlaced || busy}
            className="btn-primary mt-2 h-9 px-3 text-xs"
          >
            Place fleet
          </button>
        </div>
      )}

      {view.phase === "placing" && view.ready && (
        <p className="mx-auto max-w-[560px] rounded-xl bg-brand-50/70 p-3 text-[12px] text-brand-800">
          Your fleet is ready. Waiting for the other player to place ships.
        </p>
      )}

      <div className="mx-auto grid max-w-[560px] gap-4">
        <div>
          <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Your fleet {placing ? "· placing" : ""}
          </p>
          <div
            className="grid overflow-hidden rounded-xl ring-1 ring-slate-300 select-none"
            style={{ gridTemplateColumns: `1.25rem repeat(${size}, minmax(0, 1fr))` }}
            aria-label="Your fleet"
          >
            {Array.from({ length: size + 1 }).map((_, col) => (
              <div
                key={`top-${col}`}
                className="flex h-4 items-center justify-center bg-slate-100 text-[8px] text-slate-500"
              >
                {col === 0 ? "" : col}
              </div>
            ))}

            {Array.from({ length: size }).map((_, row) => (
              <div key={`row-${row}`} className="contents">
                <div className="flex items-center justify-center bg-slate-100 text-[8px] text-slate-500">
                  {letter(row)}
                </div>
                {Array.from({ length: size }).map((__, col) => {
                  const index = row * size + col;
                  const ship = ownShipCells.has(index);
                  const mark = view.incoming[index];
                  return (
                    <button
                      key={index}
                      type="button"
                      onClick={() => clickOwn(index)}
                      disabled={!placing}
                      aria-label={`${letter(row)}${col + 1}${
                        mark ? `, ${mark}` : ship ? ", ship" : ", water"
                      }`}
                      className={`relative flex aspect-square items-center justify-center border border-white/50 text-[10px] font-bold ${
                        placing && !ship ? "cursor-pointer hover:bg-sky-200" : "cursor-default"
                      }`}
                      style={{
                        backgroundColor:
                          mark === "hit" ? "#e11d48" : ship ? "#475569" : "#cfe7f6",
                        color: "#fff",
                      }}
                    >
                      {mark === "hit" ? "✕" : mark === "miss" ? <span className="h-1.5 w-1.5 rounded-full bg-slate-500" /> : ""}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <p className="mr-auto text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              Enemy waters · {view.enemyRemaining} afloat
            </p>
            {view.special.kind === "scan" && !view.special.used && view.phase === "battle" && (
              <button
                type="button"
                onClick={() => setMode(mode === "scan" ? "fire" : "scan")}
                aria-pressed={mode === "scan"}
                className={`h-7 rounded-lg px-2 text-[11px] ring-1 ${
                  mode === "scan"
                    ? "bg-brand-50 text-brand-700 ring-brand-300"
                    : "bg-white text-slate-600 ring-slate-200"
                }`}
              >
                {mode === "scan" ? "Pick a centre" : "Scan"}
              </button>
            )}
            {view.special.kind === "broadside" && !view.special.used && view.phase === "battle" && (
              <>
                <button
                  type="button"
                  onClick={() => setMode(mode === "row" ? "fire" : "row")}
                  aria-pressed={mode === "row"}
                  className={`h-7 rounded-lg px-2 text-[11px] ring-1 ${
                    mode === "row"
                      ? "bg-brand-50 text-brand-700 ring-brand-300"
                      : "bg-white text-slate-600 ring-slate-200"
                  }`}
                >
                  Row shot
                </button>
                <button
                  type="button"
                  onClick={() => setMode(mode === "col" ? "fire" : "col")}
                  aria-pressed={mode === "col"}
                  className={`h-7 rounded-lg px-2 text-[11px] ring-1 ${
                    mode === "col"
                      ? "bg-brand-50 text-brand-700 ring-brand-300"
                      : "bg-white text-slate-600 ring-slate-200"
                  }`}
                >
                  Column shot
                </button>
              </>
            )}
          </div>

          <div
            className="grid overflow-hidden rounded-xl ring-1 ring-slate-300 select-none"
            style={{ gridTemplateColumns: `1.25rem repeat(${size}, minmax(0, 1fr))` }}
            aria-label="Enemy waters"
          >
            {Array.from({ length: size + 1 }).map((_, col) => (
              <div
                key={`top-${col}`}
                className="flex h-4 items-center justify-center bg-slate-100 text-[8px] text-slate-500"
              >
                {col === 0 ? "" : col}
              </div>
            ))}

            {Array.from({ length: size }).map((_, row) => (
              <div key={`row-${row}`} className="contents">
                <div className="flex items-center justify-center bg-slate-100 text-[8px] text-slate-500">
                  {letter(row)}
                </div>
                {Array.from({ length: size }).map((__, col) => {
                  const index = row * size + col;
                  const mark = view.shots[index];
                  const sunk = sunkCells.has(index);
                  const open = !mark && canFire;
                  return (
                    <button
                      key={index}
                      type="button"
                      onClick={() => clickEnemy(index)}
                      disabled={!open}
                      aria-label={`${letter(row)}${col + 1}${mark ? `, ${mark}` : ", not fired"}`}
                      className={`relative flex aspect-square items-center justify-center border border-white/40 text-[10px] font-bold ${
                        open ? "cursor-crosshair hover:bg-sky-300" : "cursor-default"
                      }`}
                      style={{
                        backgroundColor:
                          mark === "hit"
                            ? sunk
                              ? "#9f1239"
                              : "#fb7185"
                            : mark === "miss"
                              ? "#e2e8f0"
                              : mode === "scan" && open
                                ? "#dbeafe"
                                : "#7dd3fc",
                        color: "#fff",
                      }}
                    >
                      {mark === "hit" ? "✕" : mark === "miss" ? <span className="h-1.5 w-1.5 rounded-full bg-slate-400" /> : ""}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {variant.fleet.map((ship) => (
              <span
                key={ship.id}
                className={`rounded px-1.5 py-0.5 text-[10px] ${
                  sunkNames.has(ship.id)
                    ? "bg-rose-100 text-rose-700 line-through"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {ship.name}
              </span>
            ))}
          </div>

          {view.scans.length > 0 && (
            <p className="mt-1.5 text-[11px] text-slate-500">
              Scans:{" "}
              {view.scans
                .map(
                  (scan) =>
                    `${letter(Math.floor(scan.centre / size))}${(scan.centre % size) + 1}: ${scan.count}`
                )
                .join(" · ")}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
