import { NextResponse } from 'next/server';
import { getPlannerSession } from '@/planner/auth';
import { plannerDb } from '@/planner/lib/db';
import { parseDate } from '@/planner/lib/format';

const COLLECTION = 'wedding_settings';
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function clean(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function time(value: unknown) {
  const text = clean(value, 5);
  return TIME_RE.test(text) ? text : '';
}

export async function GET() {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const doc = await db.collection(COLLECTION).findOne({ userId: session.user.id });

    return NextResponse.json({
      coupleNames: doc?.coupleNames ?? '',
      weddingDate: doc?.weddingDate ?? '',
      venue: doc?.venue ?? '',
      ceremonyTime: doc?.ceremonyTime ?? '',
      receptionTime: doc?.receptionTime ?? '',
      dayNotes: doc?.dayNotes ?? ''
    });
  } catch (error) {
    console.error('Failed to fetch wedding details:', error);
    return NextResponse.json({ error: 'Failed to fetch wedding details' }, { status: 500 });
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

    const rawDate = clean(body.weddingDate, 10);
    const wedding = {
      coupleNames: clean(body.coupleNames, 120),
      weddingDate: parseDate(rawDate) ? rawDate : '',
      venue: clean(body.venue, 160),
      ceremonyTime: time(body.ceremonyTime),
      receptionTime: time(body.receptionTime),
      dayNotes: clean(body.dayNotes, 2000)
    };

    const db = await plannerDb();
    await db.collection(COLLECTION).updateOne(
      { userId: session.user.id },
      { $set: { ...wedding, updatedAt: new Date().toISOString() } },
      { upsert: true }
    );

    return NextResponse.json(wedding);
  } catch (error) {
    console.error('Failed to save wedding details:', error);
    return NextResponse.json({ error: 'Failed to save wedding details' }, { status: 500 });
  }
}
