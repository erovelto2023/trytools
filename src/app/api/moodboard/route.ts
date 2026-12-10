import { NextResponse } from 'next/server';
import { getPlannerSession } from '@/planner/auth';
import { plannerDb } from '@/planner/lib/db';
import { BOARD_BACKGROUNDS } from '@/planner/lib/moodboard';
import type { BoardItem, ItemType, MoodBoard, Palette } from '@/planner/lib/moodboard';

const COLLECTION = 'moodboard';
const SAFE_PAYLOAD = 14_000_000;
const MAX_BOARDS = 30;
const MAX_ITEMS = 300;
const MAX_PALETTES = 20;
const BACKGROUND_IDS = BOARD_BACKGROUNDS.map((entry) => entry.id);
const ITEM_TYPES: ItemType[] = ['image', 'color', 'text', 'sticker'];

function text(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function clamp(value: unknown, min: number, max: number, fallback: number) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function hex(value: unknown) {
  const raw = text(value, 7);
  return /^#[0-9a-f]{6}$/i.test(raw) ? raw.toLowerCase() : '';
}

function validId(value: unknown) {
  return typeof value === 'string' && /^[a-z0-9-]{1,60}$/i.test(value);
}

function normalizeBoard(raw: any): MoodBoard | null {
  if (!raw || typeof raw !== 'object' || !validId(raw.id)) return null;
  const name = text(raw.name, 80);
  if (!name) return null;
  return {
    id: raw.id,
    name,
    notes: text(raw.notes, 4000),
    background: BACKGROUND_IDS.includes(raw.background) ? raw.background : 'Ivory'
  };
}

function normalizeItem(raw: any, index: number): BoardItem | null {
  if (!raw || typeof raw !== 'object') return null;
  if (!ITEM_TYPES.includes(raw.type)) return null;

  const type = raw.type as ItemType;
  const max = type === 'image' ? 4_000_000 : 600;
  const value = text(raw.value, max);
  if (!value) return null;
  if (type === 'image' && !/^data:image\/[a-z+]+;base64,/i.test(value) && !/^https:\/\//i.test(value)) return null;
  if (type === 'color' && !hex(value)) return null;
  if (!validId(raw.boardId)) return null;

  return {
    id: validId(raw.id) ? raw.id : `i-${index}-${Date.now().toString(36)}`,
    boardId: raw.boardId,
    type,
    value: type === 'color' ? hex(value) : value,
    x: clamp(raw.x, -20, 100, 4),
    y: clamp(raw.y, -20, 100, 4),
    width: clamp(raw.width, 4, 100, type === 'image' ? 24 : type === 'color' ? 12 : 26),
    rotation: clamp(raw.rotation, -180, 180, 0),
    z: clamp(raw.z, 0, 100_000, index),
    opacity: clamp(raw.opacity, 0.1, 1, 1),
    fontSize: clamp(raw.fontSize, 1, 24, type === 'sticker' ? 10 : 4),
    fontFamily: raw.fontFamily === 'sans' ? 'sans' : 'serif',
    color: hex(raw.color) || '#201d2a',
    caption: text(raw.caption, 200)
  };
}

function normalizePalette(raw: any): Palette | null {
  if (!raw || typeof raw !== 'object' || !validId(raw.id)) return null;
  const name = text(raw.name, 60);
  const colors = Array.isArray(raw.colors)
    ? raw.colors.map(hex).filter((color: string) => Boolean(color)).slice(0, 12)
    : [];
  if (!name || colors.length === 0) return null;
  return { id: raw.id, name, colors };
}

function normalize(body: any) {
  const boards = Array.isArray(body?.boards)
    ? body.boards.map(normalizeBoard).filter((board: MoodBoard | null): board is MoodBoard => Boolean(board)).slice(0, MAX_BOARDS)
    : [];
  const items = Array.isArray(body?.items)
    ? body.items
        .map(normalizeItem)
        .filter((item: BoardItem | null): item is BoardItem => Boolean(item))
        .filter((item: BoardItem) => boards.some((board: MoodBoard) => board.id === item.boardId))
        .slice(0, MAX_ITEMS)
    : [];
  const palettes = Array.isArray(body?.palettes)
    ? body.palettes.map(normalizePalette).filter((palette: Palette | null): palette is Palette => Boolean(palette)).slice(0, MAX_PALETTES)
    : [];

  return { boards, items, palettes };
}

export async function GET() {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const doc = await db.collection(COLLECTION).findOne({ userId: session.user.id });
    return NextResponse.json(normalize(doc || {}));
  } catch (error) {
    console.error('Failed to fetch vision board:', error);
    return NextResponse.json({ error: 'Failed to fetch vision board' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const raw = await request.text();
    if (raw.length > SAFE_PAYLOAD) {
      return NextResponse.json({ error: 'The board is too large. Remove an image or use a smaller photo.' }, { status: 413 });
    }

    let body: any;
    try {
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const board = normalize(body);
    if (board.boards.length === 0) {
      return NextResponse.json({ error: 'Keep at least one board' }, { status: 400 });
    }

    const db = await plannerDb();
    await db.collection(COLLECTION).updateOne(
      { userId: session.user.id },
      { $set: { ...board, userId: session.user.id, updatedAt: new Date().toISOString() } },
      { upsert: true }
    );

    return NextResponse.json({ ok: true, boards: board.boards.length, items: board.items.length });
  } catch (error) {
    console.error('Failed to save vision board:', error);
    return NextResponse.json({ error: 'Failed to save vision board' }, { status: 500 });
  }
}
