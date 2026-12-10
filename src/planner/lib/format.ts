// Shared date and time helpers for the planner and its public pages.

// Read a "YYYY-MM-DD" value. Return null when the date is missing or unreal.
export function parseDate(value?: string): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) return null;
  if (date.getFullYear() !== year || date.getMonth() + 1 !== month || date.getDate() !== day) {
    return null;
  }
  return date;
}

// "2027-04-09" -> "Friday, April 9, 2027"
export function formatLongDate(value?: string, fallback = ''): string {
  const date = parseDate(value);
  if (!date) return fallback;

  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
}

// "16:30" -> "4:30 PM"
export function formatClock(value?: string, fallback = ''): string {
  if (!value) return fallback;

  const [hours, minutes] = value.split(':').map(Number);
  if (!Number.isInteger(hours) || hours < 0 || hours > 23) return fallback;

  const suffix = hours >= 12 ? 'PM' : 'AM';
  const hour = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour}:${String(Number.isInteger(minutes) ? minutes : 0).padStart(2, '0')} ${suffix}`;
}
