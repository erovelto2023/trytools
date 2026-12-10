// Music page data: song lists, ceremony moments and the DJ brief.

export type SongList = 'must' | 'not';
export type MomentPhase = 'Ceremony' | 'Reception' | 'Dancing';

export type Song = {
  id: string;
  title: string;
  artist: string;
  notes: string;
  list: SongList;
};

export type Moment = {
  id: string;
  label: string;
  phase: MomentPhase;
  song: string;
  artist: string;
  notes: string;
};

export type MusicSettings = {
  djName: string;
  djContact: string;
  finalDate: string;
  curfew: string;
  clean: 'Yes' | 'No' | 'Not sure';
  notes: string;
};

export type MomentOption = {
  id: string;
  label: string;
  phase: MomentPhase;
  core?: boolean;
};

export const MOMENT_PHASES: MomentPhase[] = ['Ceremony', 'Reception', 'Dancing'];

export const MOMENT_CATALOG: MomentOption[] = [
  { id: 'prelude', label: 'Prelude and guest seating', phase: 'Ceremony' },
  { id: 'processional', label: 'Processional (wedding party)', phase: 'Ceremony', core: true },
  { id: 'bride-entrance', label: "Bride's entrance", phase: 'Ceremony', core: true },
  { id: 'groom-entrance', label: "Groom's entrance", phase: 'Ceremony' },
  { id: 'ceremony-music', label: 'Ceremony music (unity candle, sand)', phase: 'Ceremony' },
  { id: 'recessional', label: 'Recessional', phase: 'Ceremony', core: true },
  { id: 'cocktail-hour', label: 'Cocktail hour', phase: 'Reception' },
  { id: 'grand-entrance', label: 'Grand entrance', phase: 'Reception', core: true },
  { id: 'first-dance', label: 'First dance', phase: 'Reception', core: true },
  { id: 'father-daughter', label: 'Father and daughter dance', phase: 'Reception' },
  { id: 'mother-son', label: 'Mother and son dance', phase: 'Reception' },
  { id: 'toasts', label: 'Toasts and speeches', phase: 'Reception' },
  { id: 'dinner', label: 'Dinner music', phase: 'Reception' },
  { id: 'cake-cutting', label: 'Cake cutting', phase: 'Reception' },
  { id: 'bouquet-toss', label: 'Bouquet toss', phase: 'Dancing' },
  { id: 'garter-toss', label: 'Garter toss', phase: 'Dancing' },
  { id: 'anniversary-dance', label: 'Anniversary dance', phase: 'Dancing' },
  { id: 'money-dance', label: 'Money dance', phase: 'Dancing' },
  { id: 'cultural-dances', label: 'Cultural dances', phase: 'Dancing' },
  { id: 'open-dancing', label: 'Open dancing', phase: 'Dancing' },
  { id: 'last-dance', label: 'Last dance', phase: 'Dancing', core: true },
  { id: 'send-off', label: 'Send-off and exit', phase: 'Dancing' }
];

export const EMPTY_SETTINGS: MusicSettings = {
  djName: '',
  djContact: '',
  finalDate: '',
  curfew: '',
  clean: 'Not sure',
  notes: ''
};

export function momentById(id: string) {
  return MOMENT_CATALOG.find((moment) => moment.id === id);
}

export function catalogOrder(id: string) {
  const index = MOMENT_CATALOG.findIndex((moment) => moment.id === id);
  return index === -1 ? MOMENT_CATALOG.length : index;
}

export function newId(prefix = 's') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
