"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Flame,
  Link2,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { Id } from "../../../../convex/_generated/dataModel";
import { cn, formatDuration, getColorStyle } from "@/lib/utils";
import { HORIZON_LABELS, HorizonId, HorizonItem } from "./types";

interface WeeklyReviewPanelProps {
  unlinkedTasks: HorizonItem[];
  goals: HorizonItem[];
  onClose: () => void;
  onOpenObject: (id: Id<"objects">) => void;
  onToggleComplete: (id: Id<"objects">) => void;
  onLinkGoal: (taskId: Id<"objects">, goalId: Id<"objects">) => Promise<void>;
  onPromoteHorizon: (
    taskId: Id<"objects">,
    horizon: "day" | "week" | "month"
  ) => Promise<void>;
}

const PROMOTE_TARGETS: Array<{ id: "day" | "week" | "month"; label: string }> = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];

export function WeeklyReviewPanel({
  unlinkedTasks,
  goals,
  onClose,
  onOpenObject,
  onToggleComplete,
  onLinkGoal,
  onPromoteHorizon,
}: WeeklyReviewPanelProps) {
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  // Surface the most actionable goals (Week -> Month -> Year -> Life) for 1-click chips
  const quickPickGoals = useMemo(() => {
    const rank: Record<string, number> = {
      week: 0,
      month: 1,
      year: 2,
      life: 3,
      day: 4,
    };
    return [...goals]
      .filter((g) => g.status !== "done")
      .sort((a, b) => {
        const ra = rank[a.horizon ?? "month"] ?? 5;
        const rb = rank[b.horizon ?? "month"] ?? 5;
        return ra - rb || a.sortOrder - b.sortOrder;
      })
      .slice(0, 3);
  }, [goals]);

  const handleLink = async (taskId: Id<"objects">, goalId: Id<"objects">) => {
    setBusyTaskId(taskId);
    try {
      await onLinkGoal(taskId, goalId);
    } finally {
      setBusyTaskId(null);
    }
  };

  const handlePromote = async (
    taskId: Id<"objects">,
    horizon: "day" | "week" | "month"
  ) => {
    setBusyTaskId(taskId);
    try {
      await onPromoteHorizon(taskId, horizon);
    } finally {
      setBusyTaskId(null);
    }
  };

  return (
    <div
      data-testid="weekly-review-panel"
      className="shrink-0 border-b border-[var(--weft-border)] bg-[var(--weft-surface)]/95 px-6 py-4 shadow-sm backdrop-blur-sm weft-fade-in"
    >
      <div className="mx-auto max-w-[1600px]">
        {/* Panel Header */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold tracking-tight text-[var(--weft-ink)]">
                  Weekly Review
                </h2>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
                    unlinkedTasks.length > 0
                      ? "bg-amber-500/12 text-amber-700 dark:text-amber-300"
                      : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                  )}
                >
                  {unlinkedTasks.length === 0
                    ? "All aligned"
                    : `${unlinkedTasks.length} unlinked ${
                        unlinkedTasks.length === 1 ? "task" : "tasks"
                      }`}
                </span>
              </div>
              <p className="text-xs text-[var(--weft-ink-muted)]">
                Connect quick-captured stray tasks to a Goal or promote them onto Day, Week, or Month.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Weekly Review"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {unlinkedTasks.length === 0 ? (
          <div className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-4 py-3.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div>
              <p className="text-xs font-semibold text-[var(--weft-ink)]">
                Every open task is connected to a Goal!
              </p>
              <p className="text-[11px] text-[var(--weft-ink-muted)]">
                Quick-captured items from Today without a Goal will automatically surface here for alignment.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex max-h-[260px] flex-col gap-2 overflow-y-auto pr-1">
            {unlinkedTasks.map((task) => {
              const isBusy = busyTaskId === task._id;
              return (
                <div
                  key={task._id}
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--weft-border)] bg-[var(--weft-bg)]/70 px-3 py-2.5 transition hover:border-[var(--weft-border-strong)]",
                    isBusy && "pointer-events-none opacity-60"
                  )}
                >
                  {/* Left: Checkbox + Task info */}
                  <div className="flex min-w-[220px] flex-1 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onToggleComplete(task._id)}
                      aria-label={`Complete ${task.title}`}
                      className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] text-transparent transition hover:border-emerald-500 hover:text-emerald-500/60"
                    >
                      <Check className="h-3 w-3 stroke-[2.5]" />
                    </button>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onOpenObject(task._id)}
                        className="block max-w-full truncate text-left text-[13px] font-medium text-[var(--weft-ink)] hover:text-[var(--weft-accent)] hover:underline"
                      >
                        {task.title}
                      </button>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--weft-ink-muted)]">
                        <span className="inline-flex items-center gap-0.5 font-mono font-medium text-[var(--weft-ink-secondary)]">
                          <Flame className="h-2.5 w-2.5 text-amber-500" />
                          {task.taskScore.toFixed(1)}
                        </span>
                        {task.durationMinutes ? (
                          <span className="inline-flex items-center gap-0.5">
                            <Clock className="h-2.5 w-2.5" />
                            {formatDuration(task.durationMinutes)}
                          </span>
                        ) : null}
                        {task.horizon && (
                          <span className="rounded bg-[var(--weft-surface-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--weft-ink-secondary)]">
                            On {HORIZON_LABELS[task.horizon as HorizonId]}
                          </span>
                        )}
                        {task.scheduledDate && (
                          <span className="font-mono text-[10.5px]">
                            {task.scheduledDate}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: 1-Click Goal Picker + Horizon Promote */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Quick 1-click Goal chips */}
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="mr-0.5 inline-flex items-center gap-1 text-[10.5px] font-medium text-[var(--weft-ink-muted)]">
                        <Link2 className="h-3 w-3" />
                        Link:
                      </span>
                      {quickPickGoals.map((g) => {
                        const style = getColorStyle(g.color ?? "indigo");
                        return (
                          <button
                            key={g._id}
                            type="button"
                            onClick={() => handleLink(task._id, g._id)}
                            title={`Link to "${g.title}"`}
                            className={cn(
                              "inline-flex max-w-[140px] items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition hover:brightness-95 active:scale-[0.98]",
                              style.badge
                            )}
                          >
                            <span
                              className={cn(
                                "h-1.5 w-1.5 shrink-0 rounded-full",
                                style.dot
                              )}
                            />
                            <span className="truncate">{g.title}</span>
                          </button>
                        );
                      })}

                      {/* Full Goal dropdown for any other goal */}
                      {goals.length > 0 && (
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) {
                              handleLink(
                                task._id,
                                e.target.value as Id<"objects">
                              );
                            }
                          }}
                          aria-label={`Link ${task.title} to any goal`}
                          className="h-[26px] max-w-[138px] rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] px-2 text-[11px] text-[var(--weft-ink-secondary)] transition hover:border-[var(--weft-border-strong)] focus:border-[var(--weft-accent)] focus:outline-none"
                        >
                          <option value="">All goals…</option>
                          {goals.map((g) => (
                            <option key={g._id} value={g._id}>
                              [{g.horizon ? HORIZON_LABELS[g.horizon as HorizonId] : "Goal"}]{" "}
                              {g.title}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {/* Divider */}
                    <span
                      aria-hidden="true"
                      className="hidden h-4 w-px bg-[var(--weft-border)] sm:inline-block"
                    />

                    {/* Promote to Day / Week / Month */}
                    <div className="inline-flex items-center rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] p-0.5">
                      <span className="px-1.5 text-[10px] font-medium text-[var(--weft-ink-muted)]">
                        <Target className="inline h-2.5 w-2.5 mr-0.5 -mt-0.5" />
                        Move:
                      </span>
                      {PROMOTE_TARGETS.map((target) => {
                        const isActive = task.horizon === target.id;
                        return (
                          <button
                            key={target.id}
                            type="button"
                            onClick={() => handlePromote(task._id, target.id)}
                            className={cn(
                              "rounded-md px-2 py-0.5 text-[11px] font-medium transition",
                              isActive
                                ? "bg-indigo-600 text-white shadow-2xs"
                                : "text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                            )}
                          >
                            {target.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
