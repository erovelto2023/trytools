import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { getPlannerSession } from '@/planner/auth';
import { plannerDb } from '@/planner/lib/db';

const COLLECTION = 'vendors';
const STATUSES = ['Booked', 'Contacted', 'Considering', 'Passed'];

function text(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function quote(value: unknown) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.min(100_000_000, Math.round(amount));
}

function normalize(body: any) {
  return {
    name: text(body?.name, 120),
    category: text(body?.category, 40) || 'Other',
    status: STATUSES.includes(body?.status) ? body.status : 'Considering',
    quote: quote(body?.quote),
    address: text(body?.address, 160),
    city: text(body?.city, 80),
    state: text(body?.state, 40),
    zip: text(body?.zip, 20),
    contact: text(body?.contact, 120),
    phone: text(body?.phone, 40),
    email: text(body?.email, 120),
    website: text(body?.website, 200),
    notes: text(body?.notes, 2000)
  };
}

function present(doc: any) {
  return {
    _id: String(doc._id),
    name: String(doc.name || ''),
    category: String(doc.category || 'Other'),
    status: STATUSES.includes(doc.status) ? doc.status : 'Considering',
    quote: quote(doc.quote),
    address: String(doc.address || ''),
    city: String(doc.city || ''),
    state: String(doc.state || ''),
    zip: String(doc.zip || ''),
    contact: String(doc.contact || ''),
    phone: String(doc.phone || ''),
    email: String(doc.email || ''),
    website: String(doc.website || ''),
    notes: String(doc.notes || '')
  };
}

function validId(value: string | null): value is string {
  return Boolean(value && /^[a-f0-9]{24}$/i.test(value));
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Bills follow the vendor id. Older bills get linked by their vendor name.
async function linkBills(db: any, userId: string, vendorId: string, vendorName: string) {
  if (!vendorName) return;
  await db.collection('payments').updateMany(
    {
      userId,
      vendorId: { $in: ['', null] },
      vendor: { $regex: `^${escapeRegex(vendorName)}$`, $options: 'i' }
    },
    { $set: { vendorId } }
  );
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
      .find({ userId: session.user.id })
      .sort({ name: 1 })
      .toArray();

    return NextResponse.json(items.map(present));
  } catch (error) {
    console.error('Failed to fetch vendors:', error);
    return NextResponse.json({ error: 'Failed to fetch vendors' }, { status: 500 });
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

    const vendor = normalize(body);
    if (!vendor.name) {
      return NextResponse.json({ error: 'A business name is required' }, { status: 400 });
    }

    const db = await plannerDb();
    const result = await db.collection(COLLECTION).insertOne({
      ...vendor,
      userId: session.user.id,
      updatedAt: new Date().toISOString()
    });

    const vendorId = result.insertedId.toString();
    await linkBills(db, session.user.id, vendorId, vendor.name);

    return NextResponse.json(present({ ...vendor, _id: result.insertedId }));
  } catch (error) {
    console.error('Failed to add vendor:', error);
    return NextResponse.json({ error: 'Failed to add vendor' }, { status: 500 });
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
      return NextResponse.json({ error: 'Valid vendor id required' }, { status: 400 });
    }

    const vendor = normalize(body);
    if (!vendor.name) {
      return NextResponse.json({ error: 'A business name is required' }, { status: 400 });
    }

    const db = await plannerDb();
    const existing = await db.collection(COLLECTION).findOne(
      { _id: new ObjectId(body._id), userId: session.user.id },
      { projection: { name: 1 } }
    );

    if (!existing) {
      return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });
    }

    await db.collection(COLLECTION).updateOne(
      { _id: new ObjectId(body._id), userId: session.user.id },
      { $set: { ...vendor, updatedAt: new Date().toISOString() } }
    );

    const oldName = String(existing.name || '');
    if (vendor.name !== oldName) {
      // Bills linked by id, or by the old name, follow the new name.
      await db.collection('payments').updateMany(
        {
          userId: session.user.id,
          $or: [
            { vendorId: body._id },
            { vendorId: { $in: ['', null] }, vendor: { $regex: `^${escapeRegex(oldName)}$`, $options: 'i' } }
          ]
        },
        { $set: { vendor: vendor.name, vendorId: body._id } }
      );
    }

    await linkBills(db, session.user.id, body._id, vendor.name);

    return NextResponse.json(present({ ...vendor, _id: body._id }));
  } catch (error) {
    console.error('Failed to update vendor:', error);
    return NextResponse.json({ error: 'Failed to update vendor' }, { status: 500 });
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
      return NextResponse.json({ error: 'Valid vendor id required' }, { status: 400 });
    }

    const db = await plannerDb();
    const result = await db.collection(COLLECTION).deleteOne({
      _id: new ObjectId(id),
      userId: session.user.id
    });

    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });
    }

    // Keep the bills, but drop the link to the deleted vendor.
    await db.collection('payments').updateMany(
      { userId: session.user.id, vendorId: id },
      { $set: { vendorId: '' } }
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Failed to delete vendor:', error);
    return NextResponse.json({ error: 'Failed to delete vendor' }, { status: 500 });
  }
}
