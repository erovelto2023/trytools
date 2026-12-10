import { NextResponse } from 'next/server';
import { getPlannerSession } from '@/planner/auth';
import { plannerDb } from '@/planner/lib/db';
import { EMPTY_SETTINGS, MOMENT_PHASES } from '@/planner/lib/music';
import type { Moment, MusicSettings, Song } from '@/planner/lib/music';

const COLLECTION = 'music';
const MAX_SONGS = 400;
const MAX_MOMENTS = 40;

function text(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function validId(value: unknown) {
  return typeof value === 'string' && /^[a-z0-9-]{1,60}$/i.test(value);
}

function normalizeSong(raw: any, index: number): Song | null {
  if (!raw || typeof raw !== 'object') return null;
  const title = text(raw.title, 160);
  if (!title) return null;
  return {
    id: validId(raw.id) ? raw.id : `s-${index}-${Date.now().toString(36)}`,
    title,
    artist: text(raw.artist, 160),
    notes: text(raw.notes, 500),
    list: raw.list === 'not' ? 'not' : 'must'
  };
}

function normalizeMoment(raw: any): Moment | null {
  if (!raw || typeof raw !== 'object' || !validId(raw.id)) return null;
  const label = text(raw.label, 100);
  if (!label) return null;
  const phase = MOMENT_PHASES.includes(raw.phase) ? raw.phase : 'Ceremony';
  return {
    id: raw.id,
    label,
    phase,
    song: text(raw.song, 160),
    artist: text(raw.artist, 160),
    notes: text(raw.notes, 500)
  };
}

function normalizeSettings(raw: any): MusicSettings {
  const clean = raw?.clean === 'Yes' || raw?.clean === 'No' ? raw.clean : 'Not sure';
  return {
    djName: text(raw?.djName, 120),
    djContact: text(raw?.djContact, 200),
    finalDate: /^\d{4}-\d{2}-\d{2}$/.test(String(raw?.finalDate || '')) ? String(raw.finalDate) : '',
    curfew: text(raw?.curfew, 60),
    clean,
    notes: text(raw?.notes, 2000)
  };
}

function normalize(body: any) {
  const seenSongs = new Set<string>();
  const songs = Array.isArray(body?.songs)
    ? body.songs
        .map(normalizeSong)
        .filter((song: Song | null): song is Song => Boolean(song))
        .filter((song: Song) => {
          if (seenSongs.has(song.id)) return false;
          seenSongs.add(song.id);
          return true;
        })
        .slice(0, MAX_SONGS)
    : [];

  const seenMoments = new Set<string>();
  const moments = Array.isArray(body?.moments)
    ? body.moments
        .map(normalizeMoment)
        .filter((moment: Moment | null): moment is Moment => Boolean(moment))
        .filter((moment: Moment) => {
          if (seenMoments.has(moment.id)) return false;
          seenMoments.add(moment.id);
          return true;
        })
        .slice(0, MAX_MOMENTS)
    : [];

  return { songs, moments, settings: normalizeSettings(body?.settings) };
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
      return NextResponse.json({ songs: [], moments: [], settings: EMPTY_SETTINGS });
    }

    return NextResponse.json(normalize(doc));
  } catch (error) {
    console.error('Failed to fetch music:', error);
    return NextResponse.json({ error: 'Failed to fetch music' }, { status: 500 });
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

    const music = normalize(body);
    const db = await plannerDb();

    await db.collection(COLLECTION).updateOne(
      { userId: session.user.id },
      { $set: { ...music, userId: session.user.id, updatedAt: new Date().toISOString() } },
      { upsert: true }
    );

    return NextResponse.json(music);
  } catch (error) {
    console.error('Failed to save music:', error);
    return NextResponse.json({ error: 'Failed to save music' }, { status: 500 });
  }
}
