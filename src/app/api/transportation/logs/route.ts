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
    
    // Fetch logs sorted by newest first
    const logs = await db.collection('transportation_logs')
      .find({ userId })
      .sort({ createdAt: -1 })
      .toArray();

    return NextResponse.json(logs);
  } catch (error) {
    console.error('Failed to fetch operational logs:', error);
    return NextResponse.json({ error: 'Failed to fetch operational logs' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const { message } = await request.json();
    const userId = session.user.id;
    
    if (!message || !message.trim()) {
      return NextResponse.json({ error: 'Message required' }, { status: 400 });
    }

    // If message already starts with a prefix tag/time, keep it, otherwise format
    let formattedMessage = message;
    if (!message.startsWith('📢') && !message.startsWith('⚠️')) {
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      formattedMessage = `📢 [${timeStr}] ${message}`;
    }

    const newLog = {
      userId,
      message: formattedMessage,
      createdAt: new Date()
    };

    const result = await db.collection('transportation_logs').insertOne(newLog);
    return NextResponse.json({ ...newLog, _id: result.insertedId.toString() });
  } catch (error) {
    console.error('Failed to post operational log:', error);
    return NextResponse.json({ error: 'Failed to post operational log' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const { _id, message } = await request.json();
    const userId = session.user.id;
    
    if (!_id || !message || !message.trim()) {
      return NextResponse.json({ error: 'ID and message required' }, { status: 400 });
    }

    const result = await db.collection('transportation_logs').updateOne(
      { _id: new ObjectId(_id), userId },
      { $set: { message } }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'Log not found or unauthorized' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to update operational log:', error);
    return NextResponse.json({ error: 'Failed to update operational log' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const userId = session.user.id;
    
    if (!id) {
      return NextResponse.json({ error: 'ID required' }, { status: 400 });
    }

    const result = await db.collection('transportation_logs').deleteOne({
      _id: new ObjectId(id),
      userId
    });

    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Log not found or unauthorized' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete operational log:', error);
    return NextResponse.json({ error: 'Failed to delete operational log' }, { status: 500 });
  }
}
