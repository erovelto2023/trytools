import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { getPlannerSession } from '@/planner/auth';
import { plannerDb } from '@/planner/lib/db';
import { DOCUMENT_STATUSES, DOCUMENT_TYPES } from '@/planner/lib/legal';

const COLLECTION = 'legal-documents';

function text(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function day(value: unknown) {
  const raw = text(value, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : '';
}

function normalize(body: any) {
  return {
    name: text(body?.name, 120),
    type: DOCUMENT_TYPES.includes(body?.type) ? body.type : 'Other',
    vendor: text(body?.vendor, 120),
    status: DOCUMENT_STATUSES.includes(body?.status) ? body.status : 'Draft',
    signedDate: day(body?.signedDate),
    expiresDate: day(body?.expiresDate),
    location: text(body?.location, 160),
    notes: text(body?.notes, 2000)
  };
}

function present(doc: any) {
  return {
    _id: String(doc._id),
    name: String(doc.name || ''),
    type: DOCUMENT_TYPES.includes(doc.type) ? doc.type : 'Other',
    vendor: String(doc.vendor || ''),
    status: DOCUMENT_STATUSES.includes(doc.status) ? doc.status : 'Draft',
    signedDate: day(doc.signedDate),
    expiresDate: day(doc.expiresDate),
    location: String(doc.location || ''),
    notes: String(doc.notes || '')
  };
}

function validId(value: string | null): value is string {
  return Boolean(value && /^[a-f0-9]{24}$/i.test(value));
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
      .sort({ createdAt: -1 })
      .toArray();

    return NextResponse.json(items.map(present));
  } catch (error) {
    console.error('Failed to fetch legal documents:', error);
    return NextResponse.json({ error: 'Failed to fetch legal documents' }, { status: 500 });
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

    const document = normalize(body);
    if (!document.name) {
      return NextResponse.json({ error: 'A document name is required' }, { status: 400 });
    }

    const db = await plannerDb();
    const now = new Date().toISOString();
    const result = await db.collection(COLLECTION).insertOne({
      ...document,
      userId: session.user.id,
      createdAt: now,
      updatedAt: now
    });

    return NextResponse.json(present({ ...document, _id: result.insertedId }));
  } catch (error) {
    console.error('Failed to add legal document:', error);
    return NextResponse.json({ error: 'Failed to add legal document' }, { status: 500 });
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
      return NextResponse.json({ error: 'Valid document id required' }, { status: 400 });
    }

    const document = normalize(body);
    if (!document.name) {
      return NextResponse.json({ error: 'A document name is required' }, { status: 400 });
    }

    const db = await plannerDb();
    const result = await db.collection(COLLECTION).updateOne(
      { _id: new ObjectId(body._id), userId: session.user.id },
      { $set: { ...document, updatedAt: new Date().toISOString() } }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    return NextResponse.json(present({ ...document, _id: body._id }));
  } catch (error) {
    console.error('Failed to update legal document:', error);
    return NextResponse.json({ error: 'Failed to update legal document' }, { status: 500 });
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
      return NextResponse.json({ error: 'Valid document id required' }, { status: 400 });
    }

    const db = await plannerDb();
    const result = await db.collection(COLLECTION).deleteOne({
      _id: new ObjectId(id),
      userId: session.user.id
    });

    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Failed to delete legal document:', error);
    return NextResponse.json({ error: 'Failed to delete legal document' }, { status: 500 });
  }
}
