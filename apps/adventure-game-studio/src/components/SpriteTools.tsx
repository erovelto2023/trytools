import React, { useEffect, useRef, useState } from 'react';
import type { Character, CharacterAnimation, CharacterSprites, Dir, DirectionSprites } from '../types';
import { useProject } from '../store';
import { DIRECTIONS, DIRECTION_INFO, emptyCharacterSprites } from '../lib/sprites';
import { optimizeImageDataUrl, sliceSpriteSheet } from '../lib/assets';
import { resolveAsset } from '../lib/assetRegistry';
import { uid } from '../ids';
import { Badge, Button, Field, Section, Select, TextInput, Toggle } from './common';

export function AnimationPreview({ sprites, fps }: { sprites: CharacterSprites; fps: number }) {
  const { project } = useProject();
  const [direction, setDirection] = useState<Dir>('down');
  const [playing, setPlaying] = useState(true);
  const [index, setIndex] = useState(0);
  const set = sprites[direction] as DirectionSprites;
  const frames = set.walk.length ? set.walk : set.idle ? [set.idle] : [];

  useEffect(() => {
    setIndex(0);
  }, [direction]);

  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % frames.length);
    }, Math.max(40, 1000 / Math.max(1, fps)));
    return () => window.clearInterval(timer);
  }, [playing, frames.length, fps]);

  return (
    <div className="animation-preview">
      <div className="animation-preview-stage">
        {frames.length ? <img src={resolveAsset(project, frames[Math.min(index, frames.length - 1)]) ?? ''} alt={`${direction} animation frame`} /> : <span>No frames</span>}
      </div>
      <div className="animation-preview-side">
        <Select value={direction} aria-label="Preview direction" onChange={(event) => setDirection(event.target.value as Dir)}>
          {DIRECTION_INFO.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </Select>
        <div className="button-row">
          <Button size="sm" variant="ghost" onClick={() => setPlaying(!playing)} disabled={frames.length <= 1}>
            {playing ? 'Pause' : 'Play'}
          </Button>
          <span className="muted small">
            {frames.length} frame{frames.length === 1 ? '' : 's'} · {fps} fps
          </span>
        </div>
      </div>
    </div>
  );
}

