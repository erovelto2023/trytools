"use client";

import { useEffect, useRef, useState } from 'react';
import { formatLongDate } from '@/planner/lib/format';
import {
  EMPTY_SETTINGS,
  SHOT_PHASES,
  STARTER_FAMILY,
  STARTER_SHOTS,
  newId
} from '@/planner/lib/photo-video';
import type { FamilyPhoto, MediaSettings, Shot, ShotPhase } from '@/planner/lib/photo-video';

type Wedding = {
  coupleNames: string;
  weddingDate: string;
  venue: string;
};

const EMPTY_WEDDING: Wedding = { coupleNames: '', weddingDate: '', venue: '' };

const EMPTY_SHOT: { phase: ShotPhase; label: string; time: string; notes: string; must: boolean } = {
  phase: 'Getting ready',
  label: '',
  time: '',
  notes: '',
  must: false
};

export default function PhotoVideoPage() {
  const [shots, setShots] = useState<Shot[]>([]);
  const [family, setFamily] = useState<FamilyPhoto[]>([]);
  const [settings, setSettings] = useState<MediaSettings>(EMPTY_SETTINGS);
  const [wedding, setWedding] = useState<Wedding>(EMPTY_WEDDING);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [showAdd, setShowAdd] = useState(false);
  const [draft, setDraft] = useState(EMPTY_SHOT);
  const [newFamily, setNewFamily] = useState('');
  const [showBrief, setShowBrief] = useState(false);

  const stateRef = useRef({ shots, family, settings });
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shotInput = useRef<HTMLInputElement | null>(null);
  stateRef.current = { shots, family, settings };

  useEffect(() => {
    async function load() {
      try {
        const [planRes, weddingRes] = await Promise.all([fetch('/api/photo-video'), fetch('/api/wedding')]);
        const plan = await planRes.json();
        if (!planRes.ok) throw new Error(plan?.error || 'Could not load the photo plan');

        if (Array.isArray(plan.shots)) setShots(plan.shots);
        if (Array.isArray(plan.family)) setFamily(plan.family);
        if (plan.settings) setSettings({ ...EMPTY_SETTINGS, ...plan.settings });
        if (weddingRes.ok) {
          const data = await weddingRes.json();
          setWedding({ ...EMPTY_WEDDING, ...data });
        }
      } catch (err) {
        console.error(err);
        setError('Could not load your photo plan. Reload the page to try again.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, []);

  function queueSave() {
    setSaveState('saving');
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        const response = await fetch('/api/photo-video', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(stateRef.current)
        });
        if (!response.ok) {
          const data = await response.json().catch(() => null);
          throw new Error(data?.error || 'Could not save');
        }
        setSaveState('saved');
        setError('');
      } catch (err) {
        console.error(err);
        setSaveState('error');
        setError(err instanceof Error ? err.message : 'Could not save your photo plan. Try again.');
      }
    }, 450);
  }

  const grouped = SHOT_PHASES.map((phase) => ({
    phase,
    shots: shots.filter((shot) => shot.phase === phase)
  })).filter((group) => group.shots.length > 0);

  const mustShots = shots.filter((shot) => shot.must).length;
  const photographerLine = [settings.photographerName, settings.photographerContact].filter(Boolean).join(' · ');
  const videographerLine = [settings.videographerName, settings.videographerContact].filter(Boolean).join(' · ');
  const coverage = [settings.coverageStart, settings.coverageEnd].filter(Boolean).join(' – ');

  function openAdd() {
    setShowAdd(true);
    setDraft(EMPTY_SHOT);
    setTimeout(() => shotInput.current?.focus(), 0);
  }

  function addShot() {
    if (!draft.label.trim()) {
      setError('Add a shot description.');
      return;
    }
    setShots((current) => [
      ...current,
      {
        id: newId(),
        label: draft.label.trim().slice(0, 140),
        phase: draft.phase,
        time: draft.time.trim().slice(0, 40),
        notes: draft.notes.trim().slice(0, 300),
        must: draft.must
      }
    ]);
    setDraft({ ...EMPTY_SHOT, phase: draft.phase, time: draft.time });
    setError('');
    setNotice('');
    queueSave();
    setTimeout(() => shotInput.current?.focus(), 0);
  }

  function updateShot(id: string, patch: Partial<Shot>) {
    setShots((current) => current.map((shot) => (shot.id === id ? { ...shot, ...patch } : shot)));
    queueSave();
  }

  function removeShot(shot: Shot) {
    if (!window.confirm(`Remove “${shot.label}”?`)) return;
    setShots((current) => current.filter((entry) => entry.id !== shot.id));
    queueSave();
  }

  function addStarterShots() {
    if (shots.length) return;
    setShots(
      STARTER_SHOTS.map((option) => ({
        id: newId(),
        label: option.label,
        phase: option.phase,
        time: '',
        notes: option.notes || '',
        must: Boolean(option.must)
      }))
    );
    setShowAdd(false);
    queueSave();
  }

  function addStarterFamily() {
    if (family.length) return;
    setFamily(STARTER_FAMILY.map((label) => ({ id: newId('fp'), label })));
    queueSave();
  }

  function addFamily() {
    const label = newFamily.trim();
    if (!label) return;
    setFamily((current) => [...current, { id: newId('fp'), label: label.slice(0, 140) }]);
    setNewFamily('');
    queueSave();
  }

  function updateFamily(id: string, label: string) {
    setFamily((current) => current.map((person) => (person.id === id ? { ...person, label } : person)));
    queueSave();
  }

  function removeFamily(person: FamilyPhoto) {
    setFamily((current) => current.filter((entry) => entry.id !== person.id));
    queueSave();
  }

  function updateSettings(patch: Partial<MediaSettings>) {
    setSettings((current) => ({ ...current, ...patch }));
    queueSave();
  }

  function briefText() {
    const lines: string[] = [];
    lines.push(wedding.coupleNames ? `${wedding.coupleNames} — photo and video brief` : 'Photo and video brief');
    if (wedding.weddingDate) lines.push(`Date: ${formatLongDate(wedding.weddingDate)}`);
    if (wedding.venue) lines.push(`Venue: ${wedding.venue}`);
    if (photographerLine) lines.push(`Photographer: ${photographerLine}`);
    if (videographerLine) lines.push(`Videographer: ${videographerLine}`);
    if (coverage) lines.push(`Coverage: ${coverage}`);
    if (settings.firstLook) lines.push(`First look: ${settings.firstLook}`);
    if (settings.sunset) lines.push(`Sunset: ${settings.sunset}`);
    lines.push(`Second shooter: ${settings.secondShooter}`);

    grouped.forEach((group) => {
      lines.push('');
      lines.push(group.phase.toUpperCase());
      group.shots.forEach((shot) => {
        const time = shot.time ? `${shot.time} — ` : '';
        lines.push(`- ${time}${shot.label}${shot.must ? ' (must-have)' : ''}${shot.notes ? ` — ${shot.notes}` : ''}`);
      });
    });

    lines.push('');
    lines.push('FAMILY PHOTO GROUPS');
    if (!family.length) lines.push('- None yet');
    family.forEach((person) => lines.push(`- ${person.label}`));

    if (settings.notes) {
      lines.push('');
      lines.push('NOTES FOR THE PHOTO TEAM');
      lines.push(settings.notes);
    }

    return lines.join('\n');
  }

  async function copyBrief() {
    const text = briefText();

    try {
      await navigator.clipboard.writeText(text);
      setNotice('Copied the photo brief. Paste it into an email or message.');
      return;
    } catch (err) {
      console.error(err);
    }

    // Some browsers block the clipboard API. Use the older copy command.
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.top = '0';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(area);
      if (copied) {
        setNotice('Copied the photo brief. Paste it into an email or message.');
        return;
      }
    } catch (err) {
      console.error(err);
    }

    setShowBrief(true);
  }

  if (loading) {
    return <div className="container">Loading photo plan...</div>;
  }

  return (
    <div className="container" style={{ maxWidth: '1150px' }}>
      <style>{`
        .print-only { display: none; }
        .pv-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1rem; align-items: start; }
        .pv-card { padding: 1.15rem; }
        .pv-field { width: 100%; padding: 0.55rem 0.65rem; border: 1px solid var(--neutral-gray); border-radius: var(--radius-md); background: var(--bg-primary); font-size: 0.88rem; font-family: inherit; color: inherit; min-width: 0; }
        .pv-field:focus { outline: 2px solid var(--accent-ring); border-color: var(--accent-primary); }
        .pv-label { display: block; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text-secondary); margin-bottom: 0.3rem; }
        .pv-two { display: grid; grid-template-columns: 1fr 1fr; gap: 0.55rem; }
        .pv-group + .pv-group { margin-top: 1rem; }
        .pv-group-head { display: flex; justify-content: space-between; align-items: baseline; gap: 0.75rem; margin-bottom: 0.3rem; }
        .pv-group-head h3 { font-size: 0.72rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--gold); font-family: var(--font-family); font-weight: 700; }
        .pv-group-count { font-size: 0.7rem; color: var(--text-muted); }
        .pv-shot { display: grid; grid-template-columns: 92px minmax(0, 1.3fr) minmax(0, 1fr) auto auto; gap: 0.3rem; align-items: center; border-bottom: 1px solid var(--neutral-gray); padding: 0.3rem 0; }
        .pv-shot:last-child { border-bottom: none; }
        .pv-shot-input { width: 100%; border: 1px solid transparent; background: transparent; padding: 0.4rem 0.45rem; border-radius: 8px; font-size: 0.84rem; font-family: inherit; color: inherit; min-width: 0; }
        .pv-shot-input:hover { border-color: var(--neutral-gray); background: #ffffff; }
        .pv-shot-input:focus { outline: none; border-color: var(--accent-primary); background: #ffffff; box-shadow: 0 0 0 2px var(--accent-ring); }
        .pv-shot-time { font-weight: 600; }
        .pv-shot-label { font-weight: 600; }
        .pv-note { color: var(--text-secondary); }
        .pv-must { display: flex; align-items: center; gap: 0.3rem; font-size: 0.72rem; color: var(--text-secondary); white-space: nowrap; cursor: pointer; }
        .pv-must input { accent-color: var(--accent-primary); }
        .pv-icon { display: grid; place-items: center; width: 26px; height: 26px; border: none; border-radius: 7px; background: transparent; color: var(--text-muted); font-size: 0.9rem; cursor: pointer; flex-shrink: 0; }
        .pv-icon:hover { background: var(--neutral-soft); color: var(--text-primary); }
        .pv-add-grid { display: grid; grid-template-columns: 150px minmax(0, 2fr) 110px minmax(0, 1.4fr); gap: 0.5rem; align-items: end; }
        .pv-add-actions { display: flex; gap: 0.5rem; align-items: center; justify-content: flex-end; margin-top: 0.6rem; }
        .pv-family-row { display: flex; align-items: center; gap: 0.35rem; border-bottom: 1px solid var(--neutral-gray); padding: 0.15rem 0; }
        .pv-family-row:last-child { border-bottom: none; }
        .pv-family-add { display: flex; gap: 0.45rem; margin-top: 0.6rem; }
        .pv-empty { padding: 1.5rem 1rem; text-align: center; border: 1px dashed var(--neutral-gray); border-radius: var(--radius-md); }
        .pv-print-table { width: 100%; border-collapse: collapse; font-size: 8.5pt; }
        .pv-print-table th, .pv-print-table td { border-bottom: 1px solid #ddd; padding: 3.5pt 4pt; text-align: left; vertical-align: top; }
        .pv-print-table th { font-size: 7pt; background: #f7f7f7; }
        .pv-print-list { margin: 0; padding-left: 15pt; font-size: 9.5pt; line-height: 1.45; }
        @media (max-width: 980px) {
          .pv-grid { grid-template-columns: 1fr; }
        }
        @media (max-width: 720px) {
          .pv-two, .pv-add-grid { grid-template-columns: 1fr; }
          .pv-shot { grid-template-columns: 68px minmax(0, 1fr) auto auto; }
          .pv-shot .pv-note { grid-column: 1 / -1; }
          .pv-add-actions { justify-content: flex-start; }
        }
        @media print {
          @page { size: A4 landscape; margin: 12mm; }
          .print-only { display: block !important; }
          .pv-screen { display: none !important; }
          .pv-print-table thead { display: table-header-group; }
          .pv-print-table tr { break-inside: avoid; }
          .pv-print-group { break-inside: avoid; }
          .pv-print-head { break-after: avoid; }
          .pv-print-columns > div { break-inside: avoid; }
          .pv-print-notes { break-inside: avoid; }
          .pv-print-list { list-style: disc outside; }
        }
      `}</style>

      <div className="pv-screen">
        <div className="page-head" style={{ marginBottom: '1.25rem' }}>
          <div>
            <p className="eyebrow">Phase 2 · Design &amp; media</p>
            <h1>Photo &amp; video</h1>
            <p className="page-head-subtitle">
              Build one shot list for your photographer and videographer.
            </p>
          </div>
          <div className="no-print" style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: '0.76rem', color: saveState === 'error' ? 'var(--danger)' : 'var(--text-secondary)' }}>
              {saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved' : saveState === 'error' ? 'Not saved' : ''}
            </span>
            <button type="button" className="btn btn-primary" onClick={openAdd}>
              Add shot
            </button>
            <button type="button" className="btn btn-secondary" onClick={copyBrief}>
              Copy for vendors
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
              Print / PDF
            </button>
          </div>
        </div>

        {error && (
          <div className="no-print" style={{ padding: '0.7rem 1rem', marginBottom: '1rem', borderRadius: 'var(--radius-md)', background: '#FDECEC', color: '#8C1D24', fontSize: '0.85rem' }}>
            {error}
          </div>
        )}
        {notice && (
          <div className="no-print" style={{ padding: '0.55rem 1rem', marginBottom: '1rem', borderRadius: 'var(--radius-md)', background: 'var(--bg-subtle)', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>
            {notice}
          </div>
        )}

        <div className="stat-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
          {[
            { name: 'Shots planned', value: String(shots.length), note: shots.length ? `${mustShots} must-have` : 'add the key shots' },
            { name: 'Family photos', value: String(family.length), note: family.length ? 'groups to gather' : 'add the groups' },
            { name: 'Coverage', value: coverage || 'Not set', note: 'photo team hours' },
            { name: 'Photographer', value: settings.photographerName ? 'Added' : 'Not set', note: settings.photographerName || 'add a name and contact' }
          ].map((stat) => (
            <div key={stat.name} className="card" style={{ padding: '1rem' }}>
              <p className="pv-label">{stat.name}</p>
              <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', margin: 0, lineHeight: 1.25 }}>{stat.value}</p>
              <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>{stat.note}</p>
            </div>
          ))}
        </div>

        <section className="card pv-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'baseline', marginBottom: '0.75rem' }}>
              <div>
                <h2 style={{ fontSize: '1.2rem' }}>Shot list</h2>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  The photos that matter. Tick Must for the ones you cannot skip.
                </p>
              </div>
              {shots.length > 0 && (
                <button type="button" className="btn btn-secondary no-print" style={{ padding: '0.3rem 0.7rem', fontSize: '0.78rem' }} onClick={openAdd}>
                  Add shot
                </button>
              )}
            </div>

            {showAdd && (
              <div className="no-print" style={{ border: '1px solid var(--neutral-gray)', borderRadius: 'var(--radius-md)', background: 'var(--bg-subtle)', padding: '0.75rem', marginBottom: '0.9rem' }}>
                <div className="pv-add-grid">
                  <div>
                    <label className="pv-label" htmlFor="pv-draft-phase">Part of the day</label>
                    <select
                      id="pv-draft-phase"
                      className="pv-field"
                      value={draft.phase}
                      onChange={(event) => setDraft({ ...draft, phase: event.target.value as ShotPhase })}
                    >
                      {SHOT_PHASES.map((phase) => <option key={phase} value={phase}>{phase}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="pv-label" htmlFor="pv-draft-label">Shot</label>
                    <input
                      id="pv-draft-label"
                      ref={shotInput}
                      className="pv-field"
                      value={draft.label}
                      onChange={(event) => setDraft({ ...draft, label: event.target.value.slice(0, 140) })}
                      onKeyDown={(event) => { if (event.key === 'Enter') addShot(); }}
                      placeholder="Bride with her grandparents"
                    />
                  </div>
                  <div>
                    <label className="pv-label" htmlFor="pv-draft-time">Time</label>
                    <input
                      id="pv-draft-time"
                      className="pv-field"
                      value={draft.time}
                      onChange={(event) => setDraft({ ...draft, time: event.target.value.slice(0, 40) })}
                      placeholder="3:30 PM"
                    />
                  </div>
                  <div>
                    <label className="pv-label" htmlFor="pv-draft-notes">Note</label>
                    <input
                      id="pv-draft-notes"
                      className="pv-field"
                      value={draft.notes}
                      onChange={(event) => setDraft({ ...draft, notes: event.target.value.slice(0, 300) })}
                      placeholder="Wide shot, near the garden"
                    />
                  </div>
                </div>
                <div className="pv-add-actions">
                  <label className="pv-must">
                    <input type="checkbox" checked={draft.must} onChange={(event) => setDraft({ ...draft, must: event.target.checked })} />
                    Must-have
                  </label>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
                  <button type="button" className="btn btn-primary" onClick={addShot}>Add shot</button>
                </div>
              </div>
            )}

            {shots.length === 0 ? (
              <div className="pv-empty">
                <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.05rem', marginBottom: '0.3rem' }}>No shots yet</p>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '0.8rem' }}>
                  Start with a common list, then remove or change what does not fit.
                </p>
                <div className="no-print" style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary" onClick={addStarterShots}>Add the starter list</button>
                  <button type="button" className="btn btn-secondary" onClick={openAdd}>Add your first shot</button>
                </div>
              </div>
            ) : (
              grouped.map((group) => (
                <div key={group.phase} className="pv-group">
                  <div className="pv-group-head">
                    <h3>{group.phase}</h3>
                    <span className="pv-group-count">
                      {group.shots.length} {group.shots.length === 1 ? 'shot' : 'shots'}
                    </span>
                  </div>
                  {group.shots.map((shot) => (
                    <div key={shot.id} className="pv-shot">
                      <input
                        className="pv-shot-input pv-shot-time"
                        value={shot.time}
                        onChange={(event) => updateShot(shot.id, { time: event.target.value.slice(0, 40) })}
                        placeholder="Time"
                        aria-label={`Time for ${shot.label || 'shot'}`}
                      />
                      <input
                        className="pv-shot-input pv-shot-label"
                        value={shot.label}
                        onChange={(event) => updateShot(shot.id, { label: event.target.value.slice(0, 140) })}
                        placeholder="Shot"
                        aria-label="Shot description"
                      />
                      <input
                        className="pv-shot-input pv-note"
                        value={shot.notes}
                        onChange={(event) => updateShot(shot.id, { notes: event.target.value.slice(0, 300) })}
                        placeholder="Add note"
                        aria-label={`Note for ${shot.label || 'shot'}`}
                      />
                      <label className="pv-must no-print" title="Mark as must-have">
                        <input
                          type="checkbox"
                          checked={shot.must}
                          onChange={(event) => updateShot(shot.id, { must: event.target.checked })}
                        />
                        Must
                      </label>
                      <button
                        type="button"
                        className="pv-icon no-print"
                        title="Remove shot"
                        aria-label={`Remove ${shot.label || 'shot'}`}
                        onClick={() => removeShot(shot)}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              ))
            )}
          </section>

        <div className="pv-grid" style={{ marginTop: '1rem' }}>
            <section className="card pv-card">
              <h2 style={{ fontSize: '1.2rem', marginBottom: '0.25rem' }}>Day plan</h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
                Contacts and times the photo team needs.
              </p>

              <div className="pv-two">
                <div>
                  <label className="pv-label" htmlFor="pv-photographer">Photographer</label>
                  <input
                    id="pv-photographer"
                    className="pv-field"
                    value={settings.photographerName}
                    onChange={(event) => updateSettings({ photographerName: event.target.value.slice(0, 120) })}
                    placeholder="Name or studio"
                  />
                </div>
                <div>
                  <label className="pv-label" htmlFor="pv-photographer-contact">Photographer contact</label>
                  <input
                    id="pv-photographer-contact"
                    className="pv-field"
                    value={settings.photographerContact}
                    onChange={(event) => updateSettings({ photographerContact: event.target.value.slice(0, 200) })}
                    placeholder="Phone or email"
                  />
                </div>
                <div>
                  <label className="pv-label" htmlFor="pv-videographer">Videographer</label>
                  <input
                    id="pv-videographer"
                    className="pv-field"
                    value={settings.videographerName}
                    onChange={(event) => updateSettings({ videographerName: event.target.value.slice(0, 120) })}
                    placeholder="Name or studio"
                  />
                </div>
                <div>
                  <label className="pv-label" htmlFor="pv-videographer-contact">Videographer contact</label>
                  <input
                    id="pv-videographer-contact"
                    className="pv-field"
                    value={settings.videographerContact}
                    onChange={(event) => updateSettings({ videographerContact: event.target.value.slice(0, 200) })}
                    placeholder="Phone or email"
                  />
                </div>
                <div>
                  <label className="pv-label" htmlFor="pv-coverage-start">Coverage starts</label>
                  <input
                    id="pv-coverage-start"
                    className="pv-field"
                    value={settings.coverageStart}
                    onChange={(event) => updateSettings({ coverageStart: event.target.value.slice(0, 60) })}
                    placeholder="1:00 PM"
                  />
                </div>
                <div>
                  <label className="pv-label" htmlFor="pv-coverage-end">Coverage ends</label>
                  <input
                    id="pv-coverage-end"
                    className="pv-field"
                    value={settings.coverageEnd}
                    onChange={(event) => updateSettings({ coverageEnd: event.target.value.slice(0, 60) })}
                    placeholder="11:00 PM"
                  />
                </div>
                <div>
                  <label className="pv-label" htmlFor="pv-first-look">First look</label>
                  <input
                    id="pv-first-look"
                    className="pv-field"
                    value={settings.firstLook}
                    onChange={(event) => updateSettings({ firstLook: event.target.value.slice(0, 60) })}
                    placeholder="3:00 PM"
                  />
                </div>
                <div>
                  <label className="pv-label" htmlFor="pv-sunset">Sunset</label>
                  <input
                    id="pv-sunset"
                    className="pv-field"
                    value={settings.sunset}
                    onChange={(event) => updateSettings({ sunset: event.target.value.slice(0, 60) })}
                    placeholder="7:45 PM"
                  />
                </div>
              </div>

              <div style={{ marginTop: '0.55rem' }}>
                <label className="pv-label" htmlFor="pv-second-shooter">Second shooter</label>
                <select
                  id="pv-second-shooter"
                  className="pv-field"
                  value={settings.secondShooter}
                  onChange={(event) => {
                    const value = event.target.value;
                    updateSettings({ secondShooter: value === 'Yes' || value === 'No' ? value : 'Not sure' });
                  }}
                >
                  <option>Yes</option>
                  <option>No</option>
                  <option>Not sure</option>
                </select>
              </div>

              <div style={{ marginTop: '0.55rem' }}>
                <label className="pv-label" htmlFor="pv-notes">Notes for the photo team</label>
                <textarea
                  id="pv-notes"
                  className="pv-field"
                  value={settings.notes}
                  onChange={(event) => updateSettings({ notes: event.target.value.slice(0, 2000) })}
                  rows={3}
                  placeholder="Family names, sensitive family situations, photo rules, must-have backgrounds…"
                  style={{ resize: 'vertical', lineHeight: 1.5 }}
                />
              </div>
            </section>

            <section className="card pv-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.75rem', marginBottom: '0.6rem' }}>
                <div>
                  <h2 style={{ fontSize: '1.2rem' }}>Family photos</h2>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    Groups to gather. Give this list to the photo team.
                  </p>
                </div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{family.length}</span>
              </div>

              {family.length === 0 ? (
                <div>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', padding: '0.5rem 0', lineHeight: 1.5 }}>
                    Add each group, such as “Bride with her grandparents”.
                  </p>
                  <button type="button" className="no-print" onClick={addStarterFamily} style={{ padding: 0, border: 'none', background: 'none', color: 'var(--accent-primary)', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer', marginBottom: '0.6rem' }}>
                    Add a common family list
                  </button>
                </div>
              ) : (
                <div>
                  {family.map((person) => (
                    <div key={person.id} className="pv-family-row">
                      <input
                        className="pv-shot-input"
                        value={person.label}
                        onChange={(event) => updateFamily(person.id, event.target.value.slice(0, 140))}
                        aria-label="Family photo group"
                      />
                      <button
                        type="button"
                        className="pv-icon no-print"
                        title="Remove group"
                        aria-label={`Remove ${person.label || 'group'}`}
                        onClick={() => removeFamily(person)}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="pv-family-add no-print">
                <input
                  className="pv-field"
                  value={newFamily}
                  onChange={(event) => setNewFamily(event.target.value.slice(0, 140))}
                  onKeyDown={(event) => { if (event.key === 'Enter') addFamily(); }}
                  placeholder="Bride with her grandparents"
                  aria-label="Add a family photo group"
                />
                <button type="button" className="btn btn-secondary" onClick={addFamily} disabled={!newFamily.trim()}>
                  Add
                </button>
              </div>
            </section>
        </div>
      </div>

      <div className="print-only">
        <div className="pv-print-head">
          <p style={{ fontSize: '0.68rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--gold)', fontWeight: 700 }}>
            Photo &amp; video brief
          </p>
          <h2 style={{ fontSize: '1.6rem', marginBottom: '0.2rem' }}>
            {wedding.coupleNames ? `${wedding.coupleNames} — photo & video` : 'Photo & video'}
          </h2>
          <p style={{ fontSize: '9pt', marginBottom: '0.25rem' }}>
            {[formatLongDate(wedding.weddingDate), wedding.venue].filter(Boolean).join(' · ') || 'Date and venue not set'}
          </p>
          <p style={{ fontSize: '9pt', marginBottom: '0.1rem' }}>
            Photographer: {photographerLine || '—'}
          </p>
          <p style={{ fontSize: '9pt', marginBottom: '0.1rem' }}>
            Videographer: {videographerLine || '—'}
          </p>
          <p style={{ fontSize: '9pt', marginBottom: '0.6rem' }}>
            Coverage: {coverage || '—'} · First look: {settings.firstLook || '—'} · Sunset: {settings.sunset || '—'} · Second shooter: {settings.secondShooter}
          </p>
        </div>

        {grouped.map((group) => (
          <div key={group.phase} className="pv-print-group" style={{ marginBottom: '7pt' }}>
            <h3 style={{ fontSize: '11pt', marginBottom: '3pt' }}>{group.phase}</h3>
            <table className="pv-print-table">
              <thead>
                <tr>
                  <th style={{ width: '12%' }}>Time</th>
                  <th>Shot</th>
                  <th style={{ width: '34%' }}>Note</th>
                  <th style={{ width: '8%' }}>Must</th>
                </tr>
              </thead>
              <tbody>
                {group.shots.map((shot) => (
                  <tr key={shot.id}>
                    <td>{shot.time || '—'}</td>
                    <td>{shot.label}</td>
                    <td>{shot.notes || '—'}</td>
                    <td>{shot.must ? '★' : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

        {shots.length === 0 && (
          <p style={{ fontSize: '9pt', marginBottom: '7pt' }}>No shots added.</p>
        )}

        <div className="pv-print-columns" style={{ display: 'grid', gridTemplateColumns: settings.notes ? '1fr 1fr' : '1fr', gap: '14pt', marginTop: '7pt' }}>
          <div>
            <h3 style={{ fontSize: '11pt', marginBottom: '3pt' }}>Family photo groups</h3>
            {family.length ? (
              <ul className="pv-print-list">
                {family.map((person) => <li key={person.id}>{person.label}</li>)}
              </ul>
            ) : (
              <p style={{ fontSize: '9pt' }}>None added.</p>
            )}
          </div>
          {settings.notes && (
            <div className="pv-print-notes">
              <h3 style={{ fontSize: '11pt', marginBottom: '3pt' }}>Notes for the photo team</h3>
              <p style={{ fontSize: '9pt', whiteSpace: 'pre-wrap' }}>{settings.notes}</p>
            </div>
          )}
        </div>
      </div>

      {showBrief && (
        <div
          onClick={() => setShowBrief(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(32, 22, 54, 0.45)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '1rem' }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Photo brief text"
            onClick={(event) => event.stopPropagation()}
            style={{ background: '#ffffff', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: '640px', padding: '1.5rem' }}
          >
            <h2 style={{ fontSize: '1.25rem', marginBottom: '0.3rem' }}>Photo brief</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
              Your browser blocked the copy. Click the text, select all, then copy it.
            </p>
            <textarea
              id="pv-brief-text"
              readOnly
              autoFocus
              value={briefText()}
              onFocus={(event) => event.currentTarget.select()}
              rows={16}
              className="pv-field"
              style={{ resize: 'vertical', lineHeight: 1.5, fontSize: '0.8rem' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.85rem' }}>
              <button type="button" className="btn btn-primary" onClick={() => setShowBrief(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
