"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { Id } from "../../../../convex/_generated/dataModel";
import {
  cn,
  formatDisplayDate,
  formatDuration,
  formatRelativeDayLabel,
  getColorStyle,
  offsetDateStr,
} from "@/lib/utils";
import { ScoreBadge } from "./ScoreBadge";
import {
  CalendarMode,
  DRAG_MIME_TASK,
  END_HOUR,
  EnrichedTask,
  HOUR_HEIGHT,
  PaneMode,
  QUICK_DURATIONS,
  SLOT_HEIGHT,
  SLOT_MINUTES,
  SLOTS_PER_HOUR,
  START_HOUR,
  TOTAL_HOURS,
  TOTAL_SLOTS,
  dateSlotToEpoch,
  epochToDateStr,
  formatHourLabel,
  formatHoursSummary,
  formatSlotTime,
  formatTimeRange,
} from "./types";

interface CalendarPaneProps {
  todayStr: string;
  selectedDate: string;
  onChangeSelectedDate: (dateStr: string) => void;
  calendarMode: CalendarMode;
  onChangeCalendarMode: (mode: CalendarMode) => void;
  paneMode: PaneMode;
  onToggleExpand: () => void;
  timeblockedTasks: EnrichedTask[];
  unscheduledTasks: EnrichedTask[];
  draggingTaskId: Id<"objects"> | null;
  draggingTask: EnrichedTask | null;
  onDragStartTask: (id: Id<"objects">) => void;
  onDragEndTask: () => void;
  onOpenObject: (id: Id<"objects">) => void;
  onToggleComplete: (id: Id<"objects">) => void;
  onScheduleTaskAt: (id: Id<"objects">, startAt: number) => Promise<void>;
  onUnscheduleTask: (id: Id<"objects">) => Promise<void>;
  onResizeTask: (id: Id<"objects">, durationMinutes: number) => Promise<void>;
  onCreateTaskAtSlot: (payload: {
    title: string;
    dateStr: string;
    startAt: number;
    durationMinutes: number;
  }) => Promise<void>;
}

interface PositionedBlock {
  task: EnrichedTask;
  startMins: number;
  durationMins: number;
  colIndex: number;
  colCount: number;
}

function layoutDayBlocks(tasks: EnrichedTask[]): {
  gridBlocks: PositionedBlock[];
  offHoursBlocks: EnrichedTask[];
} {
  const gridStartMins = START_HOUR * 60;
  const gridEndMins = END_HOUR * 60;

  const inGrid: Array<{
    task: EnrichedTask;
    startMins: number;
    endMins: number;
    durationMins: number;
  }> = [];
  const offHoursBlocks: EnrichedTask[] = [];

  for (const t of tasks) {
    if (!t.startAt) continue;
    const d = new Date(t.startAt);
    const startMins = d.getHours() * 60 + d.getMinutes();
    const durationMins = Math.max(15, t.durationMinutes ?? 30);
    const endMins = startMins + durationMins;

    if (endMins <= gridStartMins || startMins >= gridEndMins) {
      offHoursBlocks.push(t);
    } else {
      inGrid.push({ task: t, startMins, endMins, durationMins });
    }
  }

  inGrid.sort(
    (a, b) => a.startMins - b.startMins || b.durationMins - a.durationMins
  );

  // Build overlap clusters so side-by-side cards split width cleanly
  const positioned: PositionedBlock[] = [];
  let i = 0;
  while (i < inGrid.length) {
    const cluster = [inGrid[i]];
    let clusterEnd = inGrid[i].endMins;
    let j = i + 1;
    while (j < inGrid.length && inGrid[j].startMins < clusterEnd) {
      cluster.push(inGrid[j]);
      clusterEnd = Math.max(clusterEnd, inGrid[j].endMins);
      j++;
    }

    const colEndTimes: number[] = [];
    const assignments: Array<{ item: (typeof inGrid)[number]; col: number }> =
      [];

    for (const item of cluster) {
      let col = colEndTimes.findIndex((endT) => endT <= item.startMins);
      if (col === -1) {
        col = colEndTimes.length;
        colEndTimes.push(item.endMins);
      } else {
        colEndTimes[col] = item.endMins;
      }
      assignments.push({ item, col });
    }

    const colCount = Math.max(1, colEndTimes.length);
    for (const { item, col } of assignments) {
      positioned.push({
        task: item.task,
        startMins: item.startMins,
        durationMins: item.durationMins,
        colIndex: col,
        colCount,
      });
    }

    i = j;
  }

  return { gridBlocks: positioned, offHoursBlocks };
}

