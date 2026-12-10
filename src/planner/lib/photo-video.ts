// Photo and video page data: shot list, family photo groups and vendor details.

export type ShotPhase = 'Getting ready' | 'Ceremony' | 'Portraits' | 'Reception' | 'Details';

export type Shot = {
  id: string;
  label: string;
  phase: ShotPhase;
  time: string;
  notes: string;
  must: boolean;
};

export type FamilyPhoto = {
  id: string;
  label: string;
};

export type MediaSettings = {
  photographerName: string;
  photographerContact: string;
  videographerName: string;
  videographerContact: string;
  coverageStart: string;
  coverageEnd: string;
  firstLook: string;
  sunset: string;
  secondShooter: 'Yes' | 'No' | 'Not sure';
  notes: string;
};

export const SHOT_PHASES: ShotPhase[] = ['Getting ready', 'Ceremony', 'Portraits', 'Reception', 'Details'];

export type ShotOption = {
  label: string;
  phase: ShotPhase;
  notes?: string;
  must?: boolean;
};

// A common shot list. The page adds it only when the user asks for it.
export const STARTER_SHOTS: ShotOption[] = [
  { label: 'Dress and suit hanging', phase: 'Getting ready', must: true },
  { label: 'Rings and invitation suite', phase: 'Getting ready', must: true },
  { label: 'Hair and makeup finishing', phase: 'Getting ready' },
  { label: 'Bride with bridesmaids', phase: 'Getting ready' },
  { label: 'Groom with groomsmen', phase: 'Getting ready' },
  { label: 'First look', phase: 'Getting ready' },
  { label: 'Venue and aisle before guests', phase: 'Ceremony' },
  { label: 'Guests arriving', phase: 'Ceremony' },
  { label: 'Groom waiting at the altar', phase: 'Ceremony' },
  { label: 'Processional', phase: 'Ceremony', must: true },
  { label: 'Vows and ring exchange', phase: 'Ceremony', must: true },
  { label: 'First kiss', phase: 'Ceremony', must: true },
  { label: 'Recessional and confetti', phase: 'Ceremony' },
  { label: 'Couple portraits', phase: 'Portraits', must: true },
  { label: 'Couple with the bride family', phase: 'Portraits', must: true },
  { label: 'Couple with the groom family', phase: 'Portraits', must: true },
  { label: 'Bridal party', phase: 'Portraits' },
  { label: 'Immediate family groups', phase: 'Portraits', must: true },
  { label: 'Cocktail hour', phase: 'Reception' },
  { label: 'Room and table details', phase: 'Reception' },
  { label: 'Grand entrance', phase: 'Reception' },
  { label: 'First dance', phase: 'Reception', must: true },
  { label: 'Toasts and reactions', phase: 'Reception' },
  { label: 'Cake cutting', phase: 'Reception' },
  { label: 'Open dancing', phase: 'Reception' },
  { label: 'Sunset portraits', phase: 'Reception' },
  { label: 'Send-off', phase: 'Reception', must: true },
  { label: 'Bouquet and flowers', phase: 'Details' },
  { label: 'Table settings and place cards', phase: 'Details' },
  { label: 'Signage and stationery', phase: 'Details' },
  { label: 'Shoes and jewellery', phase: 'Details' },
  { label: 'Ceremony arch and aisle flowers', phase: 'Details' }
];

export const STARTER_FAMILY: string[] = [
  'Both sets of parents',
  'Bride with her parents',
  'Groom with his parents',
  'Bride with her siblings',
  'Groom with his siblings',
  'Grandparents, both sides',
  'Extended family, bride side',
  'Extended family, groom side',
  'Bridal party and groomsmen',
  'Children in the wedding',
  'Friends group'
];

export const EMPTY_SETTINGS: MediaSettings = {
  photographerName: '',
  photographerContact: '',
  videographerName: '',
  videographerContact: '',
  coverageStart: '',
  coverageEnd: '',
  firstLook: '',
  sunset: '',
  secondShooter: 'Not sure',
  notes: ''
};

export function newId(prefix = 'sh') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
