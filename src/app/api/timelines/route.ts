import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { getPlannerSession } from '@/planner/auth';
import { plannerDb } from '@/planner/lib/db';
import { TIMELINE_CATEGORIES, TIMELINE_DURATIONS } from '@/planner/lib/timeline';

const COLLECTION = 'timeline';

function text(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function cleanDay(value: unknown) {
  const day = Math.round(Number(value));
  return Number.isInteger(day) && day >= 1 && day <= 14 ? day : 1;
}

function cleanTime(value: unknown) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : '';
}

function cleanDuration(value: unknown) {
  const minutes = Math.round(Number(value));
  return TIMELINE_DURATIONS.includes(minutes) ? minutes : 0;
}

function cleanItem(body: any) {
  return {
    day: cleanDay(body?.day),
    time: cleanTime(body?.time),
    event: text(body?.event, 140),
    duration: cleanDuration(body?.duration),
    category: TIMELINE_CATEGORIES.includes(body?.category) ? body.category : 'General',
    location: text(body?.location, 120),
    vendor: text(body?.vendor, 120),
    assignedTo: text(body?.assignedTo, 80),
    notes: text(body?.notes, 2000)
  };
}

function present(doc: any) {
  return {
    _id: String(doc._id),
    day: Number(doc.day) || 1,
    time: String(doc.time || ''),
    event: String(doc.event || ''),
    duration: Number(doc.duration) || 0,
    category: String(doc.category || 'General'),
    location: String(doc.location || ''),
    vendor: String(doc.vendor || ''),
    assignedTo: String(doc.assignedTo || ''),
    notes: String(doc.notes || '')
  };
}

function validId(value: string | null): value is string {
  return Boolean(value && /^[a-f0-9]{24}$/i.test(value));
}

export async function GET() {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const items = await db.collection(COLLECTION).find({ userId: session.user.id }).toArray();

    return NextResponse.json(
      items
        .map(present)
        .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time))
    );
  } catch (error) {
    console.error('Failed to fetch timeline:', error);
    return NextResponse.json({ error: 'Failed to fetch timeline' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const item = cleanItem(body);
    if (!item.time || !item.event) {
      return NextResponse.json({ error: 'A time and an event name are required' }, { status: 400 });
    }

    const db = await plannerDb();
    const result = await db.collection(COLLECTION).insertOne({
      ...item,
      userId: session.user.id,
      updatedAt: new Date().toISOString()
    });

    return NextResponse.json(present({ ...item, _id: result.insertedId }));
  } catch (error) {
    console.error('Failed to add timeline event:', error);
    return NextResponse.json({ error: 'Failed to add timeline event' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || !validId(body._id)) {
      return NextResponse.json({ error: 'Valid event id required' }, { status: 400 });
    }

    const item = cleanItem(body);
    if (!item.time || !item.event) {
      return NextResponse.json({ error: 'A time and an event name are required' }, { status: 400 });
    }

    const db = await plannerDb();
    const result = await db.collection(COLLECTION).updateOne(
      { _id: new ObjectId(body._id), userId: session.user.id },
      { $set: { ...item, updatedAt: new Date().toISOString() } }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }

    return NextResponse.json(present({ ...item, _id: body._id }));
  } catch (error) {
    console.error('Failed to update timeline event:', error);
    return NextResponse.json({ error: 'Failed to update timeline event' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const id = new URL(request.url).searchParams.get('id');
    if (!validId(id)) {
      return NextResponse.json({ error: 'Valid event id required' }, { status: 400 });
    }

    const db = await plannerDb();
    const result = await db.collection(COLLECTION).deleteOne({
      _id: new ObjectId(id),
      userId: session.user.id
    });

    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Failed to delete timeline event:', error);
    return NextResponse.json({ error: 'Failed to delete timeline event' }, { status: 500 });
  }
}
