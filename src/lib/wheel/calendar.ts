/**
 * Wheel of the Year calendar data and text export.
 *
 * Presets are starting points. Every date and name is editable, and every entry
 * shows how its date was chosen. Nothing here claims one calendar is correct.
 */

export type Hemisphere = "north" | "south" | "manual";
export type SeasonalBasis = "astronomical" | "local" | "own" | "none";
export type DateBasis = "fixed" | "astronomical" | "seasonal" | "custom";
export type SeasonEvent = "springEquinox" | "summerSolstice" | "autumnEquinox" | "winterSolstice";

export type Task = {
  id: string;
  title: string;
  due: string;
  minutes: number;
  done: boolean;
  note: string;
};

export type Observance = {
  id: string;
  name: string;
  alternateName: string;
  meaning: string;
  notes: string;
  basis: DateBasis;
  /** Used when the basis is astronomical. */
  event?: SeasonEvent;
  /** Month and day the user chose (1–12, 1–31). */
  baseMonth: number;
  baseDay: number;
  /** True for the four cross-quarter dates that move six months in the south. */
  hemisphereShift: boolean;
  /** A user-set date is never changed by the hemisphere or the year. */
  manual: boolean;
  reminder: boolean;
  tasks: Task[];
};

export type WheelCalendar = {
  id: string;
  name: string;
  year: number;
  hemisphere: Hemisphere;
  seasonalBasis: SeasonalBasis;
  region: string;
  observances: Observance[];
  createdAt: string;
  updatedAt: string;
};

export type SeasonDates = Record<SeasonEvent, string>;

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const EVENT_LABEL: Record<SeasonEvent, string> = {
  springEquinox: "Spring equinox",
  summerSolstice: "Summer solstice",
  autumnEquinox: "Autumn equinox",
  winterSolstice: "Winter solstice",
};

const EVENT_MONTH: Record<SeasonEvent, number> = {
  springEquinox: 3,
  summerSolstice: 6,
  autumnEquinox: 9,
  winterSolstice: 12,
};

const EVENT_FALLBACK_DAY: Record<SeasonEvent, number> = {
  springEquinox: 20,
  summerSolstice: 21,
  autumnEquinox: 22,
  winterSolstice: 21,
};

/** Which solstice or equinox a season name points to in each hemisphere. */
const HEMISPHERE_EVENT: Record<"north" | "south", Record<SeasonEvent, SeasonEvent>> = {
  north: {
    springEquinox: "springEquinox",
    summerSolstice: "summerSolstice",
    autumnEquinox: "autumnEquinox",
    winterSolstice: "winterSolstice",
  },
  south: {
    springEquinox: "autumnEquinox",
    summerSolstice: "winterSolstice",
    autumnEquinox: "springEquinox",
    winterSolstice: "summerSolstice",
  },
};

export const BASIS_LABEL: Record<DateBasis, string> = {
  fixed: "Fixed date",
  astronomical: "Astronomical",
  seasonal: "Seasonal",
  custom: "Custom date",
};

export const HEMISPHERE_LABEL: Record<Hemisphere, string> = {
  north: "Northern Hemisphere",
  south: "Southern Hemisphere",
  manual: "I set my own dates",
};

export const SEASONAL_BASIS_LABEL: Record<SeasonalBasis, string> = {
  astronomical: "Astronomical seasons",
  local: "Local weather or ecology",
  own: "My own seasonal calendar",
  none: "No seasonal labels",
};

const PRESET_MEANING: Record<string, string> = {
  Samhain: "A common time to remember and mark the end of the harvest season.",
  Yule: "A common time for quiet and for the return of the light.",
  Imbolc: "A common time to notice the first signs of spring.",
  Ostara: "A common time to notice balance and new growth.",
  Beltane: "A common time to mark growth and connection.",
  Litha: "A common time to mark the longest day.",
  Lughnasadh: "A common time to mark the first harvest.",
  Mabon: "A common time to mark the second harvest and give thanks.",
};

