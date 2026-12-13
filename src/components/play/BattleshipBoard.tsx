"use client";

import { useMemo, useState } from "react";
import type { BattleView } from "@/lib/battleship/engine";

export type BattleAction =
  | { type: "place"; ships: { id: string; cells: number[] }[] }
  | { type: "fire"; square: number }
  | { type: "scan"; square: number }
  | { type: "broadside"; index: number; axis: "row" | "col" }
  | { type: "fireball"; square: number }
  | { type: "repair"; square: number };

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

/** A pale stripe pattern, so empty water does not look like a flat square. */
const WAVES = {
  backgroundImage:
    "repeating-linear-gradient(135deg, rgba(255,255,255,0.18) 0 5px, rgba(255,255,255,0) 5px 11px)",
};

/** A hit marker: a burst of light, then fire, then smoke. */
const BURST = {
  backgroundImage:
    "radial-gradient(circle at 50% 50%, #fef3c7 0 16%, #fbbf24 32%, #f43f5e 62%, #9f1239 100%)",
};

function Legend() {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
      <span className="inline-flex items-center gap-1">
        <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-slate-700" aria-hidden="true" />
        your side
      </span>
      <span className="inline-flex items-center gap-1">
        <span
          className="inline-block h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-amber-200"
          aria-hidden="true"
        />
        hit
      </span>
      <span className="inline-flex items-center gap-1">
        <span
          className="inline-block h-2.5 w-2.5 rounded-full border-2 border-slate-400 bg-slate-100"
          aria-hidden="true"
        />
        miss
      </span>
      <span className="inline-flex items-center gap-1">
        <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-sky-300" aria-hidden="true" />
        water
      </span>
    </div>
  );
}

