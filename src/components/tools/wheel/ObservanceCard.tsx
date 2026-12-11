"use client";

import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  Check,
  ChevronDown,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  BASIS_LABEL,
  EVENT_LABEL,
  MONTHS,
  TASK_SUGGESTIONS,
  addTask,
  isoDate,
  shiftDays,
  type DateBasis,
  type Observance,
  type ResolvedDate,
  type SeasonEvent,
} from "@/lib/wheel/calendar";

const BASIS_TONE: Record<DateBasis, string> = {
  fixed: "bg-slate-100 text-slate-600",
  astronomical: "bg-indigo-50 text-indigo-700",
  seasonal: "bg-emerald-50 text-emerald-700",
  custom: "bg-amber-50 text-amber-700",
};

export function ObservanceCard({
  obs,
  index,
  total,
  year,
  date,
  open,
  onToggle,
  onChange,
  onMove,
  onRemove,
}: {
  obs: Observance;
  index: number;
  total: number;
  year: number;
  date: ResolvedDate;
  open: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<Observance>) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}) {
  const openTasks = obs.tasks.filter((task) => !task.done).length;

  function patchDateFromInput(value: string) {
    if (!value) return;
    const [, month, day] = value.split("-").map(Number);
    onChange({ baseMonth: month, baseDay: day, manual: true, hemisphereShift: false });
  }

  return (
    <li className="card overflow-hidden">
      <div className="flex items-start gap-3 p-4">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={`obs-${obs.id}`}
          className="min-w-0 flex-1 text-left"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-slate-400">{index + 1}</span>
            <p className="text-[14px] font-semibold text-slate-900">{obs.name}</p>
            <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium ${BASIS_TONE[obs.basis]}`}>
              {BASIS_LABEL[obs.basis]}
              {date.approximate ? " · approximate" : ""}
            </span>
            {obs.manual && (
              <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] text-slate-500 ring-1 ring-slate-200 ring-inset">
                Set by you
              </span>
            )}
            {openTasks > 0 && (
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10.5px] font-medium text-brand-700">
                {openTasks} task{openTasks === 1 ? "" : "s"}
              </span>
            )}
          </div>
          <p className="mt-1 text-[12.5px] text-slate-600">
            {MONTHS[date.month - 1]} {date.day}, {year}
            {date.time ? ` · ${date.time} local time` : ""}
            {obs.alternateName ? ` · also called ${obs.alternateName}` : ""}
          </p>
          {!open && obs.meaning && (
            <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-slate-500">{obs.meaning}</p>
          )}
        </button>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            aria-label={`Move ${obs.name} up`}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onMove(1)}
            disabled={index === total - 1}
            aria-label={`Move ${obs.name} down`}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggle}
            aria-label={`${open ? "Close" : "Edit"} ${obs.name}`}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            {open ? <ChevronDown className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${obs.name}`}
            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {open && (
        <div id={`obs-${obs.id}`} className="border-t border-slate-100 bg-slate-50/50 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                Display name
              </span>
              <input
                value={obs.name}
                onChange={(event) => onChange({ name: event.target.value.slice(0, 60) })}
                className="field mt-1 w-full"
                maxLength={60}
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                Alternate name
              </span>
              <input
                value={obs.alternateName}
                onChange={(event) => onChange({ alternateName: event.target.value.slice(0, 60) })}
                placeholder="Optional"
                className="field mt-1 w-full"
                maxLength={60}
              />
            </label>
          </div>

          <label className="mt-3 block">
            <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              Personal meaning
            </span>
            <textarea
              value={obs.meaning}
              onChange={(event) => onChange({ meaning: event.target.value.slice(0, 400) })}
              rows={2}
              placeholder="What this time means to you. Leave empty if you prefer."
              className="field mt-1 w-full"
              maxLength={400}
            />
          </label>

          <label className="mt-3 block">
            <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              Notes and sources
            </span>
            <textarea
              value={obs.notes}
              onChange={(event) => onChange({ notes: event.target.value.slice(0, 1200) })}
              rows={2}
              placeholder="Private notes, links, or where the date comes from."
              className="field mt-1 w-full"
              maxLength={1200}
            />
          </label>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                Date basis
              </span>
              <select
                value={obs.basis}
                onChange={(event) => {
                  const basis = event.target.value as DateBasis;
                  onChange({
                    basis,
                    event: basis === "astronomical" ? (obs.event ?? "winterSolstice") : undefined,
                    manual: basis !== "astronomical",
                  });
                }}
                className="field mt-1 w-full"
              >
                {(Object.keys(BASIS_LABEL) as DateBasis[]).map((basis) => (
                  <option key={basis} value={basis}>
                    {BASIS_LABEL[basis]}
                  </option>
                ))}
              </select>
            </label>

            {obs.basis === "astronomical" ? (
              <label className="block">
                <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  Event
                </span>
                <select
                  value={obs.event ?? "winterSolstice"}
                  onChange={(event) => onChange({ event: event.target.value as SeasonEvent })}
                  className="field mt-1 w-full"
                >
                  {(Object.keys(EVENT_LABEL) as SeasonEvent[]).map((event) => (
                    <option key={event} value={event}>
                      {EVENT_LABEL[event]}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="block">
                <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  Date
                </span>
                <input
                  type="date"
                  value={isoDate(year, obs.baseMonth, obs.baseDay)}
                  onChange={(event) => patchDateFromInput(event.target.value)}
                  className="field mt-1 w-full"
                />
              </label>
            )}
          </div>

          <p className="mt-2 flex items-start gap-1.5 text-[11.5px] leading-5 text-slate-500">
            <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {obs.basis === "astronomical"
              ? `Calculated from the ${EVENT_LABEL[obs.event ?? "winterSolstice"].toLowerCase()} for ${year}, converted to your local time zone. You can switch to a fixed or custom date if you observe on another day.`
              : obs.basis === "fixed"
                ? "Repeats on this month and day each year. Your date is kept when the year changes."
                : obs.basis === "seasonal"
                  ? "Set from your local season. Change it whenever your local conditions differ."
                  : "A one-time date for this year. It stays as set when you change the year."}
          </p>

          <label className="mt-3 flex items-center gap-2 text-[12.5px] text-slate-700">
            <input
              type="checkbox"
              checked={obs.reminder}
              onChange={(event) => onChange({ reminder: event.target.checked })}
              className="h-4 w-4 accent-brand-600"
            />
            Add a one-day reminder for this entry to the exported .ics file
          </label>

          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              Preparation tasks
            </p>

            {obs.tasks.length > 0 && (
              <ul className="mt-2 space-y-2">
                {obs.tasks.map((task) => (
                  <li key={task.id} className="flex flex-wrap items-center gap-2">
                    <input
                      type="checkbox"
                      checked={task.done}
                      onChange={(event) =>
                        onChange({
                          tasks: obs.tasks.map((item) =>
                            item.id === task.id ? { ...item, done: event.target.checked } : item
                          ),
                        })
                      }
                      aria-label={`Mark ${task.title} as done`}
                      className="h-4 w-4 accent-brand-600"
                    />
                    <input
                      value={task.title}
                      onChange={(event) =>
                        onChange({
                          tasks: obs.tasks.map((item) =>
                            item.id === task.id ? { ...item, title: event.target.value.slice(0, 100) } : item
                          ),
                        })
                      }
                      aria-label="Task name"
                      className={`field h-8 min-w-0 flex-1 text-[12px] ${task.done ? "line-through text-slate-400" : ""}`}
                    />
                    <label className="flex items-center gap-1 text-[11px] text-slate-500">
                      Due
                      <input
                        type="date"
                        value={task.due}
                        onChange={(event) =>
                          onChange({
                            tasks: obs.tasks.map((item) =>
                              item.id === task.id ? { ...item, due: event.target.value } : item
                            ),
                          })
                        }
                        className="field h-8 text-[11px]"
                      />
                    </label>
                    <label className="flex items-center gap-1 text-[11px] text-slate-500">
                      <input
                        type="number"
                        min={5}
                        max={240}
                        step={5}
                        value={task.minutes}
                        onChange={(event) =>
                          onChange({
                            tasks: obs.tasks.map((item) =>
                              item.id === task.id
                                ? { ...item, minutes: Math.max(5, Math.min(240, Number(event.target.value) || 5)) }
                                : item
                            ),
                          })
                        }
                        aria-label="Estimated minutes"
                        className="field h-8 w-16 text-[11px]"
                      />
                      min
                    </label>
                    <button
                      type="button"
                      onClick={() => onChange({ tasks: obs.tasks.filter((item) => item.id !== task.id) })}
                      aria-label={`Delete task ${task.title}`}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <button
              type="button"
              onClick={() => onChange({ tasks: addTask(obs, "New task", date).tasks })}
              className="btn-secondary mt-2 h-8 px-2.5 text-[11px]"
            >
              <Plus className="h-3.5 w-3.5" /> Add a task
            </button>

            <div className="mt-3">
              <p className="text-[11px] text-slate-500">Optional ideas. Edit or delete any of them.</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {TASK_SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => onChange({ tasks: addTask(obs, suggestion, date).tasks })}
                    className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                  >
                    + {suggestion}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-slate-400">
                No purchases are needed. Tasks default to one week before, at 15 minutes. Change the
                due date or delete a task at any time.
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" onClick={onToggle} className="btn-primary h-8 px-3 text-[11.5px]">
              <Check className="h-3.5 w-3.5" /> Done editing
            </button>
            <button
              type="button"
              onClick={() => onChange({ tasks: obs.tasks.map((task) => ({ ...task, due: shiftDays(date.iso, -7) })) })}
              className="btn-ghost h-8 px-2 text-[11px]"
            >
              Reset due dates to one week before
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
