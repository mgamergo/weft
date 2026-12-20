"use client";

import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  SunMedium,
} from "lucide-react";
import { useMemo } from "react";
import {
  cn,
  formatDisplayDate,
  formatRelativeDayLabel,
  offsetDateStr,
} from "@/lib/utils";
import type { DayCountsMap } from "./types";

interface DayHeaderRibbonProps {
  activeDate: string;
  todayStr: string;
  dayCounts: DayCountsMap;
  openCount: number;
  completedCount: number;
  carriedOverCount: number;
  onSelectDate: (dateStr: string) => void;
}

function getShortWeekdayAndDay(dateStr: string): {
  shortWeekday: string;
  dayNum: number;
  monthShort: string;
} {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return {
    shortWeekday: dt.toLocaleDateString("en-US", { weekday: "short" }),
    dayNum: d,
    monthShort: dt.toLocaleDateString("en-US", { month: "short" }),
  };
}

export function DayHeaderRibbon({
  activeDate,
  todayStr,
  dayCounts,
  openCount,
  completedCount,
  carriedOverCount,
  onSelectDate,
}: DayHeaderRibbonProps) {
  const isToday = activeDate === todayStr;
  const displayDate = useMemo(
    () => formatDisplayDate(activeDate),
    [activeDate]
  );
  const relativeLabel = useMemo(
    () => formatRelativeDayLabel(activeDate, todayStr),
    [activeDate, todayStr]
  );

  // Determine whether relativeLabel is Today / Yesterday / Tomorrow
  const isNamedRelative =
    activeDate === todayStr ||
    activeDate === offsetDateStr(todayStr, -1) ||
    activeDate === offsetDateStr(todayStr, 1);

  const ribbonDates = useMemo(() => {
    return [-3, -2, -1, 0, 1, 2, 3].map((delta) =>
      offsetDateStr(activeDate, delta)
    );
  }, [activeDate]);

  return (
    <header className="shrink-0 border-b border-[var(--weft-border)] bg-[var(--weft-surface)]/85 backdrop-blur-md">
      <div className="mx-auto w-full max-w-[1180px] px-5 pt-5 pb-3.5 sm:px-7">
        {/* Top Row: Active Date Heading + Back to Today + Quick Stats */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border shadow-xs transition-colors",
                isToday
                  ? "border-amber-200/80 bg-gradient-to-br from-amber-50 to-orange-50 text-amber-600 dark:border-amber-500/30 dark:from-amber-500/15 dark:to-orange-500/10 dark:text-amber-300"
                  : "border-[var(--weft-border)] bg-[var(--weft-surface-muted)] text-[var(--weft-ink-secondary)]"
              )}
            >
              {isToday ? (
                <SunMedium className="h-5 w-5" />
              ) : (
                <Calendar className="h-4.5 w-4.5" />
              )}
            </div>

            <div>
              <h1 className="flex flex-wrap items-baseline gap-x-2 text-[19px] font-semibold tracking-tight text-[var(--weft-ink)] sm:text-[21px]">
                {isNamedRelative ? (
                  <>
                    <span>{relativeLabel}</span>
                    <span className="text-[var(--weft-ink-muted)] font-normal">
                      ·
                    </span>
                    <span className="font-medium text-[var(--weft-ink-secondary)]">
                      {displayDate.weekday}, {displayDate.monthDay}
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      {displayDate.weekday}, {displayDate.monthDay}
                    </span>
                  </>
                )}
              </h1>

              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--weft-ink-muted)]">
                <span>
                  {openCount === 0
                    ? "Clear list"
                    : `${openCount} open ${openCount === 1 ? "to-do" : "to-dos"}`}
                </span>
                {completedCount > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {completedCount} completed
                    </span>
                  </>
                )}
                {isToday && carriedOverCount > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-amber-700 dark:text-amber-300">
                      {carriedOverCount} carried over
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isToday && (
              <button
                type="button"
                onClick={() => onSelectDate(todayStr)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200/80 bg-indigo-50/80 px-3 py-1.5 text-xs font-medium text-indigo-700 shadow-2xs transition hover:bg-indigo-100/80 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Back to Today
              </button>
            )}
          </div>
        </div>

        {/* 7-Day Horizontal Switcher Ribbon */}
        <div className="mt-4 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectDate(offsetDateStr(activeDate, -1))}
            aria-label="Previous day"
            title="Previous day"
            className="flex h-12 w-8 shrink-0 items-center justify-center rounded-xl border border-transparent text-[var(--weft-ink-muted)] transition hover:border-[var(--weft-border)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="grid min-w-0 flex-1 grid-cols-7 gap-1.5">
            {ribbonDates.map((dateStr) => {
              const { shortWeekday, dayNum, monthShort } =
                getShortWeekdayAndDay(dateStr);
              const isSelected = dateStr === activeDate;
              const isDateToday = dateStr === todayStr;
              const counts = dayCounts[dateStr];
              const total = counts?.total ?? 0;
              const openTodos = counts?.openTodos ?? 0;
              const otherCount = Math.max(0, total - openTodos);

              // Show up to 3 compact indicator dots reflecting open todos vs completed/notes
              const openDots = Math.min(openTodos, 2);
              const otherDots = otherCount > 0 ? Math.min(otherCount, 3 - openDots) : 0;

              return (
                <button
                  key={dateStr}
                  type="button"
                  data-testid="today-day-pill"
                  data-date={dateStr}
                  aria-pressed={isSelected}
                  onClick={() => onSelectDate(dateStr)}
                  title={
                    total > 0
                      ? `${shortWeekday}, ${monthShort} ${dayNum} — ${openTodos} open, ${total} total`
                      : `${shortWeekday}, ${monthShort} ${dayNum}`
                  }
                  className={cn(
                    "group relative flex h-[54px] flex-col items-center justify-center rounded-xl border px-1.5 transition-all duration-150",
                    isSelected
                      ? "border-indigo-500/40 bg-indigo-600 text-white shadow-sm shadow-indigo-500/20 dark:border-indigo-400/40 dark:bg-indigo-500"
                      : isDateToday
                        ? "border-indigo-200/90 bg-indigo-50/55 text-[var(--weft-ink)] hover:bg-indigo-50 dark:border-indigo-500/35 dark:bg-indigo-500/10 dark:hover:bg-indigo-500/18"
                        : "border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] hover:border-[var(--weft-border-strong)] hover:bg-[var(--weft-surface-muted)]/70 hover:text-[var(--weft-ink)]"
                  )}
                >
                  <span
                    className={cn(
                      "text-[10.5px] font-medium uppercase tracking-wider",
                      isSelected
                        ? "text-indigo-100"
                        : isDateToday
                          ? "text-indigo-600 dark:text-indigo-300"
                          : "text-[var(--weft-ink-muted)]"
                    )}
                  >
                    {shortWeekday}
                  </span>

                  <span
                    className={cn(
                      "mt-0.5 text-[14px] font-semibold leading-none tabular-nums",
                      isSelected
                        ? "text-white"
                        : isDateToday
                          ? "text-indigo-700 dark:text-indigo-200"
                          : "text-[var(--weft-ink)]"
                    )}
                  >
                    {dayNum}
                  </span>

                  {/* Live activity indicator dots from dayCounts */}
                  <div className="mt-1.5 flex h-1.5 items-center justify-center gap-0.5">
                    {total > 0 ? (
                      <>
                        {Array.from({ length: openDots }).map((_, idx) => (
                          <span
                            key={`open-${idx}`}
                            className={cn(
                              "h-1.5 w-1.5 rounded-full transition-colors",
                              isSelected
                                ? "bg-amber-300"
                                : "bg-indigo-500 dark:bg-indigo-400"
                            )}
                          />
                        ))}
                        {Array.from({ length: otherDots }).map((_, idx) => (
                          <span
                            key={`other-${idx}`}
                            className={cn(
                              "h-1.5 w-1.5 rounded-full transition-colors",
                              isSelected
                                ? "bg-white/65"
                                : "bg-emerald-500/75 dark:bg-emerald-400/75"
                            )}
                          />
                        ))}
                      </>
                    ) : (
                      <span className="h-1 w-1 rounded-full bg-transparent" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onSelectDate(offsetDateStr(activeDate, 1))}
            aria-label="Next day"
            title="Next day"
            className="flex h-12 w-8 shrink-0 items-center justify-center rounded-xl border border-transparent text-[var(--weft-ink-muted)] transition hover:border-[var(--weft-border)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
