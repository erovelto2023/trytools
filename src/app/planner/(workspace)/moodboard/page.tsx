"use client";

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  BOARD_BACKGROUNDS,
  DEFAULT_BOARD,
  STICKERS,
  TEXT_PRESETS,
  backgroundCss,
  uid
} from '@/planner/lib/moodboard';
import type { BoardItem, ItemType, MoodBoard, Palette } from '@/planner/lib/moodboard';

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

type BoardDialog =
  | { kind: 'add'; value: string }
  | { kind: 'rename'; value: string; id: string }
  | { kind: 'delete'; id: string }
  | { kind: 'clear'; id: string }
  | null;

type DragMode = 'move' | 'resize' | 'rotate';

type Drag = {
  id: string;
  mode: DragMode;
  startX: number;
  startY: number;
  rect: DOMRect;
  centerX: number;
  centerY: number;
  angle: number;
  item: BoardItem;
};

type Snapshot = { boards: MoodBoard[]; items: BoardItem[]; palettes: Palette[] };

const label: CSSProperties = {
  display: 'block',
  fontSize: '0.68rem',
  fontWeight: 700,
  letterSpacing: '0.09em',
  textTransform: 'uppercase',
  color: 'var(--text-secondary)',
  marginBottom: '0.28rem'
};

const field: CSSProperties = {
  width: '100%',
  padding: '0.45rem 0.55rem',
  borderRadius: 10,
  border: '1px solid var(--neutral-gray)',
  background: '#ffffff',
  fontSize: '0.84rem'
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      const max = 1600;
      const scale = Math.min(1, max / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext('2d');
      if (!context) {
        reject(new Error('Canvas is not available'));
        return;
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Cannot read this image'));
    };
    image.src = url;
  });
}

function extractColors(src: string, count = 5): Promise<string[]> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const size = 48;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext('2d');
      if (!context) {
        resolve([]);
        return;
      }
      context.drawImage(image, 0, 0, size, size);
      const data = context.getImageData(0, 0, size, size).data;
      const buckets = new Map<string, { r: number; g: number; b: number; n: number }>();

      for (let index = 0; index < data.length; index += 4) {
        if (data[index + 3] < 200) continue;
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];
        const key = `${r >> 4}-${g >> 4}-${b >> 4}`;
        const bucket = buckets.get(key) || { r: 0, g: 0, b: 0, n: 0 };
        bucket.r += r;
        bucket.g += g;
        bucket.b += b;
        bucket.n += 1;
        buckets.set(key, bucket);
      }

      const colors = [...buckets.values()]
        .sort((a, b) => b.n - a.n)
        .slice(0, count)
        .map((bucket) =>
          `#${[bucket.r, bucket.g, bucket.b]
            .map((value) => Math.round(value / bucket.n).toString(16).padStart(2, '0'))
            .join('')}`
        );

      resolve(colors);
    };
    image.onerror = () => resolve([]);
    image.src = src;
  });
}