/** The shared battleship board: place a fleet, then fire at the other sea. */
export default function BattleshipBoard({ view, busy, yourColour, onAction }: Props) {
  const { variant } = view;
  const size = variant.size;
  const accent = variant.accent;

  const [placement, setPlacement] = useState<Placement>({});
  const [shipId, setShipId] = useState(variant.fleet[0].id);
  const [vertical, setVertical] = useState(false);
  const [mode, setMode] = useState<"fire" | "scan" | "row" | "col" | "fireball" | "repair">(
    "fire"
  );

  const placedCells = useMemo(() => new Set(Object.values(placement).flat()), [placement]);
  const current = variant.fleet.find((ship) => ship.id === shipId) ?? variant.fleet[0];
  const allPlaced = variant.fleet.every((ship) => placement[ship.id]?.length === ship.length);
  const placing = view.phase === "placing" && !view.ready;

  /* The 3 by 3 area of every scan, so a report can be seen on the grid. */
  const scanCells = useMemo(() => {
    const cells = new Set<number>();
    for (const scan of view.scans) {
      const row = Math.floor(scan.centre / size);
      const col = scan.centre % size;
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          const nextRow = row + dr;
          const nextCol = col + dc;
          if (nextRow < 0 || nextRow >= size || nextCol < 0 || nextCol >= size) continue;
          cells.add(nextRow * size + nextCol);
        }
      }
    }
    return cells;
  }, [view.scans, size]);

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
    /* A repair clears one hit on your own fleet and uses your turn. */
    if (!placing && mode === "repair") {
      if (busy || !view.yourTurn || view.ruleUsed) return;
      if (view.incoming[index] !== "hit") return;
      onAction({ type: "repair", square: index });
      setMode("fire");
      return;
    }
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
    if (mode === "fireball") {
      onAction({ type: "fireball", square: index });
      setMode("fire");
      return;
    }
    /* A square that was already fired at is a miss for a row or column shot. */
    if (view.shots[index]) return;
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
  const aiming = mode === "scan" || mode === "row" || mode === "col";
  const canRepair = canFire && !view.ruleUsed;

  const parts: string[] = [];
  if (variant.special === "scan") {
    parts.push(
      `One ${variant.specialName.toLowerCase()} each: its 3 by 3 report does not use your shot.`
    );
  }
  if (variant.special === "broadside") {
    parts.push(
      `One ${variant.specialName.toLowerCase()} each: fire a whole row or column, and it uses your turn.`
    );
  }
  if (variant.ruleNote) {
    parts.push(`${variant.ruleNote}${view.ruleUsed ? " Used." : ""}`);
  }
  if (!parts.length) parts.push("No special orders in this sea. Sink every enemy ship to win.");
  const hint = parts.join(" ");

  const ruleStatus = variant.rule === "shield" ? (view.shield ? "Shield up" : "Shield spent") : "";

  return (
    <div className="space-y-4">
      {placing && (
        <div
          className="mx-auto max-w-[560px] rounded-xl p-3"
          style={{ backgroundColor: `${accent}12`, boxShadow: `inset 0 0 0 1px ${accent}33` }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-auto text-[12px] font-medium text-slate-800">Place your fleet</p>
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
                      ? "bg-white font-semibold text-slate-800 ring-slate-400"
                      : done
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                        : "bg-white/70 text-slate-600 ring-slate-200"
                  }`}
                  style={ship.id === shipId ? { boxShadow: `inset 0 0 0 2px ${accent}` } : undefined}
                >
                  {ship.name} · {ship.length}
                  {done ? " ✓" : ""}
                </button>
              );
            })}
          </div>

          <p className="mt-2 text-[11px] text-slate-600">
            Pick a unit, then click a square. Click a unit on the grid to take it back.
            {view.opponentReady ? " The other side is ready." : ""}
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
        <p
          className="mx-auto max-w-[560px] rounded-xl p-3 text-[12px]"
          style={{ backgroundColor: `${accent}14`, color: accent }}
        >
          Your fleet is ready. Waiting for the other player to place their side.
        </p>
      )}

      <div className="mx-auto grid max-w-[560px] gap-5">
        <div className="rounded-2xl p-2.5" style={{ backgroundColor: "#f1f5f9" }}>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <p className="mr-auto text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              Your fleet {placing ? "· placing" : ""}
            </p>
            {ruleStatus && (
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                style={{ backgroundColor: `${accent}1f`, color: accent }}
              >
                {ruleStatus}
              </span>
            )}
            {variant.rule === "repair" && !view.ruleUsed && view.phase === "battle" && (
              <button
                type="button"
                onClick={() => setMode(mode === "repair" ? "fire" : "repair")}
                aria-pressed={mode === "repair"}
                disabled={!canRepair}
                className={`h-7 rounded-lg px-2 text-[11px] ring-1 ${
                  mode === "repair"
                    ? "bg-white font-semibold text-slate-800 ring-slate-400"
                    : "bg-white/70 text-slate-600 ring-slate-200"
                }`}
                style={mode === "repair" ? { boxShadow: `inset 0 0 0 2px ${accent}` } : undefined}
              >
                {mode === "repair" ? "Pick a hit" : variant.ruleName}
              </button>
            )}
            <p className="text-[10px] text-slate-400">
              {ownShips.filter((ship) => ship.sunk).length} sunk
            </p>
          </div>
          <div
            className="grid overflow-hidden rounded-xl shadow-sm ring-1 ring-slate-300 select-none"
            style={{ gridTemplateColumns: `1.25rem repeat(${size}, minmax(0, 1fr))` }}
            aria-label="Your fleet"
          >
            {Array.from({ length: size + 1 }).map((_, col) => (
              <div
                key={`top-${col}`}
                className="flex h-4 items-center justify-center bg-slate-200/80 text-[8px] font-medium text-slate-500"
              >
                {col === 0 ? "" : col}
              </div>
            ))}

            {Array.from({ length: size }).map((_, row) => (
              <div key={`row-${row}`} className="contents">
                <div className="flex items-center justify-center bg-slate-200/80 text-[8px] font-medium text-slate-500">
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
                      disabled={
                        !placing && !(mode === "repair" && canRepair && mark === "hit")
                      }
                      aria-label={`${letter(row)}${col + 1}${
                        mark ? `, ${mark}` : ship ? ", your unit" : ", water"
                      }`}
                      className={`relative flex aspect-square items-center justify-center border border-white/60 text-[10px] font-bold ${
                        placing && !ship
                          ? "cursor-pointer hover:brightness-105"
                          : mode === "repair" && canRepair && mark === "hit"
                            ? "cursor-pointer ring-2 ring-white"
                            : "cursor-default"
                      }`}
                      style={{
                        backgroundColor: ship
                          ? mark === "hit"
                            ? "#9f1239"
                            : "#334155"
                          : mark === "hit"
                            ? "#e11d48"
                            : "#c7e4f5",
                        ...(ship ? {} : WAVES),
                        ...(mark === "hit" ? BURST : {}),
                        boxShadow: ship
                          ? "inset 0 1px 0 rgba(255,255,255,0.35), inset 0 -2px 0 rgba(0,0,0,0.35)"
                          : undefined,
                        color: "#fff",
                      }}
                    >
                      {mark === "hit" ? (
                        <span className="drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)]">✕</span>
                      ) : mark === "miss" ? (
                        <span className="h-2 w-2 rounded-full border-2 border-slate-400 bg-white/70" />
                      ) : (
                        ""
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <Legend />
        </div>

        <div className="rounded-2xl p-2.5" style={{ backgroundColor: `${accent}10` }}>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <p className="mr-auto text-[11px] font-semibold tracking-wide text-slate-600 uppercase">
              Enemy waters · {view.enemyRemaining} afloat
            </p>
            {view.special.kind === "scan" && !view.special.used && view.phase === "battle" && (
              <button
                type="button"
                onClick={() => setMode(mode === "scan" ? "fire" : "scan")}
                aria-pressed={mode === "scan"}
                className={`h-7 rounded-lg px-2 text-[11px] ring-1 ${
                  mode === "scan"
                    ? "bg-white font-semibold text-slate-800 ring-slate-400"
                    : "bg-white/70 text-slate-600 ring-slate-200"
                }`}
                style={mode === "scan" ? { boxShadow: `inset 0 0 0 2px ${accent}` } : undefined}
              >
                {mode === "scan" ? "Pick a centre" : variant.specialName}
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
                      ? "bg-white font-semibold text-slate-800 ring-slate-400"
                      : "bg-white/70 text-slate-600 ring-slate-200"
                  }`}
                  style={mode === "row" ? { boxShadow: `inset 0 0 0 2px ${accent}` } : undefined}
                >
                  Row shot
                </button>
                <button
                  type="button"
                  onClick={() => setMode(mode === "col" ? "fire" : "col")}
                  aria-pressed={mode === "col"}
                  className={`h-7 rounded-lg px-2 text-[11px] ring-1 ${
                    mode === "col"
                      ? "bg-white font-semibold text-slate-800 ring-slate-400"
                      : "bg-white/70 text-slate-600 ring-slate-200"
                  }`}
                  style={mode === "col" ? { boxShadow: `inset 0 0 0 2px ${accent}` } : undefined}
                >
                  Column shot
                </button>
              </>
            )}
            {variant.rule === "fireball" && !view.ruleUsed && view.phase === "battle" && (
              <button
                type="button"
                onClick={() => setMode(mode === "fireball" ? "fire" : "fireball")}
                aria-pressed={mode === "fireball"}
                disabled={!canFire}
                className={`h-7 rounded-lg px-2 text-[11px] ring-1 ${
                  mode === "fireball"
                    ? "bg-white font-semibold text-slate-800 ring-slate-400"
                    : "bg-white/70 text-slate-600 ring-slate-200"
                }`}
                style={mode === "fireball" ? { boxShadow: `inset 0 0 0 2px ${accent}` } : undefined}
              >
                {mode === "fireball" ? "Pick a centre" : variant.ruleName}
              </button>
            )}
            {variant.rule === "shield" && (
              <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-slate-200">
                {view.opponentShield ? "Their shield up" : "Their shield spent"}
              </span>
            )}
          </div>

          <div
            className="grid overflow-hidden rounded-xl shadow-sm ring-1 ring-slate-300 select-none"
            style={{ gridTemplateColumns: `1.25rem repeat(${size}, minmax(0, 1fr))` }}
            aria-label="Enemy waters"
          >
            {Array.from({ length: size + 1 }).map((_, col) => (
              <div
                key={`top-${col}`}
                className="flex h-4 items-center justify-center bg-slate-200/80 text-[8px] font-medium text-slate-500"
              >
                {col === 0 ? "" : col}
              </div>
            ))}

            {Array.from({ length: size }).map((_, row) => (
              <div key={`row-${row}`} className="contents">
                <div className="flex items-center justify-center bg-slate-200/80 text-[8px] font-medium text-slate-500">
                  {letter(row)}
                </div>
                {Array.from({ length: size }).map((__, col) => {
                  const index = row * size + col;
                  const mark = view.shots[index];
                  const sunk = sunkCells.has(index);
                  const open = !mark && canFire;
                  const scanned = scanCells.has(index);
                  return (
                    <button
                      key={index}
                      type="button"
                      onClick={() => clickEnemy(index)}
                      disabled={!open}
                      aria-label={`${letter(row)}${col + 1}${
                        mark ? `, ${mark}` : ", not fired"
                      }${scanned ? ", scanned" : ""}`}
                      className={`relative flex aspect-square items-center justify-center border border-white/50 text-[10px] font-bold ${
                        open
                          ? aiming
                            ? "cursor-cell"
                            : "cursor-crosshair"
                          : "cursor-default"
                      }`}
                      style={{
                        backgroundColor:
                          mark === "hit"
                            ? sunk
                              ? "#7f1d1d"
                              : "#be123c"
                            : mark === "miss"
                              ? "#e8edf3"
                              : mode === "scan" && open
                                ? "#bfdbfe"
                                : "#7dd3fc",
                        ...(mark ? {} : WAVES),
                        ...(mark === "hit" ? BURST : {}),
                        ...(scanned ? { boxShadow: `inset 0 0 0 1px ${accent}66` } : {}),
                      }}
                    >
                      {mark === "hit" ? (
                        <span className="drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)]">✕</span>
                      ) : mark === "miss" ? (
                        <span className="h-2 w-2 rounded-full border-2 border-slate-400 bg-white/80" />
                      ) : (
                        ""
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {variant.fleet.map((ship) => {
              const down = sunkNames.has(ship.id);
              return (
                <span
                  key={ship.id}
                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] ${
                    down
                      ? "bg-rose-100 text-rose-700 line-through"
                      : "bg-white/80 text-slate-600 ring-1 ring-slate-200"
                  }`}
                >
                  {ship.name}
                  <span className="inline-flex gap-[1px]" aria-hidden="true">
                    {Array.from({ length: ship.length }).map((_, step) => (
                      <span
                        key={step}
                        className={`inline-block h-1.5 w-1.5 rounded-[1px] ${
                          down ? "bg-rose-400" : "bg-slate-400"
                        }`}
                      />
                    ))}
                  </span>
                </span>
              );
            })}
          </div>

          <p className="mt-1.5 text-[11px] leading-4 text-slate-500">
            {hint}
            {view.scans.length > 0 && (
              <>
                {" "}
                Last {variant.specialName.toLowerCase()}:{" "}
                {view.scans
                  .map(
                    (scan) =>
                      `${letter(Math.floor(scan.centre / size))}${(scan.centre % size) + 1} found ${scan.count}`
                  )
                  .join(" · ")}
                .
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
