"use client";

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { formatLongDate, parseDate } from '@/planner/lib/format';
import {
  EMPTY_SETTINGS,
  MOMENT_CATALOG,
  MOMENT_PHASES,
  catalogOrder,
  newId
} from '@/planner/lib/music';
import type { Moment, MusicSettings, Song, SongList } from '@/planner/lib/music';

type Wedding = {
  coupleNames: string;
  weddingDate: string;
  venue: string;
};

const EMPTY_WEDDING: Wedding = { coupleNames: '', weddingDate: '', venue: '' };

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

const emptySong = (list: SongList): Song => ({ id: newId(), title: '', artist: '', notes: '', list });

function shortDate(value: string) {
  const date = parseDate(value);
  return date ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
}

export default function MusicPage() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [moments, setMoments] = useState<Moment[]>([]);
  const [settings, setSettings] = useState<MusicSettings>(EMPTY_SETTINGS);
  const [wedding, setWedding] = useState<Wedding>(EMPTY_WEDDING);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [tab, setTab] = useState<SongList>('must');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<Song | null>(null);
  const [busy, setBusy] = useState(false);
  const [openMoments, setOpenMoments] = useState<string[]>([]);
  const [momentPick, setMomentPick] = useState('');
  const [showBrief, setShowBrief] = useState(false);

  const stateRef = useRef({ songs, moments, settings });
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  stateRef.current = { songs, moments, settings };

  useEffect(() => {
    async function load() {
      try {
        const [musicRes, weddingRes] = await Promise.all([fetch('/api/music'), fetch('/api/wedding')]);
        const music = await musicRes.json();
        if (!musicRes.ok) throw new Error(music?.error || 'Could not load the music page');

        if (Array.isArray(music.songs)) setSongs(music.songs);
        if (Array.isArray(music.moments)) {
          setMoments(music.moments.slice().sort((a: Moment, b: Moment) => catalogOrder(a.id) - catalogOrder(b.id)));
        }
        if (music.settings) setSettings({ ...EMPTY_SETTINGS, ...music.settings });
        if (weddingRes.ok) {
          const data = await weddingRes.json();
          setWedding({ ...EMPTY_WEDDING, ...data });
        }
      } catch (err) {
        console.error(err);
        setError('Could not load your music plan. Reload the page to try again.');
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
        const response = await fetch('/api/music', {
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
        setError(err instanceof Error ? err.message : 'Could not save your music plan. Try again.');
      }
    }, 450);
  }

  const mustSongs = songs.filter((song) => song.list === 'must');
  const notSongs = songs.filter((song) => song.list === 'not');
  const filled = moments.filter((moment) => moment.song.trim()).length;
  const tabSongs = tab === 'must' ? mustSongs : notSongs;
  const needle = query.trim().toLowerCase();
  const visibleSongs = tabSongs.filter(
    (song) => !needle || `${song.title} ${song.artist} ${song.notes}`.toLowerCase().includes(needle)
  );

  const grouped = MOMENT_PHASES.map((phase) => ({
    phase,
    moments: moments
      .filter((moment) => moment.phase === phase)
      .slice()
      .sort((a, b) => catalogOrder(a.id) - catalogOrder(b.id))
  })).filter((group) => group.moments.length > 0);

  const missingCore = MOMENT_CATALOG.filter((option) => option.core && !moments.some((moment) => moment.id === option.id));

  function addMoment(id: string) {
    const option = MOMENT_CATALOG.find((entry) => entry.id === id);
    if (!option || moments.some((moment) => moment.id === id)) return;
    setMoments((current) => [...current, { id, label: option.label, phase: option.phase, song: '', artist: '', notes: '' }].sort((a, b) => catalogOrder(a.id) - catalogOrder(b.id)));
    setOpenMoments((current) => [...current, id]);
    setMomentPick('');
    queueSave();
  }

  function addCoreMoments() {
    const additions = missingCore.map((option) => ({
      id: option.id,
      label: option.label,
      phase: option.phase,
      song: '',
      artist: '',
      notes: ''
    }));
    if (!additions.length) return;
    setMoments((current) => [...current, ...additions].sort((a, b) => catalogOrder(a.id) - catalogOrder(b.id)));
    // Open the first new cue only, so the list stays short.
    setOpenMoments((current) => [...current, additions[0].id]);
    queueSave();
  }

  function updateMoment(id: string, patch: Partial<Moment>) {
    setMoments((current) => current.map((moment) => (moment.id === id ? { ...moment, ...patch } : moment)));
    queueSave();
  }

  function removeMoment(id: string) {
    const moment = moments.find((entry) => entry.id === id);
    if (!moment) return;
    if (!window.confirm(`Remove ${moment.label}?`)) return;
    setMoments((current) => current.filter((entry) => entry.id !== id));
    setOpenMoments((current) => current.filter((entry) => entry !== id));
    queueSave();
  }

  function updateSettings(patch: Partial<MusicSettings>) {
    setSettings((current) => ({ ...current, ...patch }));
    queueSave();
  }

  function toggleMoment(id: string) {
    setOpenMoments((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]
    );
  }

  function saveSong() {
    if (!draft || busy) return;
    if (!draft.title.trim()) {
      setError('Add a song title.');
      return;
    }
    setBusy(true);
    setError('');
    const clean: Song = {
      id: draft.id,
      title: draft.title.trim().slice(0, 160),
      artist: draft.artist.trim().slice(0, 160),
      notes: draft.notes.trim().slice(0, 500),
      list: draft.list
    };
    setSongs((current) =>
      current.some((song) => song.id === clean.id)
        ? current.map((song) => (song.id === clean.id ? clean : song))
        : [...current, clean]
    );
    setDraft(null);
    setBusy(false);
    setTab(clean.list);
    queueSave();
  }

  function moveSong(song: Song) {
    setSongs((current) =>
      current.map((entry) => (entry.id === song.id ? { ...entry, list: entry.list === 'must' ? 'not' : 'must' } : entry))
    );
    setNotice(`Moved “${song.title}” to ${song.list === 'must' ? 'Do not play' : 'Must play'}.`);
    queueSave();
  }

  function removeSong(song: Song) {
    if (!window.confirm(`Remove “${song.title}”?`)) return;
    setSongs((current) => current.filter((entry) => entry.id !== song.id));
    queueSave();
  }

  function removeDraftSong(song: Song) {
    if (!window.confirm(`Remove “${song.title}”?`)) return;
    setSongs((current) => current.filter((entry) => entry.id !== song.id));
    setDraft(null);
    queueSave();
  }

  function briefText() {
    const lines: string[] = [];
    const title = wedding.coupleNames ? `${wedding.coupleNames} — music brief` : 'Wedding music brief';
    lines.push(title);
    if (wedding.weddingDate) lines.push(`Date: ${formatLongDate(wedding.weddingDate)}`);
    if (wedding.venue) lines.push(`Venue: ${wedding.venue}`);
    if (settings.djName) lines.push(`DJ or band: ${settings.djName}`);
    if (settings.djContact) lines.push(`Contact: ${settings.djContact}`);
    if (settings.finalDate) lines.push(`Final list date: ${shortDate(settings.finalDate)}`);
    if (settings.curfew) lines.push(`Music curfew: ${settings.curfew}`);
    lines.push(`Clean versions: ${settings.clean}`);

    grouped.forEach((group) => {
      lines.push('');
      lines.push(group.phase.toUpperCase());
      group.moments.forEach((moment) => {
        const song = moment.song ? `${moment.song}${moment.artist ? ` — ${moment.artist}` : ''}` : 'Not chosen';
        lines.push(`- ${moment.label}: ${song}${moment.notes ? ` (${moment.notes})` : ''}`);
      });
    });

    lines.push('');
    lines.push(`MUST PLAY (${mustSongs.length})`);
    if (!mustSongs.length) lines.push('- None yet');
    mustSongs.forEach((song) => lines.push(`- ${song.title}${song.artist ? ` — ${song.artist}` : ''}${song.notes ? ` (${song.notes})` : ''}`));

    lines.push('');
    lines.push(`DO NOT PLAY (${notSongs.length})`);
    if (!notSongs.length) lines.push('- None yet');
    notSongs.forEach((song) => lines.push(`- ${song.title}${song.artist ? ` — ${song.artist}` : ''}${song.notes ? ` (${song.notes})` : ''}`));

    if (settings.notes) {
      lines.push('');
      lines.push('NOTES FOR THE DJ');
      lines.push(settings.notes);
    }

    return lines.join('\n');
  }

  async function copyBrief() {
    const text = briefText();

    try {
      await navigator.clipboard.writeText(text);
      setNotice('Copied the DJ brief. Paste it into an email or message.');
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
        setNotice('Copied the DJ brief. Paste it into an email or message.');
        return;
      }
    } catch (err) {
      console.error(err);
    }

    setShowBrief(true);
  }

  if (loading) {
    return <div className="container">Loading music plan...</div>;
  }

  const songOptions = mustSongs.map((song) => ({
    value: song.title,
    label: song.artist || 'Must play'
  }));

  return (
    <div className="container" style={{ maxWidth: '1150px' }}>
      <style>{`
        .print-only { display: none; }
        .ms-grid { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 1rem; align-items: start; }
        .ms-stack { display: flex; flex-direction: column; gap: 1rem; }
        .ms-tabs { display: flex; gap: 0.35rem; border-bottom: 1px solid var(--neutral-gray); padding-bottom: 0.4rem; }
        .ms-tab { padding: 0.35rem 0.7rem; border: 1px solid transparent; border-radius: 8px; background: transparent; font-size: 0.8rem; font-weight: 600; color: var(--text-secondary); cursor: pointer; }
        .ms-tab.active { background: var(--accent-secondary); border-color: #ddcdf3; color: var(--accent-hover); }
        .ms-song { display: flex; gap: 0.5rem; justify-content: space-between; align-items: flex-start; padding: 0.65rem 0.7rem; border: 1px solid var(--neutral-gray); border-radius: 10px; background: #ffffff; }
        .ms-song:hover { border-color: #d8cbea; }
        .ms-song-title { font-size: 0.88rem; font-weight: 600; line-height: 1.35; }
        .ms-song-meta { font-size: 0.78rem; color: var(--text-secondary); line-height: 1.4; }
        .ms-song-note { font-size: 0.74rem; color: var(--text-muted); margin-top: 0.15rem; }
        .ms-icon { display: grid; place-items: center; width: 26px; height: 26px; border: none; border-radius: 7px; background: transparent; color: var(--text-muted); font-size: 0.85rem; cursor: pointer; flex-shrink: 0; }
        .ms-icon:hover { background: var(--neutral-soft); color: var(--text-primary); }
        .ms-group + .ms-group { margin-top: 1rem; }
        .ms-group-head { display: flex; justify-content: space-between; align-items: baseline; gap: 0.75rem; margin-bottom: 0.45rem; }
        .ms-group-head h4 { font-size: 0.72rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--gold); }
        .ms-group-count { font-size: 0.7rem; color: var(--text-muted); }
        .ms-moment { border: 1px solid var(--neutral-gray); border-radius: 10px; background: #ffffff; overflow: hidden; }
        .ms-moment + .ms-moment { margin-top: 0.4rem; }
        .ms-moment-head { display: flex; width: 100%; justify-content: space-between; align-items: center; gap: 0.75rem; padding: 0.55rem 0.7rem; border: none; background: transparent; text-align: left; cursor: pointer; font: inherit; color: inherit; }
        .ms-moment-head:hover { background: var(--bg-subtle); }
        .ms-moment-name { font-size: 0.84rem; font-weight: 600; line-height: 1.35; }
        .ms-moment-song { font-size: 0.76rem; color: var(--text-secondary); line-height: 1.4; }
        .ms-moment-song.empty { color: var(--text-muted); font-style: italic; }
        .ms-moment-body { padding: 0.65rem 0.7rem 0.75rem; border-top: 1px solid var(--neutral-gray); display: flex; flex-direction: column; gap: 0.55rem; background: var(--bg-subtle); }
        .ms-print-table { width: 100%; border-collapse: collapse; font-size: 9pt; }
        .ms-print-table th, .ms-print-table td { border-bottom: 1px solid #ddd; padding: 3.5pt 4pt; text-align: left; vertical-align: top; }
        .ms-print-list { margin: 0; padding-left: 16pt; font-size: 9.5pt; line-height: 1.45; }
        @media (max-width: 980px) {
          .ms-grid { grid-template-columns: 1fr; }
        }
        @media print {
          @page { size: A4 landscape; margin: 12mm; }
          .print-only { display: block !important; }
          .ms-screen { display: none !important; }
          .no-print { display: none !important; }
          .ms-print-table { font-size: 8.5pt; }
          .ms-print-table th { font-size: 7pt; }
          .ms-print-table thead { display: table-header-group; }
          .ms-print-table tr { break-inside: avoid; }
          .ms-print-list { list-style-position: outside; }
          ol.ms-print-list { list-style-type: decimal; }
          ul.ms-print-list { list-style-type: disc; }
          .ms-print-group h3 { break-after: avoid; }
          .ms-print-group { break-inside: avoid; }
          .ms-print-columns > div { break-inside: avoid; }
          .ms-print-notes { break-inside: avoid; }
          .ms-print-head { break-after: avoid; }
          body { background: #ffffff !important; }
        }
      `}</style>

      <div className="ms-screen">
      <div className="page-head" style={{ marginBottom: '1.25rem' }}>
        <div>
          <p className="eyebrow">Phase 2 · Design &amp; media</p>
          <h1>Music &amp; playlists</h1>
          <p className="page-head-subtitle">
            Choose the songs for each moment, then send one brief to your DJ.
          </p>
        </div>
        <div className="no-print" style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '0.76rem', color: saveState === 'error' ? 'var(--danger)' : 'var(--text-secondary)' }}>
            {saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved' : saveState === 'error' ? 'Not saved' : ''}
          </span>
          <button type="button" className="btn btn-primary" onClick={() => setDraft(emptySong(tab))}>
            Add song
          </button>
          <button type="button" className="btn btn-secondary" onClick={copyBrief}>
            Copy for DJ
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
          { name: 'Must play', value: String(mustSongs.length), note: 'songs the DJ should play' },
          { name: 'Do not play', value: String(notSongs.length), note: 'songs to keep off' },
          { name: 'Moments filled', value: `${filled}/${moments.length}`, note: 'songs chosen for cues' },
          { name: 'DJ contact', value: settings.djName ? 'Added' : 'Not set', note: settings.djName || 'add a name and number' }
        ].map((stat) => (
          <div key={stat.name} className="card" style={{ padding: '1rem' }}>
            <p style={label}>{stat.name}</p>
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', margin: 0, lineHeight: 1.25 }}>{stat.value}</p>
            <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>{stat.note}</p>
          </div>
        ))}
      </div>

      <div className="ms-grid">
        <section className="card ms-card" style={{ padding: '1.15rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'baseline', marginBottom: '0.75rem' }}>
            <div>
              <h2 style={{ fontSize: '1.2rem' }}>Special moments</h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                One song for each cue. The DJ uses this order.
              </p>
            </div>
          </div>

          <div className="no-print" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
            <select
              value={momentPick}
              onChange={(event) => setMomentPick(event.target.value)}
              aria-label="Choose a moment to add"
              style={{ ...field, flex: '1 1 220px' }}
            >
              <option value="">Add a moment…</option>
              {MOMENT_PHASES.map((phase) => (
                <optgroup key={phase} label={phase}>
                  {MOMENT_CATALOG.filter(
                    (option) => option.phase === phase && !moments.some((moment) => moment.id === option.id)
                  ).map((option) => (
                    <option key={option.id} value={option.id}>{option.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            <button type="button" className="btn btn-secondary" onClick={() => addMoment(momentPick)} disabled={!momentPick}>
              Add moment
            </button>
          </div>

          {missingCore.length > 0 && (
            <button
              type="button"
              className="no-print"
              onClick={addCoreMoments}
              style={{ display: 'inline-block', marginBottom: '0.85rem', padding: 0, border: 'none', background: 'none', color: 'var(--accent-primary)', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}
            >
              Add the {missingCore.length} core moments
            </button>
          )}

          {grouped.length === 0 ? (
            <div style={{ padding: '1.5rem 1rem', textAlign: 'center', border: '1px dashed var(--neutral-gray)', borderRadius: 'var(--radius-md)' }}>
              <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.05rem', marginBottom: '0.3rem' }}>No moments yet</p>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '0.8rem' }}>
                Add the cues you care about, such as the processional and the first dance.
              </p>
              <button type="button" className="btn btn-primary no-print" onClick={addCoreMoments}>
                Add core moments
              </button>
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.phase} className="ms-group">
                <div className="ms-group-head">
                  <h4>{group.phase}</h4>
                  <span className="ms-group-count">
                    {group.moments.filter((moment) => moment.song.trim()).length}/{group.moments.length} filled
                  </span>
                </div>

                {group.moments.map((moment) => {
                  const isOpen = openMoments.includes(moment.id);
                  return (
                    <div key={moment.id} className="ms-moment">
                      <button
                        type="button"
                        className="ms-moment-head"
                        aria-expanded={isOpen}
                        onClick={() => toggleMoment(moment.id)}
                      >
                        <span style={{ minWidth: 0 }}>
                          <span className="ms-moment-name" style={{ display: 'block' }}>{moment.label}</span>
                          <span className={`ms-moment-song ${moment.song ? '' : 'empty'}`} style={{ display: 'block' }}>
                            {moment.song ? `${moment.song}${moment.artist ? ` — ${moment.artist}` : ''}` : 'No song yet'}
                          </span>
                        </span>
                        <span aria-hidden="true" style={{ color: 'var(--text-muted)', transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.18s' }}>▾</span>
                      </button>

                      {isOpen && (
                        <div className="ms-moment-body">
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                            <div>
                              <label style={label} htmlFor={`song-${moment.id}`}>Song</label>
                              <input
                                id={`song-${moment.id}`}
                                list="ms-song-options"
                                value={moment.song}
                                onChange={(event) => updateMoment(moment.id, { song: event.target.value.slice(0, 160) })}
                                placeholder="Song title"
                                style={field}
                              />
                            </div>
                            <div>
                              <label style={label} htmlFor={`artist-${moment.id}`}>Artist</label>
                              <input
                                id={`artist-${moment.id}`}
                                value={moment.artist}
                                onChange={(event) => updateMoment(moment.id, { artist: event.target.value.slice(0, 160) })}
                                placeholder="Artist"
                                style={field}
                              />
                            </div>
                          </div>
                          <div>
                            <label style={label} htmlFor={`note-${moment.id}`}>Cue note</label>
                            <input
                              id={`note-${moment.id}`}
                              value={moment.notes}
                              onChange={(event) => updateMoment(moment.id, { notes: event.target.value.slice(0, 500) })}
                              placeholder="Cut at 2:10, start after the vows…"
                              style={field}
                            />
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{moment.phase}</span>
                            <button
                              type="button"
                              onClick={() => removeMoment(moment.id)}
                              style={{ background: 'none', border: 'none', color: 'var(--danger)', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', padding: 0 }}
                            >
                              Remove moment
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}

          <datalist id="ms-song-options">
            {songOptions.map((option, index) => (
              <option key={`${option.value}-${index}`} value={option.value}>{option.label}</option>
            ))}
          </datalist>
        </section>

        <div className="ms-stack">
          <section className="card ms-card" style={{ padding: '1.15rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <div>
                <h2 style={{ fontSize: '1.2rem' }}>Songs</h2>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  The must-play and do-not-play lists for the DJ.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary no-print"
                style={{ padding: '0.3rem 0.7rem', fontSize: '0.78rem' }}
                onClick={() => setDraft(emptySong(tab))}
              >
                Add
              </button>
            </div>

            <div className="ms-tabs no-print">
              <button type="button" className={`ms-tab ${tab === 'must' ? 'active' : ''}`} onClick={() => setTab('must')}>
                Must play · {mustSongs.length}
              </button>
              <button type="button" className={`ms-tab ${tab === 'not' ? 'active' : ''}`} onClick={() => setTab('not')}>
                Do not play · {notSongs.length}
              </button>
            </div>

            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search song, artist, note…"
              aria-label="Search songs"
              className="no-print"
              style={{ ...field, marginTop: '0.6rem' }}
            />

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginTop: '0.65rem' }}>
              {visibleSongs.length === 0 ? (
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', padding: '0.75rem 0', lineHeight: 1.5 }}>
                  {tabSongs.length === 0
                    ? tab === 'must'
                      ? 'No must-play songs yet. Add the songs you want to hear.'
                      : 'No banned songs yet. Add the songs the DJ must avoid.'
                    : 'No songs match this search.'}
                </p>
              ) : (
                visibleSongs.map((song) => (
                  <div key={song.id} className="ms-song">
                    <div style={{ minWidth: 0 }}>
                      <p className="ms-song-title">{song.title}</p>
                      {song.artist && <p className="ms-song-meta">{song.artist}</p>}
                      {song.notes && <p className="ms-song-note">{song.notes}</p>}
                    </div>
                    <div style={{ display: 'flex', gap: '0.1rem' }} className="no-print">
                      <button type="button" className="ms-icon" title={tab === 'must' ? 'Move to do not play' : 'Move to must play'} aria-label={tab === 'must' ? 'Move to do not play' : 'Move to must play'} onClick={() => moveSong(song)}>⇄</button>
                      <button type="button" className="ms-icon" title="Edit song" aria-label={`Edit ${song.title}`} onClick={() => setDraft({ ...song })}>✎</button>
                      <button type="button" className="ms-icon" title="Remove song" aria-label={`Remove ${song.title}`} onClick={() => removeSong(song)}>×</button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="card ms-card" style={{ padding: '1.15rem' }}>
            <h2 style={{ fontSize: '1.2rem', marginBottom: '0.25rem' }}>DJ brief</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
              The details your DJ needs on the day.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.55rem' }}>
              <div>
                <label style={label} htmlFor="ms-dj-name">DJ or band</label>
                <input
                  id="ms-dj-name"
                  value={settings.djName}
                  onChange={(event) => updateSettings({ djName: event.target.value.slice(0, 120) })}
                  placeholder="Name"
                  style={field}
                />
              </div>
              <div>
                <label style={label} htmlFor="ms-dj-contact">Phone or email</label>
                <input
                  id="ms-dj-contact"
                  value={settings.djContact}
                  onChange={(event) => updateSettings({ djContact: event.target.value.slice(0, 200) })}
                  placeholder="Contact"
                  style={field}
                />
              </div>
              <div>
                <label style={label} htmlFor="ms-final-date">Final list date</label>
                <input
                  id="ms-final-date"
                  type="date"
                  value={settings.finalDate}
                  onChange={(event) => updateSettings({ finalDate: event.target.value })}
                  style={field}
                />
              </div>
              <div>
                <label style={label} htmlFor="ms-curfew">Music curfew</label>
                <input
                  id="ms-curfew"
                  value={settings.curfew}
                  onChange={(event) => updateSettings({ curfew: event.target.value.slice(0, 60) })}
                  placeholder="11:30 PM"
                  style={field}
                />
              </div>
              <div>
                <label style={label} htmlFor="ms-clean">Clean versions</label>
                <select
                  id="ms-clean"
                  value={settings.clean}
                  onChange={(event) => updateSettings({ clean: event.target.value === 'Yes' || event.target.value === 'No' ? event.target.value : 'Not sure' })}
                  style={field}
                >
                  <option>Yes</option>
                  <option>No</option>
                  <option>Not sure</option>
                </select>
              </div>
            </div>

            <div style={{ marginTop: '0.55rem' }}>
              <label style={label} htmlFor="ms-dj-notes">Notes for the DJ</label>
              <textarea
                id="ms-dj-notes"
                value={settings.notes}
                onChange={(event) => updateSettings({ notes: event.target.value.slice(0, 2000) })}
                rows={3}
                placeholder="Announcements, dedications, family names, songs to fade early…"
                style={{ ...field, resize: 'vertical', lineHeight: 1.5 }}
              />
            </div>
          </section>
        </div>
      </div>

      </div>

      <div className="print-only">
        <div className="ms-print-head">
          <p style={{ fontSize: '0.68rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--gold)', fontWeight: 700 }}>
            Music brief
          </p>
          <h2 style={{ fontSize: '1.6rem', marginBottom: '0.2rem' }}>
            {wedding.coupleNames ? `${wedding.coupleNames} — music` : 'Wedding music'}
          </h2>
          <p style={{ fontSize: '9pt', marginBottom: '0.25rem' }}>
            {[formatLongDate(wedding.weddingDate), wedding.venue].filter(Boolean).join(' · ') || 'Date and venue not set'}
          </p>
          <p style={{ fontSize: '9pt', marginBottom: '0.1rem' }}>
            DJ: {settings.djName || '—'} · Contact: {settings.djContact || '—'}
          </p>
          <p style={{ fontSize: '9pt', marginBottom: '0.6rem' }}>
            Final list: {shortDate(settings.finalDate) || '—'} · Curfew: {settings.curfew || '—'} · Clean: {settings.clean}
          </p>
        </div>

        {grouped.map((group) => (
          <div key={group.phase} className="ms-print-group" style={{ marginBottom: '7pt' }}>
            <h3 style={{ fontSize: '11pt', marginBottom: '3pt' }}>{group.phase}</h3>
            <table className="ms-print-table">
              <thead>
                <tr><th>Moment</th><th>Song</th><th>Artist</th><th>Note</th></tr>
              </thead>
              <tbody>
                {group.moments.map((moment) => (
                  <tr key={moment.id}>
                    <td>{moment.label}</td>
                    <td>{moment.song || '—'}</td>
                    <td>{moment.artist || '—'}</td>
                    <td>{moment.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

        <div className="ms-print-columns" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12pt', marginTop: '7pt' }}>
          <div>
            <h3 style={{ fontSize: '11pt', marginBottom: '3pt' }}>Must play</h3>
            {mustSongs.length === 0 ? (
              <p style={{ fontSize: '9pt' }}>None yet.</p>
            ) : (
              <ol className="ms-print-list">
                {mustSongs.map((song) => (
                  <li key={song.id}>{song.title}{song.artist ? ` — ${song.artist}` : ''}{song.notes ? ` (${song.notes})` : ''}</li>
                ))}
              </ol>
            )}
          </div>
          <div>
            <h3 style={{ fontSize: '11pt', marginBottom: '3pt' }}>Do not play</h3>
            {notSongs.length === 0 ? (
              <p style={{ fontSize: '9pt' }}>None yet.</p>
            ) : (
              <ul className="ms-print-list">
                {notSongs.map((song) => (
                  <li key={song.id}>{song.title}{song.artist ? ` — ${song.artist}` : ''}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {settings.notes && (
          <div className="ms-print-notes" style={{ marginTop: '7pt' }}>
            <h3 style={{ fontSize: '11pt', marginBottom: '3pt' }}>Notes for the DJ</h3>
            <p style={{ fontSize: '9pt', whiteSpace: 'pre-wrap' }}>{settings.notes}</p>
          </div>
        )}
      </div>

      {showBrief && (
        <div
          onClick={() => setShowBrief(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(32, 22, 54, 0.45)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '1rem' }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="DJ brief text"
            onClick={(event) => event.stopPropagation()}
            style={{ background: '#ffffff', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: '640px', padding: '1.5rem' }}
          >
            <h2 style={{ fontSize: '1.25rem', marginBottom: '0.3rem' }}>DJ brief</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
              Your browser blocked the copy. Click the text, select all, then copy it.
            </p>
            <textarea
              id="music-brief-text"
              readOnly
              autoFocus
              value={briefText()}
              onFocus={(event) => event.currentTarget.select()}
              rows={16}
              style={{ ...field, resize: 'vertical', lineHeight: 1.5, fontFamily: 'var(--font-family)', fontSize: '0.8rem' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.85rem' }}>
              <button type="button" className="btn btn-primary" onClick={() => setShowBrief(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {draft && (
        <div
          onClick={() => setDraft(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(32, 22, 54, 0.45)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '1rem' }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Song details"
            onClick={(event) => event.stopPropagation()}
            style={{ background: '#ffffff', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: '520px', padding: '1.6rem' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1rem' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem' }}>{songs.some((song) => song.id === draft.id) ? 'Edit song' : 'Add a song'}</h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Tell the DJ what to play, or what to avoid.</p>
              </div>
              <button type="button" onClick={() => setDraft(null)} aria-label="Close" style={{ background: 'none', border: 'none', fontSize: '1.3rem', cursor: 'pointer', color: 'var(--text-secondary)' }}>×</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div>
                <label style={label} htmlFor="ms-song-title">Song title</label>
                <input
                  id="ms-song-title"
                  autoFocus
                  value={draft.title}
                  onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                  onKeyDown={(event) => { if (event.key === 'Enter') saveSong(); }}
                  placeholder="Perfect"
                  style={field}
                />
              </div>
              <div>
                <label style={label} htmlFor="ms-song-artist">Artist</label>
                <input
                  id="ms-song-artist"
                  value={draft.artist}
                  onChange={(event) => setDraft({ ...draft, artist: event.target.value })}
                  placeholder="Ed Sheeran"
                  style={field}
                />
              </div>
              <div>
                <label style={label} htmlFor="ms-song-notes">Note</label>
                <input
                  id="ms-song-notes"
                  value={draft.notes}
                  onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
                  placeholder="Play at the first dance, cut at 2:00…"
                  style={field}
                />
              </div>
              <div>
                <label style={label} htmlFor="ms-song-list">List</label>
                <select
                  id="ms-song-list"
                  value={draft.list}
                  onChange={(event) => setDraft({ ...draft, list: event.target.value === 'not' ? 'not' : 'must' })}
                  style={field}
                >
                  <option value="must">Must play</option>
                  <option value="not">Do not play</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginTop: '1.25rem' }}>
              <div>
                {songs.some((song) => song.id === draft.id) && (
                  <button
                    type="button"
                    onClick={() => removeDraftSong(draft)}
                    style={{ background: 'none', border: 'none', color: 'var(--danger)', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer', padding: 0 }}
                  >
                    Delete song
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setDraft(null)}>Cancel</button>
                <button type="button" className="btn btn-primary" onClick={saveSong} disabled={busy || !draft.title.trim()}>
                  Save song
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
