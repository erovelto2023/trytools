import { NextResponse } from 'next/server';
import { getPlannerSession } from '@/planner/auth';
import { plannerDb } from '@/planner/lib/db';

const COLLECTION = 'legal';
const MAX_CHECKED = 400;
const MAX_NOTES = 60;

function text(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function day(value: unknown) {
  const raw = text(value, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : '';
}

function checkedList(value: unknown) {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const list: string[] = [];
  for (const entry of value) {
    const key = text(entry, 80);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    list.push(key);
    if (list.length >= MAX_CHECKED) break;
  }
  return list;
}

function noteMap(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const notes: Record<string, string> = {};
  let count = 0;
  for (const [rawKey, rawValue] of Object.entries(value as Record<string, unknown>)) {
    if (count >= MAX_NOTES) break;
    const key = text(rawKey, 60);
    if (!key) continue;
    notes[key] = text(rawValue, 2000);
    count += 1;
  }
  return notes;
}

function normalize(body: any) {
  return {
    jurisdiction: text(body?.jurisdiction, 80),
    appliedDate: day(body?.appliedDate),
    expirationDate: day(body?.expirationDate),
    checkedItems: checkedList(body?.checkedItems),
    notes: noteMap(body?.notes)
  };
}

function present(doc: any) {
  return {
    jurisdiction: text(doc?.jurisdiction, 80),
    appliedDate: day(doc?.appliedDate),
    expirationDate: day(doc?.expirationDate),
    checkedItems: checkedList(doc?.checkedItems),
    notes: noteMap(doc?.notes)
  };
}

export async function GET() {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const doc = await db.collection(COLLECTION).findOne({ userId: session.user.id });
    return NextResponse.json(present(doc));
  } catch (error) {
    console.error('Failed to fetch legal data:', error);
    return NextResponse.json({ error: 'Failed to fetch legal data' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const legal = normalize(body);
    const db = await plannerDb();

    await db.collection(COLLECTION).updateOne(
      { userId: session.user.id },
      { $set: { ...legal, userId: session.user.id, updatedAt: new Date().toISOString() } },
      { upsert: true }
    );

    return NextResponse.json(legal);
  } catch (error) {
    console.error('Failed to save legal data:', error);
    return NextResponse.json({ error: 'Failed to save legal data' }, { status: 500 });
  }
}
