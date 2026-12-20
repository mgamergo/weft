"use client";

import React, { useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crosshair,
  Flame,
  GripVertical,
  Plus,
  RotateCcw,
  Star,
  Target,
} from "lucide-react";
import { Id } from "../../../../convex/_generated/dataModel";
import { cn, formatDuration, getColorStyle } from "@/lib/utils";
import {
  formatNumericValue,
  HORIZON_LABELS,
  HORIZON_ORDER,
  HorizonId,
  HorizonItem,
  isGoalItem,
  isTaskItem,
} from "./types";

interface HorizonCardProps {
  item: HorizonItem;
  columnId: HorizonId;
  lineageState: "idle" | "highlighted" | "dimmed";
  isFocusedRoot: boolean;
  isDragging: boolean;
  onOpen: (id: Id<"objects">) => void;
  onToggleComplete: (id: Id<"objects">) => void;
  onMoveHorizon: (id: Id<"objects">, targetHorizon: HorizonId) => void;
  onIncrementTarget: (item: HorizonItem, delta: number) => Promise<void> | void;
  onHoverGoal: (goalId: string | null) => void;
  onToggleFocusGoal: (goalId: string) => void;
  onDragStart: (e: React.DragEvent, item: HorizonItem, from: HorizonId) => void;
  onDragEnd: () => void;
}

function getScoreBadgeClass(score: number): string {
  if (score >= 7) {
    return "bg-rose-500/12 text-rose-700 border-rose-500/25 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30";
  }
  if (score >= 4.5) {
    return "bg-amber-500/12 text-amber-800 border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30";
  }
  return "bg-[var(--weft-surface-muted)] text-[var(--weft-ink-secondary)] border-[var(--weft-border)]";
}

