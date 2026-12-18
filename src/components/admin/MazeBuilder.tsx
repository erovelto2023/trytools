"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import { ExternalLink, Loader2, Plus, Save, Trash2 } from "lucide-react";
import ImageField from "@/components/admin/ImageField";
import {
  COLS,
  ROWS,
  MAZE_PATTERNS,
  PATTERN_INFO,
  checkBoard,
  generateMazeWithPattern,
  sanitizeBoard,
  slugifyBoardName,
  type CustomBoard,
  type MazePattern,
  type Point,
} from "@/lib/neonshift/engine";

type AdminBoard = CustomBoard & { published: boolean; updatedAt: string };
type Tool = "wall" | "floor" | "start" | "terminal" | "pellet";

const CELL = 26;
const CANVAS_W = COLS * CELL;
const CANVAS_H = ROWS * CELL;
const TOOLS: { id: Tool; label: string }[] = [
  { id: "wall", label: "Wall" },
  { id: "floor", label: "Floor" },
  { id: "start", label: "Start" },
  { id: "terminal", label: "Terminal" },
  { id: "pellet", label: "Power pellet" },
];

function cellsFromWalls(walls: string): Uint8Array {
  const cells = new Uint8Array(COLS * ROWS);
  for (let i = 0; i < cells.length; i++) cells[i] = walls[i] === "0" ? 0 : 1;
  return cells;
}

function wallsFromCells(cells: Uint8Array): string {
  let out = "";
  for (let i = 0; i < cells.length; i++) out += cells[i] === 0 ? "0" : "1";
  return out;
}

function presetBoard(pattern: MazePattern | "blank"): {
  cells: Uint8Array;
  start: Point;
  terminal: Point;
  cores: Point[];
} {
  if (pattern === "blank") {
    const cells = new Uint8Array(COLS * ROWS).fill(1);
    for (let c = 0; c < COLS; c++) {
      cells[9 * COLS + c] = 0;
    }
    for (let r = 10; r <= 12; r++) {
      for (let c = 10; c <= 12; c++) cells[r * COLS + c] = 0;
    }
    cells[17 * COLS + 11] = 0;
    return { cells, start: { x: 11, y: 17 }, terminal: { x: 11, y: 9 }, cores: [] };
  }
  const maze = generateMazeWithPattern(1, 20261218, "classic", pattern);
  return {
    cells: new Uint8Array(maze.walls),
    start: { ...maze.start },
    terminal: { ...maze.terminal },
    cores: maze.powerCores.map((p) => ({ ...p })),
  };
}

const INITIAL_PRESET = presetBoard("classic");

