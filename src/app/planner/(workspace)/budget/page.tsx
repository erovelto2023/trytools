"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { formatLongDate, parseDate } from '@/planner/lib/format';

interface BudgetItem {
  _id?: string;
  category: string;
  item: string;
  estimated: number;
  actual: number;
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

interface Wedding {
  coupleNames: string;
  weddingDate: string;
  venue: string;
}

interface Guest {
  status?: string;
  plusOne?: boolean;
  plusOneAttending?: boolean;
}

const CATEGORIES = [
  'Venue', 'Catering', 'Photography', 'Photo/Video', 'Florals', 'Decor', 'Rentals',
  'Attire', 'Beauty', 'Entertainment', 'Transport', 'Stationery', 'Gifts', 'Rings',
  'Ceremony', 'Planners', 'Events', 'Travel', 'Pre-Wedding', 'Misc'
];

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

function shortDate(value: string) {
  const date = parseDate(value);
  return date ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
}

function dueInfo(dueDate: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = parseDate(dueDate);
  if (!due) return { text: 'No date', color: 'var(--text-secondary)', bg: 'var(--bg-subtle)', days: 9999 };

  const days = Math.round((due.getTime() - today.getTime()) / 86400000);
  if (days < 0) return { text: `${Math.abs(days)} days late`, color: '#B42318', bg: '#FDECEC', days };
  if (days === 0) return { text: 'Due today', color: '#B45309', bg: '#FEF3C7', days };
  if (days <= 14) return { text: `${days} days left`, color: '#B45309', bg: '#FEF3C7', days };
  return { text: `${days} days left`, color: 'var(--text-secondary)', bg: 'var(--bg-subtle)', days };
}

const emptyItem = (): BudgetItem => ({ category: '', item: '', estimated: 0, actual: 0, notes: '' });
const emptyPayment = (): Payment => ({ label: '', vendor: '', vendorId: '', amount: 0, dueDate: '', paid: false });

export default function BudgetPage() {
  const [items, setItems] = useState<BudgetItem[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [vendorNames, setVendorNames] = useState<string[]>([]);
  const [settings, setSettings] = useState({ totalBudget: 0, bufferPercent: 10 });
  const [form, setForm] = useState({ totalBudget: 0, bufferPercent: 10 });
  const [wedding, setWedding] = useState<Wedding>({ coupleNames: '', weddingDate: '', venue: '' });
  const [seats, setSeats] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [settingsStatus, setSettingsStatus] = useState<'' | 'saving' | 'saved' | 'error'>('');
  const [itemDraft, setItemDraft] = useState<BudgetItem | null>(null);
  const [itemBusy, setItemBusy] = useState(false);
  const [paymentDraft, setPaymentDraft] = useState<Payment | null>(null);
  const [paymentBusy, setPaymentBusy] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [budgetRes, settingsRes, paymentsRes, vendorsRes, guestsRes, weddingRes] = await Promise.all([
          fetch('/api/budget'),
          fetch('/api/budget/settings'),
          fetch('/api/payments'),
          fetch('/api/vendors'),
          fetch('/api/guests'),
          fetch('/api/wedding')
        ]);

        if (budgetRes.ok) {
          const data = await budgetRes.json();
          if (Array.isArray(data)) setItems(data);
        }
        if (settingsRes.ok) {
          const data = await settingsRes.json();
          const next = {
            totalBudget: Number(data.totalBudget) || 0,
            bufferPercent: Number(data.bufferPercent) || 0
          };
          setSettings(next);
          setForm(next);
        }
        if (paymentsRes.ok) {
          const data = await paymentsRes.json();
          if (Array.isArray(data)) setPayments(data);
        }
        if (vendorsRes.ok) {
          const data = await vendorsRes.json();
          if (Array.isArray(data)) {
            setVendorNames(data.map((vendor: any) => String(vendor.name || '')).filter(Boolean));
          }
        }
        if (guestsRes.ok) {
          const data: Guest[] = await guestsRes.json();
          if (Array.isArray(data)) {
            const confirmed = data.filter((guest) => guest.status === 'Confirmed');
            setSeats(confirmed.reduce((total, guest) => total + ((guest.plusOneAttending ?? guest.plusOne) ? 2 : 1), 0));
          }
        }
        if (weddingRes.ok) {
          const data = await weddingRes.json();
          setWedding({
            coupleNames: data.coupleNames || '',
            weddingDate: data.weddingDate || '',
            venue: data.venue || ''
          });
        }
      } catch (err) {
        console.error('Failed to load the budget:', err);
        setError('Could not load the budget. Reload the page to try again.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const totalBudget = settings.totalBudget;
  const bufferPercent = settings.bufferPercent;
  const bufferAmount = totalBudget * (bufferPercent / 100);
  const planFor = totalBudget + bufferAmount;
  const planned = items.reduce((total, item) => total + item.estimated, 0);
  const spent = items.reduce((total, item) => total + item.actual, 0);
  const remainingCash = totalBudget - spent;
  const safeToSpend = Math.max(0, planFor - spent);
  const overPlan = planned - planFor;
  const costPerGuest = seats > 0 ? spent / seats : null;
  const unpaid = payments.filter((payment) => !payment.paid);
  const unpaidTotal = unpaid.reduce((total, payment) => total + payment.amount, 0);
  const overdue = unpaid.filter((payment) => dueInfo(payment.dueDate).days < 0);

  const progress = planFor > 0 ? Math.min(100, (spent / planFor) * 100) : 0;
  const budgetMark = planFor > 0 ? Math.min(100, (totalBudget / planFor) * 100) : 0;

  const health = (() => {
    if (totalBudget <= 0) {
      return {
        text: 'Set your total budget to start.',
        note: 'Add the amount you can spend. Then add costs, estimates and payments.',
        color: 'var(--text-secondary)',
        background: 'var(--bg-subtle)',
        border: 'var(--neutral-gray)'
      };
    }
    if (planned > planFor) {
      return {
        text: `Your line items plan ${money(planned)}. That is ${money(overPlan)} more than your plan of ${money(planFor)}.`,
        note: 'Lower an estimate or raise the budget.',
        color: '#B42318',
        background: '#FDECEC',
        border: '#F5C2C0'
      };
    }
    if (spent > planFor) {
      return {
        text: `You have spent ${money(spent)}. That is ${money(spent - planFor)} past your plan.`,
        note: `That is also past the ${bufferPercent}% buffer.`,
        color: '#B42318',
        background: '#FDECEC',
        border: '#F5C2C0'
      };
    }
    if (spent > totalBudget) {
      return {
        text: `You are ${money(spent - totalBudget)} over budget, but still inside the ${bufferPercent}% buffer.`,
        note: `${money(safeToSpend)} left before the plan runs out.`,
        color: '#B45309',
        background: '#FEF7E6',
        border: '#F3D9A4'
      };
    }
    return {
      text: `Inside your plan. ${money(safeToSpend)} left, including the ${bufferPercent}% buffer.`,
      note: planned > 0 ? `${money(planned)} planned, ${money(spent)} spent.` : '',
      color: '#2E7D32',
      background: '#EEF7F0',
      border: '#C6E2CC'
    };
  })();

  const grouped = items.reduce((acc, item) => {
    const category = item.category || 'Other';
    if (!acc[category]) acc[category] = [];
    acc[category].push(item);
    return acc;
  }, {} as Record<string, BudgetItem[]>);
  const categories = Object.keys(grouped).sort();

  const sortedPayments = [...payments].sort(
    (a, b) => Number(a.paid) - Number(b.paid) || a.dueDate.localeCompare(b.dueDate)
  );

  async function saveSettings() {
    setSettingsStatus('saving');
    setError('');
    try {
      const res = await fetch('/api/budget/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      if (!res.ok) throw new Error('Could not save the settings');
      const data = await res.json();
      setSettings(data);
      setForm(data);
      setSettingsStatus('saved');
      setTimeout(() => setSettingsStatus(''), 3000);
    } catch (err) {
      console.error(err);
      setSettingsStatus('error');
    }
  }

  async function saveItem() {
    if (!itemDraft || itemBusy) return;
    if (!itemDraft.category.trim() || !itemDraft.item.trim()) {
      setError('Add a category and a name for this cost.');
      return;
    }

    setItemBusy(true);
    setError('');
    try {
      const method = itemDraft._id ? 'PUT' : 'POST';
      const res = await fetch('/api/budget', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(itemDraft)
      });
      if (!res.ok) throw new Error('Could not save the cost');
      const saved: BudgetItem = await res.json();
      setItems((current) =>
        saved._id && current.some((item) => item._id === saved._id)
          ? current.map((item) => (item._id === saved._id ? saved : item))
          : [...current, saved]
      );
      setItemDraft(null);
    } catch (err) {
      console.error(err);
      setError('Could not save the cost. Try again.');
    } finally {
      setItemBusy(false);
    }
  }

  async function removeItem() {
    if (!itemDraft?._id) return;
    if (!window.confirm(`Delete "${itemDraft.item}"?`)) return;

    try {
      const res = await fetch(`/api/budget?id=${itemDraft._id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Could not delete the cost');
      setItems((current) => current.filter((item) => item._id !== itemDraft._id));
      setItemDraft(null);
    } catch (err) {
      console.error(err);
      setError('Could not delete the cost. Try again.');
    }
  }

  async function savePayment() {
    if (!paymentDraft || paymentBusy) return;
    if (!paymentDraft.label.trim() || !paymentDraft.dueDate) {
      setError('Add a name and a due date for this payment.');
      return;
    }

    setPaymentBusy(true);
    setError('');
    try {
      const res = await fetch('/api/payments', {
        method: paymentDraft._id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(paymentDraft)
      });
      if (!res.ok) throw new Error('Could not save the payment');
      const saved: Payment = await res.json();
      setPayments((current) =>
        saved._id && current.some((payment) => payment._id === saved._id)
          ? current.map((payment) => (payment._id === saved._id ? saved : payment))
          : [...current, saved]
      );
      setPaymentDraft(null);
    } catch (err) {
      console.error(err);
      setError('Could not save the payment. Try again.');
    } finally {
      setPaymentBusy(false);
    }
  }

  async function removePayment() {
    if (!paymentDraft?._id) return;
    if (!window.confirm(`Delete "${paymentDraft.label}"?`)) return;

    try {
      const res = await fetch(`/api/payments?id=${paymentDraft._id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Could not delete the payment');
      setPayments((current) => current.filter((payment) => payment._id !== paymentDraft._id));
      setPaymentDraft(null);
    } catch (err) {
      console.error(err);
      setError('Could not delete the payment. Try again.');
    }
  }

  async function togglePaid(payment: Payment) {
    const paid = !payment.paid;
    setPayments((current) => current.map((entry) => (entry._id === payment._id ? { ...entry, paid } : entry)));

    try {
      const res = await fetch('/api/payments', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ _id: payment._id, paid })
      });
      if (!res.ok) throw new Error('Could not update the payment');
    } catch (err) {
      console.error(err);
      setPayments((current) => current.map((entry) => (entry._id === payment._id ? { ...entry, paid: payment.paid } : entry)));
      setError('Could not update the payment. Try again.');
    }
  }

  function exportCsv() {
    const rows: (string | number)[][] = [
      ['Category', 'Item', 'Estimated', 'Actual', 'Notes'],
      ...items
        .slice()
        .sort((a, b) => a.category.localeCompare(b.category) || a.item.localeCompare(b.item))
        .map((item) => [item.category, item.item, item.estimated, item.actual, item.notes]),
      [],
      ['Total', '', planned, spent, '']
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'wedding-budget.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return <div className="container">Loading the budget...</div>;
  }

  return (
    <div className="container" style={{ maxWidth: '1100px' }}>
      <style>{`
        .print-only { display: none; }
        .budget-row:hover { background: var(--bg-subtle); }
        .budget-cell-label { display: none; }
        @media (max-width: 700px) {
          .budget-cell-label { display: inline; font-size: 0.7rem; color: var(--text-muted); margin-right: 0.3rem; text-transform: uppercase; letter-spacing: 0.06em; }
        }
        @media print {
          .print-only { display: block; }
          .no-print { display: none !important; }
          .budget-sheet { box-shadow: none !important; border: none !important; padding: 0 !important; }
          body { background: #ffffff !important; }
        }
      `}</style>

      <div className="page-head" style={{ marginBottom: '1.25rem' }}>
        <div>
          <p className="eyebrow">Phase 1 · Planning &amp; legal</p>
          <h1>Budget tracker</h1>
          <p className="page-head-subtitle">
            {wedding.coupleNames ? `${wedding.coupleNames} · ` : ''}
            {wedding.weddingDate ? `${formatLongDate(wedding.weddingDate)} · ` : ''}
            Plan the money, then track what you spend.
          </p>
        </div>
        <div className="no-print" style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={() => setItemDraft(emptyItem())}>
            Add cost
          </button>
          <button type="button" className="btn btn-secondary" onClick={exportCsv} disabled={items.length === 0}>
            Export CSV
          </button>
          <Link href="/planner/vendors" className="btn btn-secondary">
            Vendors
          </Link>
        </div>
      </div>

      {error && (
        <div className="no-print" style={{ padding: '0.7rem 1rem', marginBottom: '1rem', borderRadius: 'var(--radius-md)', background: '#FDECEC', color: '#8C1D24', fontSize: '0.85rem' }}>
          {error}
        </div>
      )}

      <section className="card budget-sheet" style={{ padding: '1.5rem', marginBottom: '1.25rem' }}>
        <div className="print-only" style={{ marginBottom: '1rem', paddingBottom: '0.9rem', borderBottom: '1px solid var(--neutral-gray)' }}>
          <p style={{ fontSize: '0.68rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--gold)', fontWeight: 700 }}>
            Budget
          </p>
          <h2 style={{ fontSize: '1.4rem', marginTop: '0.2rem' }}>{wedding.coupleNames || 'Our wedding'}</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            {[formatLongDate(wedding.weddingDate, ''), wedding.venue].filter(Boolean).join(' · ')}
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(180px, 260px) minmax(160px, 200px) 1fr', gap: '1rem', alignItems: 'end' }}>
          <div>
            <label style={label} htmlFor="total-budget">Total budget</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ fontSize: '1.2rem', color: 'var(--text-secondary)' }}>$</span>
              <input
                id="total-budget"
                type="number"
                min={0}
                step={100}
                value={form.totalBudget || ''}
                onChange={(e) => setForm({ ...form, totalBudget: Number(e.target.value) || 0 })}
                placeholder="0"
                style={{ ...field, fontSize: '1.25rem', fontWeight: 700, fontFamily: 'var(--font-serif)' }}
              />
            </div>
          </div>

          <div>
            <label style={label} htmlFor="buffer">Buffer for hidden fees</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <input
                id="buffer"
                type="number"
                min={0}
                max={50}
                value={form.bufferPercent}
                onChange={(e) => setForm({ ...form, bufferPercent: Number(e.target.value) || 0 })}
                style={{ ...field, width: '90px' }}
              />
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>% · adds {money(form.totalBudget * (form.bufferPercent / 100))}</span>
            </div>
          </div>

          <div className="no-print" style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={saveSettings} disabled={settingsStatus === 'saving'}>
              {settingsStatus === 'saving' ? 'Saving...' : 'Save plan'}
            </button>
            {settingsStatus === 'saved' && <span style={{ fontSize: '0.82rem', color: 'var(--success)' }}>Saved.</span>}
            {settingsStatus === 'error' && <span style={{ fontSize: '0.82rem', color: 'var(--danger)' }}>Could not save.</span>}
          </div>
        </div>

        <div style={{ marginTop: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
            <span>Spent {money(spent)}</span>
            <span>Plan {money(planFor)} · budget {money(totalBudget)}</span>
          </div>
          <div style={{ position: 'relative', height: '12px', borderRadius: '999px', background: 'var(--bg-secondary)', border: '1px solid var(--neutral-gray)', overflow: 'hidden' }}>
            <div style={{ width: `${progress}%`, height: '100%', background: spent > totalBudget ? '#B45309' : 'var(--accent-primary)' }} />
            {budgetMark > 0 && budgetMark < 100 && (
              <span style={{ position: 'absolute', top: 0, bottom: 0, left: `${budgetMark}%`, width: '2px', background: 'var(--text-secondary)' }} />
            )}
          </div>
          <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.35rem' }}>
            The line marks your budget. The rest of the bar is the {bufferPercent}% buffer.
          </p>
        </div>
      </section>

      <div className="stat-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
        {[
          { label: 'Planned', value: money(planned), note: `${items.length} cost ${items.length === 1 ? 'line' : 'lines'}` },
          { label: 'Spent', value: money(spent), note: 'actual, from line items' },
          { label: 'Remaining cash', value: money(remainingCash), note: 'budget minus spent' },
          { label: 'Safe to spend', value: money(safeToSpend), note: 'left before the plan ends' },
          { label: 'Cost per guest', value: costPerGuest === null ? '—' : money(costPerGuest), note: seats ? `${seats} seats confirmed` : 'no confirmed guests' },
          { label: 'Still to pay', value: money(unpaidTotal), note: `${unpaid.length} unpaid ${unpaid.length === 1 ? 'payment' : 'payments'}` }
        ].map((stat) => (
          <div key={stat.label} className="card" style={{ padding: '1rem' }}>
            <p style={label}>{stat.label}</p>
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', margin: 0, color: stat.label === 'Remaining cash' && remainingCash < 0 ? 'var(--danger)' : 'var(--text-primary)' }}>
              {stat.value}
            </p>
            <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>{stat.note}</p>
          </div>
        ))}
      </div>

      <div style={{ padding: '0.85rem 1rem', borderRadius: 'var(--radius-md)', border: `1px solid ${health.border}`, background: health.background, marginBottom: '1.25rem' }}>
        <p style={{ fontSize: '0.88rem', fontWeight: 600, color: health.color }}>{health.text}</p>
        {health.note && <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>{health.note}</p>}
      </div>

      <section className="card" style={{ padding: '1.5rem', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.3rem' }}>Costs</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Grouped by category. Edit an estimate or add the real amount after you pay.
            </p>
          </div>
          <button type="button" className="btn btn-secondary no-print" onClick={() => setItemDraft(emptyItem())}>
            Add cost
          </button>
        </div>

        {items.length === 0 ? (
          <div style={{ padding: '2rem 1.25rem', textAlign: 'center', border: '1px dashed var(--neutral-gray)', borderRadius: 'var(--radius-md)' }}>
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', marginBottom: '0.35rem' }}>No costs yet</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
              Add your first cost. Start with the venue, food or rings.
            </p>
            <button type="button" className="btn btn-primary no-print" onClick={() => setItemDraft(emptyItem())}>
              Add first cost
            </button>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '1.5rem' }}>
            {categories.map((category) => {
              const catItems = grouped[category];
              const catPlanned = catItems.reduce((total, item) => total + item.estimated, 0);
              const catSpent = catItems.reduce((total, item) => total + item.actual, 0);
              const catProgress = catPlanned > 0 ? Math.min(100, (catSpent / catPlanned) * 100) : catSpent > 0 ? 100 : 0;

              return (
                <div key={category}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <h3 style={{ fontSize: '1.02rem' }}>{category}</h3>
                      {catPlanned > 0 && catSpent > catPlanned && (
                        <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', color: '#B42318', background: '#FDECEC', padding: '0.12rem 0.5rem', borderRadius: '999px' }}>
                          Over plan
                        </span>
                      )}
                      {catPlanned === 0 && catSpent > 0 && (
                        <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', color: '#B45309', background: '#FEF3C7', padding: '0.12rem 0.5rem', borderRadius: '999px' }}>
                          No plan
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      Planned {money(catPlanned)} · Spent {money(catSpent)}
                      {catPlanned !== catSpent && <> · {catSpent > catPlanned ? 'over' : 'under'} {money(Math.abs(catPlanned - catSpent))}</>}
                    </span>
                  </div>

                  <div style={{ height: '6px', background: 'var(--bg-secondary)', borderRadius: '999px', overflow: 'hidden', margin: '0.4rem 0 0.5rem' }}>
                    <div style={{ width: `${catProgress}%`, height: '100%', background: catSpent > catPlanned && catPlanned > 0 ? '#B45309' : 'var(--accent-primary)' }} />
                  </div>

                  <div>
                    {catItems.map((item) => {
                      const variance = item.actual - item.estimated;
                      return (
                        <div
                          key={item._id}
                          className="budget-row"
                          style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 110px 110px 90px 50px', gap: '0.4rem', alignItems: 'center', padding: '0.55rem 0.25rem', borderBottom: '1px solid var(--neutral-gray)' }}
                        >
                          <div>
                            <p style={{ fontSize: '0.9rem', fontWeight: 600 }}>{item.item}</p>
                            {item.notes && <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>{item.notes}</p>}
                          </div>
                          <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', textAlign: 'right' }}><span className="budget-cell-label">Est</span>{money(item.estimated)}</div>
                          <div style={{ fontSize: '0.84rem', fontWeight: 600, textAlign: 'right' }}><span className="budget-cell-label">Spent</span>{money(item.actual)}</div>
                          <div style={{ fontSize: '0.76rem', textAlign: 'right', color: variance > 0 ? 'var(--danger)' : 'var(--text-secondary)' }}>
                            <span className="budget-cell-label">Diff</span>
                            {item.actual || item.estimated ? `${variance > 0 ? '+' : variance < 0 ? '-' : ''}${money(Math.abs(variance))}` : '—'}
                          </div>
                          <div className="no-print" style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              onClick={() => setItemDraft({ ...item })}
                              style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer' }}
                            >
                              Edit
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '0.5rem', fontWeight: 700, fontSize: '0.9rem' }}>
              <span>Total</span>
              <span>Planned {money(planned)} · Spent {money(spent)}</span>
            </div>
          </div>
        )}
      </section>

      <section className="card" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '1rem', flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ fontSize: '1.3rem' }}>Payment schedule</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Deposits and final payments. This is separate from money already spent on line items.
            </p>
          </div>
          <button type="button" className="btn btn-secondary no-print" onClick={() => setPaymentDraft(emptyPayment())}>
            Add payment
          </button>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', margin: '0.85rem 0 1rem' }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 600, padding: '0.2rem 0.6rem', borderRadius: '999px', background: 'var(--accent-secondary)', color: 'var(--accent-hover)' }}>
            {unpaid.length} unpaid · {money(unpaidTotal)}
          </span>
          {overdue.length > 0 && (
            <span style={{ fontSize: '0.78rem', fontWeight: 600, padding: '0.2rem 0.6rem', borderRadius: '999px', background: '#FDECEC', color: '#B42318' }}>
              {overdue.length} late
            </span>
          )}
        </div>

        {payments.length === 0 ? (
          <div style={{ padding: '1.5rem 1.25rem', textAlign: 'center', border: '1px dashed var(--neutral-gray)', borderRadius: 'var(--radius-md)' }}>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '0.85rem' }}>
              No payments yet. Add a deposit or a final bill to keep the due dates in view.
            </p>
            <button type="button" className="btn btn-primary no-print" onClick={() => setPaymentDraft(emptyPayment())}>
              Add first payment
            </button>
          </div>
        ) : (
          <div>
            {sortedPayments.map((payment) => {
              const due = dueInfo(payment.dueDate);
              return (
                <div key={payment._id} style={{ padding: '0.7rem 0.15rem', borderBottom: '1px solid rgba(0,0,0,0.06)', opacity: payment.paid ? 0.65 : 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.92rem', textDecoration: payment.paid ? 'line-through' : 'none' }}>{payment.label}</div>
                      {payment.vendor && <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>{payment.vendor}</div>}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{money(payment.amount)}</div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>{shortDate(payment.dueDate)}</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.35rem' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 600, padding: '0.18rem 0.55rem', borderRadius: '999px', color: payment.paid ? '#2E7D32' : due.color, background: payment.paid ? '#E9F5EC' : due.bg }}>
                      {payment.paid ? 'Paid' : due.text}
                    </span>
                    <div className="no-print" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <button
                        type="button"
                        onClick={() => togglePaid(payment)}
                        className="btn btn-secondary"
                        style={{ padding: '0.22rem 0.55rem', fontSize: '0.74rem' }}
                      >
                        {payment.paid ? 'Mark unpaid' : 'Mark paid'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentDraft({ ...payment })}
                        style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', fontSize: '0.76rem', fontWeight: 600, cursor: 'pointer' }}
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {itemDraft && (
        <div
          onClick={() => setItemDraft(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(32, 22, 54, 0.45)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '1rem' }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit cost"
            onClick={(e) => e.stopPropagation()}
            style={{ background: '#ffffff', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: '560px', maxHeight: '90vh', overflowY: 'auto', padding: '1.75rem' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h2 style={{ fontSize: '1.35rem' }}>{itemDraft._id ? 'Edit cost' : 'New cost'}</h2>
              <button type="button" onClick={() => setItemDraft(null)} aria-label="Close" style={{ background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer', color: 'var(--text-secondary)' }}>×</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={label} htmlFor="cost-name">What is it?</label>
                <input
                  id="cost-name"
                  value={itemDraft.item}
                  onChange={(e) => setItemDraft({ ...itemDraft, item: e.target.value })}
                  placeholder="Venue deposit, photographer, rings..."
                  style={field}
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={label} htmlFor="cost-category">Category</label>
                <input
                  id="cost-category"
                  list="budget-categories"
                  value={itemDraft.category}
                  onChange={(e) => setItemDraft({ ...itemDraft, category: e.target.value })}
                  placeholder="Venue, Catering, Misc..."
                  style={field}
                />
                <datalist id="budget-categories">
                  {CATEGORIES.map((category) => <option key={category} value={category} />)}
                </datalist>
              </div>

              <div>
                <label style={label} htmlFor="cost-estimate">Estimated</label>
                <input
                  id="cost-estimate"
                  type="number"
                  min={0}
                  step={25}
                  value={itemDraft.estimated || ''}
                  onChange={(e) => setItemDraft({ ...itemDraft, estimated: Number(e.target.value) || 0 })}
                  placeholder="0"
                  style={field}
                />
              </div>

              <div>
                <label style={label} htmlFor="cost-actual">Spent so far</label>
                <input
                  id="cost-actual"
                  type="number"
                  min={0}
                  step={25}
                  value={itemDraft.actual || ''}
                  onChange={(e) => setItemDraft({ ...itemDraft, actual: Number(e.target.value) || 0 })}
                  placeholder="0"
                  style={field}
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={label} htmlFor="cost-notes">Notes</label>
                <textarea
                  id="cost-notes"
                  value={itemDraft.notes}
                  onChange={(e) => setItemDraft({ ...itemDraft, notes: e.target.value })}
                  placeholder="What is included, deposit paid, quote date..."
                  rows={3}
                  maxLength={500}
                  style={{ ...field, resize: 'vertical', lineHeight: 1.5 }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginTop: '1.5rem' }}>
              <div>
                {itemDraft._id && (
                  <button type="button" onClick={removeItem} style={{ background: 'none', border: 'none', color: 'var(--danger)', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', padding: 0 }}>
                    Delete cost
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setItemDraft(null)}>Cancel</button>
                <button type="button" className="btn btn-primary" onClick={saveItem} disabled={itemBusy}>
                  {itemBusy ? 'Saving...' : 'Save cost'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {paymentDraft && (
        <div
          onClick={() => setPaymentDraft(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(32, 22, 54, 0.45)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '1rem' }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit payment"
            onClick={(e) => e.stopPropagation()}
            style={{ background: '#ffffff', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: '520px', maxHeight: '90vh', overflowY: 'auto', padding: '1.75rem' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h2 style={{ fontSize: '1.35rem' }}>{paymentDraft._id ? 'Edit payment' : 'New payment'}</h2>
              <button type="button" onClick={() => setPaymentDraft(null)} aria-label="Close" style={{ background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer', color: 'var(--text-secondary)' }}>×</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={label} htmlFor="payment-label">What is it?</label>
                <input
                  id="payment-label"
                  value={paymentDraft.label}
                  onChange={(e) => setPaymentDraft({ ...paymentDraft, label: e.target.value })}
                  placeholder="Venue deposit, final catering bill..."
                  style={field}
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={label} htmlFor="payment-vendor">Vendor</label>
                <input
                  id="payment-vendor"
                  list="payment-vendors"
                  value={paymentDraft.vendor}
                  onChange={(e) => setPaymentDraft({ ...paymentDraft, vendor: e.target.value })}
                  placeholder="Name of the vendor"
                  style={field}
                />
                <datalist id="payment-vendors">
                  {vendorNames.map((name) => <option key={name} value={name} />)}
                </datalist>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                  Pick a vendor to link this bill to its vendor card.
                </p>
              </div>

              <div>
                <label style={label} htmlFor="payment-amount">Amount</label>
                <input
                  id="payment-amount"
                  type="number"
                  min={0}
                  step={25}
                  value={paymentDraft.amount || ''}
                  onChange={(e) => setPaymentDraft({ ...paymentDraft, amount: Number(e.target.value) || 0 })}
                  placeholder="0"
                  style={field}
                />
              </div>

              <div>
                <label style={label} htmlFor="payment-date">Due date</label>
                <input
                  id="payment-date"
                  type="date"
                  value={paymentDraft.dueDate}
                  onChange={(e) => setPaymentDraft({ ...paymentDraft, dueDate: e.target.value })}
                  style={field}
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.88rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={paymentDraft.paid}
                    onChange={(e) => setPaymentDraft({ ...paymentDraft, paid: e.target.checked })}
                  />
                  Already paid
                </label>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginTop: '1.5rem' }}>
              <div>
                {paymentDraft._id && (
                  <button type="button" onClick={removePayment} style={{ background: 'none', border: 'none', color: 'var(--danger)', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', padding: 0 }}>
                    Delete payment
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setPaymentDraft(null)}>Cancel</button>
                <button type="button" className="btn btn-primary" onClick={savePayment} disabled={paymentBusy}>
                  {paymentBusy ? 'Saving...' : 'Save payment'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
