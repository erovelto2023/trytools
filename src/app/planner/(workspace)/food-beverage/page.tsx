"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { formatLongDate } from '@/planner/lib/format';

type MenuItem = { id: string; category: string; name: string; notes: string };
type BarItem = { id: string; type: string; name: string; description: string };
type Service = {
  caterer: string;
  contact: string;
  pricePerHead: number;
  barStyle: string;
  notes: string;
};
type Guest = {
  _id?: string;
  name: string;
  status?: string;
  meal?: string;
  dietary?: string;
  plusOne?: boolean;
  plusOneAttending?: boolean;
};

const MENU_CATEGORIES = ['Appetizers', 'Salad', 'Main Course', 'Sides', 'Late Night Snack', 'Dessert'];
const BAR_TYPES = ['Signature Cocktail', 'Beer', 'Wine', 'Liquor', 'Non-Alcoholic'];
const BAR_STYLES = ['Open bar', 'Beer & wine', 'Cash bar', 'Dry'];
const MEALS = ['Beef', 'Chicken', 'Fish', 'Vegetarian', 'Vegan', 'Kids'];

const EMPTY_SERVICE: Service = {
  caterer: '',
  contact: '',
  pricePerHead: 0,
  barStyle: '',
  notes: ''
};

const field: CSSProperties = {
  padding: '0.55rem 0.65rem',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--neutral-gray)',
  background: 'var(--bg-primary)',
  fontSize: '0.88rem',
  minWidth: 0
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

