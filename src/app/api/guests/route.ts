import { NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { getPlannerSession } from "@/planner/auth";
import { ObjectId } from 'mongodb';
import { plannerDb } from '@/planner/lib/db';

const STATUSES = ['Confirmed', 'Pending', 'Declined'];

type GuestInput = Record<string, unknown>;

function newRsvpToken() {
  return randomBytes(12).toString('hex');
}

// Keep only the guest fields we store, with safe defaults.
function normalize(item: GuestInput) {
  const status = typeof item.status === 'string' && STATUSES.includes(item.status) ? item.status : 'Pending';
  return {
    name: typeof item.name === 'string' ? item.name.trim() : '',
    email: typeof item.email === 'string' ? item.email.trim() : '',
    meal: typeof item.meal === 'string' ? item.meal : '',
    dietary: typeof item.dietary === 'string' ? item.dietary.trim() : '',
    status,
    plusOne: item.plusOne === true,
    plusOneAttending: item.plusOneAttending === true,
    invitationSent: item.invitationSent === true,
    gift: typeof item.gift === 'string' ? item.gift.trim() : '',
    message: typeof item.message === 'string' ? item.message.trim().slice(0, 500) : '',
    role: typeof item.role === 'string' ? item.role.trim().slice(0, 60) : '',
    speechVolunteer: item.speechVolunteer === true,
    paid: item.paid === true
  };
}

// Old records may miss newer fields. Fill the gaps for the client.
function withDefaults<T extends GuestInput>(guest: T) {
  return {
    ...guest,
    email: typeof guest.email === 'string' ? guest.email : '',
    dietary: typeof guest.dietary === 'string' ? guest.dietary : '',
    status: typeof guest.status === 'string' ? guest.status : 'Pending',
    plusOne: guest.plusOne === true,
    plusOneAttending: guest.plusOneAttending === true,
    invitationSent: guest.invitationSent === true,
    gift: typeof guest.gift === 'string' ? guest.gift : '',
    message: typeof guest.message === 'string' ? guest.message : '',
    role: typeof guest.role === 'string' ? guest.role : '',
    speechVolunteer: guest.speechVolunteer === true,
    paid: guest.paid === true
  };
}

export async function GET() {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const collection = db.collection('guests');
    const items = await collection.find({ userId: session.user.id }).toArray();

    // Give every guest an RSVP token once, so old links stay stable.
    const missing = items.filter(guest => !guest.rsvpToken);
    if (missing.length > 0) {
      await Promise.all(
        missing.map(guest =>
          collection.updateOne(
            { _id: guest._id, userId: session.user.id },
            { $set: { rsvpToken: newRsvpToken() } }
          )
        )
      );
      const refreshed = await collection.find({ userId: session.user.id }).toArray();
      return NextResponse.json(refreshed.map(withDefaults));
    }

    return NextResponse.json(items.map(withDefaults));
  } catch (error) {
    console.error('Failed to fetch guests:', error);
    return NextResponse.json({ error: 'Failed to fetch guests' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const itemData = normalize(await request.json());
    if (!itemData.name) {
      return NextResponse.json({ error: 'Guest name is required' }, { status: 400 });
    }

    const db = await plannerDb();
    const doc = { ...itemData, rsvpToken: newRsvpToken(), userId: session.user.id };
    const result = await db.collection('guests').insertOne(doc);

    return NextResponse.json({ ...doc, _id: result.insertedId.toString() });
  } catch (error) {
    console.error('Failed to add guest:', error);
    return NextResponse.json({ error: 'Failed to add guest' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const item = await request.json();
    if (!item._id) {
      return NextResponse.json({ error: 'Guest ID required' }, { status: 400 });
    }

    if (!ObjectId.isValid(item._id)) {
      return NextResponse.json({ error: 'Valid guest id required' }, { status: 400 });
    }

    const db = await plannerDb();
    const guestId = new ObjectId(item._id);
    const existing = await db.collection('guests').findOne({ _id: guestId, userId: session.user.id });

    if (!existing) {
      return NextResponse.json({ error: 'Guest not found or unauthorized' }, { status: 404 });
    }

    // A small update (for example only "paid") keeps every other field.
    const updates = normalize({ ...existing, ...item });
    if (!updates.name) {
      return NextResponse.json({ error: 'Guest name is required' }, { status: 400 });
    }

    await db.collection('guests').updateOne(
      { _id: guestId, userId: session.user.id },
      { $set: updates }
    );

    const saved = await db.collection('guests').findOne({ _id: guestId, userId: session.user.id });
    if (!saved) {
      return NextResponse.json({ ...updates, _id: item._id });
    }
    return NextResponse.json(withDefaults({ ...saved, _id: item._id }));
  } catch (error) {
    console.error('Failed to update guest:', error);
    return NextResponse.json({ error: 'Failed to update guest' }, { status: 500 });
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

    if (!id) {
      return NextResponse.json({ error: 'ID required' }, { status: 400 });
    }

    const db = await plannerDb();
    const result = await db.collection('guests').deleteOne({
      _id: new ObjectId(id),
      userId: session.user.id
    });

    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Guest not found or unauthorized' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete guest:', error);
    return NextResponse.json({ error: 'Failed to delete guest' }, { status: 500 });
  }
}
