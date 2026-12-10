import { NextResponse } from 'next/server';
import { getPlannerSession } from '@/planner/auth';
import { plannerDb } from '@/planner/lib/db';
import { parseDate } from '@/planner/lib/format';

// Escape text for an iCalendar field (RFC 5545).
function esc(text: string) {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

function nextDay(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export async function GET() {
  try {
    const session = await getPlannerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await plannerDb();
    const doc = await db.collection('wedding_settings').findOne({ userId: session.user.id });

    if (!doc?.weddingDate || !parseDate(String(doc.weddingDate))) {
      return NextResponse.json({ error: 'Set a wedding date first' }, { status: 404 });
    }

    const start = String(doc.weddingDate).replace(/-/g, '');
    const end = nextDay(String(doc.weddingDate)).replace(/-/g, '');
    const summary = doc.coupleNames ? `${doc.coupleNames} wedding` : 'Wedding day';

    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//AURA//Wedding Planner//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:wedding-${session.user.id}@aura`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
      `DTSTART;VALUE=DATE:${start}`,
      `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${esc(summary)}`,
      ...(doc.venue ? [`LOCATION:${esc(String(doc.venue))}`] : []),
      'END:VEVENT',
      'END:VCALENDAR',
      ''
    ];

    return new NextResponse(lines.join('\r\n'), {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'attachment; filename="wedding-day.ics"'
      }
    });
  } catch (error) {
    console.error('Failed to build calendar file:', error);
    return NextResponse.json({ error: 'Failed to build calendar file' }, { status: 500 });
  }
}
