import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getTodayStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function offsetDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return getTodayStr(dt);
}

export function formatDisplayDate(dateStr: string): {
  weekday: string;
  monthDay: string;
  full: string;
} {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = dt.toLocaleDateString("en-US", { weekday: "long" });
  const monthDay = dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  const full = dt.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return { weekday, monthDay, full };
}

export function formatRelativeDayLabel(
  dateStr: string,
  todayStr: string
): string {
  if (dateStr === todayStr) return "Today";
  if (dateStr === offsetDateStr(todayStr, -1)) return "Yesterday";
  if (dateStr === offsetDateStr(todayStr, 1)) return "Tomorrow";
  return formatDisplayDate(dateStr).monthDay;
}

export function getIsoWeekStr(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function getMonthStr(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getYearStr(dateStr: string): string {
  return dateStr.slice(0, 4);
}

export function formatDuration(minutes?: number): string {
  if (!minutes) return "";
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
}

export function formatTimeFromEpoch(epochMs: number): string {
  const dt = new Date(epochMs);
  return dt.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function extractDomain(url?: string): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function looksLikeUrl(text: string): boolean {
  return /^https?:\/\/\S+$/i.test(text.trim());
}

export type SemanticColor =
  | "default"
  | "indigo"
  | "emerald"
  | "amber"
  | "rose"
  | "violet"
  | "sky"
  | "slate"
  | "teal";

export const COLOR_STYLES: Record<
  SemanticColor,
  {
    badge: string;
    dot: string;
    border: string;
    cardBg: string;
    sectionBg: string;
    ring: string;
    bar: string;
  }
> = {
  default: {
    badge:
      "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800/80 dark:text-zinc-300 dark:border-zinc-700",
    dot: "bg-zinc-400",
    border: "border-zinc-200 dark:border-zinc-700/80",
    cardBg: "bg-[var(--weft-surface)]",
    sectionBg: "bg-zinc-100/60 dark:bg-zinc-800/30",
    ring: "ring-zinc-400/30",
    bar: "bg-zinc-500",
  },
  indigo: {
    badge:
      "bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
    dot: "bg-indigo-500",
    border: "border-indigo-200/90 dark:border-indigo-500/35",
    cardBg: "bg-indigo-50/45 dark:bg-indigo-950/30",
    sectionBg: "bg-indigo-50/50 dark:bg-indigo-950/25",
    ring: "ring-indigo-500/30",
    bar: "bg-indigo-500",
  },
  emerald: {
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    dot: "bg-emerald-500",
    border: "border-emerald-200/90 dark:border-emerald-500/35",
    cardBg: "bg-emerald-50/45 dark:bg-emerald-950/30",
    sectionBg: "bg-emerald-50/50 dark:bg-emerald-950/25",
    ring: "ring-emerald-500/30",
    bar: "bg-emerald-500",
  },
  amber: {
    badge:
      "bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    dot: "bg-amber-500",
    border: "border-amber-200/90 dark:border-amber-500/35",
    cardBg: "bg-amber-50/50 dark:bg-amber-950/30",
    sectionBg: "bg-amber-50/50 dark:bg-amber-950/25",
    ring: "ring-amber-500/30",
    bar: "bg-amber-500",
  },
  rose: {
    badge:
      "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
    dot: "bg-rose-500",
    border: "border-rose-200/90 dark:border-rose-500/35",
    cardBg: "bg-rose-50/45 dark:bg-rose-950/30",
    sectionBg: "bg-rose-50/50 dark:bg-rose-950/25",
    ring: "ring-rose-500/30",
    bar: "bg-rose-500",
  },
  violet: {
    badge:
      "bg-violet-50 text-violet-700 border-violet-200/80 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30",
    dot: "bg-violet-500",
    border: "border-violet-200/90 dark:border-violet-500/35",
    cardBg: "bg-violet-50/45 dark:bg-violet-950/30",
    sectionBg: "bg-violet-50/50 dark:bg-violet-950/25",
    ring: "ring-violet-500/30",
    bar: "bg-violet-500",
  },
  sky: {
    badge:
      "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
    dot: "bg-sky-500",
    border: "border-sky-200/90 dark:border-sky-500/35",
    cardBg: "bg-sky-50/45 dark:bg-sky-950/30",
    sectionBg: "bg-sky-50/50 dark:bg-sky-950/25",
    ring: "ring-sky-500/30",
    bar: "bg-sky-500",
  },
  slate: {
    badge:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-500/15 dark:text-slate-300 dark:border-slate-500/30",
    dot: "bg-slate-500",
    border: "border-slate-200 dark:border-slate-600/40",
    cardBg: "bg-slate-50/50 dark:bg-slate-900/40",
    sectionBg: "bg-slate-100/60 dark:bg-slate-900/30",
    ring: "ring-slate-400/30",
    bar: "bg-slate-500",
  },
  teal: {
    badge:
      "bg-teal-50 text-teal-700 border-teal-200/80 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30",
    dot: "bg-teal-500",
    border: "border-teal-200/90 dark:border-teal-500/35",
    cardBg: "bg-teal-50/45 dark:bg-teal-950/30",
    sectionBg: "bg-teal-50/50 dark:bg-teal-950/25",
    ring: "ring-teal-500/30",
    bar: "bg-teal-500",
  },
};

export function getColorStyle(color?: string) {
  if (color && color in COLOR_STYLES) {
    return COLOR_STYLES[color as SemanticColor];
  }
  return COLOR_STYLES.default;
}

export const COLOR_OPTIONS: SemanticColor[] = [
  "indigo",
  "emerald",
  "amber",
  "rose",
  "violet",
  "sky",
  "teal",
  "slate",
];
