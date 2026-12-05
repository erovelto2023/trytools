import React, { useRef, useState } from 'react';
import type {
  Action,
  Character,
  ComparisonOperator,
  Condition,
  ConditionType,
  DialogTopic,
  DirectionSprites,
  Discipline,
  Hotspot,
  InteractionSet,
  Item,
  Mode,
  Project,
  Room,
} from '../types';
import { useProject } from '../store';
import { uid } from '../ids';
import { centroid, polygonArea } from '../lib/geometry';
import { DIRECTION_INFO, DIRECTIONS, emptyCharacterSprites, hasCharacterSprites } from '../lib/sprites';
import { optimizeImageDataUrl } from '../lib/assets';
import { resolveAsset } from '../lib/assetRegistry';
import { createExitHotspot, duplicateRoom, moveRoom } from '../lib/scenes';
import { ActionListEditor } from './ActionEditor';
import { AccessibilityEditor, AudioLibrary, AudioSelect, CombinationsEditor, CursorsEditor, TitleScreenEditor } from './ProjectExtras';
import { JournalEditor, VariablesEditor } from './StateEditors';
import { ActivitiesEditor, QuestsEditor } from './ActivityQuestEditors';
import { AnimationLibrary, AnimationPreview, SpriteSlicer } from './SpriteTools';
import { AssetLibrary } from './AssetLibrary';
import { ScriptsEditor } from './ScriptsEditor';
import { FlagInput } from './FlagInput';
import {
  Badge,
  Button,
  ColorField,
  Field,
  Section,
  Select,
  TextArea,
  TextInput,
  Toggle,
} from './common';

const toNumber = (value: string): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

function Head({ eyebrow, title, extra }: { eyebrow: string; title: string; extra?: React.ReactNode }) {
  return (
    <div className="inspector-head">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      {extra && <div className="head-extra">{extra}</div>}
    </div>
  );
}

/* ----------------------------- project ----------------------------- */

function ProjectInspector() {
  const { project, update, toast } = useProject();
  const presets = ['320x200', '320x240', '640x360', '640x400', '800x600', '960x540', '1280x720'];
  const current = `${project.resolution.width}x${project.resolution.height}`;

  return (
    <div className="inspector">
      <Head eyebrow="Game" title={project.name || 'Untitled adventure'} extra={<Badge tone="gold">project</Badge>} />

      <Section title="Identity">
        <Field label="Game title">
          <TextInput
            value={project.name}
            onChange={(event) => update((p) => void (p.name = event.target.value), { coalesce: 'project-name' })}
          />
        </Field>
        <Field label="Author">
          <TextInput
            value={project.author}
            placeholder="Your name"
            onChange={(event) => update((p) => void (p.author = event.target.value), { coalesce: 'project-author' })}
          />
        </Field>
      </Section>

      <Section title="Display" hint="Masks keep their coordinates when the resolution changes, so re-check rooms afterwards.">
        <Field label="Resolution">
          <Select
            value={presets.includes(current) ? current : 'custom'}
            onChange={(event) => {
              if (event.target.value === 'custom') return;
              const [width, height] = event.target.value.split('x').map(Number);
              update((p) => {
                p.resolution = { width, height };
              });
            }}
          >
            {presets.map((preset) => (
              <option key={preset} value={preset}>
                {preset.replace('x', ' × ')}
              </option>
            ))}
            <option value="custom">Custom…</option>
          </Select>
        </Field>
        <div className="field-row">
          <Field label="Width">
            <TextInput
              type="number"
              min={160}
              max={1920}
              value={project.resolution.width}
              onChange={(event) =>
                update((p) => {
                  p.resolution.width = Math.max(160, Math.min(1920, toNumber(event.target.value)));
                }, { coalesce: 'res-w' })
              }
            />
          </Field>
          <Field label="Height">
            <TextInput
              type="number"
              min={120}
              max={1080}
              value={project.resolution.height}
              onChange={(event) =>
                update((p) => {
                  p.resolution.height = Math.max(120, Math.min(1080, toNumber(event.target.value)));
                }, { coalesce: 'res-h' })
              }
            />
          </Field>
        </div>
        <Toggle
          checked={project.showScore}
          onChange={(value) => update((p) => void (p.showScore = value))}
          label="Show the score in play mode"
        />
      </Section>

      <Section title="Starting point">
        <Field label="Starting room">
          <Select
            value={project.startRoomId}
            onChange={(event) => update((p) => void (p.startRoomId = event.target.value))}
          >
            {project.rooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Walk speed" hint="Pixels per second in the game view.">
          <TextInput
            type="number"
            min={30}
            max={400}
            value={project.walkSpeed}
            onChange={(event) =>
              update((p) => {
                p.walkSpeed = Math.max(30, Math.min(400, toNumber(event.target.value)));
              }, { coalesce: 'walk-speed' })
            }
          />
        </Field>
      </Section>

      <TitleScreenEditor />
      <AudioLibrary />
      <CursorsEditor />
      <AccessibilityEditor />
      <VariablesEditor />
      <JournalEditor />
      <ActivitiesEditor />
      <QuestsEditor />
      <CombinationsEditor />
      <ScriptsEditor />
      <AssetLibrary />

      <Section title="At a glance">
        <div className="stat-grid">
          <div className="stat">
            <strong>{project.rooms.length}</strong>
            <span>rooms</span>
          </div>
          <div className="stat">
            <strong>{project.characters.length}</strong>
            <span>characters</span>
          </div>
          <div className="stat">
            <strong>{project.items.length}</strong>
            <span>items</span>
          </div>
          <div className="stat">
            <strong>{project.characters.reduce((sum, c) => sum + c.dialog.length, 0)}</strong>
            <span>replies</span>
          </div>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            void navigator.clipboard?.writeText(JSON.stringify(project, null, 2));
            toast('Project JSON copied to the clipboard', 'success');
          }}
        >
          Copy project JSON
        </Button>
      </Section>

      <Section title="How this works">
        <ol className="help-list">
          <li>Draw <strong>walkable areas</strong> so characters know where they can move.</li>
          <li>Draw <strong>walk-behind masks</strong> over foreground scenery to give the room depth.</li>
          <li>Draw <strong>hotspots</strong> over anything the player can click.</li>
          <li>Add <strong>responses</strong> for Look, Interact, Talk and inventory use.</li>
          <li>Set the room <strong>start marker</strong> and press Play.</li>
        </ol>
        <p className="muted small">
          Every project autosaves in this browser. Export a project file to back it up, or a playable HTML file to share
          the finished game.
        </p>
      </Section>
    </div>
  );
}

/* ------------------------------ room ------------------------------- */