export const TASK_SUGGESTIONS = [
  "Check the date and decide whether to observe on that day or another day",
  "Review last year's notes",
  "Set aside time and choose a comfortable place",
  "Gather items you already have",
  "Write a reflection prompt",
  "Invite someone, if you want company",
  "Prepare an accessible or flame-free option",
];

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function isoDate(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function shiftDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Adds six months and clamps the day to the length of the target month. */
function addSixMonths(month: number, day: number): { month: number; day: number } {
  const nextMonth = month + 6 > 12 ? month - 6 : month + 6;
  const daysInMonth = new Date(2000, nextMonth, 0).getDate();
  return { month: nextMonth, day: Math.min(day, daysInMonth) };
}

/** The month and day an observance uses this year, before astronomy is added. */
export function fixedParts(obs: Observance, hemisphere: Hemisphere): { month: number; day: number } {
  if (obs.hemisphereShift && hemisphere !== "north") {
    return addSixMonths(obs.baseMonth, obs.baseDay);
  }
  return { month: obs.baseMonth, day: obs.baseDay };
}

export type ResolvedDate = {
  iso: string;
  month: number;
  day: number;
  /** Local time for an astronomical event, when known. */
  time?: string;
  approximate: boolean;
};

/** The date this observance shows for the calendar year. */
export function observanceDate(
  obs: Observance,
  year: number,
  hemisphere: Hemisphere,
  seasons: SeasonDates | null
): ResolvedDate {
  if (obs.basis === "astronomical" && obs.event) {
    const target = hemisphere === "south" ? HEMISPHERE_EVENT.south[obs.event] : obs.event;
    const iso = seasons?.[target];
    if (iso) {
      const local = new Date(iso);
      if (!Number.isNaN(local.getTime())) {
        const month = local.getMonth() + 1;
        const day = local.getDate();
        return {
          iso: isoDate(local.getFullYear(), month, day),
          month,
          day,
          time: local.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          approximate: false,
        };
      }
    }
    const month = EVENT_MONTH[target];
    const day = EVENT_FALLBACK_DAY[target];
    return { iso: isoDate(year, month, day), month, day, approximate: true };
  }

  const parts = fixedParts(obs, hemisphere);
  return { iso: isoDate(year, parts.month, parts.day), month: parts.month, day: parts.day, approximate: false };
}

function newTask(title: string, due: string): Task {
  return { id: crypto.randomUUID(), title, due, minutes: 15, done: false, note: "" };
}

function newObservance(name: string, patch: Partial<Observance>): Observance {
  return {
    id: crypto.randomUUID(),
    name,
    alternateName: "",
    meaning: "",
    notes: "",
    basis: "fixed",
    baseMonth: 1,
    baseDay: 1,
    hemisphereShift: false,
    manual: false,
    reminder: false,
    tasks: [],
    ...patch,
  };
}

/** The common modern eight-observance Wheel, as an editable starting point. */
export function presetObservances(): Observance[] {
  const fixed = (name: string, month: number, day: number, shift: boolean) =>
    newObservance(name, {
      basis: "fixed",
      baseMonth: month,
      baseDay: day,
      hemisphereShift: shift,
      meaning: PRESET_MEANING[name] ?? "",
    });

  return [
    fixed("Samhain", 10, 31, true),
    newObservance("Yule", {
      basis: "astronomical",
      event: "winterSolstice",
      meaning: PRESET_MEANING.Yule ?? "",
    }),
    fixed("Imbolc", 2, 1, true),
    newObservance("Ostara", {
      basis: "astronomical",
      event: "springEquinox",
      meaning: PRESET_MEANING.Ostara ?? "",
    }),
    fixed("Beltane", 5, 1, true),
    newObservance("Litha", {
      basis: "astronomical",
      event: "summerSolstice",
      meaning: PRESET_MEANING.Litha ?? "",
    }),
    fixed("Lughnasadh", 8, 1, true),
    newObservance("Mabon", {
      basis: "astronomical",
      event: "autumnEquinox",
      meaning: PRESET_MEANING.Mabon ?? "",
    }),
  ];
}

export function blankObservance(): Observance {
  const now = new Date();
  return newObservance("New observance", {
    basis: "fixed",
    baseMonth: now.getMonth() + 1,
    baseDay: now.getDate(),
    manual: true,
  });
}

export function sortedByDate(
  calendar: WheelCalendar,
  seasons: SeasonDates | null
): { obs: Observance; date: ResolvedDate }[] {
  return calendar.observances
    .map((obs) => ({ obs, date: observanceDate(obs, calendar.year, calendar.hemisphere, seasons) }))
    .sort((a, b) => a.date.iso.localeCompare(b.date.iso));
}

function icsText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

function icsDate(iso: string): string {
  return iso.replace(/-/g, "");
}

/** A calendar file the user can import into their own calendar app. */
export function calendarToIcs(calendar: WheelCalendar, seasons: SeasonDates | null): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TryTools//Sabbat Planner//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${icsText(calendar.name)}`,
  ];

  for (const { obs, date } of sortedByDate(calendar, seasons)) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${obs.id}@trytools`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
      `DTSTART;VALUE=DATE:${icsDate(date.iso)}`,
      `SUMMARY:${icsText(obs.name)}`,
      `DESCRIPTION:${icsText(
        [obs.meaning, obs.notes, `Date basis: ${BASIS_LABEL[obs.basis]}`, obs.alternateName ? `Also called: ${obs.alternateName}` : ""]
          .filter(Boolean)
          .join("\n")
      )}`
    );
    if (obs.reminder) {
      lines.push("BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", `DESCRIPTION:${icsText(obs.name)}`, "END:VALARM");
    }
    lines.push("END:VEVENT");

    for (const task of obs.tasks) {
      lines.push(
        "BEGIN:VTODO",
        `UID:${task.id}@trytools`,
        `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
        `DUE;VALUE=DATE:${icsDate(task.due)}`,
        `SUMMARY:${icsText(`${obs.name}: ${task.title}`)}`,
        `STATUS:${task.done ? "COMPLETED" : "NEEDS-ACTION"}`
      );
      if (task.note) lines.push(`DESCRIPTION:${icsText(task.note)}`);
      lines.push("END:VTODO");
    }
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function calendarToCsv(calendar: WheelCalendar, seasons: SeasonDates | null): string {
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const rows = [["Observance", "Date", "Basis", "Task", "Due", "Minutes", "Done"]];

  for (const { obs, date } of sortedByDate(calendar, seasons)) {
    if (obs.tasks.length === 0) {
      rows.push([obs.name, date.iso, BASIS_LABEL[obs.basis], "", "", "", ""]);
      continue;
    }
    for (const task of obs.tasks) {
      rows.push([
        obs.name,
        date.iso,
        BASIS_LABEL[obs.basis],
        task.title,
        task.due,
        String(task.minutes),
        task.done ? "yes" : "no",
      ]);
    }
  }

  return rows.map((row) => row.map(escape).join(",")).join("\n");
}

