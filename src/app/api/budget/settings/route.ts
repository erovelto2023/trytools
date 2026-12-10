import { NextResponse } from 'next/server';
import { getPlannerSession } from '@/planner/auth';
import { plannerDb } from '@/planner/lib/db';

const COLLECTION = 'budget_settings';

function clean(body: any) {
  const total = Math.round(Number(body?.totalBudget) || 0);
  const buffer = Math.round(Number(body?.bufferPercent) || 0);

  return {
    totalBudget: Math.min(100_000_000, Math.max(0, total)),
    bufferPercent: Math.min(50, Math.max(0, buffer))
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

    if (doc) {
      return NextResponse.json(clean(doc));
    }

    // Read the old settings row once, so existing plans keep their numbers.
    const legacy = await db.collection('budget').findOne({ userId: session.user.id, isSettings: true });
    if (legacy) {
      return NextResponse.json(clean({ totalBudget: legacy.estimated, bufferPercent: legacy.bufferPercent }));
    }

    return NextResponse.json({ totalBudget: 0, bufferPercent: 10 });
  } catch (error) {
    console.error('Failed to load budget settings:', error);
    return NextResponse.json({ error: 'Failed to load budget settings' }, { status: 500 });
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

    const settings = clean(body);
    const db = await plannerDb();
    await db.collection(COLLECTION).updateOne(
      { userId: session.user.id },
      { $set: { ...settings, userId: session.user.id, updatedAt: new Date().toISOString() } },
      { upsert: true }
    );

    return NextResponse.json(settings);
  } catch (error) {
    console.error('Failed to save budget settings:', error);
    return NextResponse.json({ error: 'Failed to save budget settings' }, { status: 500 });
  }
}
