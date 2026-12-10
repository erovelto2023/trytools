"use client";

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { formatClock, formatLongDate } from '@/planner/lib/format';

interface Wedding {
  coupleNames: string;
  weddingDate: string;
  venue: string;
  ceremonyTime: string;
  receptionTime: string;
}

interface RsvpData {
  name: string;
  status: 'Confirmed' | 'Pending' | 'Declined';
  meal: string;
  dietary: string;
  plusOne: boolean;
  plusOneAttending: boolean;
  message: string;
  wedding: Wedding;
}

const MEALS = ['Beef', 'Chicken', 'Fish', 'Vegetarian', 'Vegan', 'Kids'];

const serif = "Georgia, 'Times New Roman', serif";
const plum = '#5b21b6';
const gold = '#a27b4b';
const ink = '#2f2637';
const muted = '#6f6a7c';

const input = {
  width: '100%',
  padding: '0.65rem 0.75rem',
  borderRadius: '10px',
  border: '1px solid #e5dfd3',
  background: '#fdfbf7',
  fontSize: '0.95rem',
  color: ink
} as const;

const label = {
  display: 'block',
  fontSize: '0.72rem',
  fontWeight: 700,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  color: muted,
  marginBottom: '0.35rem'
} as const;

export default function RsvpPage() {
  const { token } = useParams<{ token: string }>();

  const [data, setData] = useState<RsvpData | null>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    status: '' as '' | 'Confirmed' | 'Declined',
    meal: '',
    dietary: '',
    plusOneAttending: false,
    message: ''
  });

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/public/rsvp/${token}`);
        if (res.status === 404) {
          setMissing(true);
          return;
        }
        if (!res.ok) throw new Error('Could not load this invitation');
        const data: RsvpData = await res.json();
        setData(data);
        setForm({
          status: data.status === 'Confirmed' ? 'Confirmed' : data.status === 'Declined' ? 'Declined' : '',
          meal: data.meal || '',
          dietary: data.dietary || '',
          plusOneAttending: data.plusOneAttending,
          message: data.message || ''
        });
        setSaved(data.status === 'Confirmed' || data.status === 'Declined');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not load this invitation');
      } finally {
        setLoading(false);
      }
    }
    if (token) load();
  }, [token]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.status || saving) return;
    setSaving(true);
    setError('');

    try {
      const res = await fetch(`/api/public/rsvp/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Could not save your answer');
      }
      setData(prev => prev ? { ...prev, status: form.status as RsvpData['status'], meal: form.meal, dietary: form.dietary, plusOneAttending: form.plusOneAttending, message: form.message } : prev);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your answer');
    } finally {
      setSaving(false);
    }
  }

  const date = formatLongDate(data?.wedding.weddingDate);

  return (
    <main
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(160deg, #fbf8f2 0%, #f4eef7 100%)',
        padding: '3rem 1rem',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        color: ink
      }}
    >
      <div style={{ width: '100%', maxWidth: '620px' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div style={{ fontFamily: serif, fontSize: '1.6rem', letterSpacing: '0.22em', color: ink }}>AURA</div>
          <div style={{ fontSize: '0.62rem', letterSpacing: '0.3em', textTransform: 'uppercase', color: gold, marginTop: '0.2rem' }}>
            Wedding Planner
          </div>
        </div>

        <div
          style={{
            background: '#ffffff',
            border: '1px solid #eee7db',
            borderRadius: '22px',
            boxShadow: '0 18px 50px rgba(58, 40, 78, 0.08)',
            padding: '2.25rem'
          }}
        >
          {loading && <p style={{ textAlign: 'center', color: muted }}>Loading your invitation…</p>}

          {missing && (
            <div style={{ textAlign: 'center', padding: '1rem 0' }}>
              <h1 style={{ fontFamily: serif, fontSize: '1.6rem', marginBottom: '0.5rem' }}>This link is not valid</h1>
              <p style={{ color: muted, fontSize: '0.92rem' }}>
                Please check the link in your invitation, or ask the couple for a new one.
              </p>
            </div>
          )}

          {!loading && !missing && data && (
            <>
              <p style={{ textAlign: 'center', fontSize: '0.7rem', letterSpacing: '0.24em', textTransform: 'uppercase', color: gold, marginBottom: '0.65rem' }}>
                You are invited
              </p>
              <h1 style={{ fontFamily: serif, fontSize: '2.1rem', textAlign: 'center', marginBottom: '0.35rem', lineHeight: 1.2 }}>
                {data.wedding.coupleNames || 'Our wedding'}
              </h1>
              {date && (
                <p style={{ textAlign: 'center', fontSize: '0.95rem', color: muted, marginBottom: '0.25rem' }}>
                  {date}
                  {data.wedding.venue ? ` · ${data.wedding.venue}` : ''}
                </p>
              )}
              {(data.wedding.ceremonyTime || data.wedding.receptionTime) && (
                <p style={{ textAlign: 'center', fontSize: '0.85rem', color: muted, marginBottom: '1.5rem' }}>
                  {data.wedding.ceremonyTime ? `Ceremony ${formatClock(data.wedding.ceremonyTime)}` : ''}
                  {data.wedding.ceremonyTime && data.wedding.receptionTime ? ' · ' : ''}
                  {data.wedding.receptionTime ? `Reception ${formatClock(data.wedding.receptionTime)}` : ''}
                </p>
              )}
              {!(data.wedding.ceremonyTime || data.wedding.receptionTime) && <div style={{ height: '1.5rem' }} />}

              {saved ? (
                <div style={{ textAlign: 'center' }}>
                  <div
                    style={{
                      display: 'inline-block',
                      padding: '0.35rem 0.9rem',
                      borderRadius: '999px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      color: form.status === 'Confirmed' ? '#2e7d32' : '#b3261e',
                      background: form.status === 'Confirmed' ? '#e7f4ea' : '#fbeae8',
                      marginBottom: '0.9rem'
                    }}
                  >
                    {form.status === 'Confirmed' ? 'Attending' : 'Not attending'}
                  </div>
                  <h2 style={{ fontFamily: serif, fontSize: '1.5rem', marginBottom: '0.5rem' }}>
                    {form.status === 'Confirmed' ? `See you there, ${data.name}` : `We will miss you, ${data.name}`}
                  </h2>
                  <p style={{ color: muted, fontSize: '0.92rem', marginBottom: '1.25rem' }}>
                    {form.status === 'Confirmed'
                      ? 'Your answer is saved. Come back to this link any time to change it.'
                      : 'Your answer is saved. Thank you for letting us know.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSaved(false)}
                    style={{ background: 'none', border: 'none', color: plum, textDecoration: 'underline', fontSize: '0.85rem', cursor: 'pointer' }}
                  >
                    Change my answer
                  </button>
                </div>
              ) : (
                <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <p style={{ fontSize: '0.95rem', marginBottom: '0.25rem' }}>
                    Dear {data.name}, will you join us?
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                    {[
                      { value: 'Confirmed' as const, text: 'Yes, I will be there' },
                      { value: 'Declined' as const, text: 'Sorry, I cannot come' }
                    ].map(option => {
                      const active = form.status === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setForm({ ...form, status: option.value })}
                          style={{
                            padding: '0.9rem 0.75rem',
                            borderRadius: '12px',
                            border: `1px solid ${active ? '#6f42c1' : '#e5dfd3'}`,
                            background: active ? '#f1eafb' : '#fdfbf7',
                            color: active ? '#4c1d95' : ink,
                            fontWeight: 600,
                            fontSize: '0.88rem',
                            cursor: 'pointer',
                            lineHeight: 1.3
                          }}
                        >
                          {option.text}
                        </button>
                      );
                    })}
                  </div>

                  {form.status === 'Confirmed' && (
                    <>
                      <div>
                        <label style={label} htmlFor="meal">Meal choice</label>
                        <select
                          id="meal"
                          style={input}
                          value={form.meal}
                          onChange={e => setForm({ ...form, meal: e.target.value })}
                        >
                          <option value="">No preference</option>
                          {MEALS.map(meal => <option key={meal} value={meal}>{meal}</option>)}
                        </select>
                      </div>

                      <div>
                        <label style={label} htmlFor="dietary">Allergies or dietary needs</label>
                        <input
                          id="dietary"
                          style={input}
                          value={form.dietary}
                          onChange={e => setForm({ ...form, dietary: e.target.value })}
                          placeholder="Optional"
                        />
                      </div>

                      {data.plusOne && (
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
                          <input
                            type="checkbox"
                            checked={form.plusOneAttending}
                            onChange={e => setForm({ ...form, plusOneAttending: e.target.checked })}
                          />
                          My plus one will come too
                        </label>
                      )}
                    </>
                  )}

                  <div>
                    <label style={label} htmlFor="message">A note for the couple</label>
                    <textarea
                      id="message"
                      style={{ ...input, minHeight: '84px', resize: 'vertical' }}
                      value={form.message}
                      onChange={e => setForm({ ...form, message: e.target.value })}
                      placeholder="Optional"
                      maxLength={500}
                    />
                  </div>

                  {error && <p style={{ color: '#b3261e', fontSize: '0.85rem' }}>{error}</p>}

                  <button
                    type="submit"
                    disabled={!form.status || saving}
                    style={{
                      marginTop: '0.25rem',
                      padding: '0.85rem',
                      borderRadius: '12px',
                      border: 'none',
                      background: form.status ? plum : '#d9d2e3',
                      color: 'white',
                      fontWeight: 700,
                      fontSize: '0.95rem',
                      cursor: form.status && !saving ? 'pointer' : 'not-allowed'
                    }}
                  >
                    {saving ? 'Sending…' : 'Send my answer'}
                  </button>
                  <p style={{ fontSize: '0.75rem', color: muted, textAlign: 'center' }}>
                    You can change your answer later with this same link.
                  </p>
                </form>
              )}
            </>
          )}

          {!loading && !missing && !data && error && (
            <p style={{ textAlign: 'center', color: '#b3261e' }}>{error}</p>
          )}
        </div>

        <p style={{ textAlign: 'center', fontSize: '0.72rem', color: muted, marginTop: '1.25rem' }}>
          Made with AURA · Your answer goes only to the couple.
        </p>
      </div>
    </main>
  );
}
