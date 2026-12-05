import React, { useRef, useState } from 'react';
import type { AudioClip, CursorKind, InventoryCombination } from '../types';
import { useProject } from '../store';
import { newAudioClip } from '../lib/defaults';
import { uid } from '../ids';
import { optimizeImageDataUrl } from '../lib/assets';
import { resolveAsset } from '../lib/assetRegistry';
import { CURSOR_KINDS, cursorsOf, depthScaleOf, titleScreenOf } from '../lib/projectDefaults';
import { ActionListEditor } from './ActionEditor';
import { Badge, Button, Field, Section, Select, TextInput, Toggle, readFileAsDataUrl } from './common';

const AUDIO_KINDS: AudioClip['kind'][] = ['music', 'sound', 'voice'];

export function AudioSelect({
  value,
  onChange,
  allowNone = true,
  label,
}: {
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  allowNone?: boolean;
  label?: string;
}) {
  const { project } = useProject();
  const clips = project.audio ?? [];
  return (
    <Select value={value ?? ''} onChange={(event) => onChange(event.target.value || null)} aria-label={label}>
      {allowNone && <option value="">{label ?? 'None'}</option>}
      {clips.map((clip) => (
        <option key={clip.id} value={clip.id}>
          {clip.name} ({clip.kind})
        </option>
      ))}
    </Select>
  );
}

export function AudioLibrary() {
  const { project, update, toast } = useProject();
  const fileRef = useRef<HTMLInputElement>(null);
  const clips = project.audio ?? [];

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    try {
      const additions: AudioClip[] = [];
      for (const file of Array.from(files)) {
        const data = await readFileAsDataUrl(file);
        additions.push(newAudioClip(file.name.replace(/\.[^.]+$/, ''), data, 'sound'));
      }
      update((p) => {
        p.audio = [...(p.audio ?? []), ...additions];
      });
      toast(`${additions.length} audio clip${additions.length === 1 ? '' : 's'} added`, 'success');
    } catch {
      toast('Could not read that audio file', 'error');
    }
  };

  return (
    <Section
      title="Audio library"
      hint="Upload music, ambience, sound effects or voice clips. They are stored inside the project and exported with the game."
      actions={<Badge>{clips.length}</Badge>}
    >
      {clips.length === 0 && <p className="muted small">No audio yet. Add a clip to use it in rooms, actions or the title screen.</p>}
      {clips.map((clip) => (
        <div className="audio-row" key={clip.id}>
          <div className="audio-row-head">
            <TextInput
              value={clip.name}
              aria-label="Audio clip name"
              onChange={(event) =>
                update(
                  (p) => {
                    const target = p.audio?.find((item) => item.id === clip.id);
                    if (target) target.name = event.target.value;
                  },
                  { coalesce: `audio-name-${clip.id}` },
                )
              }
            />
            <Select
              value={clip.kind}
              aria-label="Audio kind"
              onChange={(event) =>
                update((p) => {
                  const target = p.audio?.find((item) => item.id === clip.id);
                  if (target) target.kind = event.target.value as AudioClip['kind'];
                })
              }
            >
              {AUDIO_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {kind}
                </option>
              ))}
            </Select>
            <button
              className="tiny-btn danger"
              title="Delete audio clip"
              onClick={() =>
                update((p) => {
                  p.audio = (p.audio ?? []).filter((item) => item.id !== clip.id);
                  p.rooms.forEach((room) => {
                    if (room.musicId === clip.id) room.musicId = null;
                    if (room.ambienceId === clip.id) room.ambienceId = null;
                  });
                  if (p.titleScreen?.musicId === clip.id) p.titleScreen.musicId = null;
                  if (p.footstepSoundId === clip.id) p.footstepSoundId = null;
                })
              }
            >
              ✕
            </button>
          </div>
          <audio controls preload="metadata" src={clip.data} />
        </div>
      ))}
      <input
        ref={fileRef}
        type="file"
        accept="audio/*"
        multiple
        hidden
        onChange={(event) => {
          void upload(event.target.files);
          event.target.value = '';
        }}
      />
      <Button size="sm" onClick={() => fileRef.current?.click()}>
        Upload audio…
      </Button>
      <Field label="Footstep sound" hint="Played while the player walks.">
        <AudioSelect
          value={project.footstepSoundId}
          label="No footstep sound"
          onChange={(value) =>
            update((p) => {
              p.footstepSoundId = value;
            })
          }
        />
      </Field>
    </Section>
  );
}

