"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatClock, formatLongDate, parseDate } from '@/planner/lib/format';

interface Wedding {
  coupleNames: string;
  weddingDate: string;
  venue: string;
  ceremonyTime: string;
  receptionTime: string;
  dayNotes: string;
}

interface TimelineItem {
  _id?: string;
  time: string;
  event: string;
  category?: string;
  location?: string;
  day?: number;
}

interface TimelineDay {
  num: number;
  date: string;
  label: string;
}

interface Vendor {
  _id?: string;
  name: string;
  category?: string;
  contact?: string;
  phone?: string;
  email?: string;
}

interface Guest {
  _id?: string;
  name: string;
  status?: string;
  plusOne?: boolean;
}

const emptyWedding: Wedding = {
  coupleNames: '',
  weddingDate: '',
  venue: '',
  ceremonyTime: '',
  receptionTime: '',
  dayNotes: ''
};

export default function RunSheetPage() {
  const [wedding, setWedding] = useState<Wedding>(emptyWedding);
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [days, setDays] = useState<TimelineDay[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [shareError, setShareError] = useState('');
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const [weddingRes, timelineRes, daysRes, vendorsRes, guestsRes] = await Promise.all([
          fetch('/api/wedding'),
          fetch('/api/timelines'),
          fetch('/api/timelines/days'),
          fetch('/api/vendors'),
          fetch('/api/guests')
        ]);

        if (weddingRes.ok) {
          const data = await weddingRes.json();
          setWedding({ ...emptyWedding, ...data });
        }
        if (timelineRes.ok) {
          const data = await timelineRes.json();
          if (Array.isArray(data)) {
            setTimeline([...data].sort((a, b) => String(a.time).localeCompare(String(b.time))));
          }
        }
        if (daysRes.ok) {
          const data = await daysRes.json();
          if (Array.isArray(data.days)) setDays(data.days);
        }
        if (vendorsRes.ok) {
          const data = await vendorsRes.json();
          if (Array.isArray(data)) setVendors(data);
        }
        if (guestsRes.ok) {
          const data = await guestsRes.json();
          if (Array.isArray(data)) setGuests(data);
        }
      } catch (error) {
        console.error('Failed to load the run sheet:', error);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  // Show the timeline day that matches the wedding date. Fall back to Day 1.
  const dayNumber = days.find((day) => day.date && day.date === wedding.weddingDate)?.num ?? days[0]?.num ?? 1;
  const dayEvents = timeline.filter((item) => (item.day || 1) === dayNumber);

  const confirmed = guests.filter((guest) => guest.status === 'Confirmed');
  const seats = confirmed.reduce((total, guest) => total + (guest.plusOne ? 2 : 1), 0);
  const shareUrl = shareToken ? `${origin}/share/${shareToken}` : '';

  async function toggleShare() {
    const next = !shareOpen;
    setShareOpen(next);
    if (!next || shareToken || shareBusy) return;

    setShareBusy(true);
    setShareError('');
    try {
      // POST returns the existing link, or makes one.
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: 'run-sheet' })
      });
      if (!res.ok) throw new Error('Could not create the link');

      const data = await res.json();
      setShareToken(data?.token ?? null);
    } catch (error) {
      console.error('Failed to create the share link:', error);
      setShareError('Could not create the link. Please try again.');
    } finally {
      setShareBusy(false);
    }
  }

  async function copyShare() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    } catch (error) {
      console.error('Failed to copy the link:', error);
    }
  }

  async function revokeShare() {
    if (!window.confirm('Turn off this link? Anyone who has it will lose access.')) return;
    setShareBusy(true);
    try {
      const res = await fetch('/api/share?scope=run-sheet', { method: 'DELETE' });
      if (res.ok) setShareToken(null);
    } catch (error) {
      console.error('Failed to revoke the link:', error);
    } finally {
      setShareBusy(false);
    }
  }

  async function saveNotes() {
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch('/api/wedding', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(wedding)
      });
      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      }
    } catch (error) {
      console.error('Failed to save notes:', error);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="container">Loading the run sheet...</div>;
  }

  if (!parseDate(wedding.weddingDate)) {
    return (
      <div className="container" style={{ maxWidth: '760px' }}>
        <h1 className="title">Day-of Run Sheet</h1>
        <div className="card" style={{ padding: '2rem' }}>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.3rem', marginBottom: '0.5rem' }}>
            Set your wedding date first
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
            The run sheet uses your date, venue and ceremony times.
          </p>
          <Link href="/planner/settings/company" className="btn btn-primary">
            Open wedding details
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto' }}>
      <style>{`
        .print-only { display: none; }
        @page { margin: 16mm; }
        @media print {
          .no-print, .sidebar { display: none !important; }
          .app-layout { display: block !important; }
          .main-content { padding: 0 !important; max-width: 100% !important; }
          .print-only { display: block; }
          .run-sheet {
            border: none !important;
            box-shadow: none !important;
            padding: 0 !important;
            border-radius: 0 !important;
          }
          body { background: #ffffff !important; }
          .run-sheet table { page-break-inside: auto; }
          .run-sheet tr { page-break-inside: avoid; }
        }
      `}</style>

      <div
        className="no-print"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}
      >
        <div>
          <p className="eyebrow">Wedding day</p>
          <h1 className="title" style={{ marginBottom: '0.2rem' }}>Day-of Run Sheet</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            One page for you, your family and the vendors.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            🖨️ Print run sheet
          </button>
          <button type="button" className="btn btn-secondary" onClick={toggleShare}>
            Share link
          </button>
          <Link href="/planner/settings/company" className="btn btn-secondary">
            Wedding details
          </Link>
        </div>
      </div>

      {shareOpen && (
        <div className="card no-print" style={{ padding: '1rem 1.25rem', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <p style={{ fontWeight: 600, fontSize: '0.92rem' }}>Read-only link</p>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Anyone with this link can view this sheet. They cannot change it.
              </p>
            </div>
            {shareToken && (
              <button
                type="button"
                onClick={revokeShare}
                disabled={shareBusy}
                style={{ background: 'none', border: 'none', color: '#b3261e', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer', padding: 0 }}
              >
                Turn off link
              </button>
            )}
          </div>

          {shareBusy && !shareToken && (
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.85rem' }}>Creating the link...</p>
          )}

          {shareError && (
            <p style={{ fontSize: '0.82rem', color: '#b3261e', marginTop: '0.85rem' }}>{shareError}</p>
          )}

          {shareToken && (
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.85rem', flexWrap: 'wrap' }}>
              <input
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                aria-label="Share link"
                style={{
                  flex: '1 1 320px',
                  minWidth: 0,
                  padding: '0.55rem 0.65rem',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--neutral-gray)',
                  background: 'var(--bg-primary)',
                  fontSize: '0.85rem',
                  color: 'var(--text-primary)'
                }}
              />
              <button type="button" className="btn btn-primary" onClick={copyShare}>
                {shareCopied ? 'Copied' : 'Copy link'}
              </button>
              <a className="btn btn-secondary" href={`/share/${shareToken}`} target="_blank" rel="noreferrer">
                Open
              </a>
            </div>
          )}
        </div>
      )}

      <div className="card run-sheet" style={{ padding: '2.5rem 2.75rem', background: 'white' }}>
        <header style={{ textAlign: 'center', paddingBottom: '1.5rem', borderBottom: '1px solid var(--neutral-gray)' }}>
          <p style={{ fontSize: '0.68rem', letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--gold)', fontWeight: 700 }}>
            Wedding day
          </p>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '2rem', margin: '0.35rem 0 0.15rem' }}>
            {wedding.coupleNames || 'Our wedding'}
          </h2>
          <p style={{ fontSize: '0.95rem', color: 'var(--text-secondary)' }}>{formatLongDate(wedding.weddingDate)}</p>
          {wedding.venue && (
            <p style={{ fontSize: '0.9rem', color: 'var(--text-primary)', marginTop: '0.15rem' }}>{wedding.venue}</p>
          )}
        </header>

        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', margin: '1.5rem 0' }}>
          {[
            { label: 'Ceremony', value: formatClock(wedding.ceremonyTime, 'Not set') },
            { label: 'Reception', value: formatClock(wedding.receptionTime, 'Not set') },
            { label: 'Seats needed', value: `${seats} guests` }
          ].map((item) => (
            <div key={item.label} style={{ border: '1px solid var(--neutral-gray)', borderRadius: 'var(--radius-md)', padding: '0.85rem 1rem' }}>
              <p style={{ fontSize: '0.66rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-secondary)', fontWeight: 700 }}>
                {item.label}
              </p>
              <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.05rem', marginTop: '0.2rem' }}>{item.value}</p>
            </div>
          ))}
        </section>

        <section style={{ marginBottom: '1.75rem' }}>
          <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', marginBottom: '0.75rem' }}>Run of the day</h3>
          {dayEvents.length === 0 ? (
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              No timeline events yet. Add them on the <Link href="/planner/timelines">Timelines</Link> page.
            </p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ textAlign: 'left', fontSize: '0.66rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '0.4rem 0.5rem 0.4rem 0', width: '90px', borderBottom: '1px solid var(--neutral-gray)' }}>Time</th>
                  <th style={{ padding: '0.4rem 0.5rem', borderBottom: '1px solid var(--neutral-gray)' }}>Event</th>
                  <th style={{ padding: '0.4rem 0.5rem', borderBottom: '1px solid var(--neutral-gray)' }}>Place</th>
                  <th style={{ padding: '0.4rem 0.5rem', borderBottom: '1px solid var(--neutral-gray)' }}>Group</th>
                </tr>
              </thead>
              <tbody>
                {dayEvents.map((item, index) => (
                  <tr key={item._id || `${item.time}-${index}`}>
                    <td style={{ padding: '0.5rem 0.5rem 0.5rem 0', borderBottom: '1px solid var(--neutral-gray)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                      {formatClock(item.time) || '—'}
                    </td>
                    <td style={{ padding: '0.5rem', borderBottom: '1px solid var(--neutral-gray)' }}>{item.event}</td>
                    <td style={{ padding: '0.5rem', borderBottom: '1px solid var(--neutral-gray)', color: 'var(--text-secondary)' }}>{item.location || '—'}</td>
                    <td style={{ padding: '0.5rem', borderBottom: '1px solid var(--neutral-gray)', color: 'var(--text-secondary)' }}>{item.category || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section style={{ marginBottom: '1.75rem' }}>
          <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', marginBottom: '0.75rem' }}>Vendor contacts</h3>
          {vendors.length === 0 ? (
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              No vendors yet. Add them on the <Link href="/planner/vendors">Vendors</Link> page.
            </p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              {vendors.map((vendor) => (
                <div key={vendor._id || vendor.name} style={{ border: '1px solid var(--neutral-gray)', borderRadius: 'var(--radius-md)', padding: '0.8rem 0.95rem' }}>
                  <p style={{ fontWeight: 600, fontSize: '0.92rem' }}>{vendor.name}</p>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.35rem' }}>
                    {vendor.category || 'Vendor'}
                  </p>
                  {vendor.contact && <p style={{ fontSize: '0.85rem' }}>{vendor.contact}</p>}
                  {vendor.phone && (
                    <p style={{ fontSize: '0.85rem' }}>
                      <a href={`tel:${vendor.phone}`} style={{ color: 'var(--accent-primary)', textDecoration: 'none' }}>{vendor.phone}</a>
                    </p>
                  )}
                  {vendor.email && (
                    <p style={{ fontSize: '0.85rem' }}>
                      <a href={`mailto:${vendor.email}`} style={{ color: 'var(--accent-primary)', textDecoration: 'none', wordBreak: 'break-all' }}>{vendor.email}</a>
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ marginBottom: '1.75rem' }}>
          <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', marginBottom: '0.5rem' }}>Guests</h3>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            {seats} seats needed. {confirmed.length} of {guests.length} guests confirmed.
          </p>
        </section>

        <section>
          <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', marginBottom: '0.5rem' }}>Notes for the day</h3>
          <textarea
            className="no-print"
            value={wedding.dayNotes}
            onChange={(e) => setWedding({ ...wedding, dayNotes: e.target.value })}
            placeholder="Ring box with the best man. Photographer arrives at the gate. Emergency kit in the bridal suite."
            rows={5}
            maxLength={2000}
            style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--neutral-gray)', background: 'var(--bg-primary)', fontSize: '0.9rem', lineHeight: 1.5, resize: 'vertical' }}
          />
          {wedding.dayNotes && (
            <p className="print-only" style={{ whiteSpace: 'pre-line', fontSize: '0.9rem', lineHeight: 1.6 }}>
              {wedding.dayNotes}
            </p>
          )}
          <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.6rem' }}>
            <button type="button" className="btn btn-secondary" onClick={saveNotes} disabled={saving}>
              {saving ? 'Saving...' : 'Save notes'}
            </button>
            {saved && <span style={{ fontSize: '0.85rem', color: 'var(--success)' }}>Saved.</span>}
          </div>
        </section>

        <footer style={{ marginTop: '2rem', paddingTop: '1rem', borderTop: '1px solid var(--neutral-gray)', textAlign: 'center', fontSize: '0.7rem', color: 'var(--text-muted)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
          AURA · Wedding planner
        </footer>
      </div>
    </div>
  );
}
