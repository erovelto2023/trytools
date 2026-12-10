import { notFound } from 'next/navigation';
import { plannerDb } from '@/planner/lib/db';
import { formatClock, formatLongDate } from '@/planner/lib/format';
import PrintButton from './PrintButton';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Wedding day run sheet',
  robots: { index: false, follow: false }
};

const serif = 'Georgia, "Times New Roman", serif';
const ink = '#3b2b40';
const soft = '#6f6a7c';
const line = '#e6e0d4';
const plum = '#5c34a6';
const gold = '#a98a5b';

export default async function SharedRunSheetPage({
  params
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  if (!/^[a-f0-9]{24}$/.test(token)) notFound();

  const db = await plannerDb();
  const share = await db.collection('share_links').findOne({ token });
  if (!share) notFound();

  const userId = String(share.userId);

  const [weddingDoc, timelineDocs, dayDoc, vendorDocs, guestDocs] = await Promise.all([
    db.collection('wedding_settings').findOne({ userId }),
    db.collection('timeline').find({ userId }, { projection: { time: 1, event: 1, category: 1, location: 1, day: 1 } }).toArray(),
    db.collection('timeline_days').findOne({ userId }),
    db.collection('vendors').find({ userId }, { projection: { name: 1, category: 1, contact: 1, phone: 1, email: 1 } }).toArray(),
    db.collection('guests').find({ userId }, { projection: { name: 1, status: 1, plusOne: 1 } }).toArray()
  ]);

  const wedding = {
    coupleNames: String(weddingDoc?.coupleNames || ''),
    weddingDate: String(weddingDoc?.weddingDate || ''),
    venue: String(weddingDoc?.venue || ''),
    ceremonyTime: String(weddingDoc?.ceremonyTime || ''),
    receptionTime: String(weddingDoc?.receptionTime || ''),
    dayNotes: String(weddingDoc?.dayNotes || '')
  };

  const savedDays = Array.isArray(dayDoc?.days) ? dayDoc.days : [];
  const dayNumber =
    savedDays.find((day: any) => day?.date && day.date === wedding.weddingDate)?.num ??
    savedDays[0]?.num ??
    1;

  const timeline = timelineDocs
    .filter((item) => (Number(item.day) || 1) === dayNumber)
    .map((item) => ({
      time: String(item.time || ''),
      event: String(item.event || ''),
      category: String(item.category || ''),
      location: String(item.location || '')
    }))
    .sort((a, b) => a.time.localeCompare(b.time));

  const vendors = vendorDocs.map((vendor) => ({
    name: String(vendor.name || ''),
    category: String(vendor.category || ''),
    contact: String(vendor.contact || ''),
    phone: String(vendor.phone || ''),
    email: String(vendor.email || '')
  }));

  const guests = guestDocs.map((guest) => ({
    name: String(guest.name || ''),
    status: String(guest.status || ''),
    plusOne: Boolean(guest.plusOne)
  }));
  const confirmed = guests.filter((guest) => guest.status === 'Confirmed');
  const seats = confirmed.reduce((total, guest) => total + (guest.plusOne ? 2 : 1), 0);

  return (
    <div style={{ background: '#fbf8f1', minHeight: '100vh', padding: '2.5rem 1rem 4rem' }}>
      <style>{`
        @page { margin: 14mm; }
        @media print {
          body { background: #ffffff !important; }
          .share-toolbar { display: none !important; }
          .share-shell { padding: 0 !important; background: #ffffff !important; }
          .share-sheet {
            border: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            max-width: 100% !important;
            padding: 0 !important;
          }
          .share-sheet tr { page-break-inside: avoid; }
        }
        @media (max-width: 640px) {
          .share-sheet { padding: 1.5rem 1.25rem !important; }
          .share-times { grid-template-columns: 1fr !important; }
          .share-vendors { grid-template-columns: 1fr !important; }
        }
      `}</style>

      <div className="share-shell" style={{ maxWidth: '880px', margin: '0 auto' }}>
        <div
          className="share-toolbar"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            marginBottom: '1.25rem',
            flexWrap: 'wrap'
          }}
        >
          <div>
            <p style={{ fontFamily: serif, fontSize: '1.1rem', letterSpacing: '0.18em', color: ink, margin: 0 }}>
              AURA
            </p>
            <p style={{ fontSize: '0.7rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: gold, margin: '0.15rem 0 0' }}>
              Luxury wedding planner
            </p>
          </div>
          <PrintButton />
        </div>

        <article
          className="share-sheet"
          style={{
            background: '#ffffff',
            border: `1px solid ${line}`,
            borderRadius: '16px',
            boxShadow: '0 18px 40px rgba(59, 43, 64, 0.06)',
            padding: '2.5rem 2.75rem'
          }}
        >
          <header style={{ textAlign: 'center', paddingBottom: '1.5rem', borderBottom: `1px solid ${line}` }}>
            <p style={{ fontSize: '0.68rem', letterSpacing: '0.18em', textTransform: 'uppercase', color: gold, fontWeight: 700, margin: 0 }}>
              Wedding day
            </p>
            <h1 style={{ fontFamily: serif, fontSize: '2rem', margin: '0.35rem 0 0.15rem', color: ink, fontWeight: 500 }}>
              {wedding.coupleNames || 'Our wedding'}
            </h1>
            <p style={{ fontSize: '0.95rem', color: soft, margin: 0 }}>{formatLongDate(wedding.weddingDate)}</p>
            {wedding.venue && (
              <p style={{ fontSize: '0.9rem', color: ink, marginTop: '0.15rem' }}>{wedding.venue}</p>
            )}
          </header>

          <section
            className="share-times"
            style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', margin: '1.5rem 0' }}
          >
            {[
              { label: 'Ceremony', value: formatClock(wedding.ceremonyTime, 'Not set') },
              { label: 'Reception', value: formatClock(wedding.receptionTime, 'Not set') },
              { label: 'Seats needed', value: `${seats} guests` }
            ].map((item) => (
              <div key={item.label} style={{ border: `1px solid ${line}`, borderRadius: '10px', padding: '0.85rem 1rem' }}>
                <p style={{ fontSize: '0.66rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: soft, fontWeight: 700, margin: 0 }}>
                  {item.label}
                </p>
                <p style={{ fontFamily: serif, fontSize: '1.05rem', marginTop: '0.2rem', color: ink }}>{item.value}</p>
              </div>
            ))}
          </section>

          <section style={{ marginBottom: '1.75rem' }}>
            <h2 style={{ fontFamily: serif, fontSize: '1.2rem', marginBottom: '0.75rem', color: ink, fontWeight: 500 }}>
              Run of the day
            </h2>
            {timeline.length === 0 ? (
              <p style={{ fontSize: '0.88rem', color: soft }}>The couple has not added timeline events yet.</p>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                <thead>
                  <tr style={{ textAlign: 'left', fontSize: '0.66rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: soft }}>
                    <th style={{ padding: '0.4rem 0.5rem 0.4rem 0', width: '90px', borderBottom: `1px solid ${line}` }}>Time</th>
                    <th style={{ padding: '0.4rem 0.5rem', borderBottom: `1px solid ${line}` }}>Event</th>
                    <th style={{ padding: '0.4rem 0.5rem', borderBottom: `1px solid ${line}` }}>Place</th>
                    <th style={{ padding: '0.4rem 0.5rem', borderBottom: `1px solid ${line}` }}>Group</th>
                  </tr>
                </thead>
                <tbody>
                  {timeline.map((item, index) => (
                    <tr key={`${item.time}-${index}`}>
                      <td style={{ padding: '0.5rem 0.5rem 0.5rem 0', borderBottom: `1px solid ${line}`, whiteSpace: 'nowrap', color: ink }}>
                        {formatClock(item.time) || '—'}
                      </td>
                      <td style={{ padding: '0.5rem', borderBottom: `1px solid ${line}`, color: ink }}>{item.event}</td>
                      <td style={{ padding: '0.5rem', borderBottom: `1px solid ${line}`, color: soft }}>{item.location || '—'}</td>
                      <td style={{ padding: '0.5rem', borderBottom: `1px solid ${line}`, color: soft }}>{item.category || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section style={{ marginBottom: '1.75rem' }}>
            <h2 style={{ fontFamily: serif, fontSize: '1.2rem', marginBottom: '0.75rem', color: ink, fontWeight: 500 }}>
              Vendor contacts
            </h2>
            {vendors.length === 0 ? (
              <p style={{ fontSize: '0.88rem', color: soft }}>No vendor contacts yet.</p>
            ) : (
              <div className="share-vendors" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                {vendors.map((vendor, index) => (
                  <div key={`${vendor.name}-${index}`} style={{ border: `1px solid ${line}`, borderRadius: '10px', padding: '0.8rem 0.95rem' }}>
                    <p style={{ fontWeight: 600, fontSize: '0.92rem', color: ink, margin: 0 }}>{vendor.name}</p>
                    <p style={{ fontSize: '0.7rem', color: soft, textTransform: 'uppercase', letterSpacing: '0.08em', margin: '0.2rem 0 0.35rem' }}>
                      {vendor.category || 'Vendor'}
                    </p>
                    {vendor.contact && <p style={{ fontSize: '0.85rem', color: ink, margin: '0.1rem 0' }}>{vendor.contact}</p>}
                    {vendor.phone && (
                      <p style={{ fontSize: '0.85rem', margin: '0.1rem 0' }}>
                        <a href={`tel:${vendor.phone}`} style={{ color: plum, textDecoration: 'none' }}>{vendor.phone}</a>
                      </p>
                    )}
                    {vendor.email && (
                      <p style={{ fontSize: '0.85rem', margin: '0.1rem 0' }}>
                        <a href={`mailto:${vendor.email}`} style={{ color: plum, textDecoration: 'none', wordBreak: 'break-all' }}>{vendor.email}</a>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section style={{ marginBottom: '1.75rem' }}>
            <h2 style={{ fontFamily: serif, fontSize: '1.2rem', marginBottom: '0.5rem', color: ink, fontWeight: 500 }}>
              Guests
            </h2>
            <p style={{ fontSize: '0.9rem', color: soft }}>
              {seats} seats needed. {confirmed.length} of {guests.length} guests confirmed.
            </p>
          </section>

          {wedding.dayNotes && (
            <section>
              <h2 style={{ fontFamily: serif, fontSize: '1.2rem', marginBottom: '0.5rem', color: ink, fontWeight: 500 }}>
                Notes for the day
              </h2>
              <p style={{ whiteSpace: 'pre-line', fontSize: '0.9rem', lineHeight: 1.6, color: ink }}>{wedding.dayNotes}</p>
            </section>
          )}

          <footer
            style={{
              marginTop: '2rem',
              paddingTop: '1rem',
              borderTop: `1px solid ${line}`,
              textAlign: 'center',
              fontSize: '0.7rem',
              color: '#9a94a4',
              letterSpacing: '0.08em',
              textTransform: 'uppercase'
            }}
          >
            AURA · Wedding planner
          </footer>
        </article>

        <p
          className="share-toolbar"
          style={{ textAlign: 'center', fontSize: '0.75rem', color: soft, marginTop: '1.25rem' }}
        >
          This page is read-only. Ask the couple to make a change.
        </p>
      </div>
    </div>
  );
}
