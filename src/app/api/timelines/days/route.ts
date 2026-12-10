import { NextResponse } from 'next/server';
import { getPlannerSession } from '@/planner/auth';
import { plannerDb } from '@/planner/lib/db';
import { parseDate } from '@/planner/lib/format';
import { DEFAULT_DAYS } from '@/planner/lib/timeline';
import type { TimelineDay } from '@/planner/lib/timeline';

const COLLECTION = 'timeline_days';

function cleanDays(value: unknown): TimelineDay[] {
  if (!Array.isArray(value)) return [];

  const seen = new Set<number>();
  const days: TimelineDay[] = [];

  for (const entry of value) {
    const num = Math.round(Number(entry?.num));
    if (!Number.isInteger(num) || num < 1 || num > 14 || seen.has(num)) continue;
    seen.add(num);

    const date = typeof entry?.date === 'string' && parseDate(entry.date) ? entry.date : '';
    const label = typeof entry?.label === 'string' ? entry.label.trim().slice(0, 60) : '';
    days.push({ num, date, label });
  }

  return days.sort((a, b) => a.num - b.num);
}

async function savedDays(userId: string) {
  const db = await plannerDb();
  const doc = await db.collection(COLLECTION).findOne({ userId });
  const days = cleanDays(doc?.days);
  return days.length ? days : null;
}

export async function GET() {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const saved = await savedDays(session.user.id);
    if (saved) return NextResponse.json({ days: saved });

    // New accounts start with one day, dated with the wedding date when it is set.
    const db = await plannerDb();
    const wedding = await db.collection('wedding_settings').findOne({ userId: session.user.id });
    const date = typeof wedding?.weddingDate === 'string' && parseDate(wedding.weddingDate) ? wedding.weddingDate : '';

    return NextResponse.json({ days: [{ ...DEFAULT_DAYS[0], date }] });
  } catch (error) {
    console.error('Failed to load timeline days:', error);
    return NextResponse.json({ error: 'Failed to load timeline days' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const days = cleanDays(body?.days);
    if (!days.length) {
      return NextResponse.json({ error: 'At least one day is required' }, { status: 400 });
    }

    const db = await plannerDb();
    await db.collection(COLLECTION).updateOne(
      { userId: session.user.id },
      { $set: { days, userId: session.user.id, updatedAt: new Date().toISOString() } },
      { upsert: true }
    );

    return NextResponse.json({ days });
  } catch (error) {
    console.error('Failed to save timeline days:', error);
    return NextResponse.json({ error: 'Failed to save timeline days' }, { status: 500 });
  }
}
