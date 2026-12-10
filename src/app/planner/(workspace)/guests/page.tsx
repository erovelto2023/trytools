"use client";

import { useState, useEffect } from 'react';

interface Guest {
  _id?: string;
  name: string;
  email: string;
  meal: string;
  dietary: string;
  status: 'Confirmed' | 'Pending' | 'Declined';
  plusOne: boolean;
  plusOneAttending?: boolean;
  invitationSent: boolean;
  gift: string;
  message?: string;
  rsvpToken?: string;
}

const EMPTY_GUEST: Guest = {
  name: '',
  email: '',
  meal: 'Beef',
  dietary: '',
  status: 'Pending',
  plusOne: false,
  plusOneAttending: false,
  invitationSent: false,
  gift: '',
  message: ''
};

const MEALS = ['Beef', 'Fish', 'Chicken', 'Vegetarian', 'Vegan'];
const STATUSES: Guest['status'][] = ['Confirmed', 'Pending', 'Declined'];

const statusStyles: Record<Guest['status'], { color: string; background: string }> = {
  Confirmed: { color: '#2e7d32', background: '#e7f4ea' },
  Pending: { color: '#9a5b00', background: '#fdf3e1' },
  Declined: { color: '#b3261e', background: '#fbeae8' }
};

const field = {
  width: '100%',
  padding: '0.5rem 0.65rem',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--neutral-gray)',
  background: 'white',
  fontSize: '0.88rem'
} as const;

const label = {
  fontSize: '0.75rem',
  fontWeight: 600,
  color: 'var(--text-secondary)',
  display: 'block',
  marginBottom: '0.25rem'
} as const;

function StatusPill({ status }: { status: Guest['status'] }) {
  const style = statusStyles[status] ?? statusStyles.Pending;
  return (
    <span style={{
      display: 'inline-block',
      padding: '0.15rem 0.55rem',
      borderRadius: '999px',
      fontSize: '0.75rem',
      fontWeight: 600,
      color: style.color,
      background: style.background
    }}>
      {status}
    </span>
  );
}

