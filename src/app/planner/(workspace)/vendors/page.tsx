"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';

interface Vendor {
  _id?: string;
  name: string;
  category: string;
  status: string;
  quote: number;
  address: string;
  city: string;
  state: string;
  zip: string;
  contact: string;
  phone: string;
  email: string;
  website: string;
  notes: string;
}

interface Payment {
  _id?: string;
  label: string;
  vendor: string;
  vendorId?: string;
  amount: number;
  dueDate: string;
  paid: boolean;
}

const CATEGORIES = [
  'Venue', 'Catering', 'Photography', 'Videography', 'Florist', 'DJ/Music', 'Band',
  'Cake', 'Hair & Makeup', 'Attire', 'Stationery', 'Transportation', 'Officiant',
  'Rentals', 'Decor', 'Planner', 'Other'
];

const STATUSES = ['Booked', 'Contacted', 'Considering', 'Passed'];

const STATUS_STYLES: Record<string, { bg: string; text: string }> = {
  Booked: { bg: '#E9F5EC', text: '#2E7D32' },
  Contacted: { bg: '#F1EAFB', text: '#5C34A6' },
  Considering: { bg: '#FEF3C7', text: '#8A5A0B' },
  Passed: { bg: '#F1F0F4', text: '#6F6A7C' }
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

const money = (value: number) => {
  const rounded = Math.round(value);
  return `${rounded < 0 ? '-' : ''}$${Math.abs(rounded).toLocaleString()}`;
};

const emptyVendor = (): Vendor => ({
  name: '',
  category: 'Photography',
  status: 'Considering',
  quote: 0,
  address: '',
  city: '',
  state: '',
  zip: '',
  contact: '',
  phone: '',
  email: '',
  website: '',
  notes: ''
});

export default function VendorsPage() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [draft, setDraft] = useState<Vendor | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [vendorsRes, paymentsRes] = await Promise.all([
          fetch('/api/vendors'),
          fetch('/api/payments')
        ]);

        if (vendorsRes.ok) {
          const data = await vendorsRes.json();
          if (Array.isArray(data)) setVendors(data);
        }
        if (paymentsRes.ok) {
          const data = await paymentsRes.json();
          if (Array.isArray(data)) setPayments(data);
        }
      } catch (err) {
        console.error('Failed to load vendors:', err);
        setError('Could not load the vendor list. Reload the page to try again.');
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

  const booked = vendors.filter((vendor) => vendor.status === 'Booked');
  const deciding = vendors.filter((vendor) => vendor.status === 'Considering' || vendor.status === 'Contacted');
  const totalQuoted = vendors.reduce((total, vendor) => total + vendor.quote, 0);

  function vendorPayments(vendor: Vendor) {
    const key = vendor.name.trim().toLowerCase();
    return payments.filter((payment) =>
      payment.vendorId && vendor._id
        ? payment.vendorId === vendor._id
        : payment.vendor.trim().toLowerCase() === key
    );
  }

  const unpaidBills = vendors.reduce(
    (total, vendor) => total + vendorPayments(vendor).filter((payment) => !payment.paid).reduce((sum, payment) => sum + payment.amount, 0),
    0
  );
  const paidBills = vendors.reduce(
    (total, vendor) => total + vendorPayments(vendor).filter((payment) => payment.paid).reduce((sum, payment) => sum + payment.amount, 0),
    0
  );

  const categories = Array.from(new Set(vendors.map((vendor) => vendor.category))).sort();

  const visible = vendors
    .filter((vendor) => {
      const needle = query.trim().toLowerCase();
      const matchesQuery = !needle || [vendor.name, vendor.contact, vendor.email, vendor.category, vendor.city]
        .some((value) => value.toLowerCase().includes(needle));
      const matchesCategory = categoryFilter === 'All' || vendor.category === categoryFilter;
      const matchesStatus = statusFilter === 'All' || vendor.status === statusFilter;
      return matchesQuery && matchesCategory && matchesStatus;
    })
    .sort((a, b) => Number(b.status === 'Booked') - Number(a.status === 'Booked') || a.name.localeCompare(b.name));

  const hasFilters = Boolean(query.trim()) || categoryFilter !== 'All' || statusFilter !== 'All';

  async function saveVendor() {
    if (!draft || busy) return;
    if (!draft.name.trim()) {
      setError('Add a business name.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/vendors', {
        method: draft._id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft)
      });
      if (!res.ok) throw new Error('Could not save the vendor');
      const saved: Vendor = await res.json();
      setVendors((current) =>
        saved._id && current.some((vendor) => vendor._id === saved._id)
          ? current.map((vendor) => (vendor._id === saved._id ? saved : vendor))
          : [...current, saved]
      );
      setDraft(null);
    } catch (err) {
      console.error(err);
      setError('Could not save the vendor. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteVendor() {
    if (!draft?._id) return;
    if (!window.confirm(`Delete ${draft.name}?`)) return;

    try {
      const res = await fetch(`/api/vendors?id=${draft._id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Could not delete the vendor');
      setVendors((current) => current.filter((vendor) => vendor._id !== draft._id));
      setDraft(null);
    } catch (err) {
      console.error(err);
      setError('Could not delete the vendor. Try again.');
    }
  }

  if (loading) {
    return <div className="container">Loading vendors...</div>;
  }

  const draftPayments = draft?._id ? vendorPayments(draft) : [];
  const draftUnpaid = draftPayments.filter((payment) => !payment.paid).reduce((sum, payment) => sum + payment.amount, 0);
  const draftPaid = draftPayments.filter((payment) => payment.paid).reduce((sum, payment) => sum + payment.amount, 0);

  return (
    <div className="container" style={{ maxWidth: '1150px' }}>
      <style>{`
        .print-only { display: none; }
        .vendor-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-float); }
        @media print {
          .print-only { display: block; }
          .no-print { display: none !important; }
          .vendor-print-table { width: 100%; border-collapse: collapse; font-size: 9pt; }
          .vendor-print-table th, .vendor-print-table td { border-bottom: 1px solid #ddd; padding: 6pt 4pt; text-align: left; }
          body { background: #ffffff !important; }
        }
      `}</style>

      <div className="page-head" style={{ marginBottom: '1.25rem' }}>
        <div>
          <p className="eyebrow">Phase 1 · Planning &amp; legal</p>
          <h1>Vendors</h1>
          <p className="page-head-subtitle">
            Contacts, bookings and quotes for every supplier.
          </p>
        </div>
        <div className="no-print" style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={() => setDraft(emptyVendor())}>
            Add vendor
          </button>
          <Link href="/planner/budget" className="btn btn-secondary">
            Payments
          </Link>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()} disabled={vendors.length === 0}>
            Print directory
          </button>
        </div>
      </div>

      {error && (
        <div className="no-print" style={{ padding: '0.7rem 1rem', marginBottom: '1rem', borderRadius: 'var(--radius-md)', background: '#FDECEC', color: '#8C1D24', fontSize: '0.85rem' }}>
          {error}
        </div>
      )}

      <div className="stat-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
        {[
          { label: 'Vendors', value: String(vendors.length), note: 'in your list' },
          { label: 'Booked', value: String(booked.length), note: 'confirmed' },
          { label: 'Still deciding', value: String(deciding.length), note: 'contacted or considering' },
          { label: 'Total quoted', value: money(totalQuoted), note: 'across all vendors' },
          { label: 'Unpaid bills', value: money(unpaidBills), note: 'from your payment schedule' },
          { label: 'Paid to vendors', value: money(paidBills), note: 'marked paid in payments' }
        ].map((stat) => (
          <div key={stat.label} className="card" style={{ padding: '1rem' }}>
            <p style={label}>{stat.label}</p>
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', margin: 0 }}>{stat.value}</p>
            <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>{stat.note}</p>
          </div>
        ))}
      </div>

      <section className="card no-print" style={{ padding: '0.9rem 1rem', marginBottom: '1.25rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(200px, 1fr) 180px 170px auto', gap: '0.6rem', alignItems: 'center' }}>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, contact, email..."
            aria-label="Search vendors"
            style={field}
          />
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Filter by service" style={field}>
            <option value="All">All services</option>
            {categories.map((category) => <option key={category}>{category}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status" style={field}>
            <option value="All">All statuses</option>
            {STATUSES.map((status) => <option key={status}>{status}</option>)}
          </select>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => { setQuery(''); setCategoryFilter('All'); setStatusFilter('All'); }}
            disabled={!hasFilters}
          >
            Clear
          </button>
        </div>
      </section>

      {vendors.length === 0 ? (
        <div className="card" style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
          <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.15rem', marginBottom: '0.35rem' }}>No vendors yet</p>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: '1rem' }}>
            Add your venue, caterer, photographer or florist. Keep each quote and contact in one place.
          </p>
          <button type="button" className="btn btn-primary no-print" onClick={() => setDraft(emptyVendor())}>
            Add first vendor
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className="card" style={{ padding: '2rem 1.5rem', textAlign: 'center' }}>
          <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.05rem', marginBottom: '0.35rem' }}>No vendors match</p>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem' }}>Try another search word, service or status.</p>
        </div>
      ) : (
        <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: '1.25rem' }}>
          {visible.map((vendor) => {
            const status = STATUS_STYLES[vendor.status] || STATUS_STYLES.Considering;
            const bills = vendorPayments(vendor);
            const unpaid = bills.filter((payment) => !payment.paid).reduce((sum, payment) => sum + payment.amount, 0);

            return (
              <article key={vendor._id} className="card vendor-card" style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.6rem', transition: 'transform 0.18s ease, box-shadow 0.18s ease' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--gold)' }}>
                    {vendor.category}
                  </span>
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.12rem 0.5rem', borderRadius: '999px', background: status.bg, color: status.text }}>
                    {vendor.status}
                  </span>
                </div>

                <h3 style={{ fontSize: '1.15rem', lineHeight: 1.3 }}>{vendor.name}</h3>

                {vendor.contact && <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{vendor.contact}</p>}

                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'grid', gap: '0.2rem' }}>
                  {(vendor.city || vendor.state) && <span>{[vendor.city, vendor.state].filter(Boolean).join(', ')}</span>}
                  {vendor.phone && <span>{vendor.phone}</span>}
                  {vendor.email && <span style={{ wordBreak: 'break-all' }}>{vendor.email}</span>}
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', fontSize: '0.82rem', marginTop: '0.15rem' }}>
                  <span><strong>{vendor.quote ? money(vendor.quote) : 'No quote'}</strong></span>
                  {unpaid > 0 && <span style={{ color: '#B45309' }}>{money(unpaid)} unpaid</span>}
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', marginTop: 'auto', paddingTop: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <button type="button" className="btn btn-secondary" style={{ padding: '0.25rem 0.6rem', fontSize: '0.78rem' }} onClick={() => setDraft({ ...vendor })}>
                    Open
                  </button>
                  {vendor.email && (
                    <a href={`mailto:${vendor.email}`} style={{ fontSize: '0.78rem', color: 'var(--accent-primary)', textDecoration: 'none', fontWeight: 600 }}>
                      Email
                    </a>
                  )}
                  {vendor.phone && (
                    <a href={`tel:${vendor.phone}`} style={{ fontSize: '0.78rem', color: 'var(--accent-primary)', textDecoration: 'none', fontWeight: 600 }}>
                      Call
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="print-only" style={{ marginTop: '1rem' }}>
        <p style={{ fontSize: '0.68rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--gold)', fontWeight: 700 }}>
          Vendor directory
        </p>
        <h2 style={{ fontSize: '1.4rem', marginBottom: '0.75rem' }}>Vendors</h2>
        <table className="vendor-print-table">
          <thead>
            <tr>
              <th>Vendor</th>
              <th>Service</th>
              <th>Status</th>
              <th>Contact</th>
              <th>Phone</th>
              <th>Quote</th>
            </tr>
          </thead>
          <tbody>
            {vendors
              .slice()
              .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
              .map((vendor) => (
                <tr key={vendor._id}>
                  <td style={{ fontWeight: 600 }}>{vendor.name}</td>
                  <td>{vendor.category}</td>
                  <td>{vendor.status}</td>
                  <td>{vendor.contact || '—'}</td>
                  <td>{vendor.phone || '—'}</td>
                  <td>{vendor.quote ? money(vendor.quote) : '—'}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {draft && (
        <div
          onClick={() => setDraft(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(32, 22, 54, 0.45)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '1rem' }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Vendor details"
            onClick={(e) => e.stopPropagation()}
            style={{ background: '#ffffff', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto', padding: '1.75rem' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.25rem' }}>
              <div>
                <h2 style={{ fontSize: '1.35rem' }}>{draft._id ? draft.name || 'Vendor' : 'New vendor'}</h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{draft._id ? draft.category : 'Add the business details.'}</p>
              </div>
              <button type="button" onClick={() => setDraft(null)} aria-label="Close" style={{ background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer', color: 'var(--text-secondary)' }}>×</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={label} htmlFor="vendor-name">Business name</label>
                <input id="vendor-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Garden Estate" style={field} />
              </div>

              <div>
                <label style={label} htmlFor="vendor-category">Service</label>
                <input
                  id="vendor-category"
                  list="vendor-categories"
                  value={draft.category}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                  style={field}
                />
                <datalist id="vendor-categories">
                  {CATEGORIES.map((category) => <option key={category} value={category} />)}
                </datalist>
              </div>

              <div>
                <label style={label} htmlFor="vendor-status">Status</label>
                <select id="vendor-status" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })} style={field}>
                  {STATUSES.map((status) => <option key={status}>{status}</option>)}
                </select>
              </div>

              <div>
                <label style={label} htmlFor="vendor-quote">Quote</label>
                <input
                  id="vendor-quote"
                  type="number"
                  min={0}
                  step={25}
                  value={draft.quote || ''}
                  onChange={(e) => setDraft({ ...draft, quote: Number(e.target.value) || 0 })}
                  placeholder="0"
                  style={field}
                />
              </div>

              <div>
                <label style={label} htmlFor="vendor-contact">Contact person</label>
                <input id="vendor-contact" value={draft.contact} onChange={(e) => setDraft({ ...draft, contact: e.target.value })} placeholder="Sam Reed" style={field} />
              </div>

              <div>
                <label style={label} htmlFor="vendor-phone">Phone</label>
                <input id="vendor-phone" type="tel" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} style={field} />
              </div>

              <div>
                <label style={label} htmlFor="vendor-email">Email</label>
                <input id="vendor-email" type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} style={field} />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={label} htmlFor="vendor-website">Website</label>
                <input id="vendor-website" type="url" value={draft.website} onChange={(e) => setDraft({ ...draft, website: e.target.value })} placeholder="https://..." style={field} />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={label} htmlFor="vendor-address">Address</label>
                <input id="vendor-address" value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} style={field} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '0.5rem', gridColumn: '1 / -1' }}>
                <div>
                  <label style={label} htmlFor="vendor-city">City</label>
                  <input id="vendor-city" value={draft.city} onChange={(e) => setDraft({ ...draft, city: e.target.value })} style={field} />
                </div>
                <div>
                  <label style={label} htmlFor="vendor-state">State</label>
                  <input id="vendor-state" value={draft.state} onChange={(e) => setDraft({ ...draft, state: e.target.value })} style={field} />
                </div>
                <div>
                  <label style={label} htmlFor="vendor-zip">Zip</label>
                  <input id="vendor-zip" value={draft.zip} onChange={(e) => setDraft({ ...draft, zip: e.target.value })} style={field} />
                </div>
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={label} htmlFor="vendor-notes">Notes</label>
                <textarea
                  id="vendor-notes"
                  value={draft.notes}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                  placeholder="Contract terms, arrival time, what is included..."
                  rows={4}
                  maxLength={2000}
                  style={{ ...field, resize: 'vertical', lineHeight: 1.5 }}
                />
              </div>
            </div>

            {draft._id && (
              <div style={{ marginTop: '1rem', padding: '0.75rem 0.9rem', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)', fontSize: '0.82rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Payments for this vendor</span>
                  <span style={{ fontWeight: 600 }}>
                    {draftPayments.length === 0
                      ? 'None yet'
                      : `${draftUnpaid ? `${money(draftUnpaid)} unpaid` : 'All paid'}${draftPaid ? ` · ${money(draftPaid)} paid` : ''}`}
                  </span>
                </div>
                <Link href="/planner/budget" style={{ display: 'inline-block', marginTop: '0.35rem', fontSize: '0.78rem', color: 'var(--accent-primary)', fontWeight: 600 }}>
                  Open payment schedule
                </Link>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginTop: '1.5rem' }}>
              <div>
                {draft._id && (
                  <button type="button" onClick={deleteVendor} style={{ background: 'none', border: 'none', color: 'var(--danger)', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', padding: 0 }}>
                    Delete vendor
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setDraft(null)}>Cancel</button>
                <button type="button" className="btn btn-primary" onClick={saveVendor} disabled={busy}>
                  {busy ? 'Saving...' : 'Save vendor'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