export function CalendarPane({
  todayStr,
  selectedDate,
  onChangeSelectedDate,
  calendarMode,
  onChangeCalendarMode,
  paneMode,
  onToggleExpand,
  timeblockedTasks,
  unscheduledTasks,
  draggingTaskId,
  draggingTask,
  onDragStartTask,
  onDragEndTask,
  onOpenObject,
  onToggleComplete,
  onScheduleTaskAt,
  onUnscheduleTask,
  onResizeTask,
  onCreateTaskAtSlot,
}: CalendarPaneProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Hover slot during HTML5 drag-over
  const [hoverSlot, setHoverSlot] = useState<{
    dateStr: string;
    hour: number;
    minute: number;
  } | null>(null);

  // Clicked empty slot quick-create / quick-schedule popover
  const [slotModal, setSlotModal] = useState<{
    dateStr: string;
    hour: number;
    minute: number;
  } | null>(null);
  const [slotNewTitle, setSlotNewTitle] = useState("");
  const [slotDuration, setSlotDuration] = useState<number>(30);
  const [creatingSlotTask, setCreatingSlotTask] = useState(false);

  // Live bottom-edge pointer resize state
  const [resizing, setResizing] = useState<{
    taskId: Id<"objects">;
    previewDuration: number;
  } | null>(null);

  // Client-only current time indicator (prevents SSR hydration mismatch)
  const [nowMinutes, setNowMinutes] = useState<number | null>(null);

  useEffect(() => {
    const updateNow = () => {
      const n = new Date();
      setNowMinutes(n.getHours() * 60 + n.getMinutes());
    };
    updateNow();
    const timer = window.setInterval(updateNow, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Scroll to ~8:30 AM on initial mount so working hours are comfortably centered
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = (8.5 - START_HOUR) * HOUR_HEIGHT;
    }
  }, []);

  // Compute visible date columns
  const visibleDates = useMemo(() => {
    const count = calendarMode === "day" ? 1 : calendarMode === "3day" ? 3 : 7;
    return Array.from({ length: count }, (_, idx) =>
      offsetDateStr(selectedDate, idx)
    );
  }, [selectedDate, calendarMode]);

  // Group timeblocked tasks by dateStr
  const blocksByDate = useMemo(() => {
    const map = new Map<string, EnrichedTask[]>();
    for (const d of visibleDates) map.set(d, []);
    for (const t of timeblockedTasks) {
      if (!t.startAt) continue;
      const ds = epochToDateStr(t.startAt);
      const bucket = map.get(ds);
      if (bucket) bucket.push(t);
    }
    return map;
  }, [timeblockedTasks, visibleDates]);

  // Total scheduled minutes across visible dates
  const visibleSummary = useMemo(() => {
    let totalMins = 0;
    let totalBlocks = 0;
    for (const d of visibleDates) {
      const list = blocksByDate.get(d) ?? [];
      for (const t of list) {
        totalBlocks += 1;
        totalMins += t.durationMinutes ?? 30;
      }
    }
    return { totalMins, totalBlocks };
  }, [blocksByDate, visibleDates]);

  const stepDays = calendarMode === "day" ? 1 : calendarMode === "3day" ? 3 : 7;

  const headerDateLabel = useMemo(() => {
    if (visibleDates.length === 1) {
      const info = formatDisplayDate(visibleDates[0]);
      const rel = formatRelativeDayLabel(visibleDates[0], todayStr);
      return rel === "Today" || rel === "Yesterday" || rel === "Tomorrow"
        ? `${rel}, ${info.monthDay}`
        : `${info.weekday}, ${info.monthDay}`;
    }
    const first = formatDisplayDate(visibleDates[0]);
    const last = formatDisplayDate(visibleDates[visibleDates.length - 1]);
    return `${first.monthDay} – ${last.monthDay}`;
  }, [visibleDates, todayStr]);

  const handleDropOnSlot = async (
    e: React.DragEvent,
    dateStr: string,
    hour: number,
    minute: number
  ) => {
    e.preventDefault();
    setHoverSlot(null);
    const rawId =
      e.dataTransfer.getData(DRAG_MIME_TASK) ||
      e.dataTransfer.getData("text/plain") ||
      draggingTaskId;
    if (!rawId) return;
    const epochMs = dateSlotToEpoch(dateStr, hour, minute);
    onDragEndTask();
    await onScheduleTaskAt(rawId as Id<"objects">, epochMs);
  };

  const handleSlotClick = (dateStr: string, hour: number, minute: number) => {
    setSlotModal({ dateStr, hour, minute });
    setSlotNewTitle("");
    setSlotDuration(30);
  };

  const handleCreateFromModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotModal || !slotNewTitle.trim() || creatingSlotTask) return;
    setCreatingSlotTask(true);
    try {
      const startAt = dateSlotToEpoch(
        slotModal.dateStr,
        slotModal.hour,
        slotModal.minute
      );
      await onCreateTaskAtSlot({
        title: slotNewTitle.trim(),
        dateStr: slotModal.dateStr,
        startAt,
        durationMinutes: slotDuration,
      });
      setSlotModal(null);
      setSlotNewTitle("");
    } finally {
      setCreatingSlotTask(false);
    }
  };

  const handleScheduleExistingFromModal = async (taskId: Id<"objects">) => {
    if (!slotModal) return;
    const startAt = dateSlotToEpoch(
      slotModal.dateStr,
      slotModal.hour,
      slotModal.minute
    );
    setSlotModal(null);
    await onScheduleTaskAt(taskId, startAt);
  };

  const startResizePointer = (
    e: React.PointerEvent,
    task: EnrichedTask
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const startY = e.clientY;
    const initialDuration = Math.max(15, task.durationMinutes ?? 30);
    let latestDuration = initialDuration;

    setResizing({ taskId: task._id, previewDuration: initialDuration });

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaY = moveEvent.clientY - startY;
      const deltaMinutes = Math.round((deltaY / HOUR_HEIGHT) * 60 / 15) * 15;
      latestDuration = Math.max(15, Math.min(240, initialDuration + deltaMinutes));
      setResizing({ taskId: task._id, previewDuration: latestDuration });
    };

    const onPointerUp = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      setResizing(null);
      if (latestDuration !== initialDuration) {
        onResizeTask(task._id, latestDuration);
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  };

  const nowTopPx =
    nowMinutes !== null &&
    nowMinutes >= START_HOUR * 60 &&
    nowMinutes <= END_HOUR * 60
      ? ((nowMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
      : null;

  return (
    <section className="relative flex h-full min-w-0 flex-col bg-[var(--weft-surface)]">
      {/* Calendar Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--weft-border)] px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/60 p-0.5">
            <button
              type="button"
              aria-label="Previous period"
              onClick={() =>
                onChangeSelectedDate(offsetDateStr(selectedDate, -stepDays))
              }
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface)] hover:text-[var(--weft-ink)]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onChangeSelectedDate(todayStr)}
              className={cn(
                "rounded-lg px-2.5 py-1 text-[12px] font-medium transition",
                selectedDate === todayStr
                  ? "bg-[var(--weft-surface)] text-indigo-600 shadow-xs dark:text-indigo-300"
                  : "text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface)] hover:text-[var(--weft-ink)]"
              )}
            >
              Today
            </button>
            <button
              type="button"
              aria-label="Next period"
              onClick={() =>
                onChangeSelectedDate(offsetDateStr(selectedDate, stepDays))
              }
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface)] hover:text-[var(--weft-ink)]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-[14.5px] font-semibold tracking-tight text-[var(--weft-ink)]">
              {headerDateLabel}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Scheduled Hours Summary */}
          <div
            title="Total timeblocked across visible days"
            className="hidden items-center gap-1.5 rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/55 px-2.5 py-1 text-[11.5px] text-[var(--weft-ink-secondary)] sm:flex"
          >
            <Clock className="h-3.5 w-3.5 text-indigo-500" />
            <span className="font-mono font-medium tabular-nums text-[var(--weft-ink)]">
              {formatHoursSummary(visibleSummary.totalMins)}
            </span>
            <span className="text-[var(--weft-ink-muted)]">
              · {visibleSummary.totalBlocks}{" "}
              {visibleSummary.totalBlocks === 1 ? "block" : "blocks"}
            </span>
          </div>

          {/* Day / 3-Day / Week Segmented Control */}
          <div className="flex items-center rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/60 p-0.5 text-[11.5px]">
            {(
              [
                { id: "day", label: "Day" },
                { id: "3day", label: "3-Day" },
                { id: "week", label: "Week" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeCalendarMode(opt.id)}
                className={cn(
                  "rounded-lg px-2.5 py-1 font-medium transition",
                  calendarMode === opt.id
                    ? "bg-[var(--weft-surface)] text-[var(--weft-ink)] shadow-xs"
                    : "text-[var(--weft-ink-secondary)] hover:text-[var(--weft-ink)]"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Expand / Restore Calendar Pane */}
          <button
            type="button"
            onClick={onToggleExpand}
            title={
              paneMode === "calendar"
                ? "Restore split view"
                : "Expand calendar pane"
            }
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--weft-border)] text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
          >
            {paneMode === "calendar" ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Day Column Headers */}
      <div className="flex shrink-0 border-b border-[var(--weft-border)] bg-[var(--weft-bg)]/70">
        {/* Time gutter spacer */}
        <div className="w-[58px] shrink-0 border-r border-[var(--weft-border)] px-2 py-2 text-right font-mono text-[10px] uppercase tracking-wider text-[var(--weft-ink-muted)]">
          Time
        </div>

        <div
          className="grid min-w-0 flex-1"
          style={{
            gridTemplateColumns: `repeat(${visibleDates.length}, minmax(0, 1fr))`,
          }}
        >
          {visibleDates.map((dateStr) => {
            const isToday = dateStr === todayStr;
            const info = formatDisplayDate(dateStr);
            const dayTasks = blocksByDate.get(dateStr) ?? [];
            const dayMins = dayTasks.reduce(
              (acc, t) => acc + (t.durationMinutes ?? 30),
              0
            );
            const { offHoursBlocks } = layoutDayBlocks(dayTasks);

            return (
              <div
                key={dateStr}
                className={cn(
                  "flex flex-col border-r border-[var(--weft-border)] px-2.5 py-2 last:border-r-0",
                  isToday && "bg-indigo-500/[0.04]"
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSelectedDate(dateStr);
                      if (calendarMode !== "day") onChangeCalendarMode("day");
                    }}
                    className="flex items-center gap-1.5 text-left transition hover:opacity-80"
                  >
                    <span
                      className={cn(
                        "text-[11px] font-medium uppercase tracking-wide",
                        isToday
                          ? "text-indigo-600 dark:text-indigo-400"
                          : "text-[var(--weft-ink-muted)]"
                      )}
                    >
                      {info.weekday.slice(0, 3)}
                    </span>
                    <span
                      className={cn(
                        "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 font-mono text-[12px] font-semibold",
                        isToday
                          ? "bg-indigo-600 text-white"
                          : "text-[var(--weft-ink)]"
                      )}
                    >
                      {Number(dateStr.slice(8, 10))}
                    </span>
                  </button>

                  {dayMins > 0 && (
                    <span className="rounded-md bg-[var(--weft-surface-muted)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--weft-ink-secondary)]">
                      {formatHoursSummary(dayMins)}
                    </span>
                  )}
                </div>

                {/* Off-hours strip (before 07:00 or after 21:00) */}
                {offHoursBlocks.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {offHoursBlocks.map((t) => {
                      const cs = getColorStyle(t.goalColor || "indigo");
                      return (
                        <button
                          key={t._id}
                          type="button"
                          onClick={() => onOpenObject(t._id)}
                          className={cn(
                            "inline-flex max-w-full items-center gap-1 rounded border px-1.5 py-0.5 text-[10.5px] font-medium",
                            cs.badge
                          )}
                        >
                          <span className="truncate">{t.title}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Drag hint banner when actively dragging a task */}
      {draggingTask && (
        <div className="flex items-center justify-between border-b border-indigo-200 bg-indigo-50/90 px-4 py-1.5 text-[12px] text-indigo-800 dark:border-indigo-500/30 dark:bg-indigo-950/50 dark:text-indigo-200 weft-fade-in">
          <span className="flex items-center gap-1.5 truncate">
            <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
            <span className="truncate">
              Drop onto any 30-min slot to timeblock{" "}
              <strong className="font-semibold">{draggingTask.title}</strong>
            </span>
          </span>
          <span className="shrink-0 font-mono text-[11px] opacity-80">
            {formatDuration(draggingTask.durationMinutes ?? 30)}
          </span>
        </div>
      )}

      {/* Scrollable Hourly Grid (07:00 – 21:00) */}
      <div
        ref={scrollContainerRef}
        data-testid="calendar-grid"
        className="relative flex-1 overflow-y-auto overflow-x-hidden"
      >
        <div
          className="relative flex"
          style={{ height: TOTAL_HOURS * HOUR_HEIGHT }}
        >
          {/* Left Hour Labels Gutter */}
          <div className="relative w-[58px] shrink-0 select-none border-r border-[var(--weft-border)] bg-[var(--weft-bg)]/35">
            {Array.from({ length: TOTAL_HOURS }, (_, idx) => {
              const hour = START_HOUR + idx;
              return (
                <div
                  key={hour}
                  style={{ height: HOUR_HEIGHT }}
                  className="relative pr-2 text-right"
                >
                  <span
                    className={cn(
                      "block font-mono text-[10.5px] leading-none text-[var(--weft-ink-muted)]",
                      idx === 0 ? "pt-1" : "-translate-y-1.5"
                    )}
                  >
                    {formatHourLabel(hour)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Day Columns */}
          <div
            className="grid min-w-0 flex-1"
            style={{
              gridTemplateColumns: `repeat(${visibleDates.length}, minmax(0, 1fr))`,
            }}
          >
            {visibleDates.map((dateStr) => {
              const isToday = dateStr === todayStr;
              const dayTasks = blocksByDate.get(dateStr) ?? [];
              const { gridBlocks } = layoutDayBlocks(dayTasks);
              const isHoveringThisDay = hoverSlot?.dateStr === dateStr;
              const ghostDuration = draggingTask?.durationMinutes ?? 30;
              const ghostTopPx = isHoveringThisDay
                ? ((hoverSlot.hour - START_HOUR) * 60 + hoverSlot.minute) /
                  60 *
                  HOUR_HEIGHT
                : 0;
              const ghostHeightPx = Math.max(
                SLOT_HEIGHT - 2,
                (ghostDuration / 60) * HOUR_HEIGHT - 2
              );

              return (
                <div
                  key={dateStr}
                  className={cn(
                    "relative border-r border-[var(--weft-border)] last:border-r-0",
                    isToday && "bg-indigo-500/[0.018]"
                  )}
                  style={{ height: TOTAL_HOURS * HOUR_HEIGHT }}
                >
                  {/* 28 half-hour drop zones */}
                  {Array.from({ length: TOTAL_SLOTS }, (_, slotIdx) => {
                    const hour = START_HOUR + Math.floor(slotIdx / SLOTS_PER_HOUR);
                    const minute = (slotIdx % SLOTS_PER_HOUR) * SLOT_MINUTES;
                    const isHalfHour = minute === 30;
                    const isHovered =
                      hoverSlot?.dateStr === dateStr &&
                      hoverSlot.hour === hour &&
                      hoverSlot.minute === minute;
                    const slotTimeCode = `${String(hour).padStart(2, "0")}:${String(
                      minute
                    ).padStart(2, "0")}`;

                    return (
                      <div
                        key={slotIdx}
                        data-testid="calendar-slot"
                        data-slot-date={dateStr}
                        data-slot-time={slotTimeCode}
                        style={{ height: SLOT_HEIGHT }}
                        onClick={() => handleSlotClick(dateStr, hour, minute)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = "move";
                          if (
                            !hoverSlot ||
                            hoverSlot.dateStr !== dateStr ||
                            hoverSlot.hour !== hour ||
                            hoverSlot.minute !== minute
                          ) {
                            setHoverSlot({ dateStr, hour, minute });
                          }
                        }}
                        onDragLeave={(e) => {
                          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                            setHoverSlot((prev) =>
                              prev &&
                              prev.dateStr === dateStr &&
                              prev.hour === hour &&
                              prev.minute === minute
                                ? null
                                : prev
                            );
                          }
                        }}
                        onDrop={(e) => handleDropOnSlot(e, dateStr, hour, minute)}
                        className={cn(
                          "group/slot relative cursor-pointer transition-colors",
                          isHalfHour
                            ? "border-t border-dashed border-[var(--weft-border)]/65"
                            : "border-t border-[var(--weft-border)]",
                          slotIdx === 0 && "border-t-0",
                          isHovered
                            ? "bg-indigo-500/12"
                            : "hover:bg-[var(--weft-surface-hover)]/45"
                        )}
                      >
                        {/* Subtle hover label on empty slot */}
                        {!draggingTaskId && (
                          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded bg-[var(--weft-surface)]/90 px-1.5 py-0.5 font-mono text-[10px] text-[var(--weft-ink-muted)] opacity-0 shadow-2xs transition-opacity group-hover/slot:opacity-100">
                            + {formatSlotTime(hour, minute)}
                          </span>
                        )}
                      </div>
                    );
                  })}

                  {/* Drag-Over Ghost Preview */}
                  {isHoveringThisDay && hoverSlot && (
                    <div
                      style={{
                        top: ghostTopPx + 1,
                        height: ghostHeightPx,
                      }}
                      className="pointer-events-none absolute inset-x-1.5 z-20 flex flex-col justify-center rounded-xl border-2 border-dashed border-indigo-500/80 bg-indigo-500/15 px-2.5 backdrop-blur-[1px]"
                    >
                      <div className="truncate text-[11.5px] font-semibold text-indigo-700 dark:text-indigo-200">
                        {draggingTask ? draggingTask.title : "Drop to schedule"}
                      </div>
                      <div className="font-mono text-[10px] text-indigo-600/90 dark:text-indigo-300/90">
                        {formatSlotTime(hoverSlot.hour, hoverSlot.minute)} ·{" "}
                        {formatDuration(ghostDuration)}
                      </div>
                    </div>
                  )}

                  {/* Live Current Time Indicator Line */}
                  {isToday && nowTopPx !== null && (
                    <div
                      style={{ top: nowTopPx }}
                      className="pointer-events-none absolute inset-x-0 z-30 flex items-center"
                    >
                      <span className="-ml-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-rose-500 shadow-[0_0_0_3px_rgba(244,63,94,0.2)]" />
                      <div className="h-[1.5px] flex-1 bg-rose-500/90" />
                    </div>
                  )}

                  {/* Timeblock Cards */}
                  {gridBlocks.map(
                    ({ task, startMins, durationMins, colIndex, colCount }) => {
                      const isResizingThis = resizing?.taskId === task._id;
                      const effectiveDuration =
                        resizing && resizing.taskId === task._id
                          ? resizing.previewDuration
                          : durationMins;
                      const isDone = task.status === "done";
                      const isBeingDragged = draggingTaskId === task._id;

                      const clampedStart = Math.max(START_HOUR * 60, startMins);
                      const topPx =
                        ((clampedStart - START_HOUR * 60) / 60) * HOUR_HEIGHT +
                        1;
                      const maxHeight =
                        TOTAL_HOURS * HOUR_HEIGHT - topPx - 2;
                      const heightPx = Math.min(
                        maxHeight,
                        Math.max(28, (effectiveDuration / 60) * HOUR_HEIGHT - 2)
                      );

                      const widthPct = 100 / colCount;
                      const leftPct = colIndex * widthPct;
                      const colorStyle = getColorStyle(
                        task.goalId ? task.goalColor : "indigo"
                      );
                      const isCompactBlock = heightPx < 46;

                      return (
                        <div
                          key={task._id}
                          data-testid="calendar-block"
                          data-task-id={task._id}
                          draggable={!isResizingThis}
                          onDragStart={(e) => {
                            e.stopPropagation();
                            e.dataTransfer.setData(DRAG_MIME_TASK, task._id);
                            e.dataTransfer.setData("text/plain", task._id);
                            e.dataTransfer.effectAllowed = "move";
                            onDragStartTask(task._id);
                          }}
                          onDragEnd={onDragEndTask}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenObject(task._id);
                          }}
                          style={{
                            top: topPx,
                            height: heightPx,
                            left: `calc(${leftPct}% + 4px)`,
                            width: `calc(${widthPct}% - 8px)`,
                          }}
                          className={cn(
                            "group/block absolute z-10 flex cursor-grab flex-col overflow-hidden rounded-xl border shadow-xs transition-[box-shadow,opacity,border-color] active:cursor-grabbing",
                            colorStyle.cardBg,
                            colorStyle.border,
                            isDone && "opacity-60",
                            isBeingDragged && "opacity-40 ring-2 ring-indigo-500/40",
                            draggingTaskId !== null &&
                              !isBeingDragged &&
                              "pointer-events-none",
                            isResizingThis &&
                              "z-30 shadow-md ring-2 ring-indigo-500/50",
                            "hover:z-20 hover:shadow-md"
                          )}
                        >
                          {/* Colored left accent bar */}
                          <div
                            className={cn(
                              "absolute inset-y-0 left-0 w-1",
                              colorStyle.bar
                            )}
                          />

                          {/* Card Inner Content */}
                          <div
                            className={cn(
                              "flex min-h-0 flex-1 flex-col pl-2.5 pr-1.5",
                              isCompactBlock ? "justify-center py-0" : "py-1.5"
                            )}
                          >
                            <div
                              className={cn(
                                "flex gap-1.5",
                                isCompactBlock ? "items-center" : "items-start"
                              )}
                            >
                              {/* Checkbox */}
                              <button
                                type="button"
                                aria-label={
                                  isDone
                                    ? "Mark task incomplete"
                                    : "Complete task"
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleComplete(task._id);
                                }}
                                className={cn(
                                  "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[4px] border transition",
                                  !isCompactBlock && "mt-0.5",
                                  isDone
                                    ? "border-emerald-500 bg-emerald-500 text-white"
                                    : "border-[var(--weft-border-strong)] bg-[var(--weft-surface)] hover:border-indigo-500"
                                )}
                              >
                                {isDone && (
                                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                                )}
                              </button>

                              {/* Title */}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className={cn(
                                      "truncate text-[12px] font-semibold leading-tight text-[var(--weft-ink)]",
                                      isDone &&
                                        "text-[var(--weft-ink-muted)] line-through"
                                    )}
                                  >
                                    {task.title}
                                  </span>
                                  {isCompactBlock && (
                                    <span className="shrink-0 font-mono text-[10px] text-[var(--weft-ink-muted)]">
                                      {formatDuration(effectiveDuration)}
                                    </span>
                                  )}
                                </div>

                                {!isCompactBlock && task.startAt && (
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-[var(--weft-ink-secondary)]">
                                    <span className="font-mono tabular-nums">
                                      {formatTimeRange(
                                        task.startAt,
                                        effectiveDuration
                                      )}
                                    </span>
                                    <ScoreBadge
                                      score={task.taskScore}
                                      breakdown={task.scoreBreakdown}
                                      compact
                                    />
                                  </div>
                                )}

                                {heightPx >= 76 && task.goalTitle && (
                                  <div className="mt-1 flex items-center gap-1 text-[10.5px] text-[var(--weft-ink-secondary)]">
                                    <span
                                      className={cn(
                                        "h-1.5 w-1.5 shrink-0 rounded-full",
                                        colorStyle.dot
                                      )}
                                    />
                                    <span className="truncate">
                                      {task.goalTitle}
                                    </span>
                                  </div>
                                )}
                              </div>

                              {/* Hover Controls: -15m / +15m / Unschedule */}
                              <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)]/95 p-0.5 opacity-0 shadow-xs transition-opacity group-hover/block:opacity-100">
                                <button
                                  type="button"
                                  title="Shorten by 15m"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const next = Math.max(
                                      15,
                                      effectiveDuration - 15
                                    );
                                    if (next !== effectiveDuration) {
                                      onResizeTask(task._id, next);
                                    }
                                  }}
                                  className="flex h-5 w-5 items-center justify-center rounded text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  title="Extend by 15m"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const next = Math.min(
                                      240,
                                      effectiveDuration + 15
                                    );
                                    if (next !== effectiveDuration) {
                                      onResizeTask(task._id, next);
                                    }
                                  }}
                                  className="flex h-5 w-5 items-center justify-center rounded text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  title="Unschedule from calendar"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onUnscheduleTask(task._id);
                                  }}
                                  className="flex h-5 w-5 items-center justify-center rounded text-[var(--weft-ink-muted)] transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Bottom Resize Handle */}
                          <div
                            draggable={false}
                            onPointerDown={(e) => startResizePointer(e, task)}
                            onClick={(e) => e.stopPropagation()}
                            title="Drag to resize duration"
                            className="flex h-2 w-full shrink-0 cursor-ns-resize items-center justify-center opacity-0 transition-opacity hover:bg-black/5 group-hover/block:opacity-100 dark:hover:bg-white/5"
                          >
                            <span className="h-0.5 w-7 rounded-full bg-[var(--weft-ink-muted)]/50" />
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Click-Slot Quick Create / Quick Schedule Popover */}
      {slotModal && (
        <div
          onClick={() => setSlotModal(null)}
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/15 p-4 backdrop-blur-[1px] dark:bg-black/35 weft-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[380px] rounded-2xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--weft-ink)]">
                  <CalendarIcon className="h-3.5 w-3.5 text-indigo-500" />
                  <span>
                    {formatRelativeDayLabel(slotModal.dateStr, todayStr)} ·{" "}
                    {formatSlotTime(slotModal.hour, slotModal.minute)}
                  </span>
                </div>
                <p className="mt-0.5 text-[11.5px] text-[var(--weft-ink-muted)]">
                  Create a new timeblock or slot a top-ranked task
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSlotModal(null)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateFromModal} className="space-y-2.5">
              <input
                type="text"
                autoFocus
                value={slotNewTitle}
                onChange={(e) => setSlotNewTitle(e.target.value)}
                placeholder="New timeblock title…"
                className="w-full rounded-xl border border-[var(--weft-border-strong)] bg-[var(--weft-bg)] px-3 py-2 text-[13px] text-[var(--weft-ink)] placeholder:text-[var(--weft-ink-muted)] focus:border-indigo-500 focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {QUICK_DURATIONS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setSlotDuration(mins)}
                      className={cn(
                        "rounded-lg border px-2 py-1 font-mono text-[11px] transition",
                        slotDuration === mins
                          ? "border-indigo-500 bg-indigo-600 text-white"
                          : "border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/60 text-[var(--weft-ink-secondary)] hover:text-[var(--weft-ink)]"
                      )}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={!slotNewTitle.trim() || creatingSlotTask}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-[12px] font-medium text-white transition hover:bg-indigo-500 disabled:opacity-40"
                >
                  {creatingSlotTask ? "Saving…" : "Block time"}
                </button>
              </div>
            </form>

            {unscheduledTasks.length > 0 && (
              <div className="mt-4 border-t border-[var(--weft-border)] pt-3">
                <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--weft-ink-muted)]">
                  <Sparkles className="h-3 w-3 text-amber-500" />
                  <span>Or schedule top ranked task</span>
                </div>
                <div className="max-h-[180px] space-y-1 overflow-y-auto pr-0.5">
                  {unscheduledTasks.slice(0, 6).map((t) => (
                    <button
                      key={t._id}
                      type="button"
                      onClick={() => handleScheduleExistingFromModal(t._id)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/40 px-2.5 py-2 text-left transition hover:border-indigo-400/60 hover:bg-indigo-500/8"
                    >
                      <span className="truncate text-[12.5px] font-medium text-[var(--weft-ink)]">
                        {t.title}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        {t.durationMinutes && (
                          <span className="font-mono text-[10.5px] text-[var(--weft-ink-muted)]">
                            {formatDuration(t.durationMinutes)}
                          </span>
                        )}
                        <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-amber-700 dark:text-amber-300">
                          {t.taskScore.toFixed(1)}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
