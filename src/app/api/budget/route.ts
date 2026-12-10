import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { getPlannerSession } from '@/planner/auth';
import { plannerDb } from '@/planner/lib/db';

const COLLECTION = 'budget';

function text(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function money(value: unknown) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.min(100_000_000, Math.round(amount));
}

function normalize(body: any) {
  return {
    category: text(body?.category, 40),
    item: text(body?.item, 140),
    estimated: money(body?.estimated),
    actual: money(body?.actual),
    notes: text(body?.notes, 500)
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
    const items = await db
      .collection(COLLECTION)
      .find({ userId: session.user.id, isSettings: { $ne: true } })
      .toArray();

    return NextResponse.json(
      items.map((item) => ({
        _id: String(item._id),
        category: String(item.category || 'Other'),
        item: String(item.item || ''),
        estimated: money(item.estimated),
        actual: money(item.actual),
        notes: String(item.notes || '')
      }))
    );
  } catch (error) {
    console.error('Failed to fetch budget:', error);
    return NextResponse.json({ error: 'Failed to fetch budget' }, { status: 500 });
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

    const item = normalize(body);
    if (!item.category || !item.item) {
      return NextResponse.json({ error: 'A category and a name are required' }, { status: 400 });
    }

    const db = await plannerDb();
    const result = await db.collection(COLLECTION).insertOne({
      ...item,
      userId: session.user.id,
      updatedAt: new Date().toISOString()
    });

    return NextResponse.json({ ...item, _id: result.insertedId.toString() });
  } catch (error) {
    console.error('Failed to add budget item:', error);
    return NextResponse.json({ error: 'Failed to add budget item' }, { status: 500 });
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
      return NextResponse.json({ error: 'Valid item id required' }, { status: 400 });
    }

    const item = normalize(body);
    if (!item.category || !item.item) {
      return NextResponse.json({ error: 'A category and a name are required' }, { status: 400 });
    }

    const db = await plannerDb();
    const result = await db.collection(COLLECTION).updateOne(
      { _id: new ObjectId(body._id), userId: session.user.id },
      { $set: { ...item, updatedAt: new Date().toISOString() } }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'Item not found' }, { status: 404 });
    }

    return NextResponse.json({ ...item, _id: body._id });
  } catch (error) {
    console.error('Failed to update budget item:', error);
    return NextResponse.json({ error: 'Failed to update budget item' }, { status: 500 });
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
      return NextResponse.json({ error: 'Valid item id required' }, { status: 400 });
    }

    const db = await plannerDb();
    const result = await db.collection(COLLECTION).deleteOne({
      _id: new ObjectId(id),
      userId: session.user.id
    });

    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Item not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Failed to delete budget item:', error);
    return NextResponse.json({ error: 'Failed to delete budget item' }, { status: 500 });
  }
}