export default function MazeBuilder({
  initialBoards,
  initialBackground,
}: {
  initialBoards: AdminBoard[];
  initialBackground: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragging = useRef(false);
  const dragTool = useRef<Tool | null>(null);
  const bgImageRef = useRef<HTMLImageElement | null>(null);

  const [boards, setBoards] = useState<AdminBoard[]>(initialBoards);
  const [defaultBackground, setDefaultBackground] = useState(initialBackground);
  const [savingBg, setSavingBg] = useState(false);

  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [name, setName] = useState("Neon loop classic");
  const [slug, setSlug] = useState("neon-loop-classic");
  const [note, setNote] = useState("");
  const [boss, setBoss] = useState(false);
  const [background, setBackground] = useState("");
  const [published, setPublished] = useState(true);
  const [cells, setCells] = useState<Uint8Array>(INITIAL_PRESET.cells);
  const [start, setStart] = useState<Point>(INITIAL_PRESET.start);
  const [terminal, setTerminal] = useState<Point>(INITIAL_PRESET.terminal);
  const [cores, setCores] = useState<Point[]>(INITIAL_PRESET.cores);
  const [tool, setTool] = useState<Tool>("wall");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const draft: CustomBoard = useMemo(
    () =>
      sanitizeBoard({
        slug: slug || slugifyBoardName(name),
        name: name || "Custom board",
        walls: wallsFromCells(cells),
        start,
        terminal,
        powerCores: cores,
        boss,
        background,
        note,
      }) ?? {
        slug: "board",
        name: name || "Custom board",
        walls: wallsFromCells(cells),
        start,
        terminal,
        powerCores: cores,
        boss,
        background,
        note,
      },
    [background, boss, cells, cores, name, note, slug, start, terminal]
  );
  const check = useMemo(() => checkBoard(draft), [draft]);

  // Load the board background picture for the preview canvas.
  useEffect(() => {
    if (!background) {
      bgImageRef.current = null;
      return;
    }
    const image = new Image();
    image.onload = () => {
      bgImageRef.current = image;
      draw();
    };
    image.onerror = () => {
      bgImageRef.current = null;
    };
    image.src = background;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [background]);

  function draw(): void {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== CANVAS_W * dpr) {
      canvas.width = CANVAS_W * dpr;
      canvas.height = CANVAS_H * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#050b1c";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const bg = bgImageRef.current;
    if (bg && bg.complete && bg.naturalWidth > 0) {
      const scale = Math.max(CANVAS_W / bg.naturalWidth, CANVAS_H / bg.naturalHeight);
      const w = bg.naturalWidth * scale;
      const h = bg.naturalHeight * scale;
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.drawImage(bg, (CANVAS_W - w) / 2, (CANVAS_H - h) / 2, w, h);
      ctx.restore();
    }

    // Subtle grid for drawing.
    ctx.strokeStyle = "rgba(148,163,184,0.12)";
    ctx.lineWidth = 1;
    for (let c = 0; c <= COLS; c++) {
      ctx.beginPath();
      ctx.moveTo(c * CELL + 0.5, 0);
      ctx.lineTo(c * CELL + 0.5, CANVAS_H);
      ctx.stroke();
    }
    for (let r = 0; r <= ROWS; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * CELL + 0.5);
      ctx.lineTo(CANVAS_W, r * CELL + 0.5);
      ctx.stroke();
    }

    // Wall tiles.
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (cells[r * COLS + c] === 0) continue;
        ctx.fillStyle = "rgba(34,211,238,0.78)";
        ctx.beginPath();
        ctx.arc(c * CELL + CELL / 2, r * CELL + CELL / 2, CELL * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Power pellets.
    for (const core of cores) {
      ctx.fillStyle = "#60a5fa";
      ctx.shadowColor = "#60a5fa";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(core.x * CELL + CELL / 2, core.y * CELL + CELL / 2, CELL * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#e0f2fe";
      ctx.beginPath();
      ctx.arc(core.x * CELL + CELL / 2, core.y * CELL + CELL / 2, CELL * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Start.
    ctx.fillStyle = "#34d399";
    ctx.strokeStyle = "#ecfdf5";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(start.x * CELL + CELL / 2, start.y * CELL + CELL / 2, CELL * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#052e16";
    ctx.font = `bold ${CELL * 0.55}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("S", start.x * CELL + CELL / 2, start.y * CELL + CELL / 2 + 1);

    // Terminal.
    ctx.fillStyle = "#fbbf24";
    ctx.strokeStyle = "#fffbeb";
    ctx.beginPath();
    ctx.arc(terminal.x * CELL + CELL / 2, terminal.y * CELL + CELL / 2, CELL * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#451a03";
    ctx.fillText("E", terminal.x * CELL + CELL / 2, terminal.y * CELL + CELL / 2 + 1);
  }

  useEffect(() => {
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cells, start, terminal, cores]);

  function cellFromEvent(event: ReactPointerEvent<HTMLCanvasElement>): { x: number; y: number } | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * COLS);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * ROWS);
    if (x < 0 || x >= COLS || y < 0 || y >= ROWS) return null;
    return { x, y };
  }

  function paint(x: number, y: number, activeTool: Tool): void {
    const key = y * COLS + x;
    if (activeTool === "wall") {
      setCells((prev) => {
        if (prev[key] === 1) return prev;
        const next = new Uint8Array(prev);
        next[key] = 1;
        return next;
      });
      return;
    }
    if (activeTool === "floor") {
      setCells((prev) => {
        if (prev[key] === 0) return prev;
        const next = new Uint8Array(prev);
        next[key] = 0;
        return next;
      });
      return;
    }
    if (activeTool === "start" || activeTool === "terminal") {
      setCells((prev) => {
        if (prev[key] === 0) return prev;
        const next = new Uint8Array(prev);
        next[key] = 0;
        return next;
      });
      setCores((prev) =>
        prev.some((p) => p.x === x && p.y === y) ? prev.filter((p) => !(p.x === x && p.y === y)) : prev
      );
      if (activeTool === "start") setStart({ x, y });
      else setTerminal({ x, y });
      return;
    }
    if (activeTool === "pellet") {
      setCores((prev) => {
        const exists = prev.some((p) => p.x === x && p.y === y);
        if (exists) return prev.filter((p) => !(p.x === x && p.y === y));
        if (prev.length >= 4) return prev;
        if ((start.x === x && start.y === y) || (terminal.x === x && terminal.y === y)) return prev;
        setCells((cellPrev) => {
          if (cellPrev[key] === 0) return cellPrev;
          const next = new Uint8Array(cellPrev);
          next[key] = 0;
          return next;
        });
        return [...prev, { x, y }];
      });
    }
  }

  function onPointerDown(event: ReactPointerEvent<HTMLCanvasElement>): void {
    event.preventDefault();
    const cell = cellFromEvent(event);
    if (!cell) return;
    dragging.current = true;
    dragTool.current = tool;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    paint(cell.x, cell.y, tool);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLCanvasElement>): void {
    if (!dragging.current || !dragTool.current) return;
    if (dragTool.current !== "wall" && dragTool.current !== "floor") return;
    const cell = cellFromEvent(event);
    if (!cell) return;
    const last = lastPaint.current;
    if (last && last.x === cell.x && last.y === cell.y) return;
    lastPaint.current = { x: cell.x, y: cell.y };
    paint(cell.x, cell.y, dragTool.current);
  }

  const lastPaint = useRef<{ x: number; y: number } | null>(null);

  function onPointerUp(): void {
    dragging.current = false;
    dragTool.current = null;
    lastPaint.current = null;
  }

  function loadPreset(pattern: MazePattern | "blank"): void {
    const preset = presetBoard(pattern);
    setCells(preset.cells);
    setStart(preset.start);
    setTerminal(preset.terminal);
    setCores(preset.cores);
    setError("");
    setMessage(
      pattern === "blank"
        ? "Blank board ready. Draw walls and floor, then place the start, terminal and pellets."
        : `Loaded the ${PATTERN_INFO[pattern].name} preset. Draw on it to make it your own.`
    );
  }

  function resetEditor(): void {
    setEditingSlug(null);
    setName("Neon loop classic");
    setSlug("neon-loop-classic");
    setNote("");
    setBoss(false);
    setBackground("");
    setPublished(true);
    loadPreset("classic");
  }

  function editBoard(board: AdminBoard): void {
    setEditingSlug(board.slug);
    setName(board.name);
    setSlug(board.slug);
    setNote(board.note);
    setBoss(board.boss);
    setBackground(board.background);
    setPublished(board.published);
    setCells(cellsFromWalls(board.walls));
    setStart({ ...board.start });
    setTerminal({ ...board.terminal });
    setCores(board.powerCores.map((p) => ({ ...p })));
    setError("");
    setMessage(`Editing ${board.name}.`);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveBoard(): Promise<void> {
    setError("");
    setMessage("");
    if (!name.trim()) {
      setError("Give the board a name.");
      return;
    }
    if (!check.ok) {
      setError(check.errors[0] ?? "Fix the board before saving.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/admin/neonshift", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "board",
          originalSlug: editingSlug,
          board: { ...draft, slug: slug || slugifyBoardName(name), published },
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        board?: AdminBoard;
        error?: string;
      };
      if (!response.ok || !data.board) {
        setError(data.error ?? "Could not save the board.");
        return;
      }
      const saved = data.board;
      setBoards((prev) => [saved, ...prev.filter((item) => item.slug !== saved.slug)]);
      setEditingSlug(saved.slug);
      setSlug(saved.slug);
      setMessage(`Saved ${saved.name}. It is ready at /tools/neon-shift?board=${saved.slug}.`);
    } catch {
      setError("Network error while saving the board.");
    } finally {
      setBusy(false);
    }
  }

  async function removeBoard(board: AdminBoard): Promise<void> {
    if (!window.confirm(`Delete "${board.name}"? This cannot be undone.`)) return;
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/neonshift?slug=${encodeURIComponent(board.slug)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not delete the board.");
        return;
      }
      setBoards((prev) => prev.filter((item) => item.slug !== board.slug));
      if (editingSlug === board.slug) setEditingSlug(null);
      setMessage(`Deleted ${board.name}.`);
    } catch {
      setError("Network error while deleting the board.");
    }
  }

  async function saveBackground(): Promise<void> {
    setSavingBg(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/neonshift", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "settings", background: defaultBackground }),
      });
      const data = (await response.json().catch(() => ({}))) as { background?: string; error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not save the background.");
        return;
      }
      setDefaultBackground(data.background ?? "");
      setMessage("Default background saved. It shows behind every sector unless a board has its own picture.");
    } catch {
      setError("Network error while saving the background.");
    } finally {
      setSavingBg(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Neon Shift boards</h1>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
        Draw a maze for Neon Shift. Paint walls and floor, place the start, the terminal and up to 4
        power pellets, then save. Saved boards show up in the game for custom runs, and each board can
        have its own picture background. A background set here also shows behind normal sectors unless
        the player picks their own.
      </p>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            {TOOLS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTool(item.id)}
                aria-pressed={tool === item.id}
                className={`rounded-full border px-3 py-1.5 text-[12px] font-semibold transition ${
                  tool === item.id
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                {item.label}
              </button>
            ))}
            <span className="ml-auto text-[11px] text-slate-400">
              Drag to paint walls or floor. Click once for start, terminal or pellets.
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Presets</span>
            {MAZE_PATTERNS.map((pattern) => (
              <button
                key={pattern}
                type="button"
                onClick={() => loadPreset(pattern)}
                title={PATTERN_INFO[pattern].desc}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11.5px] font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
              >
                {PATTERN_INFO[pattern].name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => loadPreset("blank")}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11.5px] font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
            >
              Blank
            </button>
          </div>

          <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
            <canvas
              ref={canvasRef}
              style={{ aspectRatio: `${COLS} / ${ROWS}` }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onLostPointerCapture={onPointerUp}
              className="block h-auto w-full touch-none cursor-crosshair select-none"
              aria-label="Neon Shift board editor grid"
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11.5px]">
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
              Floor tiles: {check.floorCount}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
              About {check.shardCount} shards
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
              Power pellets: {cores.length}/4
            </span>
            {check.ok ? (
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                Board is ready to play
              </span>
            ) : (
              <span className="rounded-full bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">
                {check.errors[0]}
              </span>
            )}
          </div>
          {check.warnings.length > 0 && check.ok && (
            <p className="mt-2 text-[11.5px] text-amber-600">{check.warnings.join(" ")}</p>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                {editingSlug ? "Edit board" : "New board"}
              </p>
              {editingSlug && (
                <button type="button" onClick={resetEditor} className="text-[11px] font-medium text-brand-600 hover:underline">
                  New board
                </button>
              )}
            </div>

            <label className="mt-3 block">
              <span className="label">Name</span>
              <input
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  if (!editingSlug) setSlug(slugifyBoardName(event.target.value));
                }}
                maxLength={80}
                className="field mt-1"
                placeholder="Neon loop classic"
              />
            </label>

            <label className="mt-3 block">
              <span className="label">Address slug</span>
              <input
                value={slug}
                onChange={(event) => setSlug(slugifyBoardName(event.target.value))}
                maxLength={50}
                className="field mt-1 font-mono text-[12px]"
                placeholder="neon-loop-classic"
              />
              <span className="mt-1 block text-[11px] text-slate-400">
                Game link: /tools/neon-shift?board={slug || "board"}
              </span>
            </label>

            <label className="mt-3 block">
              <span className="label">Short note (shown in the game)</span>
              <input
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={300}
                className="field mt-1"
                placeholder="Optional hint or credit"
              />
            </label>

            <div className="mt-3">
              <ImageField
                label="Board background image"
                value={background}
                onChange={setBackground}
                hint="Optional. Upload a picture or paste a link. The game dims it so the maze stays clear."
              />
            </div>

            <div className="mt-3 flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-[12px] font-medium text-slate-700">
                <input type="checkbox" checked={boss} onChange={(event) => setBoss(event.target.checked)} />
                Boss sector (Overlord)
              </label>
              <label className="flex items-center gap-2 text-[12px] font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={published}
                  onChange={(event) => setPublished(event.target.checked)}
                />
                Show in the game
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void saveBoard()}
                disabled={busy || !check.ok || !name.trim()}
                className="btn-primary"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {busy ? "Saving…" : editingSlug ? "Save changes" : "Save board"}
              </button>
              {editingSlug && (
                <Link
                  href={`/tools/neon-shift?board=${editingSlug}`}
                  target="_blank"
                  className="btn-secondary"
                >
                  <ExternalLink className="h-4 w-4" /> Play
                </Link>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Default background for all sectors
            </p>
            <div className="mt-3">
              <ImageField
                label="Picture"
                value={defaultBackground}
                onChange={setDefaultBackground}
                hint="Players can still pick their own picture or turn it off in the game."
              />
            </div>
            <button
              type="button"
              onClick={() => void saveBackground()}
              disabled={savingBg}
              className="btn-secondary mt-3"
            >
              {savingBg ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {savingBg ? "Saving…" : "Save default background"}
            </button>
          </div>

          {(error || message) && (
            <div
              className={`rounded-xl border px-3 py-2 text-[12px] ${
                error
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              {error || message}
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">Saved boards</h2>
          <button type="button" onClick={resetEditor} className="btn-secondary !py-1.5 !text-[12px]">
            <Plus className="h-3.5 w-3.5" /> New board
          </button>
        </div>
        {boards.length === 0 ? (
          <p className="mt-3 text-[12.5px] text-slate-500">
            No boards yet. Draw one above and press Save board.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {boards.map((board) => (
              <div key={board.slug} className="flex flex-wrap items-center gap-2 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-slate-900">
                    {board.name}
                    {!board.published && (
                      <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                        Hidden
                      </span>
                    )}
                    {board.boss && (
                      <span className="ml-2 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-600">
                        Boss
                      </span>
                    )}
                  </p>
                  <p className="truncate text-[11px] text-slate-400">
                    {board.note || `Link: /tools/neon-shift?board=${board.slug}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => editBoard(board)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                >
                  Edit
                </button>
                <Link
                  href={`/tools/neon-shift?board=${board.slug}`}
                  target="_blank"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                >
                  Play
                </Link>
                <button
                  type="button"
                  onClick={() => void removeBoard(board)}
                  aria-label={`Delete ${board.name}`}
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
