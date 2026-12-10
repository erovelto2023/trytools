import { randomBytes } from 'crypto';
import { NextResponse } from 'next/server';
import { getPlannerSession } from '@/planner/auth';
import { plannerDb } from '@/planner/lib/db';

const COLLECTION = 'food_beverage';

const MENU_CATEGORIES = ['Appetizers', 'Salad', 'Main Course', 'Sides', 'Late Night Snack', 'Dessert'];
const BAR_TYPES = ['Signature Cocktail', 'Beer', 'Wine', 'Liquor', 'Non-Alcoholic'];
const BAR_STYLES = ['Open bar', 'Beer & wine', 'Cash bar', 'Dry'];

const EMPTY_SERVICE = {
  caterer: '',
  contact: '',
  pricePerHead: 0,
  barStyle: '',
  notes: ''
};

function text(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function id(value: unknown) {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{1,40}$/.test(value)
    ? value
    : randomBytes(8).toString('hex');
}

export async function GET() {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const doc = await db.collection(COLLECTION).findOne({ userId: session.user.id });

    return NextResponse.json({
      menu: Array.isArray(doc?.menu) ? doc.menu : [],
      bar: Array.isArray(doc?.bar) ? doc.bar : [],
      service: { ...EMPTY_SERVICE, ...(doc?.service || {}) }
    });
  } catch (error) {
    console.error('Failed to load food and beverage plan:', error);
    return NextResponse.json({ error: 'Failed to load the plan' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const menu = (Array.isArray(body.menu) ? body.menu : [])
      .slice(0, 120)
      .map((item: any) => ({
        id: id(item?.id),
        category: MENU_CATEGORIES.includes(item?.category) ? item.category : MENU_CATEGORIES[0],
        name: text(item?.name, 120),
        notes: text(item?.notes, 200)
      }))
      .filter((item: { name: string }) => item.name);

    const bar = (Array.isArray(body.bar) ? body.bar : [])
      .slice(0, 120)
      .map((item: any) => ({
        id: id(item?.id),
        type: BAR_TYPES.includes(item?.type) ? item.type : BAR_TYPES[0],
        name: text(item?.name, 120),
        description: text(item?.description, 200)
      }))
      .filter((item: { name: string }) => item.name);

    const service = {
      caterer: text(body.service?.caterer, 120),
      contact: text(body.service?.contact, 120),
      pricePerHead: Math.min(100000, Math.max(0, Math.round(Number(body.service?.pricePerHead) || 0))),
      barStyle: BAR_STYLES.includes(body.service?.barStyle) ? body.service.barStyle : '',
      notes: text(body.service?.notes, 2000)
    };

    const db = await plannerDb();
    await db.collection(COLLECTION).updateOne(
      { userId: session.user.id },
      { $set: { menu, bar, service, userId: session.user.id, updatedAt: new Date().toISOString() } },
      { upsert: true }
    );

    return NextResponse.json({ menu, bar, service });
  } catch (error) {
    console.error('Failed to save food and beverage plan:', error);
    return NextResponse.json({ error: 'Failed to save the plan' }, { status: 500 });
  }
}