export function TitleScreenEditor() {
  const { project, update, toast } = useProject();
  const fileRef = useRef<HTMLInputElement>(null);
  const title = titleScreenOf(project);
  const patch = (patchValue: Partial<typeof title>) =>
    update((p) => {
      p.titleScreen = { ...titleScreenOf(p), ...patchValue };
    });

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const data = await optimizeImageDataUrl(file);
      patch({ background: data });
      toast('Title background updated', 'success');
    } catch {
      toast('Could not read that image', 'error');
    }
  };

  return (
    <Section title="Title screen" hint="Shown before New Game / Continue. Leave the background empty to use the starting room.">
      <Field label="Subtitle">
        <TextInput
          value={title.subtitle}
          placeholder="A clocktower mystery"
          onChange={(event) => patch({ subtitle: event.target.value })}
        />
      </Field>
      <Toggle checked={title.showAuthor} onChange={(value) => patch({ showAuthor: value })} label="Show the author name" />
      <Field label="Title music">
        <AudioSelect value={title.musicId} onChange={(musicId) => patch({ musicId })} label="No title music" />
      </Field>
      {title.background && <img className="bg-preview" src={resolveAsset(project, title.background) ?? ''} alt="Title screen background" />}
      <div className="button-row">
        <Button size="sm" onClick={() => fileRef.current?.click()}>
          {title.background ? 'Replace background…' : 'Upload background…'}
        </Button>
        {title.background && (
          <Button size="sm" variant="ghost" onClick={() => patch({ background: null })}>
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
  );
}

export function CursorsEditor() {
  const { project, update, toast } = useProject();
  const cursors = cursorsOf(project);
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<CursorKind>('walk');

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const data = await optimizeImageDataUrl(file, { maxSize: 128 });
      update((p) => {
        p.cursors = { ...cursorsOf(p), [mode]: data };
      });
      toast(`${mode} cursor updated`, 'success');
    } catch {
      toast('Could not read that image', 'error');
    }
  };

  return (
    <Section title="Cursors" hint="Optional custom cursor images. The built-in cursor is used when an image is missing.">
      {CURSOR_KINDS.map((kind) => (
        <div className="cursor-row" key={kind}>
          {cursors[kind] ? (
            <img className="cursor-thumb" src={resolveAsset(project, cursors[kind]) ?? ''} alt={`${kind} cursor`} />
          ) : (
            <div className="cursor-thumb cursor-thumb-empty">{kind.charAt(0)}</div>
          )}
          <span className="cursor-name">{kind}</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setMode(kind);
              fileRef.current?.click();
            }}
          >
            {cursors[kind] ? 'Replace' : 'Upload'}
          </Button>
          {cursors[kind] && (
            <button
              className="tiny-btn danger"
              title="Remove cursor"
              onClick={() =>
                update((p) => {
                  p.cursors = { ...cursorsOf(p), [kind]: null };
                })
              }
            >
              ✕
            </button>
          )}
        </div>
      ))}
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
  );
}

