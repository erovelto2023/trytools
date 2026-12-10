import { NextResponse } from 'next/server';
import { getPlannerSession } from "@/planner/auth";
import { ObjectId } from 'mongodb';
import { plannerDb } from '@/planner/lib/db';

export async function GET() {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const userId = session.user.id;

    const events = await db.collection('events').find({ userId }).toArray();
    return NextResponse.json(events);
  } catch (error) {
    console.error('Failed to fetch events:', error);
    return NextResponse.json({ error: 'Failed to fetch events' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const userId = session.user.id;

    const body = await request.json();
    const newEvent = {
      userId,
      title: body.title,
      date: body.date,
      progress: Number(body.progress || 0),
      createdAt: new Date()
    };

    const result = await db.collection('events').insertOne(newEvent);
    return NextResponse.json({ ...newEvent, _id: result.insertedId.toString() });
  } catch (error) {
    console.error('Failed to create event:', error);
    return NextResponse.json({ error: 'Failed to create event' }, { status: 500 });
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
    const { _id, userId: bodyUserId, ...dataToUpdate } = body;

    if (!_id) {
      return NextResponse.json({ error: 'ID required' }, { status: 400 });
    }

    if (dataToUpdate.progress !== undefined) {
      dataToUpdate.progress = Number(dataToUpdate.progress);
    }

    const result = await db.collection('events').updateOne(
      { _id: new ObjectId(_id), userId },
      { $set: dataToUpdate }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'Event not found or unauthorized' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to update event:', error);
    return NextResponse.json({ error: 'Failed to update event' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const userId = session.user.id;

    if (!id) {
      return NextResponse.json({ error: 'ID required' }, { status: 400 });
    }

    const db = await plannerDb();

    const result = await db.collection('events').deleteOne({
      _id: new ObjectId(id),
      userId
    });

    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Event not found or unauthorized' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete event:', error);
    return NextResponse.json({ error: 'Failed to delete event' }, { status: 500 });
  }
}
