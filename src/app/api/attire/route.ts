import { NextResponse } from 'next/server';
import { getPlannerSession } from "@/planner/auth";
import { plannerDb } from '@/planner/lib/db';

export async function GET() {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const userId = session.user.id;

    const attire = await db.collection('attire').findOne({ userId });
    return NextResponse.json(attire || {});
  } catch (error) {
    console.error('Failed to fetch attire data:', error);
    return NextResponse.json({ error: 'Failed to fetch attire data' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const userId = session.user.id;

    const body = await request.json();
    
    await db.collection('attire').updateOne(
      { userId },
      { $set: { ...body, userId } },
      { upsert: true }
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to update attire data:', error);
    return NextResponse.json({ error: 'Failed to update attire data' }, { status: 500 });
  }
}
