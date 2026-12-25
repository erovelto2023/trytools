import type { ToolCategory } from "./tools";

/**
 * One palette per category. The class strings are written out in full so
 * Tailwind can find them when it scans the source.
 */
export type CategoryStyle = {
  /** Icon and accent block gradient. */
  gradient: string;
  /** Soft tinted pill for labels. */
  pill: string;
  /** Accent text colour. */
  text: string;
  /** Soft wash behind a card header. */
  wash: string;
  /** Border tint for cards. */
  border: string;
};

export const CATEGORY_STYLES: Record<ToolCategory, CategoryStyle> = {
  Text: {
    gradient: "from-indigo-500 to-blue-500",
    pill: "bg-indigo-50 text-indigo-700 ring-indigo-100",
    text: "text-indigo-600",
    wash: "bg-linear-to-br from-indigo-50/90 via-indigo-50/30 to-transparent",
    border: "border-indigo-100",
  },
  Developer: {
    gradient: "from-slate-700 to-slate-900",
    pill: "bg-slate-100 text-slate-700 ring-slate-200",
    text: "text-slate-700",
    wash: "bg-linear-to-br from-slate-100/90 via-slate-50/40 to-transparent",
    border: "border-slate-200",
  },
  Converters: {
    gradient: "from-cyan-500 to-teal-500",
    pill: "bg-cyan-50 text-cyan-700 ring-cyan-100",
    text: "text-cyan-600",
    wash: "bg-linear-to-br from-cyan-50/90 via-cyan-50/30 to-transparent",
    border: "border-cyan-100",
  },
  Calculators: {
    gradient: "from-emerald-500 to-green-500",
    pill: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    text: "text-emerald-600",
    wash: "bg-linear-to-br from-emerald-50/90 via-emerald-50/30 to-transparent",
    border: "border-emerald-100",
  },
  Images: {
    gradient: "from-rose-500 to-pink-500",
    pill: "bg-rose-50 text-rose-700 ring-rose-100",
    text: "text-rose-600",
    wash: "bg-linear-to-br from-rose-50/90 via-rose-50/30 to-transparent",
    border: "border-rose-100",
  },
  Video: {
    gradient: "from-sky-500 to-blue-600",
    pill: "bg-sky-50 text-sky-700 ring-sky-100",
    text: "text-sky-600",
    wash: "bg-linear-to-br from-sky-50/90 via-sky-50/30 to-transparent",
    border: "border-sky-100",
  },
  Security: {
    gradient: "from-amber-500 to-orange-500",
    pill: "bg-amber-50 text-amber-700 ring-amber-100",
    text: "text-amber-600",
    wash: "bg-linear-to-br from-amber-50/90 via-amber-50/30 to-transparent",
    border: "border-amber-100",
  },
  Generators: {
    gradient: "from-violet-500 to-purple-500",
    pill: "bg-violet-50 text-violet-700 ring-violet-100",
    text: "text-violet-600",
    wash: "bg-linear-to-br from-violet-50/90 via-violet-50/30 to-transparent",
    border: "border-violet-100",
  },
  Games: {
    gradient: "from-orange-500 to-red-500",
    pill: "bg-orange-50 text-orange-700 ring-orange-100",
    text: "text-orange-600",
    wash: "bg-linear-to-br from-orange-50/90 via-orange-50/30 to-transparent",
    border: "border-orange-100",
  },
  Puzzles: {
    gradient: "from-teal-500 to-cyan-500",
    pill: "bg-teal-50 text-teal-700 ring-teal-100",
    text: "text-teal-600",
    wash: "bg-linear-to-br from-teal-50/90 via-teal-50/30 to-transparent",
    border: "border-teal-100",
  },
  Cards: {
    gradient: "from-pink-500 to-fuchsia-500",
    pill: "bg-pink-50 text-pink-700 ring-pink-100",
    text: "text-pink-600",
    wash: "bg-linear-to-br from-pink-50/90 via-pink-50/30 to-transparent",
    border: "border-pink-100",
  },
  Boards: {
    gradient: "from-sky-500 to-blue-500",
    pill: "bg-sky-50 text-sky-700 ring-sky-100",
    text: "text-sky-600",
    wash: "bg-linear-to-br from-sky-50/90 via-sky-50/30 to-transparent",
    border: "border-sky-100",
  },
  Marketing: {
    gradient: "from-fuchsia-500 to-violet-600",
    pill: "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-100",
    text: "text-fuchsia-600",
    wash: "bg-linear-to-br from-fuchsia-50/90 via-fuchsia-50/30 to-transparent",
    border: "border-fuchsia-100",
  },
  Sales: {
    gradient: "from-blue-600 to-violet-600",
    pill: "bg-blue-50 text-blue-700 ring-blue-100",
    text: "text-blue-600",
    wash: "bg-linear-to-br from-blue-50/90 via-blue-50/30 to-transparent",
    border: "border-blue-100",
  },
  Planner: {
    gradient: "from-rose-400 to-amber-400",
    pill: "bg-rose-50 text-rose-700 ring-rose-100",
    text: "text-rose-600",
    wash: "bg-linear-to-br from-rose-50/90 via-amber-50/30 to-transparent",
    border: "border-rose-100",
  },
};

/** Safe fallback for a tool whose category is not in the list. */
export const DEFAULT_CATEGORY_STYLE: CategoryStyle = CATEGORY_STYLES.Text;

export function categoryStyle(category: string): CategoryStyle {
  return CATEGORY_STYLES[category as ToolCategory] ?? DEFAULT_CATEGORY_STYLE;
}
