import { NextResponse } from 'next/server';
import clientPromise from '@/planner/lib/mongodb';

const MAX = { name: 120, email: 200, audience: 60, message: 4000 };

function text(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    // Bots fill the hidden field. Real people do not see it.
    if (text(body.website, 200)) {
      return NextResponse.json({ ok: true });
    }

    const name = text(body.name, MAX.name);
    const email = text(body.email, MAX.email);
    const audience = text(body.audience, MAX.audience) || 'Individual investor';
    const message = text(body.message, MAX.message);

    if (!name) return NextResponse.json({ error: 'Add your name.' }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Add a valid email address.' }, { status: 400 });
    }
    if (message.length < 10) {
      return NextResponse.json({ error: 'Add a few more words about your question.' }, { status: 400 });
    }

    const client = await clientPromise;
    await client.db('trytools').collection('contact_messages').insertOne({
      name,
      email,
      audience,
      message,
      source: 'blockwise-contact',
      createdAt: new Date().toISOString()
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Failed to save contact message:', error);
    return NextResponse.json({ error: 'Could not send your message. Try again.' }, { status: 500 });
  }
}