export function AccessibilityEditor() {
  const { project, update } = useProject();
  const depth = depthScaleOf(project);
  const patchDepth = (patchValue: Partial<typeof depth>) =>
    update((p) => {
      p.depthScale = { ...depthScaleOf(p), ...patchValue };
    });

  return (
    <Section title="Text, motion and depth" hint="These settings apply to the exported game and live preview.">
      <Field label="Text speed" hint="Characters per second. Set to 0 to show whole lines instantly.">
        <TextInput
          type="number"
          min={0}
          max={120}
          value={project.textSpeed ?? 30}
          onChange={(event) =>
            update(
              (p) => {
                p.textSpeed = Math.max(0, Math.min(120, Number(event.target.value) || 0));
              },
              { coalesce: 'text-speed' },
            )
          }
        />
      </Field>
      <Toggle
        checked={!!project.autoAdvance}
        onChange={(value) => update((p) => void (p.autoAdvance = value))}
        label="Advance speech automatically"
      />
      <Toggle
        checked={!!project.reducedMotion}
        onChange={(value) => update((p) => void (p.reducedMotion = value))}
        label="Reduce fades and screen shake"
      />
      <Toggle checked={depth.enabled} onChange={(value) => patchDepth({ enabled: value })} label="Scale characters with depth" />
      {depth.enabled && (
        <div className="field-row">
          <Field label="Back scale">
            <TextInput
              type="number"
              min={0.4}
              max={1.6}
              step={0.05}
              value={depth.min}
              onChange={(event) =>
                update((p) => {
                  p.depthScale = { ...depthScaleOf(p), min: Math.max(0.4, Math.min(1.6, Number(event.target.value) || 0.8)) };
                }, { coalesce: 'depth-min' })
              }
            />
          </Field>
          <Field label="Front scale">
            <TextInput
              type="number"
              min={0.4}
              max={1.6}
              step={0.05}
              value={depth.max}
              onChange={(event) =>
                update((p) => {
                  p.depthScale = { ...depthScaleOf(p), max: Math.max(0.4, Math.min(1.6, Number(event.target.value) || 1)) };
                }, { coalesce: 'depth-max' })
              }
            />
          </Field>
        </div>
      )}
    </Section>
  );
}

export function CombinationsEditor() {
  const { project, update } = useProject();
  const combinations = project.combinations ?? [];
  const patch = (id: string, mutate: (combination: InventoryCombination) => void) =>
    update((p) => {
      const target = p.combinations?.find((combination) => combination.id === id);
      if (target) mutate(target);
    });

  return (
    <Section
      title="Item combinations"
      hint="Click one item in the inventory, then another to combine them. Result items and actions run automatically."
      actions={<Badge>{combinations.length}</Badge>}
    >
      {project.items.length < 2 && <p className="muted small">Create at least two inventory items to add a combination.</p>}
      {combinations.map((combination) => (
        <div className="combination-card" key={combination.id}>
          <div className="combination-head">
            <strong>{project.items.find((item) => item.id === combination.itemA)?.name ?? 'Item A'} + {project.items.find((item) => item.id === combination.itemB)?.name ?? 'Item B'}</strong>
            <button
              className="tiny-btn danger"
              title="Delete combination"
              onClick={() => update((p) => void (p.combinations = (p.combinations ?? []).filter((item) => item.id !== combination.id)))}
            >
              ✕
            </button>
          </div>
          <div className="field-row">
            <Field label="Item A">
              <Select
                value={combination.itemA}
                onChange={(event) => patch(combination.id, (target) => void (target.itemA = event.target.value))}
              >
                <option value="">Choose…</option>
                {project.items.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Item B">
              <Select
                value={combination.itemB}
                onChange={(event) => patch(combination.id, (target) => void (target.itemB = event.target.value))}
              >
                <option value="">Choose…</option>
                {project.items.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Result item" hint="Optional. The combination can also only run actions.">
            <Select
              value={combination.resultItemId ?? ''}
              onChange={(event) => patch(combination.id, (target) => void (target.resultItemId = event.target.value || null))}
            >
              <option value="">No result item</option>
              {project.items.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </Select>
          </Field>
          <div className="field-row">
            <Toggle checked={combination.removeA} onChange={(value) => patch(combination.id, (target) => void (target.removeA = value))} label="Consume A" />
            <Toggle checked={combination.removeB} onChange={(value) => patch(combination.id, (target) => void (target.removeB = value))} label="Consume B" />
          </div>
          <ActionListEditor
            actions={combination.actions}
            onChange={(actions) => patch(combination.id, (target) => void (target.actions = actions))}
            project={project}
          />
        </div>
      ))}
      <Button
        size="sm"
        disabled={project.items.length < 2}
        onClick={() =>
          update((p) => {
            p.combinations = [
              ...(p.combinations ?? []),
              {
                id: uid('combo'),
                itemA: p.items[0]?.id ?? '',
                itemB: p.items[1]?.id ?? '',
                resultItemId: null,
                removeA: false,
                removeB: false,
                actions: [],
              },
            ];
          })
        }
      >
        + Add combination
      </Button>
    </Section>
  );
}
