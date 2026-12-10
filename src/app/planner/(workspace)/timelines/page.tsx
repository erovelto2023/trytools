"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { formatClock, formatLongDate, parseDate } from '@/planner/lib/format';
import {
  CATEGORY_STYLES,
  TIMELINE_CATEGORIES,
  TIMELINE_DURATIONS,
  dayLabel,
  formatDuration,
  minutesOfDay,
  shiftTime
} from '@/planner/lib/timeline';
import type { TimelineDay, TimelineItem } from '@/planner/lib/timeline';

type Vendor = { _id?: string; name: string; category?: string };
type Wedding = {
  coupleNames: string;
  weddingDate: string;
  venue: string;
  ceremonyTime: string;
  receptionTime: string;
};

const EMPTY_WEDDING: Wedding = {
  coupleNames: '',
  weddingDate: '',
  venue: '',
  ceremonyTime: '',
  receptionTime: ''
};

const field: CSSProperties = {
  padding: '0.55rem 0.65rem',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--neutral-gray)',
  background: 'var(--bg-primary)',
  fontSize: '0.88rem',
  minWidth: 0,
  width: '100%'
};

const label: CSSProperties = {
  display: 'block',
  fontSize: '0.72rem',
  fontWeight: 700,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  color: 'var(--text-secondary)',
  marginBottom: '0.3rem'
};

function shortDate(value: string) {
  const date = parseDate(value);
  return date ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
}

function emptyDraft(day: number): TimelineItem {
  return {
    day,
    time: '',
    event: '',
    duration: 0,
    category: 'General',
    location: '',
    vendor: '',
    assignedTo: '',
    notes: ''
  };
}

