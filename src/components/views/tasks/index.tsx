"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import {
  CalendarClock,
  CheckCircle2,
  Columns2,
  EyeOff,
  FileText,
  Flame,
  ListTodo,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  Star,
  Target,
} from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import { useWorkspace } from "@/components/workspace/WorkspaceContext";
import { cn } from "@/lib/utils";
import { CalendarPane } from "./CalendarPane";
import { TaskQuickAdd } from "./TaskQuickAdd";
import { TaskRow } from "./TaskRow";
import {
  CalendarMode,
  EnrichedTask,
  PaneMode,
  findNextOpenSlot,
} from "./types";

type QuickFilter = "all" | "urgent" | "important";

export function TasksCalendarView() {
  const { todayStr, openObject } = useWorkspace();

  // Layout & Calendar state
  const [paneMode, setPaneMode] = useState<PaneMode>("split");
  const [calendarMode, setCalendarMode] = useState<CalendarMode>("day");
  const [selectedDateOverride, setSelectedDateOverride] = useState<
    string | null
  >(null);
  const selectedDate = selectedDateOverride ?? todayStr;

  // Client-only live clock for snooze comparison (prevents hydration mismatch)
  const [nowMs, setNowMs] = useState<number>(0);
  useEffect(() => {
    const syncNow = () => setNowMs(Date.now());
    const initTimer = window.setTimeout(syncNow, 0);
    const intervalId = window.setInterval(syncNow, 60_000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(intervalId);
    };
  }, []);

  // Filter state
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");
  const [showHidden, setShowHidden] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);
  const [goalFilter, setGoalFilter] = useState<Id<"objects"> | "">("");
  const [parentNoteFilter, setParentNoteFilter] = useState<Id<"objects"> | "">(
    ""
  );

  // Drag-and-drop shared state
  const [draggingTaskId, setDraggingTaskId] = useState<Id<"objects"> | null>(
    null
  );

  // Convex queries
  const rankedData = useQuery(api.objects.getRankedTasks, {
    todayStr,
    showHidden,
    showCompleted,
    onlyUrgent: quickFilter === "urgent" ? true : undefined,
    onlyImportant: quickFilter === "important" ? true : undefined,
    goalId: goalFilter || undefined,
    parentNoteId: parentNoteFilter || undefined,
  });

  const allObjects = useQuery(api.objects.listAll, { todayStr });

  // Convex mutations
  const createObject = useMutation(api.objects.create);
  const updateObject = useMutation(api.objects.update);
  const toggleComplete = useMutation(api.objects.toggleComplete);

  // Derived lists for dropdowns (Goals & Notes)
  const goals = useMemo(
    () =>
      (allObjects ?? []).filter(
        (o) => o.kind === "goal" || o.typeSlug === "goal"
      ),
    [allObjects]
  );

  const notes = useMemo(
    () =>
      (allObjects ?? []).filter(
        (o) =>
          o.kind === "note" ||
          o.kind === "card" ||
          o.typeSlug === "note" ||
          o.typeSlug === "project"
      ),
    [allObjects]
  );

  const activeTasks = useMemo(
    () => rankedData?.tasks ?? [],
    [rankedData?.tasks]
  );
  const completedTasks = useMemo(
    () => rankedData?.completed ?? [],
    [rankedData?.completed]
  );
  const completedCount = rankedData?.completedCount ?? 0;
  const hiddenCount = rankedData?.hiddenCount ?? 0;
  const timeblockedTasks = useMemo(
    () => rankedData?.timeblocked ?? [],
    [rankedData?.timeblocked]
  );

  // Unscheduled active tasks (used by Calendar click-slot modal)
  const unscheduledTasks = useMemo(
    () => activeTasks.filter((t) => !t.startAt),
    [activeTasks]
  );

  // Resolve currently dragged task object (for rich ghost preview on calendar)
  const draggingTask = useMemo<EnrichedTask | null>(() => {
    if (!draggingTaskId) return null;
    return (
      activeTasks.find((t) => t._id === draggingTaskId) ??
      timeblockedTasks.find((t) => t._id === draggingTaskId) ??
      null
    );
  }, [draggingTaskId, activeTasks, timeblockedTasks]);

  const hasAnyFilter =
    quickFilter !== "all" ||
    Boolean(goalFilter) ||
    Boolean(parentNoteFilter) ||
    showHidden ||
    showCompleted;

  const resetFilters = () => {
    setQuickFilter("all");
    setGoalFilter("");
    setParentNoteFilter("");
    setShowHidden(false);
    setShowCompleted(false);
  };

  // Handlers
  const handleCreateTask = useCallback(
    async (payload: {
      title: string;
      urgent: boolean;
      important: boolean;
      durationMinutes: number;
      parentNoteId?: Id<"objects">;
      goalId?: Id<"objects">;
    }) => {
      await createObject({
        title: payload.title,
        kind: "todo",
        typeSlug: "task",
        scheduledDate: todayStr,
        carryOver: true,
        urgent: payload.urgent,
        important: payload.important,
        durationMinutes: payload.durationMinutes,
        parentNoteId: payload.parentNoteId,
        goalId: payload.goalId,
      });
    },
    [createObject, todayStr]
  );

  const handleToggleComplete = useCallback(
    async (id: Id<"objects">) => {
      await toggleComplete({ id });
    },
    [toggleComplete]
  );

  const handleToggleUrgent = useCallback(
    async (task: EnrichedTask) => {
      await updateObject({ id: task._id, urgent: !task.urgent });
    },
    [updateObject]
  );

  const handleToggleImportant = useCallback(
    async (task: EnrichedTask) => {
      await updateObject({ id: task._id, important: !task.important });
    },
    [updateObject]
  );

  const handleSnooze = useCallback(
    async (id: Id<"objects">, days: number | null) => {
      if (days === null) {
        await updateObject({ id, hideUntil: null });
      } else {
        const target = new Date();
        target.setDate(target.getDate() + days);
        target.setHours(9, 0, 0, 0);
        await updateObject({ id, hideUntil: target.getTime() });
      }
    },
    [updateObject]
  );

  const handleScheduleTaskAt = useCallback(
    async (id: Id<"objects">, startAt: number) => {
      const existing =
        activeTasks.find((t) => t._id === id) ??
        timeblockedTasks.find((t) => t._id === id);
      await updateObject({
        id,
        startAt,
        ...(existing && !existing.durationMinutes
          ? { durationMinutes: 30 }
          : {}),
      });
    },
    [updateObject, activeTasks, timeblockedTasks]
  );

  const handleQuickSchedule = useCallback(
    async (task: EnrichedTask) => {
      const dur = task.durationMinutes ?? 30;
      const slotEpoch = findNextOpenSlot(
        selectedDate,
        todayStr,
        dur,
        timeblockedTasks
      );
      await updateObject({
        id: task._id,
        startAt: slotEpoch,
        durationMinutes: dur,
      });
    },
    [selectedDate, todayStr, timeblockedTasks, updateObject]
  );

  const handleUnscheduleTask = useCallback(
    async (id: Id<"objects">) => {
      await updateObject({ id, startAt: null });
    },
    [updateObject]
  );

  const handleResizeTask = useCallback(
    async (id: Id<"objects">, durationMinutes: number) => {
      await updateObject({ id, durationMinutes });
    },
    [updateObject]
  );

  const handleCreateTaskAtSlot = useCallback(
    async (payload: {
      title: string;
      dateStr: string;
      startAt: number;
      durationMinutes: number;
    }) => {
      await createObject({
        title: payload.title,
        kind: "todo",
        typeSlug: "task",
        scheduledDate: payload.dateStr,
        carryOver: true,
        startAt: payload.startAt,
        durationMinutes: payload.durationMinutes,
        goalId: goalFilter || undefined,
        parentNoteId: parentNoteFilter || undefined,
      });
    },
    [createObject, goalFilter, parentNoteFilter]
  );

  const topScore = activeTasks[0]?.taskScore;

  return (
    <div
      data-testid="tasks-view"
      className="flex h-full min-h-0 flex-col bg-[var(--weft-bg)]"
    >
      {/* Top Lens Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--weft-border)] bg-[var(--weft-surface)] px-5 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300">
            <CalendarClock className="h-[18px] w-[18px]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-[16px] font-semibold tracking-tight text-[var(--weft-ink)]">
                Tasks & Calendar
              </h1>
              <span className="hidden items-center gap-1 rounded-full border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/75 px-2 py-0.5 font-mono text-[10.5px] font-medium text-[var(--weft-ink-secondary)] sm:inline-flex">
                <Sparkles className="h-3 w-3 text-amber-500" />
                {activeTasks.length} ranked
                {topScore !== undefined && ` · top ${topScore.toFixed(1)}`}
              </span>
            </div>
            <p className="truncate text-[12px] text-[var(--weft-ink-muted)]">
              Transparent Task Score priority · drag any task onto the calendar
              to timeblock
            </p>
          </div>
        </div>

        {/* Layout Mode Switcher (Split / Focus Tasks / Focus Calendar) */}
        <div className="flex items-center gap-1 rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/60 p-0.5 text-[12px]">
          <button
            type="button"
            onClick={() => setPaneMode("tasks")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium transition",
              paneMode === "tasks"
                ? "bg-[var(--weft-surface)] text-[var(--weft-ink)] shadow-xs"
                : "text-[var(--weft-ink-secondary)] hover:text-[var(--weft-ink)]"
            )}
          >
            <ListTodo className="h-3.5 w-3.5" />
            <span>Tasks</span>
          </button>
          <button
            type="button"
            onClick={() => setPaneMode("split")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium transition",
              paneMode === "split"
                ? "bg-[var(--weft-surface)] text-[var(--weft-ink)] shadow-xs"
                : "text-[var(--weft-ink-secondary)] hover:text-[var(--weft-ink)]"
            )}
          >
            <Columns2 className="h-3.5 w-3.5" />
            <span>Split</span>
          </button>
          <button
            type="button"
            onClick={() => setPaneMode("calendar")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium transition",
              paneMode === "calendar"
                ? "bg-[var(--weft-surface)] text-[var(--weft-ink)] shadow-xs"
                : "text-[var(--weft-ink-secondary)] hover:text-[var(--weft-ink)]"
            )}
          >
            <CalendarClock className="h-3.5 w-3.5" />
            <span>Calendar</span>
          </button>
        </div>
      </header>

      {/* Split-Pane Workspace Body */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* LEFT PANE: Amplenote Ranked Task Score List (~48%) */}
        {paneMode !== "calendar" && (
          <section
            className={cn(
              "flex min-h-0 flex-col border-b border-[var(--weft-border)] bg-[var(--weft-bg)] lg:border-b-0 lg:border-r",
              paneMode === "tasks"
                ? "w-full flex-1"
                : "h-[52%] w-full lg:h-full lg:w-[48%] lg:shrink-0"
            )}
          >
            {/* Quick-Add + Filter Bar */}
            <div className="shrink-0 space-y-2.5 border-b border-[var(--weft-border)] px-4 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--weft-ink-muted)]">
                    Ranked by Task Score
                  </span>
                  <span className="rounded-full bg-[var(--weft-surface-muted)] px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-[var(--weft-ink-secondary)]">
                    {activeTasks.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPaneMode(paneMode === "tasks" ? "split" : "tasks")
                  }
                  title={
                    paneMode === "tasks"
                      ? "Restore split view"
                      : "Expand tasks pane"
                  }
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                >
                  {paneMode === "tasks" ? (
                    <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              <TaskQuickAdd
                notes={notes}
                goals={goals}
                defaultParentNoteId={parentNoteFilter || undefined}
                defaultGoalId={goalFilter || undefined}
                onCreateTask={handleCreateTask}
              />

              {/* Crisp Filter Bar */}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {/* Primary filter pills */}
                <div className="flex items-center rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] p-0.5 text-[11.5px]">
                  <button
                    type="button"
                    onClick={() => setQuickFilter("all")}
                    className={cn(
                      "rounded-md px-2 py-1 font-medium transition",
                      quickFilter === "all"
                        ? "bg-indigo-600 text-white"
                        : "text-[var(--weft-ink-secondary)] hover:text-[var(--weft-ink)]"
                    )}
                  >
                    All Active
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setQuickFilter(quickFilter === "urgent" ? "all" : "urgent")
                    }
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition",
                      quickFilter === "urgent"
                        ? "bg-rose-500 text-white"
                        : "text-[var(--weft-ink-secondary)] hover:text-[var(--weft-ink)]"
                    )}
                  >
                    <Flame className="h-3 w-3" />
                    <span>Urgent</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setQuickFilter(
                        quickFilter === "important" ? "all" : "important"
                      )
                    }
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition",
                      quickFilter === "important"
                        ? "bg-amber-500 text-white"
                        : "text-[var(--weft-ink-secondary)] hover:text-[var(--weft-ink)]"
                    )}
                  >
                    <Star className="h-3 w-3" />
                    <span>Important</span>
                  </button>
                </div>

                {/* Hide-Until Snoozed Toggle */}
                <button
                  type="button"
                  data-testid="tasks-toggle-hidden"
                  onClick={() => setShowHidden((h) => !h)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition",
                    showHidden
                      ? "border-violet-400/60 bg-violet-500/12 text-violet-700 dark:border-violet-400/40 dark:text-violet-300"
                      : "border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] hover:border-[var(--weft-border-strong)] hover:text-[var(--weft-ink)]"
                  )}
                >
                  <EyeOff className="h-3 w-3" />
                  <span>Snoozed</span>
                  <span className="rounded-full bg-[var(--weft-surface-muted)] px-1.5 py-0.5 font-mono text-[10px] leading-none">
                    {hiddenCount}
                  </span>
                </button>

                {/* Show Completed Toggle */}
                <button
                  type="button"
                  onClick={() => setShowCompleted((c) => !c)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition",
                    showCompleted
                      ? "border-emerald-400/60 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/40 dark:text-emerald-300"
                      : "border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] hover:border-[var(--weft-border-strong)] hover:text-[var(--weft-ink)]"
                  )}
                >
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Completed</span>
                  <span className="rounded-full bg-[var(--weft-surface-muted)] px-1.5 py-0.5 font-mono text-[10px] leading-none">
                    {completedCount}
                  </span>
                </button>

                {/* Filter by Goal dropdown */}
                <div className="relative flex items-center">
                  <Target className="pointer-events-none absolute left-2 h-3 w-3 text-[var(--weft-ink-muted)]" />
                  <select
                    aria-label="Filter by Goal"
                    value={goalFilter}
                    onChange={(e) =>
                      setGoalFilter(e.target.value as Id<"objects"> | "")
                    }
                    className={cn(
                      "max-w-[148px] truncate rounded-lg border py-1 pl-6 pr-2 text-[11.5px] transition focus:border-indigo-500 focus:outline-none",
                      goalFilter
                        ? "border-indigo-400/60 bg-indigo-500/10 font-medium text-indigo-700 dark:text-indigo-300"
                        : "border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] hover:border-[var(--weft-border-strong)]"
                    )}
                  >
                    <option value="">All Goals</option>
                    {goals.map((g) => (
                      <option key={g._id} value={g._id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Filter by Source Note dropdown */}
                <div className="relative flex items-center">
                  <FileText className="pointer-events-none absolute left-2 h-3 w-3 text-[var(--weft-ink-muted)]" />
                  <select
                    aria-label="Filter by Source Note"
                    value={parentNoteFilter}
                    onChange={(e) =>
                      setParentNoteFilter(e.target.value as Id<"objects"> | "")
                    }
                    className={cn(
                      "max-w-[156px] truncate rounded-lg border py-1 pl-6 pr-2 text-[11.5px] transition focus:border-indigo-500 focus:outline-none",
                      parentNoteFilter
                        ? "border-amber-400/60 bg-amber-500/10 font-medium text-amber-800 dark:text-amber-300"
                        : "border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] hover:border-[var(--weft-border-strong)]"
                    )}
                  >
                    <option value="">All Notes</option>
                    {notes.map((n) => (
                      <option key={n._id} value={n._id}>
                        {n.title}
                      </option>
                    ))}
                  </select>
                </div>

                {hasAnyFilter && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    title="Reset all filters"
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-medium text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            {/* Ranked Task List */}
            <div
              data-testid="tasks-ranked-list"
              className="flex-1 space-y-2 overflow-y-auto px-4 py-3.5"
            >
              {rankedData === undefined ? (
                <div className="space-y-2.5">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="h-[68px] animate-pulse rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface)]/70"
                    />
                  ))}
                </div>
              ) : activeTasks.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--weft-border-strong)] bg-[var(--weft-surface)]/60 px-6 py-10 text-center">
                  <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-500">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <p className="text-[13.5px] font-medium text-[var(--weft-ink)]">
                    No tasks match your current filters
                  </p>
                  <p className="mt-1 max-w-[260px] text-[12px] text-[var(--weft-ink-muted)]">
                    Add a new task above or clear filters to see your full
                    Task-Score ranked backlog.
                  </p>
                  {hasAnyFilter && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="mt-3 rounded-lg border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] px-3 py-1.5 text-[12px] font-medium text-[var(--weft-ink)] transition hover:bg-[var(--weft-surface-hover)]"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {activeTasks.map((task) => (
                    <TaskRow
                      key={task._id}
                      task={task}
                      todayStr={todayStr}
                      nowMs={nowMs}
                      isDragging={draggingTaskId === task._id}
                      onOpenObject={openObject}
                      onToggleComplete={handleToggleComplete}
                      onToggleUrgent={handleToggleUrgent}
                      onToggleImportant={handleToggleImportant}
                      onSnooze={handleSnooze}
                      onQuickSchedule={handleQuickSchedule}
                      onJumpToDate={(dateStr) => {
                        setSelectedDateOverride(dateStr);
                        if (paneMode === "tasks") setPaneMode("split");
                      }}
                      onDragStartTask={(id) => setDraggingTaskId(id)}
                      onDragEndTask={() => setDraggingTaskId(null)}
                    />
                  ))}
                </>
              )}

              {/* Optional Completed Section */}
              {showCompleted && completedTasks.length > 0 && (
                <div className="pt-4">
                  <div className="mb-2 flex items-center gap-2 px-1">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--weft-ink-muted)]">
                      Completed ({completedTasks.length})
                    </span>
                    <div className="h-px flex-1 bg-[var(--weft-border)]" />
                  </div>
                  <div className="space-y-1.5">
                    {completedTasks.map((task) => (
                      <TaskRow
                        key={task._id}
                        task={task}
                        todayStr={todayStr}
                        nowMs={nowMs}
                        isDragging={false}
                        onOpenObject={openObject}
                        onToggleComplete={handleToggleComplete}
                        onToggleUrgent={handleToggleUrgent}
                        onToggleImportant={handleToggleImportant}
                        onSnooze={handleSnooze}
                        onQuickSchedule={handleQuickSchedule}
                        onJumpToDate={(dateStr) => {
                          setSelectedDateOverride(dateStr);
                          if (paneMode === "tasks") setPaneMode("split");
                        }}
                        onDragStartTask={() => {}}
                        onDragEndTask={() => {}}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* RIGHT PANE: Interactive Calendar & Timeblocking Grid (~52%) */}
        {paneMode !== "tasks" && (
          <div
            className={cn(
              "min-h-0 min-w-0 flex-1",
              paneMode === "split" && "h-[48%] lg:h-full"
            )}
          >
            <CalendarPane
              todayStr={todayStr}
              selectedDate={selectedDate}
              onChangeSelectedDate={setSelectedDateOverride}
              calendarMode={calendarMode}
              onChangeCalendarMode={setCalendarMode}
              paneMode={paneMode}
              onToggleExpand={() =>
                setPaneMode(paneMode === "calendar" ? "split" : "calendar")
              }
              timeblockedTasks={timeblockedTasks}
              unscheduledTasks={unscheduledTasks}
              draggingTaskId={draggingTaskId}
              draggingTask={draggingTask}
              onDragStartTask={(id) => setDraggingTaskId(id)}
              onDragEndTask={() => setDraggingTaskId(null)}
              onOpenObject={openObject}
              onToggleComplete={handleToggleComplete}
              onScheduleTaskAt={handleScheduleTaskAt}
              onUnscheduleTask={handleUnscheduleTask}
              onResizeTask={handleResizeTask}
              onCreateTaskAtSlot={handleCreateTaskAtSlot}
            />
          </div>
        )}
      </div>
    </div>
  );
}
