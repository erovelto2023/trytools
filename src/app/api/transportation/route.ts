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
    
    const items = await db.collection('transportation').find({ userId }).toArray();
    return NextResponse.json(items);
  } catch (error) {
    console.error('Failed to fetch transportation:', error);
    return NextResponse.json({ error: 'Failed to fetch transportation' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const item = await request.json();
    
    const itemData = {
      ...item,
      assignedGuests: item.assignedGuests || [],
      userId: session.user.id
    };
    
    const result = await db.collection('transportation').insertOne(itemData);
    return NextResponse.json({ ...itemData, _id: result.insertedId.toString() });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to add vehicle' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const item = await request.json();
    
    const { _id, userId, ...dataToUpdate } = item;
    
    const result = await db.collection('transportation').updateOne(
      { _id: new ObjectId(_id), userId: session.user.id },
      { $set: dataToUpdate }
    );
    
    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'Vehicle not found or unauthorized' }, { status: 404 });
    }
    
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update vehicle' }, { status: 500 });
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
    
    if (!id) {
      return NextResponse.json({ error: 'ID required' }, { status: 400 });
    }
    
    const result = await db.collection('transportation').deleteOne({ 
      _id: new ObjectId(id),
      userId: session.user.id 
    });
    
    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Vehicle not found or unauthorized' }, { status: 404 });
    }
    
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete vehicle' }, { status: 500 });
  }
}
