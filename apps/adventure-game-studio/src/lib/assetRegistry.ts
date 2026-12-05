import type { AssetRecord, CharacterSprites, Project } from '../types';
import { uid } from '../ids';

const ASSET_PREFIX = 'asset:';

export interface ImageSlot {
  label: string;
  get: () => string | null | undefined;
  set: (value: string | null) => void;
}

export const assetRef = (id: string): string => `${ASSET_PREFIX}${id}`;

export function isAssetRef(value: string | null | undefined): boolean {
  return !!value && value.startsWith(ASSET_PREFIX);
}

export function assetIdFromRef(value: string | null | undefined): string | null {
  return isAssetRef(value) ? value!.slice(ASSET_PREFIX.length) : null;
}

export function resolveAsset(project: Project, value: string | null | undefined): string | null {
  if (!value) return null;
  if (!isAssetRef(value)) return value;
  const id = assetIdFromRef(value);
  return project.assets?.find((asset) => asset.id === id)?.data ?? null;
}

export function resolveCharacterSprites(project: Project, sprites: CharacterSprites): CharacterSprites {
  const result = { ...sprites };
  for (const direction of Object.keys(result) as (keyof CharacterSprites)[]) {
    const set = result[direction];
    result[direction] = {
      idle: resolveAsset(project, set.idle),
      walk: set.walk.map((frame) => resolveAsset(project, frame)).filter((frame): frame is string => !!frame),
    };
  }
  return result;
}

export function imageSlots(project: Project): ImageSlot[] {
  const slots: ImageSlot[] = [];
  const add = (label: string, get: () => string | null | undefined, set: (value: string | null) => void) =>
    slots.push({ label, get, set });

  add(
    'Title background',
    () => project.titleScreen?.background,
    (value) => {
      if (project.titleScreen) project.titleScreen.background = value;
    },
  );

  if (project.cursors) {
    for (const key of Object.keys(project.cursors) as (keyof NonNullable<Project['cursors']>)[]) {
      add(
        `${String(key)} cursor`,
        () => project.cursors?.[key],
        (value) => {
          if (project.cursors) project.cursors[key] = value;
        },
      );
    }
  }

  for (const room of project.rooms) {
    add(
      `${room.name} background`,
      () => room.background,
      (value) => {
        room.background = value;
      },
    );
  }

  for (const character of project.characters) {
    add(
      `${character.name} portrait`,
      () => character.portrait,
      (value) => {
        character.portrait = value;
      },
    );
    add(
      `${character.name} sprite sheet`,
      () => character.spriteSheet,
      (value) => {
        character.spriteSheet = value;
      },
    );
    for (const direction of Object.keys(character.sprites) as (keyof CharacterSprites)[]) {
      const set = character.sprites[direction];
      add(
        `${character.name} ${direction} idle`,
        () => set.idle,
        (value) => {
          set.idle = value;
        },
      );
      set.walk.forEach((_, index) => {
        add(
          `${character.name} ${direction} frame ${index + 1}`,
          () => set.walk[index],
          (value) => {
            if (value) set.walk[index] = value;
            else set.walk.splice(index, 1);
          },
        );
      });
    }
    for (const animation of character.animations ?? []) {
      animation.frames.forEach((_, index) => {
        add(
          `${character.name} · ${animation.name} frame ${index + 1}`,
          () => animation.frames[index],
          (value) => {
            if (value) animation.frames[index] = value;
            else animation.frames.splice(index, 1);
          },
        );
      });
    }
  }

  for (const item of project.items) {
    add(
      `${item.name} icon`,
      () => item.icon,
      (value) => {
        item.icon = value;
      },
    );
  }

  return slots;
}

export function assetUsageCount(project: Project, assetId: string): number {
  const ref = assetRef(assetId);
  return imageSlots(project).filter((slot) => slot.get() === ref).length;
}

export function clearAssetReferences(project: Project, assetId: string): number {
  const ref = assetRef(assetId);
  let cleared = 0;
  // Walk and animation frames are removed by index, so clear them high-to-low.
  for (const slot of [...imageSlots(project)].reverse()) {
    if (slot.get() === ref) {
      slot.set(null);
      cleared += 1;
    }
  }
  return cleared;
}

export function compactProjectAssets(project: Project): number {
  project.assets = (project.assets ?? []).filter(
    (asset): asset is AssetRecord =>
      !!asset &&
      typeof asset.id === 'string' &&
      typeof asset.data === 'string' &&
      asset.data.startsWith('data:image/'),
  );

  const canonicalByData = new Map<string, string>();
  const canonicalByOldId = new Map<string, string>();
  const kept: AssetRecord[] = [];

  for (const asset of project.assets) {
    const existing = canonicalByData.get(asset.data);
    if (existing) {
      canonicalByOldId.set(asset.id, existing);
    } else {
      canonicalByData.set(asset.data, asset.id);
      canonicalByOldId.set(asset.id, asset.id);
      kept.push(asset);
    }
  }
  project.assets = kept;

  let added = 0;
  for (const slot of imageSlots(project)) {
    const value = slot.get();
    if (!value) continue;
    if (isAssetRef(value)) {
      const oldId = assetIdFromRef(value);
      const canonical = oldId ? canonicalByOldId.get(oldId) : null;
      if (canonical && canonical !== oldId) slot.set(assetRef(canonical));
      continue;
    }
    if (!value.startsWith('data:image/')) continue;
    let id = canonicalByData.get(value);
    if (!id) {
      id = uid('asset');
      const label = slot.label || `Image ${project.assets.length + 1}`;
      const record: AssetRecord = { id, name: label, kind: 'image', data: value };
      project.assets.push(record);
      canonicalByData.set(value, id);
      canonicalByOldId.set(id, id);
      added += 1;
    }
    slot.set(assetRef(id));
  }

  return added;
}

export function assetByteSize(asset: AssetRecord): number {
  const comma = asset.data.indexOf(',');
  const payload = comma >= 0 ? asset.data.slice(comma + 1) : asset.data;
  return Math.max(0, Math.floor(payload.length * 0.75));
}

export function imageReferenceCount(project: Project): number {
  return imageSlots(project).filter((slot) => !!slot.get()).length;
}