function AnimationCard({ character, animation }: { character: Character; animation: CharacterAnimation }) {
  const { project, update, toast } = useProject();
  const fileRef = useRef<HTMLInputElement>(null);

  const patch = (mutate: (target: CharacterAnimation) => void, coalesce?: string) =>
    update(
      (p) => {
        const targetCharacter = p.characters.find((item) => item.id === character.id);
        const target = targetCharacter?.animations?.find((item) => item.id === animation.id);
        if (target) mutate(target);
      },
      { coalesce },
    );

  const addFrames = async (files: FileList | null) => {
    if (!files?.length) return;
    try {
      const frames = await Promise.all(Array.from(files).map((file) => optimizeImageDataUrl(file, { maxSize: 1024 })));
      patch((target) => void (target.frames = [...target.frames, ...frames]));
      toast(`${frames.length} animation frame${frames.length === 1 ? '' : 's'} added`, 'success');
    } catch {
      toast('Could not read those images', 'error');
    }
  };

  return (
    <div className="animation-card">
      <div className="animation-card-head">
        <TextInput
          value={animation.name}
          aria-label="Animation name"
          onChange={(event) => patch((target) => void (target.name = event.target.value), `anim-name-${animation.id}`)}
        />
        <button
          className="tiny-btn danger"
          title="Delete animation"
          onClick={() =>
            update((p) => {
              const target = p.characters.find((item) => item.id === character.id);
              if (target) target.animations = (target.animations ?? []).filter((item) => item.id !== animation.id);
            })
          }
        >
          ✕
        </button>
      </div>
      <div className="animation-card-controls">
        <Field label="FPS">
          <TextInput
            type="number"
            min={1}
            max={30}
            value={animation.fps}
            onChange={(event) => patch((target) => void (target.fps = Math.max(1, Math.min(30, Number(event.target.value) || 8))), `anim-fps-${animation.id}`)}
          />
        </Field>
        <Toggle checked={animation.loop} onChange={(value) => patch((target) => void (target.loop = value))} label="Loop" />
      </div>
      <div className="frame-strip">
        {animation.frames.map((frame, index) => (
          <div className="frame-chip" key={`${animation.id}-${index}`}>
            <img className="frame-thumb-static" src={resolveAsset(project, frame) ?? ''} alt={`${animation.name} frame ${index + 1}`} />
            <button
              className="frame-remove"
              title="Remove frame"
              onClick={() => patch((target) => void (target.frames = target.frames.filter((_, i) => i !== index)))}
            >
              ✕
            </button>
          </div>
        ))}
        <button className="frame-add" onClick={() => fileRef.current?.click()}>
          + frames
        </button>
      </div>
      <input
        ref={fileRef}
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

export function AnimationLibrary({ character }: { character: Character }) {
  const { update } = useProject();
  const animations = character.animations ?? [];
  return (
    <Section
      title="Extra animations"
      hint="Named animations can be triggered by actions or used as the talking animation."
      actions={<Badge>{animations.length}</Badge>}
    >
      {animations.map((animation) => (
        <AnimationCard key={animation.id} character={character} animation={animation} />
      ))}
      <div className="button-row">
        <Button
          size="sm"
          onClick={() =>
            update((p) => {
              const target = p.characters.find((item) => item.id === character.id);
              if (target) {
                target.animations = [
                  ...(target.animations ?? []),
                  { id: uid('anim'), name: `Animation ${(target.animations?.length ?? 0) + 1}`, frames: [], fps: 8, loop: true },
                ];
              }
            })
          }
        >
          + Add animation
        </Button>
      </div>
      <Field label="Talking animation">
        <Select
          value={character.talkAnimationId ?? ''}
          onChange={(event) =>
            update((p) => {
              const target = p.characters.find((item) => item.id === character.id);
              if (target) target.talkAnimationId = event.target.value || null;
            })
          }
        >
          <option value="">Use idle sprite</option>
          {animations.map((animation) => (
            <option key={animation.id} value={animation.id}>
              {animation.name}
            </option>
          ))}
        </Select>
      </Field>
    </Section>
  );
}

export function SpriteSlicer({ character }: { character: Character }) {
  const { project, update, toast } = useProject();
  const [rows, setRows] = useState<4 | 8>(4);
  const [busy, setBusy] = useState(false);

  const slice = async () => {
    const sheet = resolveAsset(project, character.spriteSheet);
    if (!sheet) {
      toast('Upload a legacy sprite sheet first', 'error');
      return;
    }
    setBusy(true);
    try {
      const sliced = await sliceSpriteSheet(sheet, character.frameWidth, character.frameHeight, rows);
      update((p) => {
        const target = p.characters.find((item) => item.id === character.id);
        if (!target) return;
        const next = emptyCharacterSprites();
        DIRECTIONS.forEach((direction) => {
          const frames = sliced[direction];
          next[direction] = { idle: frames[0] ?? null, walk: frames };
        });
        target.sprites = next;
      });
      toast('Sprite sheet sliced into directions', 'success');
    } catch {
      toast('Could not slice that sprite sheet', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="slicer">
      <Field label="Sheet layout">
        <Select value={String(rows)} onChange={(event) => setRows(event.target.value === '8' ? 8 : 4)}>
          <option value="4">4 rows: forward, left, right, back</option>
          <option value="8">8 rows: two rows per direction</option>
        </Select>
      </Field>
      <Button size="sm" disabled={busy || !character.spriteSheet} onClick={() => void slice()}>
        {busy ? 'Slicing…' : 'Slice into directions'}
      </Button>
      <p className="muted small">
        Uses the frame width and height above. Sliced frames replace the current individual images.
      </p>
    </div>
  );
}
