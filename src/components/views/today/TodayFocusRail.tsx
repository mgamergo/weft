"use client";

import { useQuery } from "convex/react";
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Keyboard,
  Sparkles,
} from "lucide-react";
import { useMemo } from "react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import {
  cn,
  formatDuration,
  formatRelativeDayLabel,
  formatTimeFromEpoch,
  getColorStyle,
  getTodayStr,
} from "@/lib/utils";
import type { ActiveView } from "@/components/workspace/WorkspaceContext";

interface TodayFocusRailProps {
  activeDate: string;
  todayStr: string;
  totalTodos: number;
  completedTodos: number;
  notesAndBookmarksCount: number;
  carriedOverCount: number;
  highPriorityCount: number;
  onOpenObject: (id: Id<"objects">) => void;
  onJumpToView: (view: ActiveView) => void;
  onInsertShortcut: (prefix: string) => void;
}

const CAPTURE_SHORTCUTS = [
  {
    syntax: "[] ",
    alt: "[ ] ",
    label: "To-do",
    description: "Actionable item with carry-over",
    tone: "text-indigo-700 bg-indigo-50 border-indigo-200/80 dark:text-indigo-300 dark:bg-indigo-500/15 dark:border-indigo-500/30",
  },
  {
    syntax: "// ",
    label: "Note",
    description: "Quick thought or meeting jot",
    tone: "text-amber-800 bg-amber-50 border-amber-200/80 dark:text-amber-300 dark:bg-amber-500/15 dark:border-amber-500/30",
  },
  {
    syntax: "@15:00 ",
    label: "Reminder",
    description: "Sets reminder time automatically",
    tone: "text-violet-700 bg-violet-50 border-violet-200/80 dark:text-violet-300 dark:bg-violet-500/15 dark:border-violet-500/30",
  },
  {
    syntax: "https://",
    label: "Bookmark",
    description: "Paste any URL to auto-save",
    tone: "text-sky-700 bg-sky-50 border-sky-200/80 dark:text-sky-300 dark:bg-sky-500/15 dark:border-sky-500/30",
  },
];

