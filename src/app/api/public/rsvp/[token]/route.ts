import { NextResponse } from 'next/server';
import { plannerDb } from '@/planner/lib/db';

const STATUSES = ['Confirmed', 'Declined'];
const MEALS = ['Beef', 'Chicken', 'Fish', 'Vegetarian', 'Vegan', 'Kids', ''];

type Context = { params: Promise<{ token: string }> };

function clean(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

// A guest can open this page without an account.
export async function GET(_request: Request, { params }: Context) {
  try {
    const { token } = await params;
    if (!/^[a-f0-9]{24}$/.test(token)) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const db = await plannerDb();
    const guest = await db.collection('guests').findOne({ rsvpToken: token });
    if (!guest) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const wedding = await db.collection('wedding_settings').findOne({ userId: guest.userId });

    return NextResponse.json({
      name: guest.name,
      status: guest.status ?? 'Pending',
      meal: guest.meal ?? '',
      dietary: guest.dietary ?? '',
      plusOne: guest.plusOne === true,
      plusOneAttending: guest.plusOneAttending === true,
      message: guest.message ?? '',
      wedding: {
        coupleNames: wedding?.coupleNames ?? '',
        weddingDate: wedding?.weddingDate ?? '',
        venue: wedding?.venue ?? '',
        ceremonyTime: wedding?.ceremonyTime ?? '',
        receptionTime: wedding?.receptionTime ?? ''
      }
    });
  } catch (error) {
    console.error('Failed to load RSVP:', error);
    return NextResponse.json({ error: 'Failed to load RSVP' }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const { token } = await params;
    if (!/^[a-f0-9]{24}$/.test(token)) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = await request.json().catch(() => null);
    if (!body || !STATUSES.includes(body.status)) {
      return NextResponse.json({ error: 'Please choose an answer' }, { status: 400 });
    }

    const db = await plannerDb();
    const guest = await db.collection('guests').findOne({ rsvpToken: token });
    if (!guest) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const meal = MEALS.includes(body.meal) ? body.meal : '';
    const attending = body.status === 'Confirmed';
    const updates = {
      status: body.status,
      meal: attending ? meal : '',
      dietary: attending ? clean(body.dietary, 200) : '',
      plusOneAttending: guest.plusOne === true ? attending && body.plusOneAttending === true : false,
      message: clean(body.message, 500)
    };

    await db.collection('guests').updateOne({ rsvpToken: token }, { $set: updates });

    return NextResponse.json({ saved: true, ...updates });
  } catch (error) {
    console.error('Failed to save RSVP:', error);
    return NextResponse.json({ error: 'Failed to save RSVP' }, { status: 500 });
  }
}
