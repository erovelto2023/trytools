import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { getPlannerSession } from "@/planner/auth";
import { plannerDb } from '@/planner/lib/db';
import { parseDate } from '@/planner/lib/format';

const COLLECTION = 'payments';

// Keep only known fields and safe values.
function normalize(body: any) {
  return {
    label: typeof body?.label === 'string' ? body.label.trim().slice(0, 120) : '',
    vendor: typeof body?.vendor === 'string' ? body.vendor.trim().slice(0, 120) : '',
    vendorId: typeof body?.vendorId === 'string' && /^[a-f0-9]{24}$/i.test(body.vendorId) ? body.vendorId : '',
    amount: Math.max(0, Number(body?.amount) || 0),
    dueDate: typeof body?.dueDate === 'string' && parseDate(body.dueDate) ? body.dueDate : '',
    paid: body?.paid === true
  };
}

// A payment matches a vendor by name first, then by saved id.
async function resolveVendor(db: any, userId: string, vendorId: string, vendorName: string) {
  const vendors = await db.collection('vendors').find({ userId }, { projection: { name: 1 } }).toArray();
  const wanted = vendorName.toLowerCase();

  if (wanted) {
    const match = vendors.find((vendor: any) => String(vendor.name || '').trim().toLowerCase() === wanted);
    if (match) return { vendorId: String(match._id), vendor: String(match.name || '') };
  }

  if (vendorId) {
    const match = vendors.find((vendor: any) => String(vendor._id) === vendorId);
    if (match) return { vendorId: String(match._id), vendor: String(match.name || '') };
  }

  return { vendorId: '', vendor: vendorName };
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
      .sort({ dueDate: 1 })
      .toArray();

    return NextResponse.json(
      items.map(item => ({
        ...item,
        _id: item._id.toString(),
        vendorId: String(item.vendorId || '')
      }))
    );
  } catch (error) {
    console.error('Failed to fetch payments:', error);
    return NextResponse.json({ error: 'Failed to fetch payments' }, { status: 500 });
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

    const payment = normalize(body);
    if (!payment.label || !payment.dueDate) {
      return NextResponse.json({ error: 'Label and due date are required' }, { status: 400 });
    }

    const db = await plannerDb();
    const link = await resolveVendor(db, session.user.id, payment.vendorId, payment.vendor);
    const doc = { ...payment, ...link, userId: session.user.id, createdAt: new Date().toISOString() };
    const result = await db.collection(COLLECTION).insertOne(doc);

    return NextResponse.json({ ...doc, _id: result.insertedId.toString() });
  } catch (error) {
    console.error('Failed to add payment:', error);
    return NextResponse.json({ error: 'Failed to add payment' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || !body._id || !ObjectId.isValid(body._id)) {
      return NextResponse.json({ error: 'Valid id required' }, { status: 400 });
    }

    const db = await plannerDb();
    const existing = await db.collection(COLLECTION).findOne({
      _id: new ObjectId(body._id),
      userId: session.user.id
    });

    if (!existing) {
      return NextResponse.json({ error: 'Payment not found' }, { status: 404 });
    }

    const payment = normalize({ ...existing, ...body });
    if (!payment.label || !payment.dueDate) {
      return NextResponse.json({ error: 'Label and due date are required' }, { status: 400 });
    }

    const link = await resolveVendor(db, session.user.id, payment.vendorId, payment.vendor);
    const saved = { ...payment, ...link };

    await db.collection(COLLECTION).updateOne(
      { _id: new ObjectId(body._id), userId: session.user.id },
      { $set: saved }
    );

    return NextResponse.json({ ...saved, _id: body._id });
  } catch (error) {
    console.error('Failed to update payment:', error);
    return NextResponse.json({ error: 'Failed to update payment' }, { status: 500 });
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

    if (!id || !ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Valid id required' }, { status: 400 });
    }

    const db = await plannerDb();
    const result = await db.collection(COLLECTION).deleteOne({
      _id: new ObjectId(id),
      userId: session.user.id
    });

    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Payment not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete payment:', error);
    return NextResponse.json({ error: 'Failed to delete payment' }, { status: 500 });
  }
}