export function TodayFocusRail({
  activeDate,
  todayStr,
  totalTodos,
  completedTodos,
  notesAndBookmarksCount,
  carriedOverCount,
  highPriorityCount,
  onOpenObject,
  onJumpToView,
  onInsertShortcut,
}: TodayFocusRailProps) {
  const rankedData = useQuery(api.objects.getRankedTasks, { todayStr });

  const dayTimeblocks = useMemo(() => {
    const allTimeblocked = rankedData?.timeblocked ?? [];
    return allTimeblocked
      .filter((t) => t.startAt && getTodayStr(new Date(t.startAt)) === activeDate)
      .sort((a, b) => (a.startAt ?? 0) - (b.startAt ?? 0));
  }, [rankedData, activeDate]);

  // SVG Ring Geometry
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const pct =
    totalTodos > 0 ? Math.round((completedTodos / totalTodos) * 100) : 0;
  const dashOffset =
    totalTodos > 0
      ? circumference - (completedTodos / totalTodos) * circumference
      : circumference;
  const remainingTodos = Math.max(0, totalTodos - completedTodos);
  const dayLabel = formatRelativeDayLabel(activeDate, todayStr);

  return (
    <aside className="hidden w-[308px] shrink-0 xl:flex xl:flex-col gap-4">
      {/* Card 1: Animated Circular Progress Ring */}
      <div className="rounded-2xl border border-[var(--weft-border)] bg-[var(--weft-surface)] p-4 shadow-2xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
            <h2 className="text-[13px] font-semibold tracking-tight text-[var(--weft-ink)]">
              {dayLabel === "Today" ? "Today's Focus" : `${dayLabel}'s Focus`}
            </h2>
          </div>
          {totalTodos > 0 && pct === 100 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3" />
              All done
            </span>
          )}
        </div>

        <div className="mt-4 flex items-center gap-4">
          {/* Animated SVG Ring */}
          <div className="relative flex h-[92px] w-[92px] shrink-0 items-center justify-center">
            <svg
              width="92"
              height="92"
              viewBox="0 0 92 92"
              className="-rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="46"
                cy="46"
                r={radius}
                fill="none"
                strokeWidth="7"
                className="stroke-[var(--weft-surface-muted)]"
              />
              <circle
                cx="46"
                cy="46"
                r={radius}
                fill="none"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className={cn(
                  "transition-all duration-500 ease-out",
                  pct === 100 && totalTodos > 0
                    ? "stroke-emerald-500"
                    : "stroke-indigo-500 dark:stroke-indigo-400"
                )}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-[17px] font-bold leading-none text-[var(--weft-ink)]">
                {pct}%
              </span>
              <span className="mt-1 text-[10px] font-medium text-[var(--weft-ink-muted)]">
                {completedTodos}/{totalTodos}
              </span>
            </div>
          </div>

          {/* Mini Stats */}
          <div className="grid flex-1 grid-cols-2 gap-2">
            <div className="rounded-xl bg-[var(--weft-surface-muted)]/60 px-2.5 py-2">
              <div className="font-mono text-[15px] font-semibold leading-none text-[var(--weft-ink)]">
                {remainingTodos}
              </div>
              <div className="mt-1 text-[10.5px] text-[var(--weft-ink-muted)]">
                Open to-dos
              </div>
            </div>
            <div className="rounded-xl bg-[var(--weft-surface-muted)]/60 px-2.5 py-2">
              <div className="font-mono text-[15px] font-semibold leading-none text-[var(--weft-ink)]">
                {notesAndBookmarksCount}
              </div>
              <div className="mt-1 text-[10.5px] text-[var(--weft-ink-muted)]">
                Notes & links
              </div>
            </div>
            <div className="rounded-xl bg-[var(--weft-surface-muted)]/60 px-2.5 py-2">
              <div
                className={cn(
                  "font-mono text-[15px] font-semibold leading-none",
                  highPriorityCount > 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-[var(--weft-ink)]"
                )}
              >
                {highPriorityCount}
              </div>
              <div className="mt-1 text-[10.5px] text-[var(--weft-ink-muted)]">
                High priority
              </div>
            </div>
            <div className="rounded-xl bg-[var(--weft-surface-muted)]/60 px-2.5 py-2">
              <div
                className={cn(
                  "font-mono text-[15px] font-semibold leading-none",
                  carriedOverCount > 0
                    ? "text-amber-700 dark:text-amber-300"
                    : "text-[var(--weft-ink)]"
                )}
              >
                {carriedOverCount}
              </div>
              <div className="mt-1 text-[10.5px] text-[var(--weft-ink-muted)]">
                Carried over
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Card 2: Scheduled Timeblocks Mini-Card */}
      <div className="rounded-2xl border border-[var(--weft-border)] bg-[var(--weft-surface)] p-4 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <CalendarClock className="h-3.5 w-3.5 text-indigo-500" />
            <h2 className="text-[13px] font-semibold tracking-tight text-[var(--weft-ink)]">
              Scheduled Timeblocks
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onJumpToView("tasks")}
            className="inline-flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 text-[11px] font-medium text-indigo-600 transition hover:bg-[var(--weft-accent-soft)] dark:text-indigo-300"
          >
            <span>Calendar</span>
            <ArrowUpRight className="h-3 w-3" />
          </button>
        </div>

        <div className="mt-3 space-y-2">
          {rankedData === undefined ? (
            <div className="space-y-2">
              <div className="h-12 animate-pulse rounded-xl bg-[var(--weft-surface-muted)]" />
              <div className="h-12 animate-pulse rounded-xl bg-[var(--weft-surface-muted)]" />
            </div>
          ) : dayTimeblocks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--weft-border-strong)] bg-[var(--weft-surface-muted)]/35 px-3 py-4 text-center">
              <p className="text-xs text-[var(--weft-ink-muted)]">
                No timeblocks scheduled for {dayLabel.toLowerCase()}.
              </p>
              <button
                type="button"
                onClick={() => onJumpToView("tasks")}
                className="mt-2 inline-flex items-center gap-1 rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
              >
                Schedule in Tasks & Calendar
                <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
          ) : (
            dayTimeblocks.map((block) => {
              const style = getColorStyle(block.goalColor);
              const isDone = block.status === "done";
              return (
                <button
                  key={block._id}
                  type="button"
                  onClick={() => onOpenObject(block._id)}
                  className={cn(
                    "group flex w-full items-stretch gap-2.5 rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/35 p-2.5 text-left transition hover:border-[var(--weft-border-strong)] hover:bg-[var(--weft-surface-hover)]/65",
                    isDone && "opacity-60"
                  )}
                >
                  <div
                    className={cn("w-1 shrink-0 rounded-full", style.bar)}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                        <Clock className="h-3 w-3" />
                        {block.startAt ? formatTimeFromEpoch(block.startAt) : ""}
                      </span>
                      {block.durationMinutes && (
                        <span className="rounded bg-[var(--weft-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--weft-ink-muted)]">
                          {formatDuration(block.durationMinutes)}
                        </span>
                      )}
                    </div>
                    <div
                      className={cn(
                        "mt-1 truncate text-[12.5px] font-medium text-[var(--weft-ink)]",
                        isDone && "line-through text-[var(--weft-ink-muted)]"
                      )}
                    >
                      {block.title}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Card 3: Compact Capture Shortcuts Card */}
      <div className="rounded-2xl border border-[var(--weft-border)] bg-[var(--weft-surface)] p-4 shadow-2xs">
        <div className="flex items-center gap-1.5">
          <Keyboard className="h-3.5 w-3.5 text-[var(--weft-ink-muted)]" />
          <h2 className="text-[13px] font-semibold tracking-tight text-[var(--weft-ink)]">
            Capture Shortcuts
          </h2>
        </div>
        <p className="mt-1 text-[11.5px] text-[var(--weft-ink-muted)]">
          Type a prefix in the capture bar to auto-classify on the fly.
        </p>

        <div className="mt-3 space-y-1.5">
          {CAPTURE_SHORTCUTS.map((sc) => (
            <button
              key={sc.label}
              type="button"
              onClick={() => onInsertShortcut(sc.syntax)}
              className="flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left transition hover:bg-[var(--weft-surface-muted)]"
            >
              <div className="min-w-0">
                <div className="text-[12px] font-medium text-[var(--weft-ink)]">
                  {sc.label}
                </div>
                <div className="truncate text-[11px] text-[var(--weft-ink-muted)]">
                  {sc.description}
                </div>
              </div>
              <code
                className={cn(
                  "shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[10.5px] font-semibold",
                  sc.tone
                )}
              >
                {sc.syntax.trim()}
              </code>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
