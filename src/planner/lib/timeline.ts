// Shared timeline types and helpers for the planner and its public pages.

export const TIMELINE_CATEGORIES: string[] = [
  'Preparation',
  'Ceremony',
  'Reception',
  'Photos',
  'Logistics',
  'General'
];

export const TIMELINE_DURATIONS: number[] = [0, 15, 30, 45, 60, 90, 120, 180];

export const CATEGORY_STYLES: Record<string, { bg: string; text: string }> = {
  Preparation: { bg: '#f7efe4', text: '#8a6b3f' },
  Ceremony: { bg: '#edf4ee', text: '#3f6b45' },
  Reception: { bg: '#f1eafb', text: '#5c34a6' },
  Photos: { bg: '#fdf2e4', text: '#9a5b1f' },
  Logistics: { bg: '#eef1f4', text: '#44515f' },
  General: { bg: '#f3f0ec', text: '#6f6a7c' }
};

export type TimelineItem = {
  _id?: string;
  day: number;
  time: string;
  event: string;
  duration: number;
  category: string;
  location: string;
  vendor: string;
  assignedTo: string;
  notes: string;
};

export type TimelineDay = {
  num: number;
  date: string;
  label: string;
};

export function minutesOfDay(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return (Number.isFinite(hours) ? hours : 0) * 60 + (Number.isFinite(minutes) ? minutes : 0);
}

// "16:30" plus 45 -> "17:15". Wraps around midnight.
export function shiftTime(time: string, delta: number): string {
  const total = (((minutesOfDay(time) + delta) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function formatDuration(minutes: number): string {
  if (!minutes) return '';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours && rest) return `${hours}h ${rest}m`;
  if (hours) return `${hours}h`;
  return `${rest} min`;
}

export function dayLabel(day: TimelineDay): string {
  return day.label ? `Day ${day.num} · ${day.label}` : `Day ${day.num}`;
}

export const DEFAULT_DAYS: TimelineDay[] = [{ num: 1, date: '', label: 'Wedding day' }];
