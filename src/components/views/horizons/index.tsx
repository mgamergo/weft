"use client";

import React, { useCallback, useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import {
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Sparkles,
  X,
} from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import { useWorkspace } from "@/components/workspace/WorkspaceContext";
import {
  cn,
  formatDisplayDate,
  getColorStyle,
  getIsoWeekStr,
  getMonthStr,
  getYearStr,
  SemanticColor,
} from "@/lib/utils";
import {
  computeGoalLineage,
  getMonthDisplayName,
  HORIZON_COLUMNS,
  HORIZON_LABELS,
  HorizonId,
  HorizonItem,
} from "./types";
import { HorizonColumn } from "./HorizonColumn";
import { WeeklyReviewPanel } from "./WeeklyReviewPanel";

const GOAL_HORIZON_SORT: Record<string, number> = {
  life: 0,
  year: 1,
  month: 2,
  week: 3,
  day: 4,
};

export function HorizonsView() {
  const { todayStr, openObject } = useWorkspace();

  const weekPeriod = useMemo(() => getIsoWeekStr(todayStr), [todayStr]);
  const monthPeriod = useMemo(() => getMonthStr(todayStr), [todayStr]);
  const yearPeriod = useMemo(() => getYearStr(todayStr), [todayStr]);

  const data = useQuery(api.objects.getHorizonsData, {
    todayStr,
    weekPeriod,
    monthPeriod,
    yearPeriod,
  });

  const createObject = useMutation(api.objects.create);
  const updateObject = useMutation(api.objects.update);
  const toggleComplete = useMutation(api.objects.toggleComplete);
  const moveToHorizon = useMutation(api.objects.moveToHorizon);

  // Interactive Goal Lineage Focus (pinned click vs transient hover)
  const [focusedGoalId, setFocusedGoalId] = useState<string | null>(null);
  const [hoveredGoalId, setHoveredGoalId] = useState<string | null>(null);

  // Weekly Review slide-down panel
  const [weeklyReviewOpen, setWeeklyReviewOpen] = useState(false);

  // Optional toggle to hide completed items
  const [hideCompleted, setHideCompleted] = useState(false);

  // HTML5 Drag-and-Drop state
  const [draggingItemId, setDraggingItemId] = useState<string | null>(null);
  const [draggingFromHorizon, setDraggingFromHorizon] =
    useState<HorizonId | null>(null);
  const [dragOverHorizon, setDragOverHorizon] = useState<HorizonId | null>(
    null
  );

  // Period labels & values
  const periodLabels = useMemo<Record<HorizonId, string>>(
    () => ({
      day: formatDisplayDate(todayStr).monthDay,
      week: weekPeriod,
      month: getMonthDisplayName(todayStr),
      year: yearPeriod,
      life: "North Star",
    }),
    [todayStr, weekPeriod, yearPeriod]
  );

  const periodValues = useMemo<Record<HorizonId, string>>(
    () => ({
      day: data?.periods.day ?? todayStr,
      week: data?.periods.week ?? weekPeriod,
      month: data?.periods.month ?? monthPeriod,
      year: data?.periods.year ?? yearPeriod,
      life: data?.periods.life ?? "life",
    }),
    [data?.periods, todayStr, weekPeriod, monthPeriod, yearPeriod]
  );

  // Combine all items across columns + goals to build a complete lineage graph
  const allBoardItems = useMemo<HorizonItem[]>(() => {
    if (!data) return [];
    const seen = new Map<string, HorizonItem>();
    for (const col of HORIZON_COLUMNS) {
      for (const item of data.columns[col.id]) {
        seen.set(item._id, item);
      }
    }
    for (const g of data.goals) {
      if (!seen.has(g._id)) seen.set(g._id, g);
    }
    return Array.from(seen.values());
  }, [data]);

  // Sorted goals for header focus pills (Life -> Year -> Month -> Week -> Day)
  const sortedGoals = useMemo(() => {
    if (!data) return [];
    return [...data.goals].sort((a, b) => {
      const ra = GOAL_HORIZON_SORT[a.horizon ?? "month"] ?? 5;
      const rb = GOAL_HORIZON_SORT[b.horizon ?? "month"] ?? 5;
      return ra - rb || a.sortOrder - b.sortOrder;
    });
  }, [data]);

  // Active lineage root: pinned focus takes priority; otherwise transient hover
  const activeLineageGoalId = focusedGoalId ?? hoveredGoalId;
  const lineageIds = useMemo(
    () => computeGoalLineage(activeLineageGoalId, allBoardItems),
    [activeLineageGoalId, allBoardItems]
  );

  const activeLineageGoal = useMemo(
    () =>
      activeLineageGoalId
        ? sortedGoals.find((g) => g._id === activeLineageGoalId) ?? null
        : null,
    [activeLineageGoalId, sortedGoals]
  );

  // Handlers
  const handleToggleFocusGoal = useCallback((goalId: string) => {
    setHoveredGoalId(null);
    setFocusedGoalId((prev) => (prev === goalId ? null : goalId));
  }, []);

  const handleToggleComplete = useCallback(
    async (id: Id<"objects">) => {
      await toggleComplete({ id });
    },
    [toggleComplete]
  );

  const handleMoveHorizon = useCallback(
    async (id: Id<"objects">, targetHorizon: HorizonId) => {
      await moveToHorizon({
        id,
        horizon: targetHorizon,
        horizonPeriod: periodValues[targetHorizon],
        todayStr,
      });
    },
    [moveToHorizon, periodValues, todayStr]
  );

  const handleIncrementTarget = useCallback(
    async (item: HorizonItem, delta: number) => {
      const current = item.currentValue ?? 0;
      const next = Number(Math.max(0, current + delta).toFixed(2));
      await updateObject({
        id: item._id,
        currentValue: next,
      });
    },
    [updateObject]
  );

  const handleQuickAdd = useCallback(
    async ({
      title,
      kind,
      horizon,
      horizonPeriod,
      goalId,
      color,
    }: {
      title: string;
      kind: "todo" | "goal";
      horizon: HorizonId;
      horizonPeriod: string;
      goalId?: Id<"objects">;
      color?: SemanticColor;
    }) => {
      await createObject({
        title,
        kind,
        typeSlug: kind === "goal" ? "goal" : "task",
        status: kind === "goal" ? "in_progress" : "open",
        horizon,
        horizonPeriod,
        scheduledDate: horizon === "day" && kind === "todo" ? todayStr : undefined,
        carryOver: kind === "todo",
        goalId,
        color: kind === "goal" ? color : undefined,
      });
    },
    [createObject, todayStr]
  );

  const handleLinkGoal = useCallback(
    async (taskId: Id<"objects">, goalId: Id<"objects">) => {
      await updateObject({ id: taskId, goalId });
    },
    [updateObject]
  );

  const handlePromoteHorizon = useCallback(
    async (taskId: Id<"objects">, horizon: "day" | "week" | "month") => {
      await moveToHorizon({
        id: taskId,
        horizon,
        horizonPeriod: periodValues[horizon],
        todayStr,
      });
    },
    [moveToHorizon, periodValues, todayStr]
  );

  // Drag-and-drop handlers
  const handleDragStart = useCallback(
    (e: React.DragEvent, item: HorizonItem, from: HorizonId) => {
      setDraggingItemId(item._id);
      setDraggingFromHorizon(from);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", item._id);
      try {
        e.dataTransfer.setData(
          "application/x-weft-horizon",
          JSON.stringify({ id: item._id, from })
        );
      } catch {
        // Ignore browsers restricting custom MIME types
      }
    },
    []
  );

  const handleDragEnd = useCallback(() => {
    setDraggingItemId(null);
    setDraggingFromHorizon(null);
    setDragOverHorizon(null);
  }, []);

  const handleDragOverColumn = useCallback(
    (e: React.DragEvent, horizon: HorizonId) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      setDragOverHorizon((prev) => (prev === horizon ? prev : horizon));
    },
    []
  );

  const handleDragLeaveColumn = useCallback(
    (e: React.DragEvent, horizon: HorizonId) => {
      if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
      setDragOverHorizon((prev) => (prev === horizon ? null : prev));
    },
    []
  );

  const handleDropOnColumn = useCallback(
    async (e: React.DragEvent, targetHorizon: HorizonId) => {
      e.preventDefault();

      let droppedId = draggingItemId;
      let sourceHorizon = draggingFromHorizon;

      if (!droppedId) {
        const custom = e.dataTransfer.getData("application/x-weft-horizon");
        if (custom) {
          try {
            const parsed = JSON.parse(custom) as {
              id?: string;
              from?: HorizonId;
            };
            droppedId = parsed.id ?? null;
            sourceHorizon = parsed.from ?? null;
          } catch {
            // Fall through to text/plain
          }
        }
      }

      if (!droppedId) {
        const plain = e.dataTransfer.getData("text/plain");
        if (plain) droppedId = plain;
      }

      setDraggingItemId(null);
      setDraggingFromHorizon(null);
      setDragOverHorizon(null);

      if (!droppedId || sourceHorizon === targetHorizon) return;

      await moveToHorizon({
        id: droppedId as Id<"objects">,
        horizon: targetHorizon,
        horizonPeriod: periodValues[targetHorizon],
        todayStr,
      });
    },
    [draggingItemId, draggingFromHorizon, moveToHorizon, periodValues, todayStr]
  );

  const unlinkedCount = data?.unlinkedTasks.length ?? 0;

  return (
    <div
      data-testid="horizons-view"
      className="flex h-full min-h-0 flex-col overflow-hidden bg-[var(--weft-bg)]"
    >
      {/* Top Header */}
      <header className="shrink-0 border-b border-[var(--weft-border)] bg-[var(--weft-surface)]/90 px-6 py-3.5 backdrop-blur-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Title & Subtitle */}
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/15 via-violet-500/15 to-emerald-500/15 text-indigo-600 ring-1 ring-inset ring-indigo-500/20 dark:text-indigo-300">
              <Compass className="h-4.5 w-4.5" />
            </div>
            <div>
              <h1 className="text-[16px] font-semibold tracking-tight text-[var(--weft-ink)]">
                Horizons
                <span className="ml-2 font-normal text-[var(--weft-ink-muted)]">
                  — Zoom from Today out to Life Goals
                </span>
              </h1>
              <p className="text-xs text-[var(--weft-ink-muted)]">
                Drag cards across horizons or select any goal to illuminate its full vertical lineage.
              </p>
            </div>
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2">
            {/* Show / Hide completed toggle */}
            <button
              type="button"
              onClick={() => setHideCompleted((v) => !v)}
              title={hideCompleted ? "Show completed items" : "Hide completed items"}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition",
                hideCompleted
                  ? "border-[var(--weft-border-strong)] bg-[var(--weft-surface-muted)] text-[var(--weft-ink)]"
                  : "border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
              )}
            >
              {hideCompleted ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {hideCompleted ? "Done hidden" : "Showing done"}
              </span>
            </button>

            {/* Weekly Review Trigger */}
            <button
              type="button"
              data-testid="weekly-review-trigger"
              onClick={() => setWeeklyReviewOpen((v) => !v)}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition",
                weeklyReviewOpen
                  ? "border-amber-500/50 bg-amber-500/12 text-amber-800 shadow-xs dark:border-amber-400/40 dark:bg-amber-500/20 dark:text-amber-200"
                  : unlinkedCount > 0
                    ? "border-amber-300/80 bg-amber-50/80 text-amber-900 hover:bg-amber-100/80 dark:border-amber-500/35 dark:bg-amber-500/12 dark:text-amber-200 dark:hover:bg-amber-500/20"
                    : "border-emerald-300/70 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100/70 dark:border-emerald-500/30 dark:bg-emerald-500/12 dark:text-emerald-300"
              )}
            >
              {unlinkedCount > 0 ? (
                <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>Weekly Review</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums",
                  unlinkedCount > 0
                    ? "bg-amber-500/20 text-amber-900 dark:bg-amber-400/25 dark:text-amber-100"
                    : "bg-emerald-500/15 text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200"
                )}
              >
                {unlinkedCount > 0
                  ? `${unlinkedCount} unlinked ${unlinkedCount === 1 ? "task" : "tasks"}`
                  : "0 unlinked"}
              </span>
            </button>
          </div>
        </div>

        {/* Goal Focus Filter Bar (Interactive Lineage Highlight) */}
        <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="mr-1 shrink-0 text-[11px] font-semibold uppercase tracking-wider text-[var(--weft-ink-muted)]">
            Goal Lineage:
          </span>

          <button
            type="button"
            onClick={() => setFocusedGoalId(null)}
            className={cn(
              "shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition",
              focusedGoalId === null
                ? "border-[var(--weft-ink)] bg-[var(--weft-ink)] text-[var(--weft-surface)] shadow-2xs"
                : "border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
            )}
          >
            All
          </button>

          {sortedGoals.map((goal) => {
            const style = getColorStyle(goal.color ?? "indigo");
            const isPinned = focusedGoalId === goal._id;
            const isInActiveLineage =
              activeLineageGoalId !== null && lineageIds.has(goal._id);
            const hLabel = goal.horizon
              ? HORIZON_LABELS[goal.horizon as HorizonId]
              : "Goal";

            return (
              <button
                key={goal._id}
                type="button"
                onClick={() => handleToggleFocusGoal(goal._id)}
                onMouseEnter={() => {
                  if (!focusedGoalId) setHoveredGoalId(goal._id);
                }}
                onMouseLeave={() => {
                  if (!focusedGoalId) setHoveredGoalId(null);
                }}
                title={`${goal.title} (${hLabel} · ${goal.progressPct}%) — click to focus lineage`}
                className={cn(
                  "inline-flex max-w-[220px] shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all",
                  isPinned
                    ? cn(style.badge, "ring-2 shadow-xs", style.ring)
                    : isInActiveLineage
                      ? cn(style.badge, "opacity-100")
                      : activeLineageGoalId
                        ? "border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-muted)] opacity-55 hover:opacity-100"
                        : "border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] hover:border-[var(--weft-border-strong)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                )}
              >
                <span
                  className={cn("h-2 w-2 shrink-0 rounded-full", style.dot)}
                />
                <span className="truncate">{goal.title}</span>
                <span className="shrink-0 font-mono text-[10px] opacity-70">
                  {hLabel}
                </span>
                {isPinned && <X className="h-3 w-3 shrink-0 opacity-75" />}
              </button>
            );
          })}

          {activeLineageGoal && (
            <span className="ml-auto hidden shrink-0 items-center gap-1.5 rounded-full bg-[var(--weft-surface-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--weft-ink-secondary)] xl:inline-flex">
              <span className="tabular-nums font-semibold text-[var(--weft-ink)]">
                {lineageIds.size}
              </span>
              <span>aligned {lineageIds.size === 1 ? "item" : "items"}</span>
            </span>
          )}
        </div>
      </header>

      {/* Slide-Down Weekly Review Panel */}
      {weeklyReviewOpen && data && (
        <WeeklyReviewPanel
          unlinkedTasks={data.unlinkedTasks}
          goals={sortedGoals}
          onClose={() => setWeeklyReviewOpen(false)}
          onOpenObject={openObject}
          onToggleComplete={handleToggleComplete}
          onLinkGoal={handleLinkGoal}
          onPromoteHorizon={handlePromoteHorizon}
        />
      )}

      {/* 5-Column TimeStripe Horizons Board */}
      <div className="flex min-h-0 flex-1 overflow-x-auto overflow-y-hidden px-5 py-4">
        {!data ? (
          <div className="flex h-full w-full gap-3">
            {HORIZON_COLUMNS.map((col) => (
              <div
                key={col.id}
                data-testid={`horizon-col-${col.id}`}
                className="flex h-full min-w-[214px] flex-1 flex-col overflow-hidden rounded-2xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/50"
              >
                <div
                  className={cn("h-[3px] w-full bg-gradient-to-r", col.accentGradient)}
                />
                <div className="flex items-center justify-between border-b border-[var(--weft-border)] bg-[var(--weft-surface)]/80 px-3.5 py-2.5">
                  <span className="text-sm font-semibold text-[var(--weft-ink)]">
                    {col.title}
                  </span>
                  <span className="h-4 w-12 animate-pulse rounded bg-[var(--weft-surface-muted)]" />
                </div>
                <div className="flex flex-1 flex-col gap-2.5 p-3">
                  <div className="h-20 animate-pulse rounded-xl bg-[var(--weft-surface)]/70" />
                  <div className="h-16 animate-pulse rounded-xl bg-[var(--weft-surface)]/50" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex h-full w-full min-w-[1110px] gap-2.5">
            {HORIZON_COLUMNS.map((col) => {
              const rawItems = data.columns[col.id];
              const visibleItems = hideCompleted
                ? rawItems.filter((item) => item.status !== "done")
                : rawItems;

              return (
                <HorizonColumn
                  key={col.id}
                  config={col}
                  periodLabel={periodLabels[col.id]}
                  periodValue={periodValues[col.id]}
                  items={visibleItems}
                  goals={sortedGoals}
                  activeLineageGoalId={activeLineageGoalId}
                  focusedGoalId={focusedGoalId}
                  lineageIds={lineageIds}
                  draggingItemId={draggingItemId}
                  draggingFromHorizon={draggingFromHorizon}
                  isDropTarget={dragOverHorizon === col.id}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                  onDragOverColumn={handleDragOverColumn}
                  onDragLeaveColumn={handleDragLeaveColumn}
                  onDropOnColumn={handleDropOnColumn}
                  onOpenObject={openObject}
                  onToggleComplete={handleToggleComplete}
                  onMoveHorizon={handleMoveHorizon}
                  onIncrementTarget={handleIncrementTarget}
                  onHoverGoal={(id) => {
                    if (!focusedGoalId) setHoveredGoalId(id);
                  }}
                  onToggleFocusGoal={handleToggleFocusGoal}
                  onQuickAdd={handleQuickAdd}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