function nextId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export default function FoodBeveragePage() {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [bar, setBar] = useState<BarItem[]>([]);
  const [service, setService] = useState<Service>(EMPTY_SERVICE);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [wedding, setWedding] = useState({ coupleNames: '', weddingDate: '', venue: '' });
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<'' | 'saving' | 'saved' | 'error'>('');
  const [copied, setCopied] = useState(false);

  const [newMenu, setNewMenu] = useState({ category: MENU_CATEGORIES[0], name: '', notes: '' });
  const [newBar, setNewBar] = useState({ type: BAR_TYPES[0], name: '', description: '' });
  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [menuDraft, setMenuDraft] = useState({ name: '', notes: '' });
  const [editingBarId, setEditingBarId] = useState<string | null>(null);
  const [barDraft, setBarDraft] = useState({ name: '', description: '' });

  useEffect(() => {
    async function load() {
      try {
        const [planRes, guestsRes, weddingRes] = await Promise.all([
          fetch('/api/food-beverage'),
          fetch('/api/guests'),
          fetch('/api/wedding')
        ]);

        if (planRes.ok) {
          const data = await planRes.json();
          setMenu(Array.isArray(data.menu) ? data.menu : []);
          setBar(Array.isArray(data.bar) ? data.bar : []);
          setService({ ...EMPTY_SERVICE, ...(data.service || {}) });
        }
        if (guestsRes.ok) {
          const data = await guestsRes.json();
          if (Array.isArray(data)) setGuests(data);
        }
        if (weddingRes.ok) {
          const data = await weddingRes.json();
          setWedding({
            coupleNames: data.coupleNames || '',
            weddingDate: data.weddingDate || '',
            venue: data.venue || ''
          });
        }
      } catch (error) {
        console.error('Failed to load the food and beverage plan:', error);
        setStatus('error');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function persist(next: { menu: MenuItem[]; bar: BarItem[]; service: Service }) {
    setStatus('saving');
    try {
      const res = await fetch('/api/food-beverage', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next)
      });
      if (!res.ok) throw new Error('Save failed');
      setStatus('saved');
    } catch (error) {
      console.error('Failed to save the food and beverage plan:', error);
      setStatus('error');
    }
  }

  const confirmed = guests.filter((guest) => guest.status === 'Confirmed');
  const plusOnes = confirmed.filter((guest) => guest.plusOneAttending).length;
  const seats = confirmed.length + plusOnes;
  const unchosen = confirmed.filter((guest) => !guest.meal).length;
  const diets = confirmed
    .map((guest) => (guest.dietary || '').trim())
    .filter((diet) => diet && diet.toLowerCase() !== 'none');
  const pricePerHead = Number(service.pricePerHead) || 0;
  const estimate = seats * pricePerHead;
  const mealRows = [
    ...MEALS.map((meal) => ({ meal, count: confirmed.filter((guest) => guest.meal === meal).length })),
    ...(unchosen ? [{ meal: 'Not chosen', count: unchosen }] : []),
    ...(plusOnes ? [{ meal: 'Plus one (no meal)', count: plusOnes }] : [])
  ];

  function addMenuItem() {
    const name = newMenu.name.trim();
    if (!name) return;
    const item: MenuItem = { id: nextId(), category: newMenu.category, name, notes: newMenu.notes.trim() };
    const next = [...menu, item];
    setMenu(next);
    setNewMenu({ ...newMenu, name: '', notes: '' });
    persist({ menu: next, bar, service });
  }

  function startMenuEdit(item: MenuItem) {
    setEditingMenuId(item.id);
    setMenuDraft({ name: item.name, notes: item.notes });
  }

  function saveMenuEdit() {
    const name = menuDraft.name.trim();
    if (!editingMenuId || !name) return;
    const next = menu.map((item) =>
      item.id === editingMenuId ? { ...item, name, notes: menuDraft.notes.trim() } : item
    );
    setMenu(next);
    setEditingMenuId(null);
    persist({ menu: next, bar, service });
  }

  function removeMenuItem(id: string) {
    const next = menu.filter((item) => item.id !== id);
    setMenu(next);
    persist({ menu: next, bar, service });
  }

  function addBarItem() {
    const name = newBar.name.trim();
    if (!name) return;
    const item: BarItem = { id: nextId(), type: newBar.type, name, description: newBar.description.trim() };
    const next = [...bar, item];
    setBar(next);
    setNewBar({ ...newBar, name: '', description: '' });
    persist({ menu, bar: next, service });
  }

  function startBarEdit(item: BarItem) {
    setEditingBarId(item.id);
    setBarDraft({ name: item.name, description: item.description });
  }

  function saveBarEdit() {
    const name = barDraft.name.trim();
    if (!editingBarId || !name) return;
    const next = bar.map((item) =>
      item.id === editingBarId ? { ...item, name, description: barDraft.description.trim() } : item
    );
    setBar(next);
    setEditingBarId(null);
    persist({ menu, bar: next, service });
  }

  function removeBarItem(id: string) {
    const next = bar.filter((item) => item.id !== id);
    setBar(next);
    persist({ menu, bar: next, service });
  }

  async function copySummary() {
    const lines = [
      wedding.coupleNames ? `${wedding.coupleNames} — catering summary` : 'Catering summary',
      wedding.weddingDate ? formatLongDate(wedding.weddingDate) : '',
      wedding.venue,
      '',
      `Seats: ${seats} (${confirmed.length} guests, ${plusOnes} plus-ones)`,
      ...MEALS.map((meal) => `${meal}: ${confirmed.filter((guest) => guest.meal === meal).length}`),
      unchosen ? `No meal chosen: ${unchosen}` : '',
      '',
      `Dietary needs: ${diets.length ? diets.join('; ') : 'none reported'}`,
      '',
      ...MENU_CATEGORIES.flatMap((category) => {
        const items = menu.filter((item) => item.category === category);
        return items.length ? [category, ...items.map((item) => `  - ${item.name}${item.notes ? ` (${item.notes})` : ''}`), ''] : [];
      }),
      ...BAR_TYPES.flatMap((type) => {
        const items = bar.filter((item) => item.type === type);
        return items.length ? [type, ...items.map((item) => `  - ${item.name}${item.description ? ` (${item.description})` : ''}`), ''] : [];
      })
    ].filter((line) => line !== null);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (error) {
      console.error('Failed to copy the summary:', error);
    }
  }

  if (loading) {
    return <div className="container">Loading the food and beverage plan...</div>;
  }

  return (
    <div className="container" style={{ maxWidth: '1200px' }}>
      <style>{`
        @media print {
          .no-print, .sidebar { display: none !important; }
          .app-layout { display: block !important; }
          .main-content { padding: 0 !important; max-width: 100% !important; }
          body { background: #ffffff !important; }
          .fb-card { box-shadow: none !important; border: 1px solid #dddddd !important; break-inside: avoid; }
        }
      `}</style>

      <div className="page-head">
        <div>
          <p className="eyebrow">Phase 3 · Events & catering</p>
          <h1>Food &amp; Beverage</h1>
          <p className="page-head-subtitle">
            {wedding.coupleNames || 'Your wedding'} · menu, bar and meal counts in one place.
          </p>
        </div>
        <div className="no-print" style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            Print for caterer
          </button>
          <Link href="/planner/budget" className="btn btn-secondary">
            Budget
          </Link>
        </div>
      </div>

      <div className="fb-stats" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
        {[
          { label: 'Seats', value: String(seats), note: `${confirmed.length} guests` },
          { label: 'Meals chosen', value: String(confirmed.filter((guest) => guest.meal).length), note: `of ${seats} seats` },
          { label: 'Dietary needs', value: String(diets.length), note: diets.length ? 'see the list' : 'none reported' },
          { label: 'Catering estimate', value: pricePerHead ? `$${estimate.toLocaleString()}` : '—', note: pricePerHead ? `$${pricePerHead} per head` : 'set a price' }
        ].map((stat) => (
          <div key={stat.label} className="card fb-card" style={{ padding: '1rem' }}>
            <p style={label}>{stat.label}</p>
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem', margin: 0 }}>{stat.value}</p>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>{stat.note}</p>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem' }}>
        {/* Menu */}
        <section className="card fb-card" style={{ padding: '1.5rem' }}>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', marginBottom: '0.35rem' }}>Dinner menu</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
            One or two dishes per course. Notes go to the caterer.
          </p>

          <div className="no-print" style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: '0.5rem', marginBottom: '1.25rem' }}>
            <select
              value={newMenu.category}
              onChange={(e) => setNewMenu({ ...newMenu, category: e.target.value })}
              style={field}
              aria-label="Course"
            >
              {MENU_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
            </select>
            <input
              type="text"
              placeholder="Dish name"
              aria-label="Dish name"
              value={newMenu.name}
              onChange={(e) => setNewMenu({ ...newMenu, name: e.target.value })}
              onKeyDown={(e) => { if (e.key === 'Enter') addMenuItem(); }}
              style={field}
            />
            <input
              type="text"
              placeholder="Note (optional)"
              aria-label="Dish note"
              value={newMenu.notes}
              onChange={(e) => setNewMenu({ ...newMenu, notes: e.target.value })}
              onKeyDown={(e) => { if (e.key === 'Enter') addMenuItem(); }}
              style={{ ...field, gridColumn: '1 / -1' }}
            />
            <button type="button" className="btn btn-primary" onClick={addMenuItem} style={{ gridColumn: '1 / -1' }}>
              Add dish
            </button>
          </div>

          {menu.length === 0 ? (
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              No dishes yet. Add the first dish with the form above.
            </p>
          ) : (
            MENU_CATEGORIES.map((category) => {
              const items = menu.filter((item) => item.category === category);
              if (!items.length) return null;
              return (
                <div key={category} style={{ marginBottom: '1rem' }}>
                  <h3 style={{ fontSize: '0.72rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                    {category}
                  </h3>
                  {items.map((item) => (
                    <div key={item.id} style={{ padding: '0.6rem 0.75rem', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', marginBottom: '0.35rem' }}>
                      {editingMenuId === item.id ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                          <input value={menuDraft.name} onChange={(e) => setMenuDraft({ ...menuDraft, name: e.target.value })} style={field} />
                          <input value={menuDraft.notes} onChange={(e) => setMenuDraft({ ...menuDraft, notes: e.target.value })} placeholder="Note" style={field} />
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button type="button" className="btn btn-primary" onClick={saveMenuEdit}>Save</button>
                            <button type="button" className="btn btn-secondary" onClick={() => setEditingMenuId(null)}>Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                          <div>
                            <span style={{ fontWeight: 600 }}>{item.name}</span>
                            {item.notes && <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginLeft: '0.5rem' }}>{item.notes}</span>}
                          </div>
                          <div className="no-print" style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
                            <button type="button" onClick={() => startMenuEdit(item)} style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', fontSize: '0.8rem', cursor: 'pointer' }}>Edit</button>
                            <button type="button" onClick={() => removeMenuItem(item.id)} aria-label={`Remove ${item.name}`} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: '1.1rem', cursor: 'pointer' }}>×</button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              );
            })
          )}
        </section>

        {/* Meal counts */}
        <section className="card fb-card" style={{ padding: '1.5rem' }}>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', marginBottom: '0.35rem' }}>Meal counts</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
            From confirmed guests. Plus-ones count as one seat with no meal yet.
          </p>

          {confirmed.length === 0 ? (
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              No confirmed guests yet. <Link href="/planner/guests" style={{ color: 'var(--accent-primary)' }}>Add guests first</Link>.
            </p>
          ) : (
            <>
              {mealRows.map((row) => (
                <div key={row.meal} style={{ marginBottom: '0.7rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.2rem' }}>
                    <span>{row.meal}</span>
                    <span style={{ fontWeight: 700 }}>{row.count}</span>
                  </div>
                  <div style={{ height: '7px', background: 'var(--bg-secondary)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div style={{ width: `${seats ? Math.round((row.count / seats) * 100) : 0}%`, height: '100%', background: 'var(--accent-primary)' }} />
                  </div>
                </div>
              ))}

              <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--neutral-gray)' }}>
                <p style={label}>Dietary needs</p>
                {diets.length ? (
                  <ul style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', paddingLeft: '1.1rem', lineHeight: 1.6 }}>
                    {diets.map((diet, index) => <li key={`${diet}-${index}`}>{diet}</li>)}
                  </ul>
                ) : (
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>None reported.</p>
                )}
              </div>
            </>
          )}

          <button type="button" className="btn btn-secondary no-print" onClick={copySummary} style={{ marginTop: '1rem' }}>
            {copied ? 'Copied' : 'Copy summary for caterer'}
          </button>
        </section>

        {/* Bar */}
        <section className="card fb-card" style={{ padding: '1.5rem' }}>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', marginBottom: '0.35rem' }}>Bar &amp; drinks</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
            Signature drinks, wine, beer and soft drinks.
          </p>

          <div className="no-print" style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: '0.5rem', marginBottom: '1.25rem' }}>
            <select
              value={newBar.type}
              onChange={(e) => setNewBar({ ...newBar, type: e.target.value })}
              style={field}
              aria-label="Drink type"
            >
              {BAR_TYPES.map((type) => <option key={type}>{type}</option>)}
            </select>
            <input
              type="text"
              placeholder="Drink name"
              aria-label="Drink name"
              value={newBar.name}
              onChange={(e) => setNewBar({ ...newBar, name: e.target.value })}
              onKeyDown={(e) => { if (e.key === 'Enter') addBarItem(); }}
              style={field}
            />
            <input
              type="text"
              placeholder="Description (optional)"
              aria-label="Drink description"
              value={newBar.description}
              onChange={(e) => setNewBar({ ...newBar, description: e.target.value })}
              onKeyDown={(e) => { if (e.key === 'Enter') addBarItem(); }}
              style={{ ...field, gridColumn: '1 / -1' }}
            />
            <button type="button" className="btn btn-primary" onClick={addBarItem} style={{ gridColumn: '1 / -1' }}>
              Add drink
            </button>
          </div>

          {bar.length === 0 ? (
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              No drinks yet. Add the first drink with the form above.
            </p>
          ) : (
            BAR_TYPES.map((type) => {
              const items = bar.filter((item) => item.type === type);
              if (!items.length) return null;
              return (
                <div key={type} style={{ marginBottom: '1rem' }}>
                  <h3 style={{ fontSize: '0.72rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                    {type}
                  </h3>
                  {items.map((item) => (
                    <div key={item.id} style={{ padding: '0.6rem 0.75rem', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', marginBottom: '0.35rem' }}>
                      {editingBarId === item.id ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                          <input value={barDraft.name} onChange={(e) => setBarDraft({ ...barDraft, name: e.target.value })} style={field} />
                          <input value={barDraft.description} onChange={(e) => setBarDraft({ ...barDraft, description: e.target.value })} placeholder="Description" style={field} />
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button type="button" className="btn btn-primary" onClick={saveBarEdit}>Save</button>
                            <button type="button" className="btn btn-secondary" onClick={() => setEditingBarId(null)}>Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                          <div>
                            <span style={{ fontWeight: 600 }}>{item.name}</span>
                            {item.description && <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginLeft: '0.5rem' }}>{item.description}</span>}
                          </div>
                          <div className="no-print" style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
                            <button type="button" onClick={() => startBarEdit(item)} style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', fontSize: '0.8rem', cursor: 'pointer' }}>Edit</button>
                            <button type="button" onClick={() => removeBarItem(item.id)} aria-label={`Remove ${item.name}`} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: '1.1rem', cursor: 'pointer' }}>×</button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              );
            })
          )}
        </section>

        {/* Service */}
        <section className="card fb-card" style={{ padding: '1.5rem' }}>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', marginBottom: '0.35rem' }}>Service &amp; cost</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
            Who serves the food, and what it costs per guest.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              persist({ menu, bar, service });
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}
          >
            <div>
              <label style={label} htmlFor="caterer">Caterer</label>
              <input
                id="caterer"
                value={service.caterer}
                onChange={(e) => setService({ ...service, caterer: e.target.value })}
                placeholder="Catering company"
                style={{ ...field, width: '100%' }}
              />
            </div>

            <div>
              <label style={label} htmlFor="contact">Contact</label>
              <input
                id="contact"
                value={service.contact}
                onChange={(e) => setService({ ...service, contact: e.target.value })}
                placeholder="Name, phone or email"
                style={{ ...field, width: '100%' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <label style={label} htmlFor="price">Price per head</label>
                <input
                  id="price"
                  type="number"
                  min={0}
                  step={1}
                  value={service.pricePerHead || ''}
                  onChange={(e) => setService({ ...service, pricePerHead: Number(e.target.value) || 0 })}
                  placeholder="0"
                  style={{ ...field, width: '100%' }}
                />
              </div>
              <div>
                <label style={label} htmlFor="barStyle">Bar service</label>
                <select
                  id="barStyle"
                  value={service.barStyle}
                  onChange={(e) => setService({ ...service, barStyle: e.target.value })}
                  style={{ ...field, width: '100%' }}
                >
                  <option value="">Not set</option>
                  {BAR_STYLES.map((style) => <option key={style}>{style}</option>)}
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', padding: '0.7rem 0.85rem', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
              <span>Catering estimate</span>
              <strong>{pricePerHead ? `$${estimate.toLocaleString()}` : 'Set a price per head'}</strong>
            </div>

            <div>
              <label style={label} htmlFor="notes">Notes for the caterer</label>
              <textarea
                id="notes"
                value={service.notes}
                onChange={(e) => setService({ ...service, notes: e.target.value })}
                placeholder="Service time, buffet or plated, vendor meals, allergies to confirm."
                rows={4}
                maxLength={2000}
                style={{ ...field, width: '100%', resize: 'vertical', lineHeight: 1.5 }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <button type="submit" className="btn btn-primary" disabled={status === 'saving'}>
                {status === 'saving' ? 'Saving...' : 'Save service'}
              </button>
              {status === 'saved' && <span style={{ fontSize: '0.82rem', color: '#2e7d32' }}>Saved.</span>}
              {status === 'error' && <span style={{ fontSize: '0.82rem', color: '#b3261e' }}>Could not save. Try again.</span>}
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