function RoomInspector({ room }: { room: Room }) {
  const { project, update, select, toast } = useProject();
  const fileRef = useRef<HTMLInputElement>(null);
  const [exitDestination, setExitDestination] = useState(
    project.rooms.find((item) => item.id !== room.id)?.id ?? '',
  );
  const walkBehinds = room.walkBehind ?? [];
  const width = room.width ?? project.resolution.width;
  const height = room.height ?? project.resolution.height;

  const patch = (mutate: (target: Room) => void, coalesce?: string) =>
    update(
      (p) => {
        const target = p.rooms.find((r) => r.id === room.id);
        if (target) mutate(target);
      },
      { coalesce },
    );

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const url = await optimizeImageDataUrl(file);
      patch((target) => {
        target.background = url;
      });
      toast('Background updated', 'success');
    } catch {
      toast('Could not read that image', 'error');
    }
  };

  const deleteRoom = () => {
    if (project.rooms.length <= 1) {
      toast('A game needs at least one room', 'error');
      return;
    }
    if (!window.confirm(`Delete "${room.name}" and all of its hotspots, masks and areas?`)) return;
    update((p) => {
      p.rooms = p.rooms.filter((r) => r.id !== room.id);
      p.characters.forEach((character) => {
        if (character.startRoomId === room.id) character.startRoomId = null;
      });
      if (p.startRoomId === room.id) p.startRoomId = p.rooms[0]?.id ?? '';
    });
    select({ kind: 'project' });
    toast('Room deleted', 'info');
  };

  const duplicate = () => {
    let copyId = '';
    update((p) => {
      const copy = duplicateRoom(p.rooms, room.id);
      if (copy) copyId = copy.id;
    });
    if (copyId) {
      select({ kind: 'room', roomId: copyId });
      toast('Room duplicated', 'success');
    }
  };

  const move = (offset: -1 | 1) => {
    update((p) => {
      moveRoom(p.rooms, room.id, offset);
    });
  };

  const addExit = () => {
    const destination = project.rooms.find((item) => item.id === exitDestination);
    if (!destination) {
      toast('Choose a destination room first', 'error');
      return;
    }
    let hotspotId = '';
    update((p) => {
      hotspotId = createExitHotspot(p, room.id, destination.id, `Exit to ${destination.name}`) ?? '';
    });
    if (hotspotId) {
      select({ kind: 'hotspot', roomId: room.id, hotspotId });
      toast('Exit hotspot added — drag it into place', 'success');
    }
  };

  return (
    <div className="inspector">
      <Head
        eyebrow="Room"
        title={room.name}
        extra={<Badge tone="teal">{room.hotspots.length} hotspots</Badge>}
      />

      <Section title="Room">
        <Field label="Name">
          <TextInput
            value={room.name}
            onChange={(event) => patch((target) => void (target.name = event.target.value), `room-name-${room.id}`)}
          />
        </Field>
        <Field label="Description" hint="Shown in the project only — useful for notes.">
          <TextArea
            rows={2}
            value={room.description}
            placeholder="A cobbled square at dusk…"
            onChange={(event) =>
              patch((target) => void (target.description = event.target.value), `room-desc-${room.id}`)
            }
          />
        </Field>
        <div className="field-row">
          <Field label="Room width">
            <TextInput
              type="number"
              min={160}
              max={4096}
              value={width}
              onChange={(event) =>
                patch((target) => {
                  target.width = Math.max(160, Math.min(4096, toNumber(event.target.value)));
                }, `room-width-${room.id}`)
              }
            />
          </Field>
          <Field label="Room height">
            <TextInput
              type="number"
              min={120}
              max={2160}
              value={height}
              onChange={(event) =>
                patch((target) => {
                  target.height = Math.max(120, Math.min(2160, toNumber(event.target.value)));
                }, `room-height-${room.id}`)
              }
            />
          </Field>
        </div>
        <p className="muted small">Larger rooms scroll with the player. The viewport remains the game resolution.</p>
      </Section>

      <Section title="Scene tools" hint="Duplicate this room or change its order in the project explorer.">
        <div className="button-row">
          <Button size="sm" onClick={duplicate}>Duplicate room</Button>
          <Button size="sm" variant="ghost" onClick={() => move(-1)} disabled={project.rooms[0]?.id === room.id}>
            Move earlier
          </Button>
          <Button size="sm" variant="ghost" onClick={() => move(1)} disabled={project.rooms[project.rooms.length - 1]?.id === room.id}>
            Move later
          </Button>
        </div>
      </Section>

      <Section title="Atmosphere" hint="Music and ambience start when the player enters this room.">
        <Field label="Music">
          <AudioSelect
            value={room.musicId}
            onChange={(value) => patch((target) => void (target.musicId = value))}
            label="No music"
          />
        </Field>
        <Field label="Ambience">
          <AudioSelect
            value={room.ambienceId}
            onChange={(value) => patch((target) => void (target.ambienceId = value))}
            label="No ambience"
          />
        </Field>
      </Section>

      <Section title="On entering this room" hint="Runs once after the room loads. Use it for narration, ambience changes or one-time setup.">
        <ActionListEditor
          actions={room.onEnter ?? []}
          onChange={(actions) => patch((target) => void (target.onEnter = actions))}
          project={project}
        />
      </Section>

      <Section title="Background" hint="Any image works; it is scaled to the game resolution.">
        {room.background ? (
          <img className="bg-preview" src={resolveAsset(project, room.background) ?? ''} alt={`${room.name} background`} />
        ) : (
          <div className="bg-empty">No background yet</div>
        )}
        <div className="button-row">
          <Button size="sm" onClick={() => fileRef.current?.click()}>
            Upload image…
          </Button>
          {room.background && (
            <Button size="sm" variant="ghost" onClick={() => patch((target) => void (target.background = null))}>
              Remove
            </Button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            void upload(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </Section>

      <Section title="Player start" hint="Where the player appears when this room is entered.">
        <div className="field-row">
          <Field label="X">
            <TextInput
              type="number"
              value={room.playerStart.x}
              onChange={(event) => patch((target) => void (target.playerStart.x = toNumber(event.target.value)))}
            />
          </Field>
          <Field label="Y">
            <TextInput
              type="number"
              value={room.playerStart.y}
              onChange={(event) => patch((target) => void (target.playerStart.y = toNumber(event.target.value)))}
            />
          </Field>
        </div>
        <p className="muted small">Or pick the Start tool and click in the room.</p>
      </Section>

      <Section
        title="Walkable areas"
        hint="The player can only walk inside these shapes."
        actions={<Badge>{room.walkable.length}</Badge>}
      >
        {room.walkable.length === 0 && <p className="muted small">No walkable area — the whole room is walkable.</p>}
        {room.walkable.map((polygon, index) => (
          <div className="list-row" key={`walk-${index}`}>
            <span>
              Area {index + 1} · {Math.round(polygonArea(polygon)).toLocaleString()} px²
            </span>
            <button
              className="tiny-btn danger"
              title="Delete walkable area"
              onClick={() =>
                patch((target) => {
                  target.walkable = target.walkable.filter((_, i) => i !== index);
                })
              }
            >
              ✕
            </button>
          </div>
        ))}
      </Section>

      <Section
        title="Walk-behind masks"
        hint="Characters whose feet are above a mask's baseline are drawn behind that background cut-out."
        actions={<Badge>{walkBehinds.length}</Badge>}
      >
        {walkBehinds.length === 0 && (
          <p className="muted small">
            Use the Walk-behind tool (B) to draw foreground scenery characters can pass behind.
          </p>
        )}
        {walkBehinds.map((mask, index) => (
          <div className="mask-row" key={`behind-${room.id}-${index}`}>
            <span className="mask-label">
              Mask {index + 1} · {Math.round(polygonArea(mask.polygon)).toLocaleString()} px²
            </span>
            <label className="mask-baseline">
              <span>baseline</span>
              <input
                type="number"
                value={mask.baseline}
                aria-label={`Walk-behind mask ${index + 1} baseline`}
                onChange={(event) =>
                  patch(
                    (target) => {
                      const targetMask = target.walkBehind[index];
                      if (targetMask) {
                        targetMask.baseline = Math.max(
                          0,
                          Math.min(height, toNumber(event.target.value)),
                        );
                      }
                    },
                    `behind-baseline-${room.id}-${index}`,
                  )
                }
              />
            </label>
            <button
              className="tiny-btn danger"
              title="Delete walk-behind mask"
              onClick={() =>
                patch((target) => {
                  target.walkBehind = target.walkBehind.filter((_, i) => i !== index);
                })
              }
            >
              ✕
            </button>
          </div>
        ))}
      </Section>

      <Section
        title="Hotspots"
        hint="Clickable things in this room."
        actions={<Badge>{room.hotspots.length}</Badge>}
      >
        {room.hotspots.length === 0 && <p className="muted small">Use the Hotspot tool to draw one.</p>}
        {room.hotspots.map((hotspot) => (
          <div className="list-row" key={hotspot.id}>
            <button
              className="link-btn"
              onClick={() => select({ kind: 'hotspot', roomId: room.id, hotspotId: hotspot.id })}
            >
              {hotspot.name}
            </button>
            <button
              className="tiny-btn danger"
              title="Delete hotspot"
              onClick={() => {
                patch((target) => {
                  target.hotspots = target.hotspots.filter((h) => h.id !== hotspot.id);
                });
                toast('Hotspot deleted', 'info');
              }}
            >
              ✕
            </button>
          </div>
        ))}
      </Section>

      <Section title="Danger zone">
        <Button size="sm" variant="danger" onClick={deleteRoom}>
          Delete room
        </Button>
      </Section>

      <Section title="Exit shortcut" hint="Creates a door hotspot with a transition and destination. Drag it into place afterwards.">
        <Field label="Destination room">
          <Select value={exitDestination} onChange={(event) => setExitDestination(event.target.value)}>
            <option value="">Choose a room…</option>
            {project.rooms.filter((item) => item.id !== room.id).map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </Select>
        </Field>
        <Button size="sm" onClick={addExit} disabled={!exitDestination}>Add exit hotspot</Button>
      </Section>
    </div>
  );
}

/* ----------------------------- hotspot ----------------------------- */

function HotspotInspector({ room, hotspot }: { room: Room; hotspot: Hotspot }) {
  const { project, update, toast } = useProject();

  const patch = (mutate: (target: Hotspot) => void, coalesce?: string) =>
    update(
      (p) => {
        const targetRoom = p.rooms.find((r) => r.id === room.id);
        const target = targetRoom?.hotspots.find((h) => h.id === hotspot.id);
        if (target) mutate(target);
      },
      { coalesce },
    );

  return (
    <div className="inspector">
      <Head
        eyebrow={`Hotspot · ${room.name}`}
        title={hotspot.name}
        extra={<Badge tone="gold">{hotspot.polygon.length} points</Badge>}
      />

      <Section title="Hotspot">
        <Field label="Name" hint="Shown on the cursor when the player hovers this area.">
          <TextInput
            value={hotspot.name}
            onChange={(event) =>
              patch((target) => void (target.name = event.target.value), `hotspot-name-${hotspot.id}`)
            }
          />
        </Field>
        <div className="field-row">
          <Field label="Walk-to X">
            <TextInput
              type="number"
              value={hotspot.walkTo.x}
              onChange={(event) =>
                patch((target) => void (target.walkTo.x = toNumber(event.target.value)), `hs-wx-${hotspot.id}`)
              }
            />
          </Field>
          <Field label="Walk-to Y">
            <TextInput
              type="number"
              value={hotspot.walkTo.y}
              onChange={(event) =>
                patch((target) => void (target.walkTo.y = toNumber(event.target.value)), `hs-wy-${hotspot.id}`)
              }
            />
          </Field>
        </div>
        <p className="muted small">
          The player walks to this point before an interaction runs. Drag the gold target in the room to adjust it.
        </p>
      </Section>

      <InteractionsEditor
        project={project}
        value={hotspot.interactions}
        onChange={(next) => patch((target) => void (target.interactions = next))}
      />

      <Section title="Danger zone">
        <Button
          size="sm"
          variant="danger"
          onClick={() => {
            if (!window.confirm(`Delete the hotspot "${hotspot.name}"?`)) return;
            update((p) => {
              const targetRoom = p.rooms.find((r) => r.id === room.id);
              if (targetRoom) targetRoom.hotspots = targetRoom.hotspots.filter((h) => h.id !== hotspot.id);
            });
            toast('Hotspot deleted', 'info');
          }}
        >
          Delete hotspot
        </Button>
      </Section>
    </div>
  );
}

/* --------------------------- interactions -------------------------- */

const MODE_TABS: { id: Mode; label: string }[] = [
  { id: 'look', label: 'Look' },
  { id: 'interact', label: 'Interact' },
  { id: 'talk', label: 'Talk' },
  { id: 'use', label: 'Use item' },
];

export function InteractionsEditor({
  value,
  onChange,
  project,
}: {
  value: InteractionSet;
  onChange: (next: InteractionSet) => void;
  project: Project;
}) {
  const [tab, setTab] = useState<Mode>('look');
  const [useItem, setUseItem] = useState(project.items[0]?.id ?? '');
  const activeUseItem = project.items.some((item) => item.id === useItem) ? useItem : project.items[0]?.id ?? '';
  const itemActions = value.use[activeUseItem] ?? [];
  const useCount = Object.values(value.use).filter((actions) => actions.length > 0).length;

  const counts: Record<Mode, number> = {
    look: value.look.length,
    interact: value.interact.length,
    talk: value.talk.length,
    use: useCount,
  };

  const setActions = (mode: Mode, actions: Action[]) => {
    if (mode === 'use') {
      onChange({ ...value, use: { ...value.use, [activeUseItem]: actions } });
    } else {
      onChange({ ...value, [mode]: actions });
    }
  };

  const currentActions =
    tab === 'use' ? itemActions : tab === 'look' ? value.look : tab === 'interact' ? value.interact : value.talk;

  return (
    <Section title="Responses" hint="What happens when the player uses each cursor on this.">
      <div className="tabs">
        {MODE_TABS.map((item) => (
          <button
            key={item.id}
            className={`tab ${tab === item.id ? 'active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
            {counts[item.id] > 0 && <span className="tab-count">{counts[item.id]}</span>}
          </button>
        ))}
      </div>

      {tab === 'use' && (
        <div className="use-item-row">
          {project.items.length === 0 ? (
            <p className="muted small">Create an inventory item first, then give it a use response here.</p>
          ) : (
            <>
              <Select
                value={activeUseItem}
                aria-label="Inventory item"
                onChange={(event) => setUseItem(event.target.value)}
              >
                {project.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </Select>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  const next = { ...value.use };
                  delete next[activeUseItem];
                  onChange({ ...value, use: next });
                }}
              >
                Clear
              </Button>
            </>
          )}
        </div>
      )}

      <ActionListEditor actions={currentActions} onChange={(actions) => setActions(tab, actions)} project={project} />
      {currentActions.length === 0 && (
        <p className="muted small">
          Nothing defined — the game will use a default “nothing happens” line for this cursor.
        </p>
      )}
    </Section>
  );
}

/* ----------------------------- character --------------------------- */

function DirectionSpriteEditor({
  direction,
  value,
  onChange,
}: {
  direction: (typeof DIRECTION_INFO)[number];
  value: DirectionSprites;
  onChange: (next: DirectionSprites) => void;
}) {
  const { project, toast } = useProject();
  const idleRef = useRef<HTMLInputElement>(null);
  const walkRef = useRef<HTMLInputElement>(null);

  const addIdle = async (file: File | undefined) => {
    if (!file) return;
    try {
      const url = await optimizeImageDataUrl(file, { maxSize: 1024 });
      onChange({ ...value, idle: url });
      toast(`${direction.label} idle image set`, 'success');
    } catch {
      toast('Could not read that image', 'error');
    }
  };

  const addFrames = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      const frames = await Promise.all(
        Array.from(files).map((file) => optimizeImageDataUrl(file, { maxSize: 1024 })),
      );
      onChange({ ...value, walk: [...value.walk, ...frames] });
      toast(`${frames.length} walk frame${frames.length === 1 ? '' : 's'} added`, 'success');
    } catch {
      toast('Could not read those images', 'error');
    }
  };

  return (
    <div className="sprite-direction">
      <div className="sprite-direction-head">
        <strong>{direction.label}</strong>
        <span>{direction.detail}</span>
        {value.walk.length > 0 && (
          <Badge>
            {value.walk.length} frame{value.walk.length === 1 ? '' : 's'}
          </Badge>
        )}
      </div>
      <div className="sprite-idle-row">
        {value.idle ? (
          <img className="sprite-thumb" src={resolveAsset(project, value.idle) ?? ''} alt={`${direction.label} idle`} />
        ) : (
          <div className="sprite-thumb sprite-thumb-empty">idle</div>
        )}
        <div className="sprite-actions">
          <Button size="sm" variant={value.idle ? 'ghost' : 'secondary'} onClick={() => idleRef.current?.click()}>
            {value.idle ? 'Replace idle' : 'Add idle image'}
          </Button>
          {value.idle && (
            <button className="link-btn" onClick={() => onChange({ ...value, idle: null })}>
              Clear
            </button>
          )}
        </div>
      </div>
      <div className="frame-strip">
        {value.walk.map((frame, index) => (
          <div className="frame-chip" key={`${direction.id}-${index}`}>
            <button
              type="button"
              className="frame-thumb"
              title="Use this frame as the idle image"
              onClick={() => onChange({ ...value, idle: frame })}
            >
              <img src={resolveAsset(project, frame) ?? ''} alt={`${direction.label} walk frame ${index + 1}`} />
            </button>
            <button
              type="button"
              className="frame-remove"
              title="Remove frame"
              onClick={() => onChange({ ...value, walk: value.walk.filter((_, i) => i !== index) })}
            >
              ✕
            </button>
          </div>
        ))}
        <button type="button" className="frame-add" title="Add walk frames" onClick={() => walkRef.current?.click()}>
          + frames
        </button>
      </div>
      <input
        ref={idleRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          void addIdle(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <input
        ref={walkRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(event) => {
          void addFrames(event.target.files);
          event.target.value = '';
        }}
      />
    </div>
  );
}

function CharacterInspector({ character }: { character: Character }) {
  const { project, update, select, toast } = useProject();
  const spriteRef = useRef<HTMLInputElement>(null);
  const portraitRef = useRef<HTMLInputElement>(null);
  const sprites = character.sprites ?? emptyCharacterSprites();
  const individualSpriteCount = DIRECTION_INFO.reduce((count, direction) => {
    const set = sprites[direction.id];
    return count + (set.idle ? 1 : 0) + set.walk.length;
  }, 0);

  const patch = (mutate: (target: Character) => void, coalesce?: string) =>
    update(
      (p) => {
        const target = p.characters.find((c) => c.id === character.id);
        if (target) mutate(target);
      },
      { coalesce },
    );

  const uploadSprite = async (file: File | undefined) => {
    if (!file) return;
    try {
      const url = await optimizeImageDataUrl(file, { maxSize: 2048 });
      patch((target) => {
        target.spriteSheet = url;
      });
      toast('Legacy sprite sheet loaded', 'success');
    } catch {
      toast('Could not read that image', 'error');
    }
  };

  const uploadPortrait = async (file: File | undefined) => {
    if (!file) return;
    try {
      const url = await optimizeImageDataUrl(file, { maxSize: 512 });
      patch((target) => {
        target.portrait = url;
      });
      toast('Dialogue portrait updated', 'success');
    } catch {
      toast('Could not read that image', 'error');
    }
  };

  const setDirectionSprites = (direction: Character['facing'], next: DirectionSprites) =>
    patch((target) => {
      target.sprites = { ...(target.sprites ?? emptyCharacterSprites()), [direction]: next };
    });

  const copyForwardIdle = () => {
    const idle = sprites.down.idle;
    if (!idle) {
      toast('Add a Forward idle image first', 'error');
      return;
    }
    patch((target) => {
      const targetSprites = target.sprites ?? emptyCharacterSprites();
      DIRECTIONS.forEach((direction) => {
        targetSprites[direction].idle = idle;
      });
      target.sprites = targetSprites;
    });
    toast('Forward idle copied to all directions', 'success');
  };

  const clearSprites = () => {
    if (!window.confirm('Remove all individual character images?')) return;
    patch((target) => {
      target.sprites = emptyCharacterSprites();
    });
    toast('Individual sprites cleared', 'info');
  };

  const makePlayer = () => {
    update((p) => {
      p.characters.forEach((c) => {
        c.isPlayer = c.id === character.id;
      });
    });
    toast(`${character.name} is now the player character`, 'success');
  };

  const deleteCharacter = () => {
    if (character.isPlayer) {
      toast('Choose another player character before deleting this one', 'error');
      return;
    }
    if (project.characters.length <= 1) {
      toast('A game needs at least one character', 'error');
      return;
    }
    if (!window.confirm(`Delete "${character.name}"?`)) return;
    update((p) => {
      p.characters = p.characters.filter((c) => c.id !== character.id);
    });
    select({ kind: 'project' });
    toast('Character deleted', 'info');
  };

  return (
    <div className="inspector">
      <Head
        eyebrow="Character"
        title={character.name}
        extra={character.isPlayer ? <Badge tone="gold">player</Badge> : <Badge>npc</Badge>}
      />

      <Section title="Identity">
        <Field label="Name">
          <TextInput
            value={character.name}
            onChange={(event) =>
              patch((target) => void (target.name = event.target.value), `char-name-${character.id}`)
            }
          />
        </Field>
        <div className="field-row">
          <Field label="Shirt">
            <ColorField value={character.shirtColor} onChange={(value) => patch((target) => void (target.shirtColor = value))} />
          </Field>
          <Field label="Skin">
            <ColorField value={character.skinColor} onChange={(value) => patch((target) => void (target.skinColor = value))} />
          </Field>
        </div>
        <div className="field-row">
          <Field label="Hair">
            <ColorField value={character.hairColor} onChange={(value) => patch((target) => void (target.hairColor = value))} />
          </Field>
          <Field label="Speech">
            <ColorField
              value={character.speechColor}
              onChange={(value) => patch((target) => void (target.speechColor = value))}
            />
          </Field>
        </div>
        <Field label="Height" hint="In game pixels.">
          <TextInput
            type="number"
            min={24}
            max={260}
            value={character.height}
            onChange={(event) =>
              patch((target) => {
                target.height = Math.max(24, Math.min(260, toNumber(event.target.value)));
              }, `char-height-${character.id}`)
            }
          />
        </Field>
        <Field label="Dialogue portrait" hint="Optional portrait shown beside this character's speech.">
          <div className="portrait-row">
            {character.portrait ? (
              <img className="portrait-preview" src={resolveAsset(project, character.portrait) ?? ''} alt={`${character.name} portrait`} />
            ) : (
              <div className="portrait-preview portrait-empty">No portrait</div>
            )}
            <Button size="sm" onClick={() => portraitRef.current?.click()}>
              {character.portrait ? 'Replace…' : 'Upload…'}
            </Button>
            {character.portrait && (
              <button className="link-btn" onClick={() => patch((target) => void (target.portrait = null))}>
                Clear
              </button>
            )}
          </div>
          <input
            ref={portraitRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              void uploadPortrait(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </Field>
        {!character.isPlayer && (
          <Button size="sm" variant="ghost" onClick={makePlayer}>
            Make player character
          </Button>
        )}
      </Section>

      {!character.isPlayer && (
        <Section title="Placement" hint="Only characters with a starting room appear in the game world.">
          <Field label="Starting room">
            <Select
              value={character.startRoomId ?? ''}
              onChange={(event) =>
                patch((target) => {
                  target.startRoomId = event.target.value || null;
                })
              }
            >
              <option value="">Not placed</option>
              {project.rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name}
                </option>
              ))}
            </Select>
          </Field>
          {character.startRoomId && (
            <>
              <div className="field-row">
                <Field label="X">
                  <TextInput
                    type="number"
                    value={character.startPos.x}
                    onChange={(event) =>
                      patch((target) => void (target.startPos.x = toNumber(event.target.value)), `char-x-${character.id}`)
                    }
                  />
                </Field>
                <Field label="Y">
                  <TextInput
                    type="number"
                    value={character.startPos.y}
                    onChange={(event) =>
                      patch((target) => void (target.startPos.y = toNumber(event.target.value)), `char-y-${character.id}`)
                    }
                  />
                </Field>
              </div>
              <Field label="Facing">
                <Select
                  value={character.facing}
                  onChange={(event) =>
                    patch((target) => {
                      target.facing = event.target.value as Character['facing'];
                    })
                  }
                >
                  <option value="down">Down</option>
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                  <option value="up">Up</option>
                </Select>
              </Field>
              <p className="muted small">A dashed marker shows this character's position in the room editor.</p>
            </>
          )}
        </Section>
      )}

      <Section
        title="Character sprites"
        hint="Optional individual images for each direction. Walk frames animate while moving; individual images take priority over a legacy sprite sheet."
        actions={<Badge>{individualSpriteCount}</Badge>}
      >
        <div className="sprite-grid">
          {DIRECTION_INFO.map((direction) => (
            <DirectionSpriteEditor
              key={direction.id}
              direction={direction}
              value={sprites[direction.id]}
              onChange={(next) => setDirectionSprites(direction.id, next)}
            />
          ))}
        </div>
        <AnimationPreview sprites={sprites} fps={character.animationFps ?? 8} />
        <Field label="Walk animation speed" hint="Frames per second.">
          <TextInput
            type="number"
            min={1}
            max={24}
            value={character.animationFps ?? 8}
            onChange={(event) =>
              patch(
                (target) => {
                  target.animationFps = Math.max(1, Math.min(24, toNumber(event.target.value)));
                },
                `char-fps-${character.id}`,
              )
            }
          />
        </Field>
        <div className="button-row">
          <Button size="sm" variant="ghost" onClick={copyForwardIdle}>
            Use Forward idle everywhere
          </Button>
          {hasCharacterSprites(sprites) && (
            <Button size="sm" variant="ghost" onClick={clearSprites}>
              Clear images
            </Button>
          )}
        </div>
        <p className="muted small">
          Missing directions fall back to another direction, then to the procedural figure. Transparent PNGs work well.
        </p>
      </Section>

      <Section title="Movement and alignment" hint="Wandering applies to NPCs. The offset adjusts the sprite anchor without changing the images.">
        {!character.isPlayer && (
          <>
            <Toggle
              checked={!!character.wander}
              onChange={(value) => patch((target) => void (target.wander = value))}
              label="Wander around the starting point"
            />
            <Field label="Wander radius" hint="In game pixels.">
              <TextInput
                type="number"
                min={0}
                max={400}
                value={character.wanderRadius ?? 60}
                onChange={(event) =>
                  patch((target) => {
                    target.wanderRadius = Math.max(0, Math.min(400, toNumber(event.target.value)));
                  }, `char-wander-radius-${character.id}`)
                }
              />
            </Field>
          </>
        )}
        <div className="field-row">
          <Field label="Offset X">
            <TextInput
              type="number"
              min={-200}
              max={200}
              value={character.spriteOffsetX ?? 0}
              onChange={(event) =>
                patch((target) => {
                  target.spriteOffsetX = Math.max(-200, Math.min(200, toNumber(event.target.value)));
                }, `char-offset-x-${character.id}`)
              }
            />
          </Field>
          <Field label="Offset Y">
            <TextInput
              type="number"
              min={-200}
              max={200}
              value={character.spriteOffsetY ?? 0}
              onChange={(event) =>
                patch((target) => {
                  target.spriteOffsetY = Math.max(-200, Math.min(200, toNumber(event.target.value)));
                }, `char-offset-y-${character.id}`)
              }
            />
          </Field>
        </div>
      </Section>

      <AnimationLibrary character={character} />

      <Section title="Advanced" hint="Legacy sprite sheets are still supported for older projects.">
        <details className="advanced-block">
          <summary>Legacy sprite sheet</summary>
          <div className="advanced-body">
            {character.spriteSheet && (
              <img className="sprite-preview" src={resolveAsset(project, character.spriteSheet) ?? ''} alt="Character sprite sheet" />
            )}
            <p className="muted small">
              Rows are forward, left, right and back; columns are walk frames. Frame size is usually 32×64.
            </p>
            <div className="field-row">
              <Field label="Frame width">
                <TextInput
                  type="number"
                  value={character.frameWidth}
                  onChange={(event) =>
                    patch((target) => void (target.frameWidth = Math.max(1, toNumber(event.target.value))), `char-fw-${character.id}`)
                  }
                />
              </Field>
              <Field label="Frame height">
                <TextInput
                  type="number"
                  value={character.frameHeight}
                  onChange={(event) =>
                    patch((target) => void (target.frameHeight = Math.max(1, toNumber(event.target.value))), `char-fh-${character.id}`)
                  }
                />
              </Field>
            </div>
            <div className="button-row">
              <Button size="sm" onClick={() => spriteRef.current?.click()}>
                Upload sheet…
              </Button>
              {character.spriteSheet && (
                <Button size="sm" variant="ghost" onClick={() => patch((target) => void (target.spriteSheet = null))}>
                  Remove
                </Button>
              )}
            </div>
            <input
              ref={spriteRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(event) => {
                void uploadSprite(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
            <SpriteSlicer character={character} />
          </div>
        </details>
      </Section>

      <InteractionsEditor
        value={character.interactions}
        onChange={(next) => patch((target) => void (target.interactions = next))}
        project={project}
      />

      {!character.isPlayer && (
        <Section title="Conversation" hint="Replies offered when the player talks to this character.">
          <DialogTopicsEditor character={character} />
        </Section>
      )}

      <Section title="Danger zone">
        <Button size="sm" variant="danger" onClick={deleteCharacter} disabled={character.isPlayer}>
          Delete character
        </Button>
      </Section>
    </div>
  );
}

/* ------------------------------ items ------------------------------ */

function ItemInspector({ item }: { item: Item }) {
  const { project, update, select, toast } = useProject();
  const iconRef = useRef<HTMLInputElement>(null);

  const patch = (mutate: (target: Item) => void, coalesce?: string) =>
    update(
      (p) => {
        const target = p.items.find((i) => i.id === item.id);
        if (target) mutate(target);
      },
      { coalesce },
    );

  const uploadIcon = async (file: File | undefined) => {
    if (!file) return;
    try {
      const url = await optimizeImageDataUrl(file, { maxSize: 512 });
      patch((target) => {
        target.icon = url;
      });
      toast('Inventory icon updated', 'success');
    } catch {
      toast('Could not read that image', 'error');
    }
  };

  const deleteItem = () => {
    if (!window.confirm(`Delete "${item.name}" from the game?`)) return;
    update((p) => {
      p.items = p.items.filter((i) => i.id !== item.id);
      p.rooms.forEach((room) =>
        room.hotspots.forEach((hotspot) => {
          delete hotspot.interactions.use[item.id];
        }),
      );
      p.characters.forEach((character) => {
        delete character.interactions.use[item.id];
      });
    });
    select({ kind: 'project' });
    toast('Inventory item deleted', 'info');
  };

  return (
    <div className="inspector">
      <Head eyebrow="Inventory" title={item.name} extra={<Badge>{project.items.indexOf(item) + 1}</Badge>} />

      <Section title="Item">
        <div className="item-preview">
          {item.icon ? (
            <img src={resolveAsset(project, item.icon) ?? ''} alt={`${item.name} icon`} />
          ) : (
            <div className="item-fallback" style={{ background: item.color }}>
              {item.name.charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <strong>{item.name}</strong>
            <p className="muted small">{item.description || 'No description yet.'}</p>
          </div>
        </div>
        <Field label="Name">
          <TextInput
            value={item.name}
            onChange={(event) => patch((target) => void (target.name = event.target.value), `item-name-${item.id}`)}
          />
        </Field>
        <Field label="Description" hint="Editor note; not usually shown in game.">
          <TextInput
            value={item.description}
            onChange={(event) =>
              patch((target) => void (target.description = event.target.value), `item-desc-${item.id}`)
            }
          />
        </Field>
        <Field label="Look text" hint="Shown when the player looks at this item.">
          <TextArea
            rows={3}
            value={item.lookText}
            placeholder="A small brass key, warm from your pocket."
            onChange={(event) =>
              patch((target) => void (target.lookText = event.target.value), `item-look-${item.id}`)
            }
          />
        </Field>
        <Field label="Fallback colour">
          <ColorField value={item.color} onChange={(value) => patch((target) => void (target.color = value))} />
        </Field>
        <Toggle
          checked={item.startInInventory}
          onChange={(value) => patch((target) => void (target.startInInventory = value))}
          label="Player starts with this item"
        />
        <Toggle
          checked={!!item.spell}
          onChange={(value) =>
            patch((target) => {
              target.spell = value;
              if (value && !target.discipline) target.discipline = 'divination';
            })
          }
          label="This item is a spell"
        />
        {item.spell && (
          <Field label="Discipline">
            <Select
              value={item.discipline ?? 'divination'}
              onChange={(event) =>
                patch((target) => void (target.discipline = event.target.value as Discipline))
              }
            >
              <option value="alchemy">Alchemy</option>
              <option value="elemental">Elemental Magic</option>
              <option value="enchantment">Enchantment</option>
              <option value="divination">Divination</option>
              <option value="spiritcraft">Spiritcraft</option>
            </Select>
          </Field>
        )}
      </Section>

      <Section
        title="Inventory image"
        hint="Optional individual image. Transparency is preserved and the aspect ratio is kept in the inventory and cursor."
      >
        {!item.icon && <p className="muted small">Without an image, the inventory shows the initial and fallback colour.</p>}
        <div className="button-row">
          <Button size="sm" onClick={() => iconRef.current?.click()}>
            {item.icon ? 'Replace image…' : 'Upload image…'}
          </Button>
          {item.icon && (
            <Button size="sm" variant="ghost" onClick={() => patch((target) => void (target.icon = null))}>
              Remove
            </Button>
          )}
        </div>
        <input
          ref={iconRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            void uploadIcon(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </Section>

      <Section title="Danger zone">
        <Button size="sm" variant="danger" onClick={deleteItem}>
          Delete item
        </Button>
      </Section>
    </div>
  );
}

/* ----------------------------- dialogue ---------------------------- */

function DialogTopicsEditor({ character }: { character: Character }) {
  const { project, update } = useProject();

  const patch = (mutate: (topics: DialogTopic[]) => void, coalesce?: string) =>
    update(
      (p) => {
        const target = p.characters.find((c) => c.id === character.id);
        if (target) mutate(target.dialog);
      },
      { coalesce },
    );

  const addTopic = () => {
    const topic: DialogTopic = {
      id: uid('topic'),
      option: 'New reply',
      condition: { type: 'none', key: '' },
      once: false,
      actions: [],
    };
    patch((topics) => {
      topics.push(topic);
    });
  };

  const moveTopic = (index: number, direction: -1 | 1) => {
    patch((topics) => {
      const target = index + direction;
      if (target < 0 || target >= topics.length) return;
      const temp = topics[index];
      topics[index] = topics[target];
      topics[target] = temp;
    });
  };

  return (
    <div className="topics">
      {character.dialog.length === 0 && (
        <p className="muted small">No replies yet. The player will get a default “nothing to say” line.</p>
      )}
      {character.dialog.map((topic, index) => (
        <div className="topic-card" key={topic.id}>
          <div className="topic-head">
            <span className="topic-index">Reply {index + 1}</span>
            <span className="action-tools">
              <button className="tiny-btn" onClick={() => moveTopic(index, -1)} disabled={index === 0} title="Move up">
                ↑
              </button>
              <button
                className="tiny-btn"
                onClick={() => moveTopic(index, 1)}
                disabled={index === character.dialog.length - 1}
                title="Move down"
              >
                ↓
              </button>
              <button
                className="tiny-btn danger"
                title="Delete reply"
                onClick={() =>
                  patch((topics) => {
                    const position = topics.findIndex((t) => t.id === topic.id);
                    if (position >= 0) topics.splice(position, 1);
                  })
                }
              >
                ✕
              </button>
            </span>
          </div>

          <TextInput
            className="topic-option"
            value={topic.option}
            placeholder="What the player can say…"
            onChange={(event) =>
              patch(
                (topics) => {
                  const target = topics.find((t) => t.id === topic.id);
                  if (target) target.option = event.target.value;
                },
                `topic-option-${topic.id}`,
              )
            }
          />

          <div
            className={`condition-row ${
              topic.condition.type === 'variable' || topic.condition.type.startsWith('quest') || topic.condition.type === 'activitySolved'
                ? 'condition-row-variable'
                : ''
            }`}
          >
            <Select
              value={topic.condition.type}
              aria-label="Condition"
              onChange={(event) =>
                patch((topics) => {
                  const target = topics.find((t) => t.id === topic.id);
                  if (target) {
                    target.condition = {
                      type: event.target.value as ConditionType,
                      key: '',
                      operator: 'eq',
                      value: '',
                    };
                  }
                })
              }
            >
              <option value="none">Always available</option>
              <option value="flag">Only if flag is set</option>
              <option value="noFlag">Only if flag is not set</option>
              <option value="hasItem">Only if carrying item</option>
              <option value="noItem">Only if not carrying item</option>
              <option value="variable">Only if variable…</option>
              <option value="questActive">Only if quest is active</option>
              <option value="questComplete">Only if quest is complete</option>
              <option value="questStage">Only if quest is at stage…</option>
              <option value="questObjective">Only if quest objective is complete…</option>
              <option value="activitySolved">Only if activity is solved…</option>
            </Select>
            {topic.condition.type === 'variable' ? (
              <>
                <Select
                  value={topic.condition.key}
                  aria-label="Condition variable"
                  onChange={(event) =>
                    patch((topics) => {
                      const target = topics.find((t) => t.id === topic.id);
                      if (target) target.condition = { ...target.condition, key: event.target.value };
                    })
                  }
                >
                  <option value="">Choose variable…</option>
                  {(project.variables ?? []).map((variable) => (
                    <option key={variable.name} value={variable.name}>
                      {variable.name} ({variable.type})
                    </option>
                  ))}
                </Select>
                <div className="condition-pair">
                  <Select
                    value={topic.condition.operator ?? 'eq'}
                    aria-label="Variable comparison"
                    onChange={(event) =>
                      patch((topics) => {
                        const target = topics.find((t) => t.id === topic.id);
                        if (target) {
                          target.condition = {
                            ...target.condition,
                            operator: event.target.value as ComparisonOperator,
                          };
                        }
                      })
                    }
                  >
                    <option value="eq">is</option>
                    <option value="ne">is not</option>
                    <option value="gt">is greater than</option>
                    <option value="gte">is at least</option>
                    <option value="lt">is less than</option>
                    <option value="lte">is at most</option>
                    <option value="contains">contains</option>
                  </Select>
                  <TextInput
                    value={topic.condition.value ?? ''}
                    placeholder="compare to…"
                    aria-label="Variable value"
                    onChange={(event) =>
                      patch(
                        topics => {
                          const target = topics.find((t) => t.id === topic.id);
                          if (target) target.condition = { ...target.condition, value: event.target.value };
                        },
                        `topic-cond-value-${topic.id}`,
                      )
                    }
                  />
                </div>
              </>
            ) : topic.condition.type === 'hasItem' || topic.condition.type === 'noItem' ? (
              <Select
                value={topic.condition.key}
                aria-label="Condition item"
                onChange={(event) =>
                  patch((topics) => {
                    const target = topics.find((t) => t.id === topic.id);
                    if (target) target.condition = { ...target.condition, key: event.target.value };
                  })
                }
              >
                <option value="">Choose item…</option>
                {project.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </Select>
            ) : topic.condition.type === 'questActive' ||
              topic.condition.type === 'questComplete' ||
              topic.condition.type === 'questStage' ||
              topic.condition.type === 'questObjective' ? (
              <div className="condition-pair">
                <Select
                  value={topic.condition.key}
                  aria-label="Condition quest"
                  onChange={(event) =>
                    patch((topics) => {
                      const target = topics.find((t) => t.id === topic.id);
                      if (target) target.condition = { ...target.condition, key: event.target.value, value: '' };
                    })
                  }
                >
                  <option value="">Choose quest…</option>
                  {(project.quests ?? []).map((quest) => (
                    <option key={quest.id} value={quest.id}>
                      {quest.title}
                    </option>
                  ))}
                </Select>
                {topic.condition.type === 'questStage' && (
                  <Select
                    value={topic.condition.value ?? ''}
                    aria-label="Condition quest stage"
                    onChange={(event) =>
                      patch((topics) => {
                        const target = topics.find((t) => t.id === topic.id);
                        if (target) target.condition = { ...target.condition, value: event.target.value };
                      })
                    }
                  >
                    <option value="">Choose stage…</option>
                    {(project.quests?.find((quest) => quest.id === topic.condition.key)?.stages ?? []).map((stage) => (
                      <option key={stage.id} value={stage.id}>
                        {stage.title}
                      </option>
                    ))}
                  </Select>
                )}
                {topic.condition.type === 'questObjective' && (
                  <Select
                    value={topic.condition.value ?? ''}
                    aria-label="Condition quest objective"
                    onChange={(event) =>
                      patch((topics) => {
                        const target = topics.find((t) => t.id === topic.id);
                        if (target) target.condition = { ...target.condition, value: event.target.value };
                      })
                    }
                  >
                    <option value="">Choose objective…</option>
                    {(project.quests?.find((quest) => quest.id === topic.condition.key)?.stages ?? []).flatMap((stage) =>
                      stage.objectives.map((objective) => (
                        <option key={objective.id} value={objective.id}>
                          {stage.title}: {objective.text}
                        </option>
                      )),
                    )}
                  </Select>
                )}
              </div>
            ) : topic.condition.type === 'activitySolved' ? (
              <Select
                value={topic.condition.key}
                aria-label="Condition activity"
                onChange={(event) =>
                  patch((topics) => {
                    const target = topics.find((t) => t.id === topic.id);
                    if (target) target.condition = { ...target.condition, key: event.target.value };
                  })
                }
              >
                <option value="">Choose activity…</option>
                {(project.activities ?? []).map((activity) => (
                  <option key={activity.id} value={activity.id}>
                    {activity.name}
                  </option>
                ))}
              </Select>
            ) : topic.condition.type !== 'none' ? (
              <FlagInput
                value={topic.condition.key}
                placeholder="flag_name"
                onChange={(event) =>
                  patch(
                    (topics) => {
                      const target = topics.find((t) => t.id === topic.id);
                      if (target) target.condition = { ...target.condition, key: event.target.value };
                    },
                    `topic-cond-${topic.id}`,
                  )
                }
              />
            ) : null}
          </div>

          <Toggle
            checked={topic.once}
            onChange={(value) =>
              patch((topics) => {
                const target = topics.find((t) => t.id === topic.id);
                if (target) target.once = value;
              })
            }
            label="Only offer this reply once"
          />

          <div className="topic-actions">
            <ActionListEditor
              actions={topic.actions}
              onChange={(actions) =>
                patch((topics) => {
                  const target = topics.find((t) => t.id === topic.id);
                  if (target) target.actions = actions;
                })
              }
              project={project}
            />
          </div>
        </div>
      ))}

      <Button size="sm" onClick={addTopic}>
        + Add reply
      </Button>
    </div>
  );
}

function DialogInspector({ character }: { character: Character }) {
  return (
    <div className="inspector">
      <Head eyebrow="Dialogue" title={character.name} extra={<Badge>{character.dialog.length} replies</Badge>} />
      <Section
        title="Conversation topics"
        hint="Each reply becomes an option when the player talks to this character. Replies can set flags, give items, change room or end the game."
      >
        <DialogTopicsEditor character={character} />
      </Section>
      <Section title="Condition types">
        <ul className="help-list">
          <li><strong>Flag</strong> — a boolean your actions set, e.g. <code>cabinet_open</code>.</li>
          <li><strong>Variable</strong> — compare a number, text or boolean with a value.</li>
          <li><strong>Carrying item</strong> — show a reply only when the player holds that item.</li>
          <li><strong>Quest</strong> — show a reply only while a quest is active, complete, at a stage or objective.</li>
          <li><strong>Activity</strong> — show a reply only after an activity has been solved.</li>
          <li><strong>Once</strong> — hide a reply after it has been chosen.</li>
        </ul>
      </Section>
    </div>
  );
}

/* ----------------------------- dispatcher -------------------------- */

export function Inspector() {
  const { project, selection } = useProject();

  if (selection.kind === 'character') {
    const character = project.characters.find((c) => c.id === selection.characterId);
    if (character) return <CharacterInspector character={character} />;
  }
  if (selection.kind === 'item') {
    const item = project.items.find((i) => i.id === selection.itemId);
    if (item) return <ItemInspector item={item} />;
  }
  if (selection.kind === 'dialog') {
    const character = project.characters.find((c) => c.id === selection.characterId);
    if (character) return <DialogInspector character={character} />;
  }
  if (selection.kind === 'room' || selection.kind === 'hotspot') {
    const room = project.rooms.find((r) => r.id === selection.roomId);
    if (room) {
      if (selection.kind === 'hotspot') {
        const hotspot = room.hotspots.find((h) => h.id === selection.hotspotId);
        if (hotspot) return <HotspotInspector room={room} hotspot={hotspot} />;
      }
      return <RoomInspector room={room} />;
    }
  }
  return <ProjectInspector />;
}