export function HorizonCard({
  item,
  columnId,
  lineageState,
  isFocusedRoot,
  isDragging,
  onOpen,
  onToggleComplete,
  onMoveHorizon,
  onIncrementTarget,
  onHoverGoal,
  onToggleFocusGoal,
  onDragStart,
  onDragEnd,
}: HorizonCardProps) {
  const [incrementing, setIncrementing] = useState(false);

  const isGoal = isGoalItem(item);
  const isTask = isTaskItem(item);
  const isDone = item.status === "done";

  const colIndex = HORIZON_ORDER.indexOf(columnId);
  const prevHorizon = colIndex > 0 ? HORIZON_ORDER[colIndex - 1] : null;
  const nextHorizon =
    colIndex < HORIZON_ORDER.length - 1 ? HORIZON_ORDER[colIndex + 1] : null;

  const goalColor = getColorStyle(item.color ?? item.goalColor ?? "indigo");
  const parentGoalColor = getColorStyle(item.goalColor ?? "indigo");

  const hasNumericTarget =
    typeof item.targetValue === "number" && item.targetValue > 0;
  const currentVal = item.currentValue ?? 0;

  const handleIncrement = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (incrementing) return;
    const delta = e.shiftKey ? 10 : 1;
    setIncrementing(true);
    try {
      await onIncrementTarget(item, delta);
    } finally {
      setIncrementing(false);
    }
  };

  return (
    <div
      data-testid="horizon-card"
      data-object-id={item._id}
      data-kind={item.kind}
      data-lineage={lineageState}
      draggable
      onDragStart={(e) => onDragStart(e, item, columnId)}
      onDragEnd={onDragEnd}
      onMouseEnter={() => {
        if (isGoal) onHoverGoal(item._id);
      }}
      onMouseLeave={() => {
        if (isGoal) onHoverGoal(null);
      }}
      onFocus={() => {
        if (isGoal) onHoverGoal(item._id);
      }}
      onBlur={() => {
        if (isGoal) onHoverGoal(null);
      }}
      onClick={() => onOpen(item._id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(item._id);
        }
      }}
      className={cn(
        "group relative shrink-0 cursor-pointer overflow-hidden rounded-xl border text-left transition-all duration-200 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--weft-accent)]",
        isGoal
          ? "border-[var(--weft-border)] bg-[var(--weft-surface)] pl-3.5 pr-3 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:border-[var(--weft-border-strong)] hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)]"
          : "border-[var(--weft-border)] bg-[var(--weft-surface)] px-3 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] hover:border-[var(--weft-border-strong)] hover:shadow-[0_3px_10px_rgba(0,0,0,0.05)]",
        isDone && "bg-[var(--weft-surface-muted)]/60 opacity-70",
        isDragging && "scale-[0.98] opacity-40 ring-2 ring-dashed ring-[var(--weft-accent)]",
        lineageState === "highlighted" && [
          "ring-2 shadow-md",
          isGoal ? goalColor.ring : parentGoalColor.ring,
          isFocusedRoot && "border-[var(--weft-accent)]/60",
        ],
        lineageState === "dimmed" && "opacity-30 hover:opacity-80"
      )}
    >
      {/* Goal bold colored left accent strip */}
      {isGoal && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-y-0 left-0 w-[4px] transition-all",
            goalColor.bar,
            lineageState === "highlighted" && "w-[5px]"
          )}
        />
      )}

      {/* Floating quick hover actions: <- / -> horizon shift + goal lineage pin */}
      <div
        className={cn(
          "absolute right-1.5 top-1.5 z-10 flex items-center gap-0.5 rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)]/95 p-0.5 shadow-sm backdrop-blur-sm transition-opacity duration-150",
          "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <span
          className="flex h-5 w-4 cursor-grab items-center justify-center text-[var(--weft-ink-muted)]/70 active:cursor-grabbing"
          title="Drag to another horizon"
        >
          <GripVertical className="h-3 w-3" />
        </span>

        {isGoal && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFocusGoal(item._id);
            }}
            title={
              isFocusedRoot
                ? "Clear goal focus"
                : "Focus goal lineage across all horizons"
            }
            aria-label={
              isFocusedRoot ? "Clear goal focus" : "Focus goal lineage"
            }
            className={cn(
              "flex h-5 w-5 items-center justify-center rounded-md transition",
              isFocusedRoot
                ? "bg-[var(--weft-accent-soft)] text-[var(--weft-accent)]"
                : "text-[var(--weft-ink-muted)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
            )}
          >
            <Crosshair className="h-3 w-3" />
          </button>
        )}

        {prevHorizon && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMoveHorizon(item._id, prevHorizon);
            }}
            title={`Move to ${HORIZON_LABELS[prevHorizon]}`}
            aria-label={`Move to ${HORIZON_LABELS[prevHorizon]}`}
            className="flex h-5 w-5 items-center justify-center rounded-md text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        )}

        {nextHorizon && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMoveHorizon(item._id, nextHorizon);
            }}
            title={`Move to ${HORIZON_LABELS[nextHorizon]}`}
            aria-label={`Move to ${HORIZON_LABELS[nextHorizon]}`}
            className="flex h-5 w-5 items-center justify-center rounded-md text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* GOAL CARD LAYOUT */}
      {isGoal ? (
        <div className="flex flex-col gap-2">
          {/* Parent Goal breadcrumb (when nested) */}
          {item.goalTitle && (
            <div className="flex items-center gap-1.5 pr-12 text-[11px] text-[var(--weft-ink-muted)]">
              <ArrowUpRight className="h-3 w-3 shrink-0 opacity-75" />
              <span
                className={cn(
                  "h-1.5 w-1.5 shrink-0 rounded-full",
                  parentGoalColor.dot
                )}
              />
              <span className="truncate font-medium">{item.goalTitle}</span>
            </div>
          )}

          {/* Goal Title */}
          <div className="flex items-start gap-2 pr-6">
            <span
              className={cn(
                "mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border",
                goalColor.badge
              )}
            >
              <Target className="h-3 w-3" />
            </span>
            <h4
              className={cn(
                "min-w-0 flex-1 text-[13.5px] font-semibold leading-snug tracking-[-0.01em] text-[var(--weft-ink)]",
                isDone && "line-through text-[var(--weft-ink-muted)]"
              )}
            >
              {item.title}
            </h4>
          </div>

          {/* Progress Bar */}
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--weft-surface-muted)]">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  goalColor.bar
                )}
                style={{ width: `${Math.max(0, Math.min(100, item.progressPct))}%` }}
              />
            </div>
            <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-[var(--weft-ink-secondary)]">
              {item.progressPct}%
            </span>
          </div>

          {/* Numeric Target Counter + Linked Tasks Footer */}
          {(hasNumericTarget || item.linkedTotal > 0 || item.starred) && (
            <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
              {hasNumericTarget ? (
                <div className="flex items-center gap-1.5 rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/75 px-2 py-0.5">
                  <span className="font-mono text-[11px] font-medium tabular-nums text-[var(--weft-ink)]">
                    {formatNumericValue(currentVal)} /{" "}
                    {formatNumericValue(item.targetValue!)}
                    {item.unit ? ` ${item.unit}` : ""}
                  </span>
                  <button
                    type="button"
                    disabled={incrementing}
                    onClick={handleIncrement}
                    title="Increment progress by +1 (Shift+click for +10)"
                    aria-label={`Increment ${item.title}`}
                    className={cn(
                      "flex h-4.5 w-4.5 items-center justify-center rounded-md border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] shadow-2xs transition hover:border-indigo-400 hover:bg-indigo-500 hover:text-white active:scale-95 disabled:opacity-50"
                    )}
                  >
                    <Plus className="h-3 w-3 stroke-[2.5]" />
                  </button>
                </div>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2 text-[11px] text-[var(--weft-ink-muted)]">
                {item.linkedTotal > 0 && (
                  <span className="font-medium tabular-nums">
                    {item.linkedDone}/{item.linkedTotal}{" "}
                    {item.linkedTotal === 1 ? "task" : "tasks"} done
                  </span>
                )}
                {item.starred && (
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* TASK / OBJECT CARD LAYOUT */
        <div className="flex flex-col gap-2">
          <div className="flex items-start gap-2 pr-6">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleComplete(item._id);
              }}
              aria-label={isDone ? "Mark task incomplete" : "Mark task complete"}
              className={cn(
                "mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition",
                isDone
                  ? "border-emerald-500 bg-emerald-500 text-white"
                  : "border-[var(--weft-border-strong)] bg-[var(--weft-surface)] text-transparent hover:border-indigo-400 hover:text-indigo-400/50"
              )}
            >
              <Check className="h-3 w-3 stroke-[2.75]" />
            </button>

            <span
              className={cn(
                "min-w-0 flex-1 text-[13px] font-medium leading-snug text-[var(--weft-ink)]",
                isDone && "line-through text-[var(--weft-ink-muted)]"
              )}
            >
              {item.title}
            </span>
          </div>

          {/* Metadata pills: Task Score, Parent Goal badge, Duration, Carried Over */}
          <div className="flex flex-wrap items-center gap-1.5 pl-6">
            {isTask && (
              <span
                title={`Task Score: ${item.taskScore.toFixed(1)}`}
                className={cn(
                  "inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums",
                  getScoreBadgeClass(item.taskScore)
                )}
              >
                <Flame className="h-2.5 w-2.5" />
                {item.taskScore.toFixed(1)}
              </span>
            )}

            {item.goalTitle && (
              <span
                title={`Goal: ${item.goalTitle}`}
                className={cn(
                  "inline-flex max-w-[160px] items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-medium",
                  parentGoalColor.badge
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 shrink-0 rounded-full",
                    parentGoalColor.dot
                  )}
                />
                <span className="truncate">{item.goalTitle}</span>
              </span>
            )}

            {item.durationMinutes ? (
              <span className="inline-flex items-center gap-0.5 rounded-md bg-[var(--weft-surface-muted)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--weft-ink-muted)] tabular-nums">
                <Clock className="h-2.5 w-2.5" />
                {formatDuration(item.durationMinutes)}
              </span>
            ) : null}

            {item.isCarriedOver && !isDone && (
              <span
                title={`Carried over from ${item.originalDate}`}
                className="inline-flex items-center gap-0.5 rounded-md border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                Carried
              </span>
            )}

            {item.starred && (
              <Star className="ml-auto h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
