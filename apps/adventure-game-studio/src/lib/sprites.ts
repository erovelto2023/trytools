import type { CharacterSprites, Dir, DirectionSprites } from '../types';

export const DIRECTIONS: Dir[] = ['down', 'left', 'right', 'up'];

export const DIRECTION_INFO: { id: Dir; label: string; detail: string }[] = [
  { id: 'down', label: 'Forward', detail: 'facing the camera' },
  { id: 'left', label: 'Left', detail: 'facing left' },
  { id: 'right', label: 'Right', detail: 'facing right' },
  { id: 'up', label: 'Back', detail: 'facing away' },
];

export function emptyDirectionSprites(): DirectionSprites {
  return { idle: null, walk: [] };
}

export function emptyCharacterSprites(): CharacterSprites {
  return {
    down: emptyDirectionSprites(),
    left: emptyDirectionSprites(),
    right: emptyDirectionSprites(),
    up: emptyDirectionSprites(),
  };
}

export function normalizeDirectionSprites(value: unknown): DirectionSprites {
  const record = (value && typeof value === 'object' ? value : {}) as Partial<DirectionSprites>;
  return {
    idle: typeof record.idle === 'string' && record.idle ? record.idle : null,
    walk: Array.isArray(record.walk)
      ? record.walk.filter((frame): frame is string => typeof frame === 'string' && !!frame)
      : [],
  };
}

export function normalizeCharacterSprites(value: unknown): CharacterSprites {
  const record = (value && typeof value === 'object' ? value : {}) as Partial<Record<Dir, unknown>>;
  return {
    down: normalizeDirectionSprites(record.down),
    left: normalizeDirectionSprites(record.left),
    right: normalizeDirectionSprites(record.right),
    up: normalizeDirectionSprites(record.up),
  };
}

export function hasCharacterSprites(sprites: CharacterSprites | undefined): boolean {
  if (!sprites) return false;
  return DIRECTIONS.some((direction) => {
    const set = sprites[direction];
    return !!set && (!!set.idle || set.walk.length > 0);
  });
}
