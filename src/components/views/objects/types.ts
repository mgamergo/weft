import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../../convex/_generated/api";

export type ObjectTypeItem = FunctionReturnType<typeof api.types.list>[number];
export type EnrichedObject = FunctionReturnType<
  typeof api.objects.listAll
>[number];

export type PropertyFieldType =
  | "text"
  | "number"
  | "select"
  | "multi_select"
  | "date"
  | "url"
  | "checkbox"
  | "rating";

export type ObjectKind =
  | "todo"
  | "note"
  | "reminder"
  | "bookmark"
  | "goal"
  | "card";

export type ObjectStatus = "open" | "in_progress" | "done" | "archived";
export type ActiveStatus = "open" | "in_progress" | "done";

export interface PropertyDef {
  key: string;
  label: string;
  fieldType: PropertyFieldType;
  options?: string[];
}

export type SetViewMode = "table" | "board" | "gallery" | "list";
export type StatusFilter = "all" | ActiveStatus;
export type SortOption = "updated" | "title" | "score";

export const STATUS_OPTIONS: Array<{
  value: ActiveStatus;
  label: string;
  dotClass: string;
  pillClass: string;
}> = [
  {
    value: "open",
    label: "Open",
    dotClass: "bg-zinc-400 dark:bg-zinc-500",
    pillClass:
      "bg-zinc-100 text-zinc-700 border-zinc-200/90 dark:bg-zinc-800/90 dark:text-zinc-300 dark:border-zinc-700",
  },
  {
    value: "in_progress",
    label: "In Progress",
    dotClass: "bg-amber-500",
    pillClass:
      "bg-amber-50 text-amber-800 border-amber-200/90 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/35",
  },
  {
    value: "done",
    label: "Done",
    dotClass: "bg-emerald-500",
    pillClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200/90 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/35",
  },
];

export function getStatusMeta(status: string) {
  return (
    STATUS_OPTIONS.find((s) => s.value === status) ?? {
      value: "open" as ActiveStatus,
      label: status === "archived" ? "Archived" : "Open",
      dotClass: "bg-zinc-400",
      pillClass:
        "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700",
    }
  );
}

export const FIELD_TYPE_OPTIONS: Array<{
  value: PropertyFieldType;
  label: string;
  hint: string;
}> = [
  { value: "text", label: "Text", hint: "Short string or label" },
  { value: "number", label: "Number", hint: "Numeric value or metric" },
  { value: "select", label: "Select", hint: "Single choice chip (Kanban ready)" },
  { value: "date", label: "Date", hint: "Calendar date" },
  { value: "url", label: "URL", hint: "External web link" },
  { value: "checkbox", label: "Checkbox", hint: "Boolean toggle" },
  { value: "rating", label: "Rating", hint: "1–5 star rating" },
];

export const KIND_OPTIONS: Array<{
  value: ObjectKind;
  label: string;
  desc: string;
}> = [
  { value: "card", label: "Card", desc: "Structured Anytype object or whiteboard card" },
  { value: "note", label: "Note", desc: "Long-form knowledge note with inline tasks" },
  { value: "todo", label: "Task", desc: "Actionable to-do with Task Score & carry-over" },
  { value: "bookmark", label: "Bookmark", desc: "Web resource with URL preview" },
  { value: "goal", label: "Goal", desc: "Milestone with progress & Horizon alignment" },
  { value: "reminder", label: "Reminder", desc: "Time-sensitive reminder item" },
];

export function slugifyKey(label: string): string {
  const cleaned = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  return cleaned || `prop_${Date.now()}`;
}

export function slugifyType(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || `type-${Date.now()}`;
}

export function formatRelativeTime(epochMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - epochMs) / 1000));
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(epochMs).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

// Consistent chip palette for select option values
const CHIP_PALETTE = [
  "bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
  "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  "bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  "bg-violet-50 text-violet-700 border-violet-200/80 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30",
  "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
  "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  "bg-teal-50 text-teal-700 border-teal-200/80 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30",
];

export function getSelectChipStyle(option: string, options?: string[]): string {
  if (!option) {
    return "bg-transparent text-[var(--weft-ink-muted)] border-transparent";
  }
  const idx =
    options && options.indexOf(option) >= 0
      ? options.indexOf(option)
      : Array.from(option).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return CHIP_PALETTE[idx % CHIP_PALETTE.length];
}
