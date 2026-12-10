import { NextResponse } from 'next/server';
import { getPlannerSession } from '@/planner/auth';
import { plannerDb } from '@/planner/lib/db';
import { EMPTY_SETTINGS, SHOT_PHASES } from '@/planner/lib/photo-video';
import type { FamilyPhoto, MediaSettings, Shot, ShotPhase } from '@/planner/lib/photo-video';

const COLLECTION = 'photo-video';
const MAX_SHOTS = 300;
const MAX_FAMILY = 100;

function text(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function validId(value: unknown) {
  return typeof value === 'string' && /^[a-z0-9-]{1,60}$/i.test(value);
}

function normalizeShot(raw: any, index: number): Shot | null {
  if (!raw || typeof raw !== 'object') return null;
  const label = text(raw.label, 140);
  if (!label) return null;
  const phase: ShotPhase = SHOT_PHASES.includes(raw.phase) ? raw.phase : 'Getting ready';
  return {
    id: validId(raw.id) ? raw.id : `sh-${index}-${Date.now().toString(36)}`,
    label,
    phase,
    time: text(raw.time, 40),
    notes: text(raw.notes, 300),
    must: raw.must === true
  };
}

function normalizeFamily(raw: any, index: number): FamilyPhoto | null {
  if (!raw || typeof raw !== 'object') return null;
  const label = text(raw.label, 140);
  if (!label) return null;
  return {
    id: validId(raw.id) ? raw.id : `fp-${index}-${Date.now().toString(36)}`,
    label
  };
}

function normalizeSettings(raw: any): MediaSettings {
  const secondShooter = raw?.secondShooter === 'Yes' || raw?.secondShooter === 'No' ? raw.secondShooter : 'Not sure';
  return {
    photographerName: text(raw?.photographerName, 120),
    photographerContact: text(raw?.photographerContact, 200),
    videographerName: text(raw?.videographerName, 120),
    videographerContact: text(raw?.videographerContact, 200),
    coverageStart: text(raw?.coverageStart, 60),
    coverageEnd: text(raw?.coverageEnd, 60),
    firstLook: text(raw?.firstLook, 60),
    sunset: text(raw?.sunset, 60),
    secondShooter,
    notes: text(raw?.notes, 2000)
  };
}

function normalize(body: any) {
  const seenShots = new Set<string>();
  const shots = Array.isArray(body?.shots)
    ? body.shots
        .map(normalizeShot)
        .filter((shot: Shot | null): shot is Shot => Boolean(shot))
        .filter((shot: Shot) => {
          if (seenShots.has(shot.id)) return false;
          seenShots.add(shot.id);
          return true;
        })
        .slice(0, MAX_SHOTS)
    : [];

  const seenFamily = new Set<string>();
  const family = Array.isArray(body?.family)
    ? body.family
        .map(normalizeFamily)
        .filter((person: FamilyPhoto | null): person is FamilyPhoto => Boolean(person))
        .filter((person: FamilyPhoto) => {
          if (seenFamily.has(person.id)) return false;
          seenFamily.add(person.id);
          return true;
        })
        .slice(0, MAX_FAMILY)
    : [];

  return { shots, family, settings: normalizeSettings(body?.settings) };
}

export async function GET() {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const doc = await db.collection(COLLECTION).findOne({ userId: session.user.id });

    if (!doc) {
      return NextResponse.json({ shots: [], family: [], settings: EMPTY_SETTINGS });
    }

    return NextResponse.json(normalize(doc));
  } catch (error) {
    console.error('Failed to fetch photo plan:', error);
    return NextResponse.json({ error: 'Failed to fetch photo plan' }, { status: 500 });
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

    const plan = normalize(body);
    const db = await plannerDb();

    await db.collection(COLLECTION).updateOne(
      { userId: session.user.id },
      { $set: { ...plan, userId: session.user.id, updatedAt: new Date().toISOString() } },
      { upsert: true }
    );

    return NextResponse.json(plan);
  } catch (error) {
    console.error('Failed to save photo plan:', error);
    return NextResponse.json({ error: 'Failed to save photo plan' }, { status: 500 });
  }
}
