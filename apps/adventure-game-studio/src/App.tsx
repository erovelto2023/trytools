import React, { useEffect, useRef, useState } from 'react';
import type { Project } from './types';
import { useProject } from './store';
import { ProjectPanel } from './components/ProjectPanel';
import { RoomEditor } from './components/RoomEditor';
import { Inspector } from './components/Inspector';
import { PlayView } from './components/PlayView';
import { Button, UiIcon, isTypingTarget } from './components/common';
import { newRoom } from './lib/defaults';
import { downloadFile, slugify } from './persistence';
import { exportPlayableGame } from './exporter';
import { exportDesktopPackage } from './lib/desktop';
import { HealthPanel } from './components/HealthPanel';
import { collectFlags } from './lib/projectHealth';

function TopBar() {
  const { project, update, undo, redo, canUndo, canRedo, setPlay, toast, saveNow, replaceProject } = useProject();
  const [busy, setBusy] = useState(false);
  const [healthOpen, setHealthOpen] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDetailsElement>(null);

  const closeMenu = () => menuRef.current?.removeAttribute('open');

  useEffect(() => {
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!menuRef.current?.open) return;
      if (menuRef.current.contains(event.target as Node)) return;
      closeMenu();
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, []);

  const exportProject = () => {
    downloadFile(`${slugify(project.name)}.questforge.json`, JSON.stringify(project, null, 2));
    toast('Project file exported', 'success');
  };

  const exportGame = async () => {
    setBusy(true);
    toast('Bundling the standalone game…');
    try {
      await exportPlayableGame(project);
      toast('Playable HTML game exported', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not export the game', 'error');
    } finally {
      setBusy(false);
    }
  };

  const exportDesktop = async () => {
    setBusy(true);
    toast('Packaging the desktop build…');
    try {
      await exportDesktopPackage(project);
      toast('Desktop package exported', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not build the desktop package', 'error');
    } finally {
      setBusy(false);
    }
  };

  const importProject = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Project;
      if (
        !parsed ||
        parsed.version !== 1 ||
        !Array.isArray(parsed.rooms) ||
        !Array.isArray(parsed.characters) ||
        !Array.isArray(parsed.items) ||
        !parsed.resolution
      ) {
        throw new Error('Not a Quest Forge project');
      }
      if (!window.confirm('Replace the current project with this file? Export first if you need a backup.')) return;
      replaceProject(parsed, 'Project imported');
    } catch {
      toast('That file is not a valid Quest Forge project', 'error');
    }
  };

  return (
    <>
    <header className="topbar">
      <div className="brand">
        <div className="brand-mark">Q</div>
        <div className="brand-text">
          <strong>Quest Forge</strong>
          <span>Adventure Studio</span>
        </div>
      </div>

      <div className="project-title">
        <span className="project-kicker">Project</span>
        <input
          className="project-name"
          value={project.name}
          aria-label="Project name"
          onChange={(event) => update((p) => void (p.name = event.target.value), { coalesce: 'top-project-name' })}
        />
      </div>

      <div className="topbar-actions">
        <button className="icon-btn" title="Undo (Ctrl+Z)" aria-label="Undo" onClick={undo} disabled={!canUndo}>
          <UiIcon name="undo" size={17} />
        </button>
        <button className="icon-btn" title="Redo (Ctrl+Shift+Z)" aria-label="Redo" onClick={redo} disabled={!canRedo}>
          <UiIcon name="redo" size={17} />
        </button>
        <span className="divider" />
        <Button size="sm" variant="ghost" onClick={saveNow} title="Save in this browser (Ctrl+S)">
          Save
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setHealthOpen(true)} title="Check the project for broken references">
          Health
        </Button>
        <details className="menu" ref={menuRef}>
          <summary className="btn btn-secondary btn-sm">
            Export <span className="caret">▾</span>
          </summary>
          <div className="menu-pop">
            <button
              onClick={() => {
                exportProject();
                closeMenu();
              }}
            >
              <strong>Project file</strong>
              <small>Editable .json backup</small>
            </button>
            <button
              disabled={busy}
              onClick={() => {
                void exportGame();
                closeMenu();
              }}
            >
              <strong>{busy ? 'Bundling…' : 'Playable game'}</strong>
              <small>Self-contained .html</small>
            </button>
            <button
              disabled={busy}
              onClick={() => {
                void exportDesktop();
                closeMenu();
              }}
            >
              <strong>{busy ? 'Packaging…' : 'Desktop package'}</strong>
              <small>Electron wrapper + .exe build script</small>
            </button>
            <button
              onClick={() => {
                importRef.current?.click();
                closeMenu();
              }}
            >
              <strong>Import project…</strong>
              <small>Open a .json file</small>
            </button>
          </div>
        </details>
        <input
          ref={importRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(event) => {
            void importProject(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        <Button variant="primary" size="md" onClick={() => setPlay(true)} title="Play the game (Ctrl+Enter)">
          <span className="play-glyph"><UiIcon name="play" size={12} /></span> Play
        </Button>
      </div>
    </header>
      <datalist id="qf-flag-options">
        {collectFlags(project).map((flag) => (
          <option key={flag.flag} value={flag.flag} />
        ))}
      </datalist>
      {healthOpen && <HealthPanel onClose={() => setHealthOpen(false)} />}
    </>
  );
}

function EmptyStage() {
  const { project, update, select } = useProject();

  const createRoom = () => {
    const room = newRoom('First Room', project.resolution.width, project.resolution.height);
    update((p) => {
      p.rooms.push(room);
      if (!p.startRoomId) p.startRoomId = room.id;
    });
    select({ kind: 'room', roomId: room.id });
  };

  return (
    <div className="empty-stage">
      <div className="empty-card">
        <span className="eyebrow">Start here</span>
        <h2>Build your first room</h2>
        <p>
          A room is a single screen of your adventure. Give it a background, draw the floor the player can walk on, then
          add hotspots for everything they can click. Walk-behind masks let foreground scenery cover the player.
        </p>
        <Button variant="primary" onClick={createRoom}>
          Create a room
        </Button>
      </div>
    </div>
  );
}

function Stage() {
  const { project, selection } = useProject();
  const [roomView, setRoomView] = useState(project.rooms[0]?.id ?? '');

  useEffect(() => {
    if (selection.kind === 'room' || selection.kind === 'hotspot') setRoomView(selection.roomId);
  }, [selection]);

  useEffect(() => {
    if (!project.rooms.length) {
      setRoomView('');
      return;
    }
    if (!project.rooms.some((room) => room.id === roomView)) setRoomView(project.rooms[0].id);
  }, [project.rooms, roomView]);

  if (!project.rooms.length) return <EmptyStage />;
  return <RoomEditor roomId={roomView} />;
}

function ToastStack() {
  const { toasts } = useProject();
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.kind}`}>
          {toast.text}
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const { play, setPlay, undo, redo, saveNow } = useProject();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;
      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (mod && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveNow();
      } else if (mod && event.key === 'Enter') {
        event.preventDefault();
        setPlay(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, saveNow, setPlay]);

  if (play) return <PlayView />;

  return (
    <div className="app">
      <TopBar />
      <div className="workspace">
        <aside className="sidebar sidebar-left">
          <ProjectPanel />
        </aside>
        <main className="stage">
          <Stage />
        </main>
        <aside className="sidebar sidebar-right">
          <Inspector />
        </aside>
      </div>
      <ToastStack />
    </div>
  );
}