export default function GuestsPage() {
  const [guests, setGuests] = useState<Guest[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Guest | null>(null);
  const [draft, setDraft] = useState<Guest>(EMPTY_GUEST);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [wedding, setWedding] = useState({ coupleNames: '', weddingDate: '' });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [reminderCopied, setReminderCopied] = useState(false);
  const [qrGuest, setQrGuest] = useState<Guest | null>(null);
  const [qrImage, setQrImage] = useState('');

  useEffect(() => {
    async function fetchGuests() {
      try {
        const res = await fetch('/api/guests');
        if (res.ok) {
          setGuests(await res.json());
        }
      } catch (error) {
        console.error('Failed to fetch guests:', error);
      } finally {
        setLoading(false);
      }
    }
    fetchGuests();
    fetch('/api/wedding')
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (data) setWedding({ coupleNames: data.coupleNames || '', weddingDate: data.weddingDate || '' });
      })
      .catch(() => {});
  }, []);

  const rsvpUrl = (guest: Guest) =>
    guest.rsvpToken ? `${window.location.origin}/rsvp/${guest.rsvpToken}` : '';

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  };

  const copyLink = async (guest: Guest) => {
    const url = rsvpUrl(guest);
    if (!url) {
      alert('This guest has no RSVP link yet. Reload the page and try again.');
      return;
    }
    if (await copy(url)) {
      setCopiedId(guest._id ?? null);
      setTimeout(() => setCopiedId(null), 2000);
    } else {
      alert('Copy failed. Select the link in the QR window and copy it by hand.');
    }
  };

  const openQr = async (guest: Guest) => {
    const url = rsvpUrl(guest);
    if (!url) return alert('This guest has no RSVP link yet. Reload the page and try again.');
    try {
      const QRCode = (await import('qrcode')).default;
      const image = await QRCode.toDataURL(url, {
        width: 280,
        margin: 1,
        color: { dark: '#2f2637', light: '#ffffff' }
      });
      setQrImage(image);
      setQrGuest(guest);
    } catch {
      alert('Could not make the QR code.');
    }
  };

  const pushList = guests.filter(g => g.invitationSent && g.status === 'Pending');

  const reminderText = () => {
    const date = wedding.weddingDate
      ? new Date(`${wedding.weddingDate}T00:00:00`).toLocaleDateString(undefined, {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          year: 'numeric'
        })
      : '';
    const couple = wedding.coupleNames || 'us';
    return pushList
      .map(guest => {
        const url = rsvpUrl(guest);
        const when = date ? ` on ${date}` : '';
        return `Hi ${guest.name}, a small reminder about the wedding of ${couple}${when}. Please reply here: ${url || '[RSVP link]'}`;
      })
      .join('\n\n');
  };

  const copyReminders = async () => {
    if (await copy(reminderText())) {
      setReminderCopied(true);
      setTimeout(() => setReminderCopied(false), 2500);
    } else {
      alert('Copy failed. Your browser may block clipboard access.');
    }
  };

  const addGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim() || saving) return;
    setSaving(true);

    try {
      const res = await fetch('/api/guests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft)
      });

      if (res.ok) {
        const saved = await res.json();
        setGuests([...guests, saved]);
        setDraft(EMPTY_GUEST);
        setShowForm(false);
      } else {
        alert('Failed to add guest.');
      }
    } finally {
      setSaving(false);
    }
  };

  const saveEdit = async () => {
    if (!editing?._id || !editing.name.trim() || saving) return;
    setSaving(true);

    try {
      const res = await fetch('/api/guests', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editing)
      });

      if (res.ok) {
        const saved = await res.json();
        setGuests(guests.map(g => g._id === saved._id ? saved : g));
        setEditing(null);
      } else {
        alert('Failed to update guest.');
      }
    } finally {
      setSaving(false);
    }
  };

  const deleteGuest = async (id: string) => {
    if (!confirm('Delete this guest?')) return;

    const res = await fetch(`/api/guests?id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      setGuests(guests.filter(g => g._id !== id));
    } else {
      alert('Failed to delete guest.');
    }
  };

  const counts = {
    invited: guests.length,
    confirmed: guests.filter(g => g.status === 'Confirmed').length,
    pending: guests.filter(g => g.status === 'Pending').length,
    declined: guests.filter(g => g.status === 'Declined').length,
    seats: guests
      .filter(g => g.status === 'Confirmed')
      .reduce((sum, g) => sum + (g.plusOne ? 2 : 1), 0)
  };

  const summary = [
    { label: 'Invited', value: counts.invited, color: 'var(--text-primary)' },
    { label: 'Confirmed', value: counts.confirmed, color: '#2e7d32' },
    { label: 'Pending', value: counts.pending, color: '#9a5b00' },
    { label: 'Declined', value: counts.declined, color: '#b3261e' },
    { label: 'Seats needed', value: counts.seats, color: 'var(--accent-hover)' }
  ];

  if (loading) return <div className="container">Loading guests...</div>;

  return (
    <div className="container" style={{ maxWidth: '1200px' }}>
      <div className="page-head" style={{ alignItems: 'center' }}>
        <div>
          <p className="eyebrow">Phase 4 · Day-of logistics</p>
          <h1>Guests</h1>
          <p className="page-head-subtitle">Invitations, replies, meals and gifts in one list.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Close' : '+ Add guest'}
        </button>
      </div>

      <div className="guest-summary" style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
        gap: '1rem',
        margin: '1.5rem 0'
      }}>
        {summary.map(item => (
          <div key={item.label} className="card" style={{ padding: '1rem 1.15rem' }}>
            <div style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
              {item.label}
            </div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.7rem', lineHeight: 1.2, color: item.color }}>
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {pushList.length > 0 && (
        <div
          className="card"
          style={{
            padding: '1.25rem 1.5rem',
            marginBottom: '1.5rem',
            display: 'flex',
            gap: '1rem',
            alignItems: 'center',
            flexWrap: 'wrap',
            background: 'linear-gradient(135deg, #fffdf8 0%, #faf6ff 100%)'
          }}
        >
          <div style={{ flex: 1, minWidth: '240px' }}>
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', marginBottom: '0.2rem' }}>
              Reply chase list
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0 }}>
              {pushList.length} {pushList.length === 1 ? 'guest has' : 'guests have'} an invitation and no reply yet.
            </p>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.35rem' }}>
              {pushList.map(g => g.name).join(', ')}
            </p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={copyReminders}>
            {reminderCopied ? 'Copied' : 'Copy reminder message'}
          </button>
        </div>
      )}

      {showForm && (
        <form onSubmit={addGuest} className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', marginBottom: '1rem' }}>Add a guest</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem' }}>
            <div>
              <label style={label}>Name</label>
              <input style={field} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder="Full name" required autoFocus />
            </div>
            <div>
              <label style={label}>Email</label>
              <input style={field} type="email" value={draft.email} onChange={e => setDraft({ ...draft, email: e.target.value })} placeholder="name@email.com" />
            </div>
            <div>
              <label style={label}>RSVP</label>
              <select style={field} value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value as Guest['status'] })}>
                {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label style={label}>Meal</label>
              <select style={field} value={draft.meal} onChange={e => setDraft({ ...draft, meal: e.target.value })}>
                {MEALS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label style={label}>Dietary needs</label>
              <input style={field} value={draft.dietary} onChange={e => setDraft({ ...draft, dietary: e.target.value })} placeholder="e.g. Nut allergy" />
            </div>
            <div>
              <label style={label}>Gift</label>
              <input style={field} value={draft.gift} onChange={e => setDraft({ ...draft, gift: e.target.value })} placeholder="Optional" />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', marginTop: '1rem', alignItems: 'center' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.85rem' }}>
              <input type="checkbox" checked={draft.invitationSent} onChange={e => setDraft({ ...draft, invitationSent: e.target.checked })} />
              Invitation sent
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.85rem' }}>
              <input type="checkbox" checked={draft.plusOne} onChange={e => setDraft({ ...draft, plusOne: e.target.checked })} />
              Comes with a plus one
            </label>
            <button type="submit" className="btn btn-primary" style={{ marginLeft: 'auto' }} disabled={saving}>
              {saving ? 'Saving...' : 'Save guest'}
            </button>
          </div>
        </form>
      )}

      <div className="card" style={{ padding: '0.5rem 0 0' }}>
        {guests.length === 0 ? (
          <div style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
            <div
              aria-hidden="true"
              style={{
                width: '240px',
                maxWidth: '100%',
                aspectRatio: '16 / 9',
                margin: '0 auto 1.25rem',
                borderRadius: '14px',
                backgroundImage: "url('/aura/wedding-flatlay.jpg')",
                backgroundSize: 'cover',
                backgroundPosition: 'center'
              }}
            />
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.15rem', marginBottom: '0.35rem' }}>No guests yet</p>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: '1rem' }}>
              Add names as the replies come in. The seat count updates by itself.
            </p>
            <button className="btn btn-primary" onClick={() => setShowForm(true)}>+ Add the first guest</button>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: '1120px', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--neutral-gray)' }}>
                  {['Name', 'Email', 'Invitation', 'RSVP', 'Meal', 'Dietary', 'Gift', ''].map(h => (
                    <th key={h} style={{ padding: '0.85rem 1rem', fontSize: '0.68rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-secondary)', fontWeight: 700 }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {guests.map(guest => (
                  <tr key={guest._id} style={{ borderBottom: '1px solid var(--neutral-gray)' }}>
                    <td style={{ padding: '0.85rem 1rem', fontWeight: 600 }}>
                      {guest.name}
                      {guest.plusOne && (
                        <span style={{ marginLeft: '0.4rem', fontSize: '0.7rem', color: 'var(--accent-hover)', background: 'var(--accent-secondary)', padding: '0.1rem 0.4rem', borderRadius: '999px' }}>
                          +1
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)' }}>{guest.email || '—'}</td>
                    <td style={{ padding: '0.85rem 1rem', color: guest.invitationSent ? '#2e7d32' : 'var(--text-secondary)' }}>
                      {guest.invitationSent ? 'Sent' : 'Not sent'}
                    </td>
                    <td style={{ padding: '0.85rem 1rem' }}><StatusPill status={guest.status} /></td>
                    <td style={{ padding: '0.85rem 1rem' }}>{guest.meal || '—'}</td>
                    <td style={{ padding: '0.85rem 1rem', color: guest.dietary && guest.dietary !== 'None' ? '#b3261e' : 'var(--text-secondary)' }}>
                      {guest.dietary || 'None'}
                    </td>
                    <td style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)' }}>{guest.gift || '—'}</td>
                    <td style={{ padding: '0.85rem 1rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button className="btn btn-secondary" style={{ padding: '0.25rem 0.6rem', fontSize: '0.8rem', marginRight: '0.4rem' }} onClick={() => copyLink(guest)}>
                        {copiedId === guest._id ? 'Copied' : 'Link'}
                      </button>
                      <button className="btn btn-secondary" style={{ padding: '0.25rem 0.6rem', fontSize: '0.8rem', marginRight: '0.4rem' }} onClick={() => openQr(guest)}>
                        QR
                      </button>
                      <button className="btn btn-secondary" style={{ padding: '0.25rem 0.6rem', fontSize: '0.8rem', marginRight: '0.4rem' }} onClick={() => setEditing({ ...guest })}>
                        Edit
                      </button>
                      <button className="btn btn-secondary" style={{ padding: '0.25rem 0.6rem', fontSize: '0.8rem', color: '#b3261e' }} onClick={() => deleteGuest(guest._id!)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {qrGuest && qrImage && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(35, 24, 45, 0.45)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '1rem' }}
          onClick={() => { setQrGuest(null); setQrImage(''); }}
        >
          <div
            style={{ background: 'white', padding: '1.75rem', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: '380px', textAlign: 'center' }}
            onClick={e => e.stopPropagation()}
          >
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', marginBottom: '0.25rem' }}>RSVP QR code</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
              {qrGuest.name} can scan this to reply.
            </p>
            <img src={qrImage} alt={`RSVP QR code for ${qrGuest.name}`} style={{ width: '220px', height: '220px', margin: '0 auto 1rem', display: 'block' }} />
            <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', wordBreak: 'break-all', marginBottom: '1rem' }}>
              {rsvpUrl(qrGuest)}
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={() => copyLink(qrGuest)}>
                Copy link
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => { setQrGuest(null); setQrImage(''); }}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {editing && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(35, 24, 45, 0.45)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '1rem' }}>
          <div style={{ background: 'white', padding: '1.75rem', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: '560px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.25rem' }}>Edit guest</h2>
              <button style={{ background: 'none', border: 'none', fontSize: '1.25rem', cursor: 'pointer', color: 'var(--text-secondary)' }} onClick={() => setEditing(null)} aria-label="Close">✕</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={label}>Name</label>
                <input style={field} value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={label}>Email</label>
                <input style={field} type="email" value={editing.email} onChange={e => setEditing({ ...editing, email: e.target.value })} />
              </div>
              <div>
                <label style={label}>RSVP</label>
                <select style={field} value={editing.status} onChange={e => setEditing({ ...editing, status: e.target.value as Guest['status'] })}>
                  {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label style={label}>Meal</label>
                <select style={field} value={editing.meal} onChange={e => setEditing({ ...editing, meal: e.target.value })}>
                  {MEALS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label style={label}>Dietary needs</label>
                <input style={field} value={editing.dietary} onChange={e => setEditing({ ...editing, dietary: e.target.value })} placeholder="e.g. Nut allergy" />
              </div>
              <div>
                <label style={label}>Gift</label>
                <input style={field} value={editing.gift} onChange={e => setEditing({ ...editing, gift: e.target.value })} placeholder="Optional" />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.85rem' }}>
                <input type="checkbox" checked={editing.invitationSent} onChange={e => setEditing({ ...editing, invitationSent: e.target.checked })} />
                Invitation sent
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.85rem' }}>
                <input type="checkbox" checked={editing.plusOne} onChange={e => setEditing({ ...editing, plusOne: e.target.checked })} />
                Plus one
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
              <button className="btn btn-secondary" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={saveEdit} disabled={saving}>{saving ? 'Saving...' : 'Save changes'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
