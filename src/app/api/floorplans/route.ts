import { NextResponse } from 'next/server';
import { getPlannerSession } from "@/planner/auth";
import { ObjectId } from 'mongodb';
import { plannerDb } from '@/planner/lib/db';

// Default layouts to populate if empty

export async function GET() {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    
    const userId = session.user.id;
    
    const items = await db.collection('floorplans').find({ userId }).toArray();
    return NextResponse.json(items);
  } catch (error) {
    console.error('Failed to fetch floorplans:', error);
    return NextResponse.json({ error: 'Failed to fetch floorplans' }, { status: 500 });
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
      userId: session.user.id
    };
    
    const result = await db.collection('floorplans').insertOne(itemData);
    return NextResponse.json({ ...itemData, _id: result.insertedId.toString() });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to add floorplan' }, { status: 500 });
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
    
    const result = await db.collection('floorplans').updateOne(
      { _id: new ObjectId(_id), userId: session.user.id },
      { $set: dataToUpdate }
    );
    
    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'Floorplan not found or unauthorized' }, { status: 404 });
    }
    
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update floorplan' }, { status: 500 });
  }
}
