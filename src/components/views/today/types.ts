import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../../convex/_generated/api";

export type DayStreamData = FunctionReturnType<typeof api.objects.getDayStream>;
export type DayStreamItem = DayStreamData["items"][number];
export type DayCountsMap = DayStreamData["dayCounts"];

export type RankedTasksData = FunctionReturnType<typeof api.objects.getRankedTasks>;
export type TimeblockedTask = RankedTasksData["timeblocked"][number];

export type AllObjectItem = FunctionReturnType<typeof api.objects.listAll>[number];

export type CaptureKind = "todo" | "note" | "reminder" | "bookmark";

export type StreamFilter = "all" | "todos" | "notes" | "bookmarks" | "completed";

export function isTaskItem(item: { kind: string; typeSlug: string }): boolean {
  return (
    item.kind === "todo" ||
    item.kind === "reminder" ||
    item.typeSlug === "task"
  );
}

export function isBookmarkItem(item: {
  kind: string;
  typeSlug: string;
  url?: string;
}): boolean {
  return item.kind === "bookmark" || item.typeSlug === "bookmark";
}

export function isNoteItem(item: {
  kind: string;
  typeSlug: string;
  url?: string;
}): boolean {
  return !isTaskItem(item) && !isBookmarkItem(item);
}

/**
 * Strip leading markdown markers so 1-line note excerpts look crisp.
 */
export function getBodyExcerpt(body?: string): string {
  if (!body) return "";
  const lines = body
    .split(/\r?\n/)
    .map((line) => line.replace(/^#{1,6}\s+/, "").replace(/^[-*+]\s+/, "").trim())
    .filter(Boolean);
  return lines[0] ?? "";
}

/**
 * Normalize HH:MM into zero-padded 24h format (e.g. "9:05" -> "09:05").
 */
export function normalizeTime24(hours: number, minutes: number): string | null {
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export interface ParsedCapture {
  detectedKind: CaptureKind | null;
  detectedReminderTime: string | null;
  detectedTrigger: "todo-prefix" | "note-prefix" | "reminder-time" | "url" | null;
  cleanTitle: string;
  extractedUrl?: string;
}

const TODO_PREFIX_RE = /^\[\s?\]\s+/;
const NOTE_PREFIX_RE = /^\/\/\s+/;
const REMINDER_TIME_RE = /(?:^|\s)@(\d{1,2}):(\d{2})(?=\s|$)/;

/**
 * Parse Twos-style quick capture syntax:
 * - `[] ` or `[ ] ` -> todo (prefix stripped)
 * - `// ` -> note (prefix stripped)
 * - `@HH:MM ` -> reminder + reminderTime (token stripped)
 * - URL -> bookmark
 */
export function parseCaptureInput(raw: string): ParsedCapture {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      detectedKind: null,
      detectedReminderTime: null,
      detectedTrigger: null,
      cleanTitle: "",
    };
  }

  // URL check first
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    const cleanTitle = trimmed
      .replace(/^https?:\/\//i, "")
      .replace(/\/$/, "")
      .slice(0, 72);
    return {
      detectedKind: "bookmark",
      detectedReminderTime: null,
      detectedTrigger: "url",
      cleanTitle: cleanTitle || trimmed,
      extractedUrl: trimmed,
    };
  }

  // `[] ` or `[ ] ` prefix
  if (TODO_PREFIX_RE.test(raw)) {
    return {
      detectedKind: "todo",
      detectedReminderTime: null,
      detectedTrigger: "todo-prefix",
      cleanTitle: raw.replace(TODO_PREFIX_RE, "").trim(),
    };
  }

  // `// ` prefix
  if (NOTE_PREFIX_RE.test(raw)) {
    return {
      detectedKind: "note",
      detectedReminderTime: null,
      detectedTrigger: "note-prefix",
      cleanTitle: raw.replace(NOTE_PREFIX_RE, "").trim(),
    };
  }

  // `@HH:MM ` token
  const timeMatch = raw.match(REMINDER_TIME_RE);
  if (timeMatch) {
    const h = Number(timeMatch[1]);
    const m = Number(timeMatch[2]);
    const normalized = normalizeTime24(h, m);
    if (normalized) {
      const stripped = raw
        .replace(REMINDER_TIME_RE, " ")
        .replace(/\s+/g, " ")
        .trim();
      return {
        detectedKind: "reminder",
        detectedReminderTime: normalized,
        detectedTrigger: "reminder-time",
        cleanTitle: stripped,
      };
    }
  }

  return {
    detectedKind: null,
    detectedReminderTime: null,
    detectedTrigger: null,
    cleanTitle: trimmed,
  };
}

/**
 * Format 24-hour "HH:MM" into friendly display like "2:30 PM".
 */
export function formatReminderTimeLabel(time24?: string): string {
  if (!time24) return "";
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatScoreTooltip(item: DayStreamItem): string {
  const factors = item.scoreBreakdown?.factors ?? [];
  const base = item.scoreBreakdown?.base ?? 1.0;
  const parts = [
    `Base +${base.toFixed(1)}`,
    ...factors.map((f) => `${f.label} +${f.points.toFixed(1)}`),
  ];
  return `Task Score ${item.taskScore.toFixed(1)}: ${parts.join(" · ")}`;
}

export function getScorePillStyle(score: number): string {
  if (score >= 7) {
    return "border-rose-200/80 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300";
  }
  if (score >= 4.5) {
    return "border-amber-200/80 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300";
  }
  if (score >= 2.5) {
    return "border-indigo-200/80 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300";
  }
  return "border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/80 text-[var(--weft-ink-secondary)]";
}
