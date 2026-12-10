import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getPlannerSession } from '@/planner/auth';
import { plannerDb } from '@/planner/lib/db';

const COLLECTION = 'share_links';
const SCOPES = ['run-sheet'];
const DEFAULT_SCOPE = 'run-sheet';

type ShareLink = { token: string; scope: string; createdAt: string };

function readScope(value: string | null) {
  return value && SCOPES.includes(value) ? value : null;
}

function present(link: ShareLink) {
  return { token: link.token, scope: link.scope, createdAt: link.createdAt };
}

export async function POST(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const scope = readScope(typeof body?.scope === 'string' ? body.scope : DEFAULT_SCOPE);
    if (!scope) return NextResponse.json({ error: 'Unknown scope' }, { status: 400 });

    const db = await plannerDb();
    const collection = db.collection<ShareLink>(COLLECTION);

    // One link per user and scope. The update keeps an existing token stable.
    const result = await collection.findOneAndUpdate(
      { userId: session.user.id, scope },
      {
        $setOnInsert: {
          token: crypto.randomBytes(12).toString('hex'),
          userId: session.user.id,
          scope,
          createdAt: new Date().toISOString()
        }
      },
      { upsert: true, returnDocument: 'after' }
    );

    const link = (result as { value?: ShareLink | null }).value ?? (result as ShareLink | null);
    if (!link?.token) {
      return NextResponse.json({ error: 'Failed to create share link' }, { status: 500 });
    }

    return NextResponse.json(present(link));
  } catch (error) {
    console.error('Failed to create share link:', error);
    return NextResponse.json({ error: 'Failed to create share link' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const scope = readScope(new URL(request.url).searchParams.get('scope') ?? DEFAULT_SCOPE);
    if (!scope) return NextResponse.json({ error: 'Unknown scope' }, { status: 400 });

    const db = await plannerDb();
    await db.collection(COLLECTION).deleteOne({ userId: session.user.id, scope });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Failed to revoke share link:', error);
    return NextResponse.json({ error: 'Failed to revoke share link' }, { status: 500 });
  }
}
