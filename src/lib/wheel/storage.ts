import type { WheelCalendar } from "./calendar";

/** Calendars live in this browser only. Nothing is sent to TryTools. */
const KEY = "trytools-sabbat-calendars-v1";
const LIMIT = 30;

function isCalendar(value: unknown): value is WheelCalendar {
  if (!value || typeof value !== "object") return false;
  const calendar = value as Partial<WheelCalendar>;
  return (
    typeof calendar.id === "string" &&
    typeof calendar.name === "string" &&
    typeof calendar.year === "number" &&
    Array.isArray(calendar.observances)
  );
}

export function readCalendars(value: unknown): WheelCalendar[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isCalendar)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, LIMIT);
}

export function loadCalendars(): WheelCalendar[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    return readCalendars(JSON.parse(raw));
  } catch {
    return [];
  }
}

function write(calendars: WheelCalendar[]): WheelCalendar[] {
  const kept = [...calendars]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, LIMIT);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    /* A full browser store keeps the current calendar in memory. */
  }
  return kept;
}

export function saveCalendar(calendar: WheelCalendar): WheelCalendar[] {
  const calendars = loadCalendars();
  const stamp = { ...calendar, updatedAt: new Date().toISOString() };
  const index = calendars.findIndex((item) => item.id === calendar.id);
  if (index === -1) calendars.unshift(stamp);
  else calendars[index] = stamp;
  return write(calendars);
}

export function removeCalendar(id: string): WheelCalendar[] {
  return write(loadCalendars().filter((calendar) => calendar.id !== id));
}

export function clearCalendars(): WheelCalendar[] {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* Nothing to remove. */
  }
  return [];
}

export function duplicateCalendar(calendar: WheelCalendar): WheelCalendar {
  return {
    ...calendar,
    id: crypto.randomUUID(),
    name: `${calendar.name} (copy)`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    observances: calendar.observances.map((obs) => ({
      ...obs,
      id: crypto.randomUUID(),
      tasks: obs.tasks.map((task) => ({ ...task, id: crypto.randomUUID(), done: false })),
    })),
  };
}

/** Saves a text file through the browser, with no server upload. */
export function downloadText(name: string, text: string, type: string): void {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