export default function VisionBoardPage() {
  const [boards, setBoards] = useState<MoodBoard[]>([DEFAULT_BOARD]);
  const [items, setItems] = useState<BoardItem[]>([]);
  const [palettes, setPalettes] = useState<Palette[]>([]);
  const [activeId, setActiveId] = useState(DEFAULT_BOARD.id);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState(1);
  const [snap, setSnap] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showStickers, setShowStickers] = useState(false);
  const [currentColor, setCurrentColor] = useState('#c2a15b');
  const [dialog, setDialog] = useState<BoardDialog>(null);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState('');
  const [canRedo, setCanRedo] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const historyRef = useRef<Snapshot[]>([]);
  const redoRef = useRef<Snapshot[]>([]);
  const historyKeyRef = useRef<{ key: string; at: number } | null>(null);
  const stateRef = useRef<Snapshot>({ boards, items, palettes });
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zRef = useRef(1);

  stateRef.current = { boards, items, palettes };

  const activeBoard = boards.find((board) => board.id === activeId) || boards[0];
  const boardItems = items.filter((item) => item.boardId === activeId).slice().sort((a, b) => a.z - b.z);
  const selected = items.find((item) => item.id === selectedId) || null;

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/moodboard');
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || 'Could not load the board');

        const nextBoards: MoodBoard[] = Array.isArray(data.boards) && data.boards.length ? data.boards : [DEFAULT_BOARD];
        const nextItems: BoardItem[] = Array.isArray(data.items) ? data.items : [];
        const nextPalettes: Palette[] = Array.isArray(data.palettes) ? data.palettes : [];

        setBoards(nextBoards);
        setItems(nextItems);
        setPalettes(nextPalettes);
        setActiveId(nextBoards[0].id);
        zRef.current = nextItems.reduce((max, item) => Math.max(max, item.z), 0) + 1;
      } catch (err) {
        console.error(err);
        setError('Could not load your vision boards. Reload the page to try again.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, []);

  function queueSave() {
    setSaveState('saving');
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        const response = await fetch('/api/moodboard', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(stateRef.current)
        });
        if (!response.ok) {
          const data = await response.json().catch(() => null);
          throw new Error(data?.error || 'Could not save');
        }
        setSaveState('saved');
        setError('');
      } catch (err) {
        console.error(err);
        setSaveState('error');
        setError(err instanceof Error ? err.message : 'Could not save your board. Try again.');
      }
    }, 400);
  }

  function takeSnapshot(): Snapshot {
    return {
      boards: boards.map((board) => ({ ...board })),
      items: items.map((item) => ({ ...item })),
      palettes: palettes.map((palette) => ({ ...palette }))
    };
  }

  function pushHistory() {
    setNotice('');
    historyRef.current.push(takeSnapshot());
    if (historyRef.current.length > 25) historyRef.current.shift();
    historyKeyRef.current = null;
    // A new edit starts a new branch, so the old redo steps no longer apply.
    redoRef.current = [];
    setCanRedo(false);
  }

  function applySnapshot(snapshot: Snapshot) {
    setBoards(snapshot.boards);
    setItems(snapshot.items);
    setPalettes(snapshot.palettes);
    setSelectedId((current) => (snapshot.items.some((item) => item.id === current) ? current : null));
    if (!snapshot.boards.some((board) => board.id === activeId)) {
      setActiveId(snapshot.boards[0]?.id || DEFAULT_BOARD.id);
    }
  }

  // A quick run of edits with the same key (a slider drag, typing) is one undo step.
  function recordEdit(key: string) {
    const now = Date.now();
    const last = historyKeyRef.current;
    if (last && last.key === key && now - last.at < 1200) {
      last.at = now;
      return;
    }
    pushHistory();
    historyKeyRef.current = { key, at: now };
  }

  function undo() {
    const snapshot = historyRef.current.pop();
    if (!snapshot) {
      setNotice('Nothing to undo');
      return;
    }
    redoRef.current.push(takeSnapshot());
    if (redoRef.current.length > 25) redoRef.current.shift();
    setCanRedo(true);
    historyKeyRef.current = null;
    setNotice('');
    applySnapshot(snapshot);
    queueSave();
  }

  function redo() {
    const snapshot = redoRef.current.pop();
    if (!snapshot) {
      setNotice('Nothing to redo');
      return;
    }
    historyRef.current.push(takeSnapshot());
    if (historyRef.current.length > 25) historyRef.current.shift();
    setCanRedo(redoRef.current.length > 0);
    historyKeyRef.current = null;
    setNotice('');
    applySnapshot(snapshot);
    queueSave();
  }

  function nextZ() {
    zRef.current += 1;
    return zRef.current;
  }

  function addItem(partial: Partial<BoardItem> & { type: ItemType; value: string }) {
    pushHistory();
    const count = items.filter((item) => item.boardId === activeId).length;
    const dark = activeBoard?.background === 'Charcoal';
    const item: BoardItem = {
      id: uid('i'),
      x: [4, 38, 66, 4, 38, 66][count % 6],
      y: [6, 8, 5, 42, 44, 41][count % 6],
      width: partial.type === 'image' ? 28 : partial.type === 'color' ? 12 : partial.type === 'sticker' ? 14 : 30,
      rotation: 0,
      z: nextZ(),
      opacity: 1,
      fontSize: partial.type === 'sticker' ? 12 : 4,
      fontFamily: 'serif',
      color: dark ? '#f6f4f1' : '#201d2a',
      caption: '',
      ...partial,
      boardId: activeId
    };
    setItems((current) => [...current, item]);
    setSelectedId(item.id);
    queueSave();
  }

  function updateItem(id: string, patch: Partial<BoardItem>) {
    const fields = Object.keys(patch).sort().join(',');
    recordEdit(`item:${id}:${fields}`);
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
    queueSave();
  }

  function deleteSelected() {
    if (!selected) return;
    pushHistory();
    setItems((current) => current.filter((item) => item.id !== selected.id));
    setSelectedId(null);
    queueSave();
  }

  function duplicateSelected() {
    if (!selected) return;
    pushHistory();
    const copy: BoardItem = {
      ...selected,
      id: uid('i'),
      x: clamp(selected.x + 3, -10, 95),
      y: clamp(selected.y + 3, -10, 95),
      z: nextZ()
    };
    setItems((current) => [...current, copy]);
    setSelectedId(copy.id);
    queueSave();
  }

  function moveLayer(direction: 'up' | 'down') {
    if (!selected) return;
    const ordered = boardItems;
    const position = ordered.findIndex((item) => item.id === selected.id);
    const target = ordered[position + (direction === 'up' ? 1 : -1)];
    if (!target) {
      setNotice(direction === 'up' ? 'This item is on top' : 'This item is at the back');
      return;
    }
    pushHistory();
    setItems((current) =>
      current.map((item) => {
        if (item.id === selected.id) return { ...item, z: target.z };
        if (item.id === target.id) return { ...item, z: selected.z };
        return item;
      })
    );
    queueSave();
  }

  function nudge(dx: number, dy: number) {
    if (!selected) return;
    pushHistory();
    setItems((current) =>
      current.map((item) =>
        item.id === selected.id
          ? { ...item, x: clamp(item.x + dx, -15, 100), y: clamp(item.y + dy, -15, 100) }
          : item
      )
    );
    queueSave();
  }

  useEffect(() => {
    if (!dragging) return;

    function onMove(event: PointerEvent) {
      const drag = dragRef.current;
      if (!drag) return;
      const { rect, item } = drag;
      let patch: Partial<BoardItem> = {};

      if (drag.mode === 'move') {
        const dx = ((event.clientX - drag.startX) / rect.width) * 100;
        const dy = ((event.clientY - drag.startY) / rect.height) * 100;
        let x = item.x + dx;
        let y = item.y + dy;
        if (snap) {
          x = Math.round(x);
          y = Math.round(y);
        }
        patch = { x: clamp(x, -15, 100), y: clamp(y, -15, 100) };
      }

      if (drag.mode === 'resize') {
        const dx = ((event.clientX - drag.startX) / rect.width) * 100;
        let width = item.width + dx;
        if (snap) width = Math.round(width);
        patch = { width: clamp(width, 4, 100) };
      }

      if (drag.mode === 'rotate') {
        const angle = (Math.atan2(event.clientY - drag.centerY, event.clientX - drag.centerX) * 180) / Math.PI;
        let rotation = item.rotation + (angle - drag.angle);
        if (snap) rotation = Math.round(rotation / 15) * 15;
        patch = { rotation: clamp(((rotation + 180) % 360 + 360) % 360 - 180, -180, 180) };
      }

      setItems((current) => current.map((entry) => (entry.id === drag.id ? { ...entry, ...patch } : entry)));
    }

    function onUp() {
      setDragging(false);
      dragRef.current = null;
      queueSave();
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [dragging, snap]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }

      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (event.key === 'Escape') {
        setSelectedId(null);
        setDialog(null);
        setShowStickers(false);
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        duplicateSelected();
        return;
      }
      if ((event.key === 'Delete' || event.key === 'Backspace') && selectedId) {
        event.preventDefault();
        deleteSelected();
        return;
      }
      if (!selectedId) return;

      const step = event.shiftKey ? 5 : 1;
      const moves: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step]
      };
      if (moves[event.key]) {
        event.preventDefault();
        nudge(moves[event.key][0], moves[event.key][1]);
      }
    }

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId, boards, items, palettes]);

  function startDrag(event: React.PointerEvent, item: BoardItem, mode: DragMode) {
    event.stopPropagation();
    if (mode === 'move') setSelectedId(item.id);
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const box = (event.currentTarget as HTMLElement).closest('.mb-item')?.getBoundingClientRect() || rect;
    const centerX = box.left + box.width / 2;
    const centerY = box.top + box.height / 2;

    pushHistory();
    if (mode === 'move') {
      const topZ = nextZ();
      setItems((current) => current.map((entry) => (entry.id === item.id ? { ...entry, z: topZ } : entry)));
    }

    dragRef.current = {
      id: item.id,
      mode,
      startX: event.clientX,
      startY: event.clientY,
      rect,
      centerX,
      centerY,
      angle: (Math.atan2(event.clientY - centerY, event.clientX - centerX) * 180) / Math.PI,
      item: { ...item }
    };
    setDragging(true);
    setSelectedId(item.id);
  }

  async function onUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError('');
    try {
      for (const file of Array.from(files).slice(0, 8)) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await compressImage(file);
        addItem({ type: 'image', value: dataUrl, width: 28 });
        const colors = await extractColors(dataUrl);
        if (colors.length) {
          const palette: Palette = {
            id: uid('p'),
            name: (file.name.replace(/\.[^.]+$/, '') || 'Photo colours').slice(0, 40),
            colors
          };
          setPalettes((current) => [...current, palette]);
          queueSave();
        }
        setNotice(`Added ${file.name}. Colours are in the palette.`);
      }
    } catch (err) {
      console.error(err);
      setError('Could not read that image. Try a JPG or PNG file.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function addSwatch(color: string) {
    if (!/^#[0-9a-f]{6}$/i.test(color)) return;
    addItem({ type: 'color', value: color.toLowerCase(), width: 12 });
  }

  function commitBoardName(name: string) {
    if (!activeBoard) return;
    setBoards((current) => current.map((board) => (board.id === activeBoard.id ? { ...board, name: name.slice(0, 80) } : board)));
    queueSave();
  }

  function addBoard(name: string) {
    const clean = name.trim().slice(0, 80);
    if (!clean) return;
    pushHistory();
    const board: MoodBoard = { id: uid('b'), name: clean, notes: '', background: 'Ivory' };
    setBoards((current) => [...current, board]);
    setActiveId(board.id);
    setSelectedId(null);
    setDialog(null);
    queueSave();
  }

  function renameBoard(id: string, name: string) {
    const clean = name.trim().slice(0, 80);
    if (!clean) return;
    pushHistory();
    setBoards((current) => current.map((board) => (board.id === id ? { ...board, name: clean } : board)));
    setDialog(null);
    queueSave();
  }

  function duplicateBoard(id: string) {
    const source = boards.find((board) => board.id === id);
    if (!source) return;
    pushHistory();
    const copyId = uid('b');
    const copy: MoodBoard = {
      ...source,
      id: copyId,
      name: `${source.name} copy`.slice(0, 80),
      notes: source.notes
    };
    const copiedItems = items
      .filter((item) => item.boardId === id)
      .map((item) => ({ ...item, id: uid('i'), boardId: copyId, z: nextZ() }));
    setBoards((current) => [...current, copy]);
    setItems((current) => [...current, ...copiedItems]);
    setActiveId(copyId);
    setSelectedId(null);
    setDialog(null);
    queueSave();
  }

  function deleteBoard(id: string) {
    if (boards.length <= 1) {
      setNotice('Keep at least one board');
      setDialog(null);
      return;
    }
    pushHistory();
    const nextBoards = boards.filter((board) => board.id !== id);
    setBoards(nextBoards);
    setItems((current) => current.filter((item) => item.boardId !== id));
    if (activeId === id) {
      setActiveId(nextBoards[0].id);
      setSelectedId(null);
    }
    setDialog(null);
    queueSave();
  }

  function clearBoard(id: string) {
    pushHistory();
    setItems((current) => current.filter((item) => item.boardId !== id));
    setSelectedId(null);
    setDialog(null);
    queueSave();
  }

  if (loading) {
    return <div className="container">Loading vision boards...</div>;
  }

  const boardCount = (id: string) => items.filter((item) => item.boardId === id).length;

  return (
    <div className="container" style={{ maxWidth: '1350px' }}>
      <style>{`
        .mb-shell { display: grid; grid-template-columns: 240px minmax(0, 1fr) 268px; gap: 1rem; align-items: start; }
        .mb-rail-list { display: flex; flex-direction: column; gap: 0.2rem; }
        .mb-card { background: #ffffff; border: 1px solid var(--neutral-gray); border-radius: var(--radius-lg); box-shadow: var(--shadow-card); }
        .mb-rail { padding: 0.9rem; position: sticky; top: 1rem; }
        .mb-rail-title { font-size: 0.68rem; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: var(--text-muted); }
        .mb-board-row { display: flex; align-items: center; gap: 0.15rem; }
        .mb-board { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 0.1rem; padding: 0.5rem 0.6rem; border: 1px solid transparent; border-radius: 10px; background: transparent; text-align: left; cursor: pointer; color: var(--text-primary); font: inherit; }
        .mb-board:hover { background: var(--neutral-soft); }
        .mb-board.active { background: var(--accent-secondary); border-color: #ddcdf3; color: var(--accent-hover); }
        .mb-board-name { font-size: 0.83rem; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .mb-board-count { font-size: 0.68rem; color: var(--text-muted); }
        .mb-board-tools { display: flex; gap: 0.05rem; }
        .mb-icon-btn { display: grid; place-items: center; width: 26px; height: 26px; border: none; background: transparent; border-radius: 7px; color: var(--text-muted); font-size: 0.8rem; cursor: pointer; }
        .mb-icon-btn:hover { background: var(--neutral-soft); color: var(--text-primary); }
        .mb-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; padding: 0.65rem 0.75rem; border-bottom: 1px solid var(--neutral-gray); }
        .mb-tool-btn { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.36rem 0.62rem; border: 1px solid var(--neutral-gray); border-radius: 9px; background: #ffffff; font-size: 0.78rem; font-weight: 600; color: var(--text-primary); cursor: pointer; }
        .mb-tool-btn:hover { border-color: var(--accent-primary); color: var(--accent-hover); }
        .mb-tool-btn.active { background: var(--accent-secondary); border-color: #ddcdf3; color: var(--accent-hover); }
        .mb-tool-btn.primary { background: var(--accent-primary); border-color: var(--accent-primary); color: #ffffff; }
        .mb-tool-btn.primary:hover { background: var(--accent-hover); color: #ffffff; }
        .mb-tool-btn:disabled { opacity: 0.42; cursor: default; border-color: var(--neutral-gray); color: var(--text-muted); }
        .mb-divider { width: 1px; height: 22px; background: var(--neutral-gray); margin: 0 0.15rem; }
        .mb-viewport { padding: 1rem; overflow: auto; background: var(--neutral-soft); border-radius: 0 0 var(--radius-lg) var(--radius-lg); }
        .mb-canvas { position: relative; aspect-ratio: 3 / 2; min-height: 260px; overflow: hidden; border-radius: 14px; box-shadow: 0 18px 40px -30px rgba(64, 36, 112, 0.45), inset 0 0 0 1px rgba(32, 22, 54, 0.06); container-type: inline-size; }
        .mb-grid { position: absolute; inset: 0; pointer-events: none; background-image: linear-gradient(rgba(111, 66, 193, 0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(111, 66, 193, 0.07) 1px, transparent 1px); background-size: 5% 5%; }
        .mb-item { position: absolute; user-select: none; -webkit-user-select: none; touch-action: none; }
        .mb-item.selected { outline: 2px solid var(--accent-primary); outline-offset: 4px; border-radius: 8px; }
        .mb-item img { pointer-events: none; }
        .mb-handle { position: absolute; width: 15px; height: 15px; border-radius: 50%; background: #ffffff; border: 2px solid var(--accent-primary); box-shadow: 0 1px 3px rgba(32, 22, 54, 0.25); touch-action: none; }
        .mb-handle.resize { right: -8px; bottom: -8px; cursor: nwse-resize; }
        .mb-handle.rotate { left: 50%; top: -26px; margin-left: -7px; cursor: grab; }
        .mb-handle.rotate::before { content: ''; position: absolute; left: 50%; top: 13px; width: 1px; height: 14px; background: var(--accent-primary); }
        .mb-inspector { position: sticky; top: 1rem; padding: 0.95rem; display: flex; flex-direction: column; gap: 1rem; max-height: calc(100vh - 2rem); overflow-y: auto; }
        .mb-section { display: flex; flex-direction: column; gap: 0.55rem; }
        .mb-section + .mb-section { border-top: 1px solid var(--neutral-gray); padding-top: 0.9rem; }
        .mb-section h3 { font-size: 0.95rem; }
        .mb-swatches { display: flex; gap: 0.3rem; flex-wrap: wrap; }
        .mb-swatch { width: 26px; height: 26px; border-radius: 7px; border: 2px solid transparent; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(32, 22, 54, 0.12); }
        .mb-swatch.active { border-color: var(--accent-primary); }
        .mb-chip-row { display: flex; gap: 0.3rem; flex-wrap: wrap; }
        .mb-chip { display: inline-flex; align-items: center; gap: 0.2rem; padding: 0.2rem 0.45rem; border-radius: 999px; border: 1px solid var(--neutral-gray); background: #ffffff; font-size: 0.7rem; cursor: pointer; }
        .mb-chip:hover { border-color: var(--accent-primary); }
        .mb-range { width: 100%; accent-color: var(--accent-primary); }
        .mb-palette { display: flex; flex-wrap: wrap; gap: 4px; }
        .mb-palette button { width: 24px; height: 24px; border-radius: 6px; border: none; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(32, 22, 54, 0.14); }
        .mb-zoom { display: inline-flex; align-items: center; gap: 0.15rem; }
        .mb-zoom button { width: 24px; height: 24px; border: 1px solid var(--neutral-gray); border-radius: 7px; background: #ffffff; cursor: pointer; }
        .mb-zoom span { min-width: 44px; text-align: center; font-size: 0.74rem; color: var(--text-secondary); }
        .mb-sticker-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 0.25rem; padding: 0.5rem; border: 1px solid var(--neutral-gray); border-radius: 10px; background: #ffffff; position: absolute; z-index: 30; margin-top: 0.25rem; }
        .mb-sticker-grid button { font-size: 1.15rem; padding: 0.2rem; border: none; border-radius: 8px; background: transparent; cursor: pointer; }
        .mb-sticker-grid button:hover { background: var(--neutral-soft); }
        .mb-empty-hint { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; padding: 1rem; pointer-events: none; }
        .mb-print-only { display: none; }
        @media (max-width: 1150px) {
          .mb-shell { grid-template-columns: 190px minmax(0, 1fr); }
          .mb-inspector { grid-column: 1 / -1; position: static; max-height: none; }
        }
        @media (max-width: 760px) {
          .mb-shell { grid-template-columns: 1fr; }
          .mb-rail { position: static; }
          .mb-rail-list { flex-direction: row; gap: 0.35rem; overflow-x: auto; padding-bottom: 0.2rem; }
          .mb-board-row { flex: 0 0 auto; }
          .mb-board { min-width: 150px; }
          .mb-viewport { padding: 0.6rem; }
          .mb-toolbar { gap: 0.35rem; padding: 0.55rem; }
          .mb-tool-btn { padding: 0.3rem 0.5rem; font-size: 0.74rem; }
          .mb-tool-label { display: none; }
        }
        @media print {
          .mb-rail, .mb-toolbar, .mb-inspector, .mb-handle, .no-print, .mb-grid { display: none !important; }
          .mb-print-only { display: block !important; }
          .mb-shell { display: block !important; }
          .mb-card { border: none !important; box-shadow: none !important; }
          .mb-viewport { padding: 0 !important; background: #ffffff !important; overflow: visible !important; }
          .mb-canvas { width: 100% !important; border-radius: 0 !important; box-shadow: none !important; }
          .mb-item.selected { outline: none !important; }
          @page { size: A4 landscape; margin: 10mm; }
        }
      `}</style>

      <div className="page-head" style={{ marginBottom: '1rem' }}>
        <div>
          <p className="eyebrow">Phase 2 · Design &amp; media</p>
          <h1>Vision board</h1>
          <p className="page-head-subtitle">
            Photos, colours, words and stickers. Drag, resize and rotate each piece.
          </p>
        </div>
        <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.76rem', color: saveState === 'error' ? 'var(--danger)' : 'var(--text-secondary)' }}>
            {saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved' : saveState === 'error' ? 'Not saved' : ''}
          </span>
          <Link href="/planner" className="btn btn-secondary">Dashboard</Link>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>Print / PDF</button>
        </div>
      </div>

      {error && (
        <div className="no-print" style={{ padding: '0.7rem 1rem', marginBottom: '1rem', borderRadius: 'var(--radius-md)', background: '#FDECEC', color: '#8C1D24', fontSize: '0.85rem' }}>
          {error}
        </div>
      )}
      {notice && (
        <div className="no-print" style={{ padding: '0.55rem 1rem', marginBottom: '1rem', borderRadius: 'var(--radius-md)', background: 'var(--bg-subtle)', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>
          {notice}
        </div>
      )}

      <div className="mb-shell">
        <aside className="mb-card mb-rail no-print">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <span className="mb-rail-title">Boards</span>
            <button type="button" className="mb-icon-btn" aria-label="Add board" onClick={() => setDialog({ kind: 'add', value: '' })}>＋</button>
          </div>

          <div className="mb-rail-list">
            {boards.map((board) => (
              <div key={board.id} className="mb-board-row">
                <button
                  type="button"
                  className={`mb-board ${board.id === activeId ? 'active' : ''}`}
                  onClick={() => {
                    setActiveId(board.id);
                    setSelectedId(null);
                  }}
                >
                  <span className="mb-board-name">{board.name}</span>
                  <span className="mb-board-count">{boardCount(board.id)} {boardCount(board.id) === 1 ? 'piece' : 'pieces'}</span>
                </button>
                <div className="mb-board-tools">
                  <button type="button" className="mb-icon-btn" aria-label={`Rename ${board.name}`} onClick={() => setDialog({ kind: 'rename', id: board.id, value: board.name })}>✎</button>
                  <button type="button" className="mb-icon-btn" aria-label={`Duplicate ${board.name}`} onClick={() => duplicateBoard(board.id)}>⧉</button>
                  <button type="button" className="mb-icon-btn" aria-label={`Delete ${board.name}`} onClick={() => setDialog({ kind: 'delete', id: board.id })}>×</button>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setDialog({ kind: 'add', value: '' })}
            style={{ width: '100%', marginTop: '0.6rem', padding: '0.45rem', border: '1px dashed var(--neutral-gray)', borderRadius: 10, background: 'transparent', color: 'var(--text-secondary)', fontSize: '0.8rem', cursor: 'pointer' }}
          >
            Add board
          </button>

          <div style={{ marginTop: '1rem', paddingTop: '0.9rem', borderTop: '1px solid var(--neutral-gray)', fontSize: '0.74rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
            <p style={{ fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>Keys</p>
            <p>Click to pick. Drag to move.</p>
            <p>Arrows to nudge. Delete to remove.</p>
            <p>Ctrl+Z to undo. Ctrl+Shift+Z to redo.</p>
          </div>
        </aside>

        <section className="mb-card" style={{ overflow: 'visible' }}>
          <div className="mb-toolbar no-print">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(event) => onUpload(event.target.files)}
              style={{ display: 'none' }}
            />
            <button type="button" className="mb-tool-btn primary" onClick={() => fileRef.current?.click()}>
              ＋ <span className="mb-tool-label">Photo</span>
            </button>
            <button
              type="button"
              className="mb-tool-btn"
              onClick={() => addItem({ type: 'text', value: TEXT_PRESETS[items.length % TEXT_PRESETS.length], width: 30 })}
            >
              T <span className="mb-tool-label">Text</span>
            </button>

            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className={`mb-tool-btn ${showStickers ? 'active' : ''}`}
                onClick={() => setShowStickers((open) => !open)}
              >
                ✨ <span className="mb-tool-label">Stickers</span>
              </button>
              {showStickers && (
                <div className="mb-sticker-grid">
                  {STICKERS.map((sticker) => (
                    <button
                      key={sticker}
                      type="button"
                      onClick={() => {
                        addItem({ type: 'sticker', value: sticker });
                        setShowStickers(false);
                      }}
                    >
                      {sticker}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <input
                type="color"
                value={currentColor}
                onChange={(event) => setCurrentColor(event.target.value)}
                aria-label="Colour to add"
                style={{ width: 30, height: 28, padding: 0, border: '1px solid var(--neutral-gray)', borderRadius: 8, background: '#ffffff', cursor: 'pointer' }}
              />
              <button type="button" className="mb-tool-btn" onClick={() => addSwatch(currentColor)}>
                <span className="mb-tool-label">Add colour</span>
                <span aria-hidden="true">◼</span>
              </button>
            </div>

            <span className="mb-divider" />

            <button type="button" className={`mb-tool-btn ${showGrid ? 'active' : ''}`} onClick={() => setShowGrid((show) => !show)} title="Toggle grid">
              ▦ <span className="mb-tool-label">Grid</span>
            </button>
            <button type="button" className={`mb-tool-btn ${snap ? 'active' : ''}`} onClick={() => setSnap((value) => !value)} title="Snap to the grid">
              ⌗ <span className="mb-tool-label">Snap</span>
            </button>
            <button type="button" className="mb-tool-btn" onClick={undo} title="Undo (Ctrl+Z)">
              ↺ <span className="mb-tool-label">Undo</span>
            </button>
            <button type="button" className="mb-tool-btn" onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)">
              ↻ <span className="mb-tool-label">Redo</span>
            </button>

            <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span className="mb-zoom">
                <button type="button" onClick={() => setZoom((value) => clamp(Number((value - 0.1).toFixed(2)), 0.5, 2))} aria-label="Zoom out">−</button>
                <span>{Math.round(zoom * 100)}%</span>
                <button type="button" onClick={() => setZoom((value) => clamp(Number((value + 0.1).toFixed(2)), 0.5, 2))} aria-label="Zoom in">＋</button>
              </span>
              <button type="button" className="mb-tool-btn" onClick={() => setZoom(1)}>Fit</button>
            </span>
          </div>

          <div className="mb-viewport">
            <div
              ref={canvasRef}
              className="mb-canvas"
              style={{ ...backgroundCss(activeBoard?.background || 'Ivory'), width: `${zoom * 100}%` }}
              onPointerDown={(event) => {
                if (event.target === event.currentTarget) setSelectedId(null);
              }}
            >
              {showGrid && <div className="mb-grid" />}

              {boardItems.length === 0 && (
                <div className="mb-empty-hint">
                  <div>
                    <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', marginBottom: '0.3rem' }}>This board is empty</p>
                    <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      Add a photo, a colour, a sticker or a line of text.
                    </p>
                  </div>
                </div>
              )}

              {boardItems.map((item) => {
                const isSelected = item.id === selectedId;
                const dark = activeBoard?.background === 'Charcoal';
                return (
                  <div
                    key={item.id}
                    className={`mb-item ${isSelected ? 'selected' : ''}`}
                    style={{
                      left: `${item.x}%`,
                      top: `${item.y}%`,
                      width: `${item.width}%`,
                      transform: `rotate(${item.rotation}deg)`,
                      opacity: item.opacity,
                      zIndex: item.z,
                      transformOrigin: 'center',
                      cursor: dragging && isSelected ? 'grabbing' : 'grab'
                    }}
                    onPointerDown={(event) => startDrag(event, item, 'move')}
                    onDoubleClick={() => setSelectedId(item.id)}
                  >
                    {item.type === 'image' && (
                      <>
                        <img src={item.value} alt={item.caption || 'Vision board photo'} style={{ width: '100%', display: 'block', borderRadius: 10, boxShadow: '0 6px 16px -10px rgba(32, 22, 54, 0.5)' }} draggable={false} />
                        {item.caption && (
                          <p style={{ marginTop: '0.35cqw', fontSize: '2cqw', lineHeight: 1.3, color: dark ? '#f6f4f1' : '#4a4458', textAlign: 'center' }}>
                            {item.caption}
                          </p>
                        )}
                      </>
                    )}

                    {item.type === 'color' && (
                      <>
                        <div style={{ width: '100%', aspectRatio: '1 / 1', borderRadius: 10, background: item.value, boxShadow: '0 6px 16px -12px rgba(32, 22, 54, 0.5)' }} />
                        <p style={{ marginTop: '0.4cqw', fontSize: '1.9cqw', letterSpacing: '0.04em', textAlign: 'center', color: dark ? '#f6f4f1' : '#6f6a7c' }}>
                          {item.caption || item.value.toUpperCase()}
                        </p>
                      </>
                    )}

                    {item.type === 'text' && (
                      <div
                        style={{
                          fontSize: `${item.fontSize}cqw`,
                          fontFamily: item.fontFamily === 'sans' ? 'var(--font-family)' : 'var(--font-serif)',
                          color: item.color,
                          lineHeight: 1.25,
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word'
                        }}
                      >
                        {item.value}
                      </div>
                    )}

                    {item.type === 'sticker' && (
                      <div style={{ fontSize: `${item.fontSize}cqw`, lineHeight: 1, textAlign: 'center' }}>{item.value}</div>
                    )}

                    {isSelected && (
                      <>
                        <span
                          className="mb-handle rotate no-print"
                          role="button"
                          aria-label="Rotate"
                          onPointerDown={(event) => startDrag(event, item, 'rotate')}
                        />
                        <span
                          className="mb-handle resize no-print"
                          role="button"
                          aria-label="Resize"
                          onPointerDown={(event) => startDrag(event, item, 'resize')}
                        />
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <aside className="mb-card mb-inspector no-print">
          <div className="mb-section">
            <h3>Board</h3>
            <div>
              <label style={label} htmlFor="mb-board-name">Name</label>
              <input
                id="mb-board-name"
                value={activeBoard?.name || ''}
                onChange={(event) => {
                  recordEdit(`board-name:${activeId}`);
                  setBoards((current) => current.map((board) => (board.id === activeId ? { ...board, name: event.target.value } : board)));
                  queueSave();
                }}
                onBlur={(event) => commitBoardName(event.target.value)}
                style={field}
              />
            </div>
            <div>
              <span style={label}>Paper</span>
              <div className="mb-swatches">
                {BOARD_BACKGROUNDS.map((background) => (
                  <button
                    key={background.id}
                    type="button"
                    title={background.label}
                    aria-label={background.label}
                    className={`mb-swatch ${activeBoard?.background === background.id ? 'active' : ''}`}
                    style={{ background: background.css, width: 28, height: 28 }}
                    onClick={() => {
                      recordEdit(`board-paper:${activeId}`);
                      setBoards((current) => current.map((board) => (board.id === activeId ? { ...board, background: background.id } : board)));
                      queueSave();
                    }}
                  />
                ))}
              </div>
            </div>
            <div>
              <label style={label} htmlFor="mb-board-notes">Notes</label>
              <textarea
                id="mb-board-notes"
                value={activeBoard?.notes || ''}
                onChange={(event) => {
                  recordEdit(`board-notes:${activeId}`);
                  setBoards((current) => current.map((board) => (board.id === activeId ? { ...board, notes: event.target.value } : board)));
                  queueSave();
                }}
                onBlur={() => queueSave()}
                rows={4}
                maxLength={4000}
                placeholder="Palette, fabrics, flowers, links to try..."
                style={{ ...field, resize: 'vertical', lineHeight: 1.5 }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', fontSize: '0.76rem' }}>
              <button type="button" onClick={() => setDialog({ kind: 'clear', id: activeId })} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: 0 }}>
                Clear board
              </button>
              <button type="button" onClick={() => setDialog({ kind: 'delete', id: activeId })} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: 0 }}>
                Delete board
              </button>
            </div>
          </div>

          {selected ? (
            <div className="mb-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3>Selected</h3>
                <span className="mb-chip" style={{ cursor: 'default' }}>{selected.type}</span>
              </div>

              {selected.type === 'text' && (
                <>
                  <div>
                    <label style={label} htmlFor="mb-text">Text</label>
                    <textarea
                      id="mb-text"
                      value={selected.value}
                      onChange={(event) => updateItem(selected.id, { value: event.target.value.slice(0, 600) })}
                      rows={3}
                      style={{ ...field, resize: 'vertical', lineHeight: 1.4 }}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem' }}>
                    <div>
                      <label style={label} htmlFor="mb-font">Font</label>
                      <select id="mb-font" value={selected.fontFamily} onChange={(event) => updateItem(selected.id, { fontFamily: event.target.value === 'sans' ? 'sans' : 'serif' })} style={field}>
                        <option value="serif">Serif</option>
                        <option value="sans">Sans</option>
                      </select>
                    </div>
                    <div>
                      <label style={label} htmlFor="mb-text-colour">Colour</label>
                      <input id="mb-text-colour" type="color" value={selected.color} onChange={(event) => updateItem(selected.id, { color: event.target.value })} style={{ ...field, height: 34, padding: 2 }} />
                    </div>
                  </div>
                  <div>
                    <label style={label} htmlFor="mb-text-size">Text size · {selected.fontSize}</label>
                    <input id="mb-text-size" type="range" min={2} max={12} step={0.5} value={selected.fontSize} onChange={(event) => updateItem(selected.id, { fontSize: Number(event.target.value) })} className="mb-range" />
                  </div>
                </>
              )}

              {selected.type === 'image' && (
                <>
                  <div>
                    <label style={label} htmlFor="mb-caption">Caption</label>
                    <input id="mb-caption" value={selected.caption} onChange={(event) => updateItem(selected.id, { caption: event.target.value.slice(0, 200) })} placeholder="Add a caption" style={field} />
                  </div>
                  <button
                    type="button"
                    className="mb-tool-btn"
                    onClick={async () => {
                      const colors = await extractColors(selected.value);
                      if (!colors.length) {
                        setNotice('No colours found in this photo');
                        return;
                      }
                      const palette: Palette = { id: uid('p'), name: selected.caption || 'Photo colours', colors };
                      pushHistory();
                      setPalettes((current) => [...current, palette]);
                      queueSave();
                      setNotice('Palette added');
                    }}
                  >
                    Take colours from this photo
                  </button>
                </>
              )}

              {selected.type === 'color' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem' }}>
                  <div>
                    <label style={label} htmlFor="mb-colour-value">Swatch</label>
                    <input id="mb-colour-value" type="color" value={selected.value} onChange={(event) => updateItem(selected.id, { value: event.target.value.toLowerCase() })} style={{ ...field, height: 34, padding: 2 }} />
                  </div>
                  <div>
                    <span style={label}>Hex</span>
                    <p style={{ fontSize: '0.78rem', padding: '0.5rem 0', color: 'var(--text-secondary)' }}>{selected.value.toUpperCase()}</p>
                  </div>
                </div>
              )}

              {selected.type === 'sticker' && (
                <div>
                  <label style={label} htmlFor="mb-sticker-size">Sticker size · {selected.fontSize}</label>
                  <input id="mb-sticker-size" type="range" min={4} max={30} step={1} value={selected.fontSize} onChange={(event) => updateItem(selected.id, { fontSize: Number(event.target.value) })} className="mb-range" />
                </div>
              )}

              <div>
                <label style={label} htmlFor="mb-width">Width · {Math.round(selected.width)}%</label>
                <input id="mb-width" type="range" min={4} max={100} step={1} value={selected.width} onChange={(event) => updateItem(selected.id, { width: Number(event.target.value) })} className="mb-range" />
              </div>
              <div>
                <label style={label} htmlFor="mb-rotation">Rotation · {Math.round(selected.rotation)}°</label>
                <input id="mb-rotation" type="range" min={-180} max={180} step={1} value={selected.rotation} onChange={(event) => updateItem(selected.id, { rotation: Number(event.target.value) })} className="mb-range" />
              </div>
              <div>
                <label style={label} htmlFor="mb-opacity">Opacity · {Math.round(selected.opacity * 100)}%</label>
                <input id="mb-opacity" type="range" min={0.1} max={1} step={0.05} value={selected.opacity} onChange={(event) => updateItem(selected.id, { opacity: Number(event.target.value) })} className="mb-range" />
              </div>

              <div className="mb-chip-row">
                <button type="button" className="mb-chip" onClick={() => moveLayer('up')}>Bring forward</button>
                <button type="button" className="mb-chip" onClick={() => moveLayer('down')}>Send back</button>
                <button type="button" className="mb-chip" onClick={duplicateSelected}>Duplicate</button>
                <button type="button" className="mb-chip" style={{ color: 'var(--danger)' }} onClick={deleteSelected}>Delete</button>
              </div>
            </div>
          ) : (
            <div className="mb-section">
              <h3>How to use it</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                Click a piece to pick it. Drag to move it. Pull the corner to resize and the top dot to rotate.
                Everything saves by itself.
              </p>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                Use the arrows to nudge. Press Delete to remove. Press Ctrl+Z to undo.
              </p>
            </div>
          )}

          <div className="mb-section">
            <h3>Colours</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <input type="color" value={currentColor} onChange={(event) => setCurrentColor(event.target.value)} aria-label="Pick a colour" style={{ width: 34, height: 30, padding: 0, border: '1px solid var(--neutral-gray)', borderRadius: 8, background: '#fff', cursor: 'pointer' }} />
              <button type="button" className="mb-tool-btn" style={{ flex: 1, justifyContent: 'center' }} onClick={() => addSwatch(currentColor)}>
                Add swatch
              </button>
            </div>

            {palettes.length === 0 ? (
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                Upload a photo. The board takes five colours from it and keeps them here.
              </p>
            ) : (
              palettes.map((palette) => (
                <div key={palette.id} style={{ border: '1px solid var(--neutral-gray)', borderRadius: 10, padding: '0.45rem 0.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem', marginBottom: '0.3rem' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{palette.name}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${palette.name} palette`}
                      onClick={() => {
                        pushHistory();
                        setPalettes((current) => current.filter((entry) => entry.id !== palette.id));
                        queueSave();
                      }}
                      style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '1rem', lineHeight: 1, cursor: 'pointer', padding: 0 }}
                    >
                      ×
                    </button>
                  </div>
                  <div className="mb-palette">
                    {palette.colors.map((color) => (
                      <button
                        key={color}
                        type="button"
                        title={`Add ${color}`}
                        aria-label={`Add ${color}`}
                        style={{ background: color }}
                        onClick={() => addSwatch(color)}
                      />
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>

      <div className="mb-print-only" style={{ marginTop: '1rem', marginBottom: '0.75rem' }}>
        <p style={{ fontSize: '0.66rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--gold)', fontWeight: 700 }}>
          Vision board
        </p>
        <h2 style={{ fontSize: '1.4rem' }}>{activeBoard?.name}</h2>
        {activeBoard?.notes && (
          <p style={{ fontSize: '9pt', color: '#333', whiteSpace: 'pre-wrap', marginTop: '0.35rem' }}>{activeBoard.notes}</p>
        )}
      </div>

      {dialog && (
        <div
          onClick={() => setDialog(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(32, 22, 54, 0.45)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '1rem' }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Board settings"
            onClick={(event) => event.stopPropagation()}
            style={{ background: '#ffffff', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: '420px', padding: '1.5rem' }}
          >
            {(dialog.kind === 'add' || dialog.kind === 'rename') ? (
              <>
                <h2 style={{ fontSize: '1.2rem', marginBottom: '0.75rem' }}>{dialog.kind === 'add' ? 'Add a board' : 'Rename board'}</h2>
                <label style={label} htmlFor="mb-dialog-name">Board name</label>
                <input
                  id="mb-dialog-name"
                  autoFocus
                  value={dialog.value}
                  onChange={(event) => setDialog({ ...dialog, value: event.target.value })}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter') return;
                    if (dialog.kind === 'add') addBoard(dialog.value);
                    else renameBoard(dialog.id, dialog.value);
                  }}
                  placeholder="Florals and table settings"
                  style={field}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.25rem' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setDialog(null)}>Cancel</button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!dialog.value.trim()}
                    onClick={() => (dialog.kind === 'add' ? addBoard(dialog.value) : renameBoard(dialog.id, dialog.value))}
                  >
                    {dialog.kind === 'add' ? 'Add board' : 'Save name'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 style={{ fontSize: '1.2rem', marginBottom: '0.6rem' }}>
                  {dialog.kind === 'delete' ? 'Delete this board?' : 'Clear this board?'}
                </h2>
                <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  {dialog.kind === 'delete'
                    ? 'The board and every piece on it will be removed. This cannot be undone.'
                    : 'Every photo, colour, sticker and word on this board will be removed. The board stays.'}
                </p>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.25rem' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setDialog(null)}>Cancel</button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ background: 'var(--danger)', borderColor: 'var(--danger)' }}
                    onClick={() => (dialog.kind === 'delete' ? deleteBoard(dialog.id) : clearBoard(dialog.id))}
                  >
                    {dialog.kind === 'delete' ? 'Delete board' : 'Clear board'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
