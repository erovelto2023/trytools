import React, { useState } from 'react';
import type { Selection } from '../types';
import { useProject, useProjectStats } from '../store';
import { newCharacter, newItem, newRoom } from '../lib/defaults';
import { createBlankProject, createDemoTemplate, createSisterhoodTemplate, createWitchsPathTemplate } from '../lib/templates';

function Glyph({ kind }: { kind: 'game' | 'room' | 'character' | 'item' | 'dialog' }) {
  const common = { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true as const };
  if (kind === 'game') {
    return (
      <svg {...common}>
        <path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="6" cy="4" r="1.8" fill="currentColor" />
        <circle cx="10.5" cy="8" r="1.8" fill="currentColor" />
        <circle cx="5" cy="12" r="1.8" fill="currentColor" />
      </svg>
    );
  }
  if (kind === 'room') {
    return (
      <svg {...common}>
        <rect x="2.2" y="2.2" width="11.6" height="11.6" rx="2" stroke="currentColor" strokeWidth="1.3" />
        <path d="M6 13.8V9.5h4v4.3" stroke="currentColor" strokeWidth="1.3" />
      </svg>
    );
  }
  if (kind === 'character') {
    return (
      <svg {...common}>
        <circle cx="8" cy="5" r="2.6" stroke="currentColor" strokeWidth="1.3" />
        <path d="M3 14c0-3 2.2-4.6 5-4.6S13 11 13 14" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'item') {
    return (
      <svg {...common}>
        <path d="M2.5 5.4 8 2.5l5.5 2.9v5.2L8 13.5l-5.5-2.9V5.4Z" stroke="currentColor" strokeWidth="1.3" />
        <path d="M2.5 5.4 8 8.3l5.5-2.9M8 8.3v5.2" stroke="currentColor" strokeWidth="1.3" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path
        d="M2 3.6h12v7.2H7.6L4.4 13.6v-2.8H2V3.6Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="add-btn" onClick={onClick} title={label} aria-label={label}>
      +
    </button>
  );
}

export function ProjectPanel() {
  const { project, selection, select, update, toast, replaceProject } = useProject();
  const stats = useProjectStats();
  const [templatesOpen, setTemplatesOpen] = useState(false);

  const isActive = (value: Selection) => {
    if (value.kind !== selection.kind) return false;
    if (value.kind === 'room' && selection.kind === 'room') return value.roomId === selection.roomId;
    if (value.kind === 'hotspot' && selection.kind === 'hotspot') return value.hotspotId === selection.hotspotId;
    if (value.kind === 'character' && selection.kind === 'character') return value.characterId === selection.characterId;
    if (value.kind === 'item' && selection.kind === 'item') return value.itemId === selection.itemId;
    if (value.kind === 'dialog' && selection.kind === 'dialog') return value.characterId === selection.characterId;
    return false;
  };

  const addRoom = () => {
    const room = newRoom(`Room ${project.rooms.length + 1}`, project.resolution.width, project.resolution.height);
    update((p) => {
      p.rooms.push(room);
    });
    select({ kind: 'room', roomId: room.id });
    toast('Room created — draw hotspots and walkable areas', 'success');
  };

  const addCharacter = () => {
    const character = newCharacter(`Character ${project.characters.length + 1}`);
    const room = project.rooms[0];
    if (room) {
      character.startRoomId = room.id;
      character.startPos = { x: Math.min(project.resolution.width - 40, room.playerStart.x + 80), y: room.playerStart.y };
    }
    update((p) => {
      p.characters.push(character);
    });
    select({ kind: 'character', characterId: character.id });
    toast('Character created', 'success');
  };

  const addItem = () => {
    const item = newItem(`Item ${project.items.length + 1}`);
    update((p) => {
      p.items.push(item);
    });
    select({ kind: 'item', itemId: item.id });
    toast('Inventory item created', 'success');
  };

  const dialogueCount = project.characters.filter((c) => c.dialog.length > 0);

  return (
    <nav className="project-panel" aria-label="Project explorer">
      <div className="panel-title">
        <span>Project</span>
        <span className="panel-sub">{stats.rooms} rooms</span>
      </div>

      <div className="template-launch-wrap">
        <button className="template-launch" onClick={() => setTemplatesOpen((open) => !open)}>
          <span>New from template</span>
          <span className="caret">{templatesOpen ? '\u25b4' : '\u25be'}</span>
        </button>
        {templatesOpen && (
          <div className="template-pop">
            <button
              onClick={() => {
                if (!window.confirm('Replace the current project with a blank adventure? Export first if you need a backup.')) return;
                replaceProject(createBlankProject(), 'Started a blank adventure');
                setTemplatesOpen(false);
              }}
            >
              <strong>Blank adventure</strong>
              <small>One empty room and a player character</small>
            </button>
            <button
              onClick={() => {
                if (!window.confirm('Replace the current project with the demo adventure? Export first if you need a backup.')) return;
                replaceProject(createDemoTemplate(), 'Restored The Clocktower Key demo');
                setTemplatesOpen(false);
              }}
            >
              <strong>The Clocktower Key</strong>
              <small>Six-scene demo with dialogue, items and puzzles</small>
            </button>
            <button
              onClick={() => {
                if (!window.confirm('Replace the current project with Sisterhood of the Rising Phoenix? Export first if you need a backup.')) return;
                replaceProject(createSisterhoodTemplate(), 'Opened Sisterhood of the Rising Phoenix');
                setTemplatesOpen(false);
              }}
            >
              <strong>Sisterhood of the Rising Phoenix</strong>
              <small>Five witchy chapters with a tarot card trial</small>
            </button>
            <button
              onClick={() => {
                if (!window.confirm('Replace the current project with The Witch’s Path? Export first if you need a backup.')) return;
                replaceProject(createWitchsPathTemplate(), 'Opened The Witch’s Path');
                setTemplatesOpen(false);
              }}
            >
              <strong>The Witch’s Path</strong>
              <small>Nine-scene academy adventure with three chapters, spells and a familiar</small>
            </button>
          </div>
        )}
      </div>

      <button
        className={`tree-row ${selection.kind === 'project' ? 'active' : ''}`}
        onClick={() => select({ kind: 'project' })}
      >
        <span className="tree-icon gold">
          <Glyph kind="game" />
        </span>
        <span className="tree-label">Game settings</span>
        <span className="tree-meta">{project.resolution.width}×{project.resolution.height}</span>
      </button>

      <div className="tree-group">
        <div className="group-head">
          <span>Rooms</span>
          <span className="group-actions">
            <span className="count">{project.rooms.length}</span>
            <AddButton label="Add room" onClick={addRoom} />
          </span>
        </div>
        {project.rooms.length === 0 && <p className="tree-empty">No rooms yet</p>}
        {project.rooms.map((room) => (
          <button
            key={room.id}
            className={`tree-row ${isActive({ kind: 'room', roomId: room.id }) ? 'active' : ''}`}
            onClick={() => select({ kind: 'room', roomId: room.id })}
          >
            <span className="tree-icon teal">
              <Glyph kind="room" />
            </span>
            <span className="tree-label">{room.name}</span>
            <span className="tree-meta">{room.hotspots.length} hs</span>
          </button>
        ))}
      </div>

      <div className="tree-group">
        <div className="group-head">
          <span>Characters</span>
          <span className="group-actions">
            <span className="count">{project.characters.length}</span>
            <AddButton label="Add character" onClick={addCharacter} />
          </span>
        </div>
        {project.characters.map((character) => (
          <button
            key={character.id}
            className={`tree-row ${isActive({ kind: 'character', characterId: character.id }) ? 'active' : ''}`}
            onClick={() => select({ kind: 'character', characterId: character.id })}
          >
            <span className="tree-icon" style={{ color: character.shirtColor }}>
              <Glyph kind="character" />
            </span>
            <span className="tree-label">{character.name}</span>
            {character.isPlayer ? <span className="tree-meta">player</span> : <span className="tree-meta">{character.dialog.length} replies</span>}
          </button>
        ))}
      </div>

      <div className="tree-group">
        <div className="group-head">
          <span>Inventory</span>
          <span className="group-actions">
            <span className="count">{project.items.length}</span>
            <AddButton label="Add inventory item" onClick={addItem} />
          </span>
        </div>
        {project.items.length === 0 && <p className="tree-empty">No items yet</p>}
        {project.items.map((item) => (
          <button
            key={item.id}
            className={`tree-row ${isActive({ kind: 'item', itemId: item.id }) ? 'active' : ''}`}
            onClick={() => select({ kind: 'item', itemId: item.id })}
          >
            <span className="tree-icon" style={{ color: item.color }}>
              <Glyph kind="item" />
            </span>
            <span className="tree-label">{item.name}</span>
            {item.startInInventory && <span className="tree-meta">start</span>}
          </button>
        ))}
      </div>

      <div className="tree-group">
        <div className="group-head">
          <span>Dialogue</span>
          <span className="group-actions">
            <span className="count">{dialogueCount.length}</span>
          </span>
        </div>
        {dialogueCount.length === 0 && <p className="tree-empty">Add replies on a character</p>}
        {dialogueCount.map((character) => (
          <button
            key={character.id}
            className={`tree-row ${isActive({ kind: 'dialog', characterId: character.id }) ? 'active' : ''}`}
            onClick={() => select({ kind: 'dialog', characterId: character.id })}
          >
            <span className="tree-icon gold">
              <Glyph kind="dialog" />
            </span>
            <span className="tree-label">{character.name}</span>
            <span className="tree-meta">{character.dialog.length}</span>
          </button>
        ))}
      </div>

      <div className="panel-foot">
        <p>Tip: draw hotspots, walkable areas or walk-behind masks; press Enter to close a shape.</p>
      </div>
    </nav>
  );
}