export function calendarToText(calendar: WheelCalendar, seasons: SeasonDates | null): string {
  const lines = [
    calendar.name,
    `${HEMISPHERE_LABEL[calendar.hemisphere]} · ${calendar.year}`,
    calendar.region ? `Region: ${calendar.region}` : "",
    "",
    "Dates, names and traditions vary. This calendar is a personal starting point.",
    "",
  ].filter((line) => line !== "");

  for (const { obs, date } of sortedByDate(calendar, seasons)) {
    lines.push(`${date.iso} — ${obs.name} (${BASIS_LABEL[obs.basis]}${date.approximate ? ", approximate" : ""})`);
    if (obs.alternateName) lines.push(`  Also called: ${obs.alternateName}`);
    if (obs.meaning) lines.push(`  Meaning: ${obs.meaning}`);
    if (obs.notes) lines.push(`  Notes: ${obs.notes}`);
    for (const task of obs.tasks) {
      lines.push(`  [${task.done ? "x" : " "}] ${task.title} — due ${task.due} (${task.minutes} min)`);
    }
    lines.push("");
  }

  lines.push("Saved in this browser unless you export it.");
  return lines.join("\n");
}

export function addTask(obs: Observance, title: string, date: ResolvedDate): Observance {
  return { ...obs, tasks: [...obs.tasks, newTask(title, shiftDays(date.iso, -7))] };
}