export default function TimelinesPage() {
  const [items, setItems] = useState<TimelineItem[]>([]);
  const [days, setDays] = useState<TimelineDay[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [wedding, setWedding] = useState<Wedding>(EMPTY_WEDDING);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentDay, setCurrentDay] = useState(1);
  const [vendorFilter, setVendorFilter] = useState('All');

  const [quick, setQuick] = useState({ time: '', event: '', category: 'General' });
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<TimelineItem | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [dayEditOpen, setDayEditOpen] = useState(false);
  const [dayDraft, setDayDraft] = useState({ label: '', date: '' });
  const [templateBusy, setTemplateBusy] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [itemsRes, daysRes, vendorsRes, weddingRes] = await Promise.all([
          fetch('/api/timelines'),
          fetch('/api/timelines/days'),
          fetch('/api/vendors'),
          fetch('/api/wedding')
        ]);

        const nextWedding: Wedding = weddingRes.ok
          ? { ...EMPTY_WEDDING, ...(await weddingRes.json()) }
          : EMPTY_WEDDING;
        setWedding(nextWedding);

        if (itemsRes.ok) {
          const data = await itemsRes.json();
          if (Array.isArray(data)) setItems(data);
        }
        if (vendorsRes.ok) {
          const data = await vendorsRes.json();
          if (Array.isArray(data)) setVendors(data);
        }

        let nextDays: TimelineDay[] = [{ num: 1, date: '', label: 'Wedding day' }];
        if (daysRes.ok) {
          const data = await daysRes.json();
          if (Array.isArray(data.days) && data.days.length) nextDays = data.days;
        }
        setDays(nextDays);
        const datedDay = nextDays.find((day) => nextWedding.weddingDate && day.date === nextWedding.weddingDate);
        setCurrentDay((datedDay ?? nextDays[0]).num);
      } catch (err) {
        console.error('Failed to load the timeline:', err);
        setError('Could not load the timeline. Reload the page to try again.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  useEffect(() => {
    if (!draft) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setDraft(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [draft]);

  const currentDayConfig = days.find((day) => day.num === currentDay);
  const dayItems = items
    .filter((item) => item.day === currentDay)
    .sort((a, b) => a.time.localeCompare(b.time));
  const visibleItems = dayItems.filter((item) => {
    if (vendorFilter === 'All') return true;
    if (vendorFilter === '__none') return !item.vendor;
    return item.vendor === vendorFilter;
  });

  const conflicts: string[] = [];
  dayItems.forEach((first, index) => {
    if (!first.duration) return;
    const end = minutesOfDay(first.time) + first.duration;
    dayItems.slice(index + 1).forEach((second) => {
      if (minutesOfDay(second.time) < end) {
        conflicts.push(`${formatClock(first.time)} ${first.event} overlaps ${first.event === second.event ? 'itself' : `${formatClock(second.time)} ${second.event}`}`);
      }
    });
  });

  const plannedMinutes = dayItems.reduce((total, item) => total + (item.duration || 0), 0);
  const lastEnd = dayItems.reduce((latest, item) => {
    const end = minutesOfDay(item.time) + (item.duration || 0);
    return Math.max(latest, end);
  }, 0);
  const missingVendor = dayItems.filter((item) => !item.vendor).length;
  const missingPlace = dayItems.filter((item) => !item.location).length;

  async function addItem() {
    const time = quick.time.trim();
    const event = quick.event.trim();
    if (!time || !event || adding) return;

    setAdding(true);
    setError('');
    try {
      const res = await fetch('/api/timelines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...quick, time, event, day: currentDay })
      });
      if (!res.ok) throw new Error('Could not add the event');
      const saved: TimelineItem = await res.json();
      setItems((current) => [...current, saved]);
      setQuick({ ...quick, event: '' });
    } catch (err) {
      console.error(err);
      setError('Could not add the event. Try again.');
    } finally {
      setAdding(false);
    }
  }

  async function saveDraft() {
    if (!draft || !draft._id || savingDraft) return;
    if (!draft.time || !draft.event.trim()) {
      setError('Add a time and an event name.');
      return;
    }

    setSavingDraft(true);
    setError('');
    try {
      const res = await fetch('/api/timelines', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft)
      });
      if (!res.ok) throw new Error('Could not save the event');
      const saved: TimelineItem = await res.json();
      setItems((current) => current.map((item) => (item._id === saved._id ? saved : item)));
      setDraft(null);
    } catch (err) {
      console.error(err);
      setError('Could not save the event. Try again.');
    } finally {
      setSavingDraft(false);
    }
  }

  async function removeItem(id?: string) {
    if (!id) return;
    if (!window.confirm('Delete this event?')) return;

    try {
      const res = await fetch(`/api/timelines?id=${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Could not delete the event');
      setItems((current) => current.filter((item) => item._id !== id));
      setDraft(null);
    } catch (err) {
      console.error(err);
      setError('Could not delete the event. Try again.');
    }
  }

  async function saveDays(next: TimelineDay[]) {
    const res = await fetch('/api/timelines/days', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ days: next })
    });
    if (!res.ok) throw new Error('Could not save the days');
    const data = await res.json();
    setDays(data.days);
    return data.days as TimelineDay[];
  }

  async function addDay() {
    const num = days.reduce((max, day) => Math.max(max, day.num), 0) + 1;
    try {
      const next = await saveDays([...days, { num, date: '', label: '' }]);
      setCurrentDay(num);
      setDayEditOpen(false);
      setDayDraft({ label: '', date: '' });
      if (!next.length) return;
    } catch (err) {
      console.error(err);
      setError('Could not add the day. Try again.');
    }
  }

  function openDaySettings() {
    setDayDraft({ label: currentDayConfig?.label || '', date: currentDayConfig?.date || '' });
    setDayEditOpen((open) => !open);
  }

  async function saveDaySettings() {
    if (!currentDayConfig) return;
    const next = days.map((day) =>
      day.num === currentDayConfig.num
        ? { ...day, label: dayDraft.label.trim().slice(0, 60), date: dayDraft.date }
        : day
    );
    try {
      await saveDays(next);
      setDayEditOpen(false);
    } catch (err) {
      console.error(err);
      setError('Could not save the day. Try again.');
    }
  }

  async function removeDay() {
    if (!currentDayConfig || days.length === 1) return;
    if (items.some((item) => item.day === currentDayConfig.num)) {
      setError('Move or delete the events on this day first.');
      return;
    }
    if (!window.confirm(`Delete ${dayLabel(currentDayConfig)}?`)) return;

    const remaining = days.filter((day) => day.num !== currentDayConfig.num);
    try {
      await saveDays(remaining);
      setCurrentDay(remaining[0].num);
      setDayEditOpen(false);
    } catch (err) {
      console.error(err);
      setError('Could not delete the day. Try again.');
    }
  }

  async function addStarterPlan() {
    if (!wedding.ceremonyTime || templateBusy) return;
    setTemplateBusy(true);
    setError('');

    const plan = [
      { offset: -120, event: 'Getting ready', category: 'Preparation', duration: 60, location: 'Bridal suite' },
      { offset: -90, event: 'Vendors arrive and set up', category: 'Logistics', duration: 60, location: wedding.venue },
      { offset: -45, event: 'Guests arrive', category: 'Logistics', duration: 30, location: '' },
      { offset: 0, event: 'Ceremony', category: 'Ceremony', duration: 30, location: '' },
      { offset: 30, event: 'Group photos', category: 'Photos', duration: 45, location: '' },
      { offset: 75, event: 'Cocktail hour', category: 'Reception', duration: 60, location: '' },
      { offset: 135, event: 'Dinner service', category: 'Reception', duration: 90, location: '' },
      { offset: 225, event: 'Toasts', category: 'Reception', duration: 20, location: '' },
      { offset: 245, event: 'First dance', category: 'Reception', duration: 10, location: '' },
      { offset: 255, event: 'Cake cutting', category: 'Reception', duration: 15, location: '' },
      { offset: 270, event: 'Dancing', category: 'Reception', duration: 120, location: '' },
      { offset: 390, event: 'Send-off', category: 'Reception', duration: 15, location: '' }
    ];

    try {
      const created = await Promise.all(
        plan.map(async (step) => {
          const res = await fetch('/api/timelines', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              day: currentDay,
              time: shiftTime(wedding.ceremonyTime, step.offset),
              event: step.event,
              category: step.category,
              duration: step.duration,
              location: step.location
            })
          });
          return res.ok ? ((await res.json()) as TimelineItem) : null;
        })
      );
      setItems((current) => [...current, ...created.filter((item): item is TimelineItem => Boolean(item))]);
    } catch (err) {
      console.error(err);
      setError('Could not add the starter plan. Try again.');
    } finally {
      setTemplateBusy(false);
    }
  }

  if (loading) {
    return <div className="container">Loading the timeline...</div>;
  }

  return (
    <div className="container" style={{ maxWidth: '1100px' }}>
      <style>{`
        .print-only { display: none; }
        .tl-row:hover { background: var(--bg-subtle); }
        .tl-row:last-child { border-bottom: none !important; }
        @media print {
          .no-print { display: none !important; }
          .print-only { display: block; }
          .tl-layout { display: block !important; }
          .tl-sheet { border: none !important; box-shadow: none !important; padding: 0 !important; }
          .tl-row { break-inside: avoid; }
          body { background: #ffffff !important; }
        }
      `}</style>

      <div className="page-head" style={{ marginBottom: '1.25rem' }}>
        <div>
          <p className="eyebrow">Phase 1 · Planning &amp; legal</p>
          <h1>Timelines</h1>
          <p className="page-head-subtitle">
            {wedding.coupleNames ? `${wedding.coupleNames} · ` : ''}
            Plan each day in order, from the first look to the last dance.
          </p>
        </div>
        <div className="no-print" style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            Print day
          </button>
          <Link href="/planner/run-sheet" className="btn btn-secondary">
            Run sheet
          </Link>
          <Link href="/planner/settings/company" className="btn btn-secondary">
            Wedding details
          </Link>
        </div>
      </div>

      <section className="card no-print" style={{ padding: '0.9rem 1rem', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {days.map((day) => {
              const active = day.num === currentDay;
              return (
                <button
                  key={day.num}
                  type="button"
                  onClick={() => {
                    setCurrentDay(day.num);
                    setVendorFilter('All');
                    setDayEditOpen(false);
                  }}
                  style={{
                    padding: '0.45rem 0.8rem',
                    borderRadius: '999px',
                    border: `1px solid ${active ? 'var(--accent-primary)' : 'var(--neutral-gray)'}`,
                    background: active ? 'var(--accent-primary)' : '#ffffff',
                    color: active ? '#ffffff' : 'var(--text-primary)',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  {dayLabel(day)}
                  {day.date && (
                    <span style={{ display: 'block', fontSize: '0.68rem', fontWeight: 500, opacity: 0.8 }}>
                      {shortDate(day.date)}
                    </span>
                  )}
                </button>
              );
            })}
            <button type="button" className="btn btn-secondary" onClick={addDay}>
              + Add day
            </button>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" onClick={openDaySettings}>
              Day settings
            </button>
            <select
              value={vendorFilter}
              onChange={(e) => setVendorFilter(e.target.value)}
              aria-label="Filter by vendor"
              style={{ ...field, width: 'auto', minWidth: '170px' }}
            >
              <option value="All">All vendors</option>
              <option value="__none">No vendor yet</option>
              {vendors.map((vendor) => (
                <option key={vendor._id || vendor.name} value={vendor.name}>{vendor.name}</option>
              ))}
            </select>
          </div>
        </div>

        {dayEditOpen && currentDayConfig && (
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: '0.9rem', paddingTop: '0.9rem', borderTop: '1px solid var(--neutral-gray)' }}>
            <div style={{ flex: '1 1 200px' }}>
              <label style={label} htmlFor="day-label">Name this day</label>
              <input
                id="day-label"
                value={dayDraft.label}
                onChange={(e) => setDayDraft({ ...dayDraft, label: e.target.value })}
                placeholder="Wedding day, Rehearsal dinner..."
                maxLength={60}
                style={field}
              />
            </div>
            <div style={{ flex: '0 1 190px' }}>
              <label style={label} htmlFor="day-date">Date</label>
              <input
                id="day-date"
                type="date"
                value={dayDraft.date}
                onChange={(e) => setDayDraft({ ...dayDraft, date: e.target.value })}
                style={field}
              />
            </div>
            <button type="button" className="btn btn-primary" onClick={saveDaySettings}>Save day</button>
            {days.length > 1 && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={removeDay}
                style={{ color: 'var(--danger)' }}
              >
                Delete day
              </button>
            )}
          </div>
        )}
      </section>

      <div className="stat-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
        {[
          { label: 'Events', value: String(dayItems.length), note: 'on this day' },
          { label: 'First event', value: dayItems.length ? formatClock(dayItems[0].time, '—') : '—', note: dayItems.length ? dayItems[0].event : 'nothing planned' },
          { label: 'Last event ends', value: lastEnd ? formatClock(`${String(Math.floor((lastEnd % 1440) / 60)).padStart(2, '0')}:${String(lastEnd % 60).padStart(2, '0')}`, '—') : '—', note: lastEnd ? 'end of the last event' : 'add a duration to see this' },
          { label: 'Planned time', value: plannedMinutes ? formatDuration(plannedMinutes) : '—', note: 'sum of event durations' }
        ].map((stat) => (
          <div key={stat.label} className="card" style={{ padding: '1rem' }}>
            <p style={label}>{stat.label}</p>
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem', margin: 0 }}>{stat.value}</p>
            <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>{stat.note}</p>
          </div>
        ))}
      </div>

      {error && (
        <div className="no-print" style={{ padding: '0.7rem 1rem', marginBottom: '1rem', borderRadius: 'var(--radius-md)', background: '#fdecec', color: '#8c1d24', fontSize: '0.85rem' }}>
          {error}
        </div>
      )}

      <div className="tl-layout" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2.1fr) minmax(260px, 1fr)', gap: '1.25rem', alignItems: 'start' }}>
        <section className="card tl-sheet" style={{ padding: '1.5rem' }}>
          <div className="print-only" style={{ marginBottom: '1.25rem', paddingBottom: '0.9rem', borderBottom: '1px solid var(--neutral-gray)' }}>
            <p style={{ fontSize: '0.68rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--gold)', fontWeight: 700 }}>
              Timeline
            </p>
            <h2 style={{ fontSize: '1.5rem', marginTop: '0.2rem' }}>{wedding.coupleNames || 'Our wedding'}</h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              {dayLabel(currentDayConfig || { num: currentDay, date: '', label: '' })}
              {currentDayConfig?.date ? ` · ${formatLongDate(currentDayConfig.date)}` : ''}
              {wedding.venue ? ` · ${wedding.venue}` : ''}
            </p>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <h2 style={{ fontSize: '1.3rem' }}>
                {dayLabel(currentDayConfig || { num: currentDay, date: '', label: '' })}
              </h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                {currentDayConfig?.date ? formatLongDate(currentDayConfig.date) : 'No date set for this day'}
                {vendorFilter !== 'All' ? ' · filtered by vendor' : ''}
              </p>
            </div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              {visibleItems.length} {visibleItems.length === 1 ? 'event' : 'events'}
            </span>
          </div>

          <div className="no-print" style={{ display: 'grid', gridTemplateColumns: '120px 1fr 150px auto', gap: '0.5rem', marginBottom: '1.25rem' }}>
            <input
              type="time"
              value={quick.time}
              onChange={(e) => setQuick({ ...quick, time: e.target.value })}
              aria-label="Event time"
              style={field}
            />
            <input
              type="text"
              value={quick.event}
              onChange={(e) => setQuick({ ...quick, event: e.target.value })}
              onKeyDown={(e) => { if (e.key === 'Enter') addItem(); }}
              placeholder="Ceremony, first look, dinner..."
              aria-label="Event name"
              style={field}
            />
            <select
              value={quick.category}
              onChange={(e) => setQuick({ ...quick, category: e.target.value })}
              aria-label="Category"
              style={field}
            >
              {TIMELINE_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
            </select>
            <button type="button" className="btn btn-primary" onClick={addItem} disabled={adding}>
              {adding ? 'Adding...' : 'Add event'}
            </button>
          </div>

          {dayItems.length === 0 ? (
            <div style={{ padding: '2rem 1.25rem', textAlign: 'center', border: '1px dashed var(--neutral-gray)', borderRadius: 'var(--radius-md)' }}>
              <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', marginBottom: '0.35rem' }}>
                Nothing on this day yet
              </p>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                Add the first event above, or start from a plan built around your ceremony time.
              </p>
              <button
                type="button"
                className="btn btn-secondary no-print"
                onClick={addStarterPlan}
                disabled={!wedding.ceremonyTime || templateBusy}
                title={wedding.ceremonyTime ? 'Add 12 common wedding-day events' : 'Set the ceremony time in Wedding details first'}
              >
                {templateBusy ? 'Adding plan...' : 'Use a starter plan'}
              </button>
              {!wedding.ceremonyTime && (
                <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.6rem' }}>
                  Set the ceremony time in <Link href="/planner/settings/company" style={{ color: 'var(--accent-primary)' }}>Wedding details</Link> to use the starter plan.
                </p>
              )}
            </div>
          ) : visibleItems.length === 0 ? (
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              No events match this vendor. Choose another vendor in the filter above.
            </p>
          ) : (
            <div>
              {visibleItems.map((item) => {
                const colors = CATEGORY_STYLES[item.category] || CATEGORY_STYLES.General;
                const ends = item.duration ? formatClock(shiftTime(item.time, item.duration)) : '';
                return (
                  <div
                    key={item._id}
                    className="tl-row"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '86px 1fr auto',
                      gap: '0.9rem',
                      padding: '0.9rem 0.25rem',
                      borderBottom: '1px solid var(--neutral-gray)',
                      alignItems: 'start',
                      cursor: 'pointer'
                    }}
                    onClick={() => setDraft({ ...item })}
                  >
                    <div style={{ fontVariantNumeric: 'tabular-nums' }}>
                      <div style={{ fontWeight: 700, color: 'var(--accent-primary)' }}>{formatClock(item.time, '—')}</div>
                      {ends && <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>to {ends}</div>}
                      {item.duration > 0 && <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{formatDuration(item.duration)}</div>}
                    </div>

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <span style={{ width: 9, height: 9, borderRadius: '50%', background: colors.text, display: 'inline-block' }} />
                        <span style={{ fontWeight: 600, fontSize: '1rem' }}>{item.event}</span>
                        <span style={{ background: colors.bg, color: colors.text, padding: '0.08rem 0.55rem', borderRadius: '999px', fontSize: '0.7rem', fontWeight: 600 }}>
                          {item.category}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap', fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
                        {item.location && <span>{item.location}</span>}
                        {item.vendor && <span>{item.vendor}</span>}
                        {item.assignedTo && <span>Lead: {item.assignedTo}</span>}
                        {!item.location && <span style={{ color: 'var(--warning)' }}>No place yet</span>}
                      </div>
                      {item.notes && (
                        <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', marginTop: '0.35rem' }}>{item.notes}</p>
                      )}
                    </div>

                    <div className="no-print" style={{ display: 'flex', gap: '0.35rem' }}>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setDraft({ ...item }); }}
                        style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); removeItem(item._id); }}
                        aria-label={`Delete ${item.event}`}
                        style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: '1.05rem', cursor: 'pointer' }}
                      >
                        ×
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <aside className="no-print" style={{ display: 'grid', gap: '1rem' }}>
          <section className="card" style={{ padding: '1.15rem' }}>
            <h2 style={{ fontSize: '1.05rem', marginBottom: '0.75rem' }}>Day checks</h2>
            {conflicts.length === 0 && missingVendor === 0 && missingPlace === 0 && currentDayConfig?.date ? (
              <p style={{ fontSize: '0.85rem', color: 'var(--success)' }}>
                All checks pass. Times do not overlap, and every event has a place and a vendor.
              </p>
            ) : (
              <ul style={{ listStyle: 'none', display: 'grid', gap: '0.5rem', fontSize: '0.83rem' }}>
                {conflicts.map((conflict) => (
                  <li key={conflict} style={{ color: 'var(--danger)' }}>{conflict}</li>
                ))}
                {missingVendor > 0 && (
                  <li style={{ color: 'var(--text-secondary)' }}>
                    {missingVendor} {missingVendor === 1 ? 'event has' : 'events have'} no vendor yet.
                  </li>
                )}
                {missingPlace > 0 && (
                  <li style={{ color: 'var(--text-secondary)' }}>
                    {missingPlace} {missingPlace === 1 ? 'event has' : 'events have'} no place yet.
                  </li>
                )}
                {!currentDayConfig?.date && (
                  <li style={{ color: 'var(--warning)' }}>This day has no date. Add one in Day settings.</li>
                )}
              </ul>
            )}
          </section>

          <section className="card" style={{ padding: '1.15rem' }}>
            <h2 style={{ fontSize: '1.05rem', marginBottom: '0.4rem' }}>Vendor view</h2>
            <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
              Print only one vendor&apos;s events, or hand the team the full run sheet.
            </p>
            <select
              value={vendorFilter}
              onChange={(e) => setVendorFilter(e.target.value)}
              aria-label="Vendor view"
              style={{ ...field, marginBottom: '0.6rem' }}
            >
              <option value="All">All vendors</option>
              <option value="__none">No vendor yet</option>
              {vendors.map((vendor) => (
                <option key={vendor._id || vendor.name} value={vendor.name}>{vendor.name}</option>
              ))}
            </select>
            <button type="button" className="btn btn-secondary" onClick={() => window.print()} style={{ width: '100%' }}>
              Print this view
            </button>
          </section>

          {dayItems.length === 0 && (
            <section className="card" style={{ padding: '1.15rem' }}>
              <h2 style={{ fontSize: '1.05rem', marginBottom: '0.4rem' }}>Quick start</h2>
              <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
                Add 12 common events from getting ready to the send-off. Times follow your ceremony time.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={addStarterPlan}
                disabled={!wedding.ceremonyTime || templateBusy}
                style={{ width: '100%' }}
              >
                {templateBusy ? 'Adding plan...' : 'Use a starter plan'}
              </button>
              {!wedding.ceremonyTime && (
                <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.6rem' }}>
                  Set the ceremony time first, in <Link href="/planner/settings/company" style={{ color: 'var(--accent-primary)' }}>Wedding details</Link>.
                </p>
              )}
            </section>
          )}

          <section className="card" style={{ padding: '1.15rem' }}>
            <h2 style={{ fontSize: '1.05rem', marginBottom: '0.4rem' }}>Share the day</h2>
            <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
              The run sheet shows this day with vendor contacts and guest counts.
            </p>
            <Link href="/planner/run-sheet" className="btn btn-secondary" style={{ width: '100%' }}>
              Open run sheet
            </Link>
          </section>
        </aside>
      </div>

      {draft && (
        <div
          onClick={() => setDraft(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(32, 22, 54, 0.45)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '1rem' }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit event"
            onClick={(e) => e.stopPropagation()}
            style={{ background: '#ffffff', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: '620px', maxHeight: '90vh', overflowY: 'auto', padding: '1.75rem' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h2 style={{ fontSize: '1.35rem' }}>{draft._id ? 'Edit event' : 'New event'}</h2>
              <button
                type="button"
                onClick={() => setDraft(null)}
                aria-label="Close"
                style={{ background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer', color: 'var(--text-secondary)' }}
              >
                ×
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={label} htmlFor="event-name">Event name</label>
                <input
                  id="event-name"
                  value={draft.event}
                  onChange={(e) => setDraft({ ...draft, event: e.target.value })}
                  style={field}
                />
              </div>

              <div>
                <label style={label} htmlFor="event-day">Day</label>
                <select
                  id="event-day"
                  value={draft.day}
                  onChange={(e) => setDraft({ ...draft, day: Number(e.target.value) })}
                  style={field}
                >
                  {days.map((day) => (
                    <option key={day.num} value={day.num}>{dayLabel(day)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={label} htmlFor="event-time">Start time</label>
                <input
                  id="event-time"
                  type="time"
                  value={draft.time}
                  onChange={(e) => setDraft({ ...draft, time: e.target.value })}
                  style={field}
                />
              </div>

              <div>
                <label style={label} htmlFor="event-duration">Duration</label>
                <select
                  id="event-duration"
                  value={draft.duration}
                  onChange={(e) => setDraft({ ...draft, duration: Number(e.target.value) })}
                  style={field}
                >
                  {TIMELINE_DURATIONS.map((minutes) => (
                    <option key={minutes} value={minutes}>
                      {minutes ? formatDuration(minutes) : 'No duration'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={label} htmlFor="event-category">Category</label>
                <select
                  id="event-category"
                  value={draft.category}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                  style={field}
                >
                  {TIMELINE_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
                </select>
              </div>

              <div>
                <label style={label} htmlFor="event-place">Place</label>
                <input
                  id="event-place"
                  value={draft.location}
                  onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                  placeholder="Garden, ballroom..."
                  style={field}
                />
              </div>

              <div>
                <label style={label} htmlFor="event-vendor">Vendor</label>
                <select
                  id="event-vendor"
                  value={draft.vendor}
                  onChange={(e) => setDraft({ ...draft, vendor: e.target.value })}
                  style={field}
                >
                  <option value="">No vendor</option>
                  {vendors.map((vendor) => (
                    <option key={vendor._id || vendor.name} value={vendor.name}>{vendor.name}</option>
                  ))}
                </select>
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={label} htmlFor="event-lead">Who leads it</label>
                <input
                  id="event-lead"
                  value={draft.assignedTo}
                  onChange={(e) => setDraft({ ...draft, assignedTo: e.target.value })}
                  placeholder="Planner, best man, venue manager..."
                  style={field}
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={label} htmlFor="event-notes">Notes</label>
                <textarea
                  id="event-notes"
                  value={draft.notes}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                  placeholder="Cue music, rings with the best man, sunset photos at 7 pm."
                  rows={3}
                  maxLength={2000}
                  style={{ ...field, resize: 'vertical', lineHeight: 1.5 }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginTop: '1.5rem' }}>
              <div>
                {draft._id && (
                  <button
                    type="button"
                    onClick={() => removeItem(draft._id)}
                    style={{ background: 'none', border: 'none', color: 'var(--danger)', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', padding: 0 }}
                  >
                    Delete event
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setDraft(null)}>Cancel</button>
                <button type="button" className="btn btn-primary" onClick={saveDraft} disabled={savingDraft}>
                  {savingDraft ? 'Saving...' : 'Save event'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
