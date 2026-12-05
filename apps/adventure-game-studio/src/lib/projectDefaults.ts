import type { CursorKind, DepthScale, Project, TitleScreen } from '../types';

export const CURSOR_KINDS: CursorKind[] = ['walk', 'look', 'interact', 'talk', 'use'];

export function defaultTitleScreen(): TitleScreen {
  return { subtitle: '', background: null, musicId: null, showAuthor: true };
}

export function defaultDepthScale(): DepthScale {
  return { enabled: false, min: 0.78, max: 1.08 };
}

export function defaultCursors(): Record<CursorKind, string | null> {
  return { walk: null, look: null, interact: null, talk: null, use: null };
}

export function titleScreenOf(project: Project): TitleScreen {
  return project.titleScreen ?? defaultTitleScreen();
}

export function depthScaleOf(project: Project): DepthScale {
  return project.depthScale ?? defaultDepthScale();
}

export function cursorsOf(project: Project): Record<CursorKind, string | null> {
  return { ...defaultCursors(), ...(project.cursors ?? {}) };
}
