import { NextResponse } from 'next/server';
import clientPromise from '@/planner/lib/mongodb';
import { getPlannerSession } from "@/planner/auth";

export async function GET() {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const client = await clientPromise;
    const db = client.db('wedding-planner');
    const userId = session.user.id;

    const items = await db.collection('items').find({ userId }).toArray();
    return NextResponse.json(items);
  } catch (error) {
    console.error('Failed to fetch items:', error);
    return NextResponse.json({ error: 'Failed to fetch items' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const client = await clientPromise;
    const db = client.db('wedding-planner');
    const userId = session.user.id;

    const body = await request.json();
    const newItem = {
      userId,
      description: body.description,
      price: body.price,
      createdAt: new Date()
    };

    const result = await db.collection('items').insertOne(newItem);
    return NextResponse.json({ ...newItem, _id: result.insertedId });
  } catch (error) {
    console.error('Failed to create item:', error);
    return NextResponse.json({ error: 'Failed to create item' }, { status: 500 });
  }
}
