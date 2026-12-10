// Vision board data and display helpers.

export type BoardBackground = 'Ivory' | 'White' | 'Blush' | 'Sage' | 'Charcoal';
export type ItemType = 'image' | 'color' | 'text' | 'sticker';

export type MoodBoard = {
  id: string;
  name: string;
  notes: string;
  background: BoardBackground;
};

export type BoardItem = {
  id: string;
  boardId: string;
  type: ItemType;
  value: string;
  x: number;
  y: number;
  width: number;
  rotation: number;
  z: number;
  opacity: number;
  fontSize: number;
  fontFamily: 'serif' | 'sans';
  color: string;
  caption: string;
};

export type Palette = {
  id: string;
  name: string;
  colors: string[];
};

export const BOARD_BACKGROUNDS: { id: BoardBackground; label: string; css: string }[] = [
  { id: 'Ivory', label: 'Ivory', css: '#faf7f2' },
  { id: 'White', label: 'White', css: '#ffffff' },
  { id: 'Blush', label: 'Blush', css: '#fdf1f0' },
  { id: 'Sage', label: 'Sage', css: '#f0f4ee' },
  { id: 'Charcoal', label: 'Charcoal', css: '#26222e' }
];

export const STICKERS = ['💍', '💐', '🎂', '👰', '🤵', '✨', '❤️', '🕊️', '🥂', '📷', '🎵', '🎁', '⭐', '🌿', '🕯️', '💌', '🌸', '💒'];

export const TEXT_PRESETS = [
  'Our story starts here',
  'Just married',
  'Something borrowed, something blue',
  'A day to remember',
  'Love is in the details'
];

export function uid(prefix = 'b') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function backgroundCss(background: BoardBackground) {
  const match = BOARD_BACKGROUNDS.find((entry) => entry.id === background);
  return { backgroundColor: match ? match.css : '#faf7f2' };
}

export const DEFAULT_BOARD: MoodBoard = {
  id: 'main',
  name: 'My vision board',
  notes: '',
  background: 'Ivory'
};
