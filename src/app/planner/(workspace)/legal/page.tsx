"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { parseDate } from '@/planner/lib/format';
import {
  DOCUMENT_STATUSES,
  DOCUMENT_STATUS_STYLES,
  DOCUMENT_TYPES,
  LEGAL_CHECKLIST,
  US_STATES
} from '@/planner/lib/legal';

type LegalSettings = {
  jurisdiction: string;
  appliedDate: string;
  expirationDate: string;
  checkedItems: string[];
  notes: Record<string, string>;
};

type LegalDocument = {
  _id?: string;
  name: string;
  type: string;
  vendor: string;
  status: string;
  signedDate: string;
  expiresDate: string;
  location: string;
  notes: string;
};

type Vendor = { _id?: string; name: string };

const EMPTY_SETTINGS: LegalSettings = {
  jurisdiction: '',
  appliedDate: '',
  expirationDate: '',
  checkedItems: [],
  notes: {}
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

const emptyDocument = (): LegalDocument => ({
  name: '',
  type: 'Vendor contract',
  vendor: '',
  status: 'Draft',
  signedDate: '',
  expiresDate: '',
  location: '',
  notes: ''
});

// The old hub saved the item text and the category title. Map them to new keys.
function migrateChecked(items: unknown): string[] {
  if (!Array.isArray(items)) return [];
  const lookup = new Map<string, string>();
  LEGAL_CHECKLIST.forEach((category) => {
    category.items.forEach((item, index) => lookup.set(item, `${category.id}-${index}`));
  });
  return items
    .filter((value): value is string => typeof value === 'string')
    .map((value) => lookup.get(value) || value);
}

function migrateNotes(notes: unknown): Record<string, string> {
  if (!notes || typeof notes !== 'object') return {};
  const lookup = new Map<string, string>();
  LEGAL_CHECKLIST.forEach((category) => lookup.set(category.title, category.id));
  const result: Record<string, string> = {};
  Object.entries(notes as Record<string, unknown>).forEach(([key, value]) => {
    if (typeof value !== 'string') return;
    result[lookup.get(key) || key] = value;
  });
  return result;
}

function daysUntil(value: string) {
  const date = parseDate(value);
  if (!date) return null;
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((date.getTime() - start.getTime()) / 86_400_000);
}

function shortDate(value: string) {
  const date = parseDate(value);
  return date ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
}

export default function LegalPage() {
  const [settings, setSettings] = useState<LegalSettings>(EMPTY_SETTINGS);
  const [documents, setDocuments] = useState<LegalDocument[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [openCategories, setOpenCategories] = useState<string[]>(['marriage-license']);
  const [draft, setDraft] = useState<LegalDocument | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [legalRes, documentsRes, vendorsRes] = await Promise.all([
          fetch('/api/legal'),
          fetch('/api/legal/documents'),
          fetch('/api/vendors')
        ]);

        if (legalRes.ok) {
          const data = await legalRes.json();
          if (data && !data.error) {
            setSettings({
              jurisdiction: String(data.jurisdiction || ''),
              appliedDate: String(data.appliedDate || ''),
              expirationDate: String(data.expirationDate || ''),
              checkedItems: migrateChecked(data.checkedItems),
              notes: migrateNotes(data.notes)
            });
          }
        }
        if (documentsRes.ok) {
          const data = await documentsRes.json();
          if (Array.isArray(data)) setDocuments(data);
        }
        if (vendorsRes.ok) {
          const data = await vendorsRes.json();
          if (Array.isArray(data)) setVendors(data);
        }
      } catch (err) {
        console.error('Failed to load legal data:', err);
        setError('Could not load the legal hub. Reload the page to try again.');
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

  async function persist(next: LegalSettings) {
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/legal', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next)
      });
      if (!res.ok) throw new Error('Could not save');
    } catch (err) {
      console.error(err);
      setError('Could not save your changes. Check the connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  function update(patch: Partial<LegalSettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    persist(next);
  }

  function toggleItem(key: string) {
    const checked = settings.checkedItems.includes(key)
      ? settings.checkedItems.filter((entry) => entry !== key)
      : [...settings.checkedItems, key];
    update({ checkedItems: checked });
  }

  function setNote(categoryId: string, note: string) {
    setSettings({ ...settings, notes: { ...settings.notes, [categoryId]: note } });
  }

  function toggleCategory(id: string) {
    setOpenCategories((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]
    );
  }

  const totalItems = LEGAL_CHECKLIST.reduce((total, category) => total + category.items.length, 0);
  const doneItems = LEGAL_CHECKLIST.reduce(
    (total, category) =>
      total + category.items.filter((_, index) => settings.checkedItems.includes(`${category.id}-${index}`)).length,
    0
  );
  const progress = totalItems ? Math.round((doneItems / totalItems) * 100) : 0;

  const signed = documents.filter((doc) => doc.status === 'Signed' || doc.status === 'Filed').length;
  const awaiting = documents.filter((doc) => doc.status === 'Awaiting signature').length;
  const licenseLeft = daysUntil(settings.expirationDate);

  const visible = documents
    .filter((doc) => {
      const needle = query.trim().toLowerCase();
      const matchesQuery = !needle || [doc.name, doc.type, doc.vendor, doc.location]
        .some((value) => value.toLowerCase().includes(needle));
      const matchesStatus = statusFilter === 'All' || doc.status === statusFilter;
      return matchesQuery && matchesStatus;
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const hasFilters = Boolean(query.trim()) || statusFilter !== 'All';

  async function saveDocument() {
    if (!draft || busy) return;
    if (!draft.name.trim()) {
      setError('Add a document name.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/legal/documents', {
        method: draft._id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft)
      });
      if (!res.ok) throw new Error('Could not save the document');
      const saved: LegalDocument = await res.json();
      setDocuments((current) =>
        saved._id && current.some((doc) => doc._id === saved._id)
          ? current.map((doc) => (doc._id === saved._id ? saved : doc))
          : [saved, ...current]
      );
      setDraft(null);
    } catch (err) {
      console.error(err);
      setError('Could not save the document. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteDocument() {
    if (!draft?._id) return;
    if (!window.confirm(`Delete ${draft.name}?`)) return;

    try {
      const res = await fetch(`/api/legal/documents?id=${draft._id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Could not delete the document');
      setDocuments((current) => current.filter((doc) => doc._id !== draft._id));
      setDraft(null);
    } catch (err) {
      console.error(err);
      setError('Could not delete the document. Try again.');
    }
  }

  if (loading) {
    return <div className="container">Loading legal hub...</div>;
  }

  return (
    <div className="container" style={{ maxWidth: '1150px' }}>
      <style>{`
        .print-only { display: none; }
        .legal-doc:hover { transform: translateY(-2px); box-shadow: var(--shadow-float); }
        .legal-cat-head { display: flex; justify-content: space-between; align-items: center; gap: 1rem; cursor: pointer; }
        .legal-item { display: flex; gap: 0.55rem; align-items: flex-start; padding: 0.35rem 0; }
        .legal-item input { margin-top: 0.25rem; accent-color: var(--accent-primary); }
        @media print {
          .print-only { display: block; }
          .no-print { display: none !important; }
          .legal-print-table { width: 100%; border-collapse: collapse; font-size: 9pt; }
          .legal-print-table th, .legal-print-table td { border-bottom: 1px solid #ddd; padding: 6pt 4pt; text-align: left; }
          body { background: #ffffff !important; }
        }
      `}</style>

      <div className="page-head" style={{ marginBottom: '1.25rem' }}>
        <div>
          <p className="eyebrow">Phase 1 · Planning &amp; legal</p>
          <h1>Legal hub</h1>
          <p className="page-head-subtitle">
            Licenses, contracts and official papers in one place.
          </p>
        </div>
        <div className="no-print" style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {saving && <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Saving…</span>}
          <button type="button" className="btn btn-primary" onClick={() => setDraft(emptyDocument())}>
            Add document
          </button>
          <Link href="/planner/legal/prenup" className="btn btn-secondary">
            Prenup builder
          </Link>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
            Print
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
          { label: 'Documents', value: String(documents.length), note: 'in your vault' },
          { label: 'Signed', value: String(signed), note: 'signed or filed' },
          { label: 'Awaiting signature', value: String(awaiting), note: 'sent, not back yet' },
          { label: 'Checklist', value: `${progress}%`, note: `${doneItems} of ${totalItems} steps` },
          {
            label: 'License expires',
            value: licenseLeft === null ? 'Not set' : licenseLeft < 0 ? 'Expired' : `${licenseLeft} days`,
            note: licenseLeft === null ? 'add the expiry date' : shortDate(settings.expirationDate)
          },
          { label: 'Jurisdiction', value: settings.jurisdiction || 'Not set', note: 'where you marry' }
        ].map((stat) => (
          <div key={stat.label} className="card" style={{ padding: '1rem' }}>
            <p style={label}>{stat.label}</p>
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.3rem', margin: 0, lineHeight: 1.25 }}>{stat.value}</p>
            <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>{stat.note}</p>
          </div>
        ))}
      </div>

      <section className="card no-print" style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', alignItems: 'baseline', marginBottom: '0.9rem' }}>
          <div>
            <h2 style={{ fontSize: '1.15rem' }}>Marriage license</h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Add the dates and the hub counts down to the expiry.
            </p>
          </div>
          {settings.jurisdiction && (
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(`${settings.jurisdiction} marriage license requirements`)}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ fontSize: '0.8rem', color: 'var(--accent-primary)', fontWeight: 600, textDecoration: 'none' }}
            >
              Check the rules ↗
            </a>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: '0.9rem' }}>
          <div>
            <label style={label} htmlFor="legal-jurisdiction">State or country</label>
            <input
              id="legal-jurisdiction"
              list="legal-states"
              value={settings.jurisdiction}
              onChange={(event) => update({ jurisdiction: event.target.value })}
              placeholder="New York"
              style={field}
            />
            <datalist id="legal-states">
              {US_STATES.map((state) => <option key={state} value={state} />)}
            </datalist>
          </div>
          <div>
            <label style={label} htmlFor="legal-applied">Date applied</label>
            <input
              id="legal-applied"
              type="date"
              value={settings.appliedDate}
              onChange={(event) => update({ appliedDate: event.target.value })}
              style={field}
            />
          </div>
          <div>
            <label style={label} htmlFor="legal-expires">Expires</label>
            <input
              id="legal-expires"
              type="date"
              value={settings.expirationDate}
              onChange={(event) => update({ expirationDate: event.target.value })}
              style={field}
            />
          </div>
        </div>

        {licenseLeft !== null && (
          <div
            style={{
              marginTop: '0.9rem',
              padding: '0.6rem 0.85rem',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.84rem',
              background: licenseLeft < 0 ? '#FDECEC' : licenseLeft <= 30 ? '#FEF3C7' : 'var(--bg-subtle)',
              color: licenseLeft < 0 ? '#8C1D24' : licenseLeft <= 30 ? '#8A5A0B' : 'var(--text-secondary)'
            }}
          >
            {licenseLeft < 0
              ? `The license expiry passed ${Math.abs(licenseLeft)} days ago. Check the rules before the ceremony.`
              : licenseLeft <= 30
                ? `The license expires in ${licenseLeft} days. Book the ceremony and the filing.`
                : `The license is valid for ${licenseLeft} more days.`}
          </div>
        )}
      </section>

      <section className="no-print" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '1rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
          <div>
            <h2 style={{ fontSize: '1.25rem' }}>Document vault</h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Track each contract, permit and certificate.
            </p>
          </div>
          <button type="button" className="btn btn-primary" style={{ padding: '0.35rem 0.8rem', fontSize: '0.8rem' }} onClick={() => setDraft(emptyDocument())}>
            Add document
          </button>
        </div>

        <div className="card" style={{ padding: '0.9rem 1rem', marginBottom: '1rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(200px, 1fr) 200px auto', gap: '0.6rem', alignItems: 'center' }}>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search document, vendor, folder..."
              aria-label="Search documents"
              style={field}
            />
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status" style={field}>
              <option value="All">All statuses</option>
              {DOCUMENT_STATUSES.map((status) => <option key={status}>{status}</option>)}
            </select>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => { setQuery(''); setStatusFilter('All'); }}
              disabled={!hasFilters}
            >
              Clear
            </button>
          </div>
        </div>

        {documents.length === 0 ? (
          <div className="card" style={{ padding: '2.5rem 1.5rem', textAlign: 'center' }}>
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.15rem', marginBottom: '0.35rem' }}>No documents yet</p>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: '1rem' }}>
              Add the venue contract, the license or the insurance policy. Note the date and where the file lives.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => setDraft(emptyDocument())}>
              Add first document
            </button>
          </div>
        ) : visible.length === 0 ? (
          <div className="card" style={{ padding: '2rem 1.5rem', textAlign: 'center' }}>
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.05rem', marginBottom: '0.35rem' }}>No documents match</p>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem' }}>Try another search word or status.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
            {visible.map((doc) => {
              const status = DOCUMENT_STATUS_STYLES[doc.status] || DOCUMENT_STATUS_STYLES.Draft;
              const left = daysUntil(doc.expiresDate);
              return (
                <article key={doc._id} className="card legal-doc" style={{ padding: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', transition: 'transform 0.18s ease, box-shadow 0.18s ease' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--gold)' }}>
                      {doc.type}
                    </span>
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.12rem 0.5rem', borderRadius: '999px', background: status.bg, color: status.text, whiteSpace: 'nowrap' }}>
                      {doc.status}
                    </span>
                  </div>

                  <h3 style={{ fontSize: '1.05rem', lineHeight: 1.3 }}>{doc.name}</h3>

                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'grid', gap: '0.15rem' }}>
                    {doc.vendor && <span>{doc.vendor}</span>}
                    {doc.signedDate && <span>Signed {shortDate(doc.signedDate)}</span>}
                    {doc.expiresDate && (
                      <span style={{ color: left !== null && left < 0 ? '#8C1D24' : left !== null && left <= 30 ? '#8A5A0B' : undefined }}>
                        {left !== null && left < 0 ? `Expired ${shortDate(doc.expiresDate)}` : `Expires ${shortDate(doc.expiresDate)}`}
                      </span>
                    )}
                    {doc.location && <span style={{ wordBreak: 'break-word' }}>{doc.location}</span>}
                  </div>

                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '0.25rem 0.6rem', fontSize: '0.78rem', marginTop: 'auto', alignSelf: 'flex-start' }}
                    onClick={() => setDraft({ ...doc })}
                  >
                    Open
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="no-print" style={{ marginBottom: '1.5rem' }}>
        <div style={{ marginBottom: '0.75rem' }}>
          <h2 style={{ fontSize: '1.25rem' }}>Legal checklist</h2>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Work through the topics that apply to you. Your ticks and notes save as you go.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1rem', alignItems: 'start' }}>
          {LEGAL_CHECKLIST.map((category) => {
            const isOpen = openCategories.includes(category.id);
            const done = category.items.filter((_, index) => settings.checkedItems.includes(`${category.id}-${index}`)).length;
            const categoryProgress = Math.round((done / category.items.length) * 100);
            return (
              <article key={category.id} className="card" style={{ padding: '1.1rem' }}>
                <div className="legal-cat-head" onClick={() => toggleCategory(category.id)}>
                  <div>
                    <h3 style={{ fontSize: '1rem' }}>{category.title}</h3>
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.1rem' }}>{category.summary}</p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.45rem' }}>
                      <div style={{ width: '90px', height: '4px', background: 'var(--neutral-gray)', borderRadius: '2px' }}>
                        <div style={{ width: `${categoryProgress}%`, height: '100%', background: 'var(--accent-primary)', borderRadius: '2px' }} />
                      </div>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{done}/{category.items.length}</span>
                    </div>
                  </div>
                  <span aria-hidden="true" style={{ fontSize: '1rem', color: 'var(--text-muted)', transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
                    ▾
                  </span>
                </div>

                {isOpen && (
                  <div style={{ marginTop: '0.9rem', borderTop: '1px solid var(--neutral-gray)', paddingTop: '0.6rem' }}>
                    {category.items.map((item, index) => {
                      const key = `${category.id}-${index}`;
                      const isChecked = settings.checkedItems.includes(key);
                      return (
                        <label key={key} className="legal-item" style={{ fontSize: '0.86rem', cursor: 'pointer' }}>
                          <input type="checkbox" checked={isChecked} onChange={() => toggleItem(key)} />
                          <span style={{ textDecoration: isChecked ? 'line-through' : 'none', color: isChecked ? 'var(--text-muted)' : 'var(--text-primary)' }}>
                            {item}
                          </span>
                        </label>
                      );
                    })}

                    <div style={{ marginTop: '0.8rem' }}>
                      <label style={label} htmlFor={`note-${category.id}`}>Section notes</label>
                      <textarea
                        id={`note-${category.id}`}
                        value={settings.notes[category.id] || ''}
                        onChange={(event) => setNote(category.id, event.target.value)}
                        onBlur={() => persist(settings)}
                        placeholder="Add a detail or a question for your lawyer..."
                        rows={2}
                        maxLength={2000}
                        style={{ ...field, resize: 'vertical', lineHeight: 1.5 }}
                      />
                    </div>

                    {category.id === 'prenup' && (
                      <Link href="/planner/legal/prenup" style={{ display: 'inline-block', marginTop: '0.6rem', fontSize: '0.8rem', color: 'var(--accent-primary)', fontWeight: 600 }}>
                        Open the Prenup builder
                      </Link>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <div className="card no-print" style={{ padding: '1rem 1.15rem', background: 'rgba(194, 161, 91, 0.08)', border: '1px solid rgba(194, 161, 91, 0.35)' }}>
        <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1rem', marginBottom: '0.3rem' }}>This hub is a planning aid, not legal advice.</p>
        <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          Marriage, tax and immigration rules change and vary by place. Check the current rules with the official office in your area. Ask a family law lawyer, a tax professional or an immigration specialist about your own case.
        </p>
      </div>

      <div className="print-only" style={{ marginTop: '1rem' }}>
        <p style={{ fontSize: '0.68rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--gold)', fontWeight: 700 }}>
          Legal record
        </p>
        <h2 style={{ fontSize: '1.4rem', marginBottom: '0.5rem' }}>Legal hub</h2>
        <p style={{ fontSize: '9pt', marginBottom: '0.75rem' }}>
          Jurisdiction: {settings.jurisdiction || '—'} · Applied: {shortDate(settings.appliedDate) || '—'} · Expires: {shortDate(settings.expirationDate) || '—'} · Checklist: {doneItems}/{totalItems}
        </p>

        <table className="legal-print-table">
          <thead>
            <tr>
              <th>Document</th>
              <th>Type</th>
              <th>Status</th>
              <th>Signed</th>
              <th>Expires</th>
              <th>File</th>
            </tr>
          </thead>
          <tbody>
            {documents.length === 0 ? (
              <tr><td colSpan={6}>No documents recorded.</td></tr>
            ) : (
              documents
                .slice()
                .sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name))
                .map((doc) => (
                  <tr key={doc._id}>
                    <td style={{ fontWeight: 600 }}>{doc.name}</td>
                    <td>{doc.type}</td>
                    <td>{doc.status}</td>
                    <td>{shortDate(doc.signedDate) || '—'}</td>
                    <td>{shortDate(doc.expiresDate) || '—'}</td>
                    <td>{doc.location || '—'}</td>
                  </tr>
                ))
            )}
          </tbody>
        </table>

        <table className="legal-print-table" style={{ marginTop: '12pt' }}>
          <thead>
            <tr><th>Checklist section</th><th>Done</th><th>Notes</th></tr>
          </thead>
          <tbody>
            {LEGAL_CHECKLIST.map((category) => {
              const done = category.items.filter((_, index) => settings.checkedItems.includes(`${category.id}-${index}`)).length;
              return (
                <tr key={category.id}>
                  <td>{category.title}</td>
                  <td>{done}/{category.items.length}</td>
                  <td>{settings.notes[category.id] || '—'}</td>
                </tr>
              );
            })}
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
            aria-label="Document details"
            onClick={(event) => event.stopPropagation()}
            style={{ background: '#ffffff', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto', padding: '1.75rem' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.25rem' }}>
              <div>
                <h2 style={{ fontSize: '1.35rem' }}>{draft._id ? draft.name || 'Document' : 'New document'}</h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{draft._id ? draft.type : 'Add the details and where the file lives.'}</p>
              </div>
              <button type="button" onClick={() => setDraft(null)} aria-label="Close" style={{ background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer', color: 'var(--text-secondary)' }}>×</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={label} htmlFor="doc-name">Document name</label>
                <input id="doc-name" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Venue contract" style={field} />
              </div>

              <div>
                <label style={label} htmlFor="doc-type">Type</label>
                <select id="doc-type" value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value })} style={field}>
                  {DOCUMENT_TYPES.map((type) => <option key={type}>{type}</option>)}
                </select>
              </div>

              <div>
                <label style={label} htmlFor="doc-status">Status</label>
                <select id="doc-status" value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })} style={field}>
                  {DOCUMENT_STATUSES.map((status) => <option key={status}>{status}</option>)}
                </select>
              </div>

              <div>
                <label style={label} htmlFor="doc-vendor">Vendor</label>
                <input
                  id="doc-vendor"
                  list="doc-vendors"
                  value={draft.vendor}
                  onChange={(event) => setDraft({ ...draft, vendor: event.target.value })}
                  placeholder="Garden Estate"
                  style={field}
                />
                <datalist id="doc-vendors">
                  {vendors.map((vendor) => <option key={vendor._id} value={vendor.name} />)}
                </datalist>
              </div>

              <div>
                <label style={label} htmlFor="doc-location">Where the file lives</label>
                <input id="doc-location" value={draft.location} onChange={(event) => setDraft({ ...draft, location: event.target.value })} placeholder="Drive / Contracts / Venue" style={field} />
              </div>

              <div>
                <label style={label} htmlFor="doc-signed">Date signed</label>
                <input id="doc-signed" type="date" value={draft.signedDate} onChange={(event) => setDraft({ ...draft, signedDate: event.target.value })} style={field} />
              </div>

              <div>
                <label style={label} htmlFor="doc-expires">Expiry date</label>
                <input id="doc-expires" type="date" value={draft.expiresDate} onChange={(event) => setDraft({ ...draft, expiresDate: event.target.value })} style={field} />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={label} htmlFor="doc-notes">Notes</label>
                <textarea
                  id="doc-notes"
                  value={draft.notes}
                  onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
                  placeholder="What to check, who signed, what is still missing..."
                  rows={4}
                  maxLength={2000}
                  style={{ ...field, resize: 'vertical', lineHeight: 1.5 }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginTop: '1.5rem' }}>
              <div>
                {draft._id && (
                  <button type="button" onClick={deleteDocument} style={{ background: 'none', border: 'none', color: 'var(--danger)', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', padding: 0 }}>
                    Delete document
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setDraft(null)}>Cancel</button>
                <button type="button" className="btn btn-primary" onClick={saveDocument} disabled={busy}>
                  {busy ? 'Saving...' : 'Save document'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
