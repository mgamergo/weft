"use client";

import {
  CalendarCheck2,
  CalendarPlus,
  Check,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Flame,
  GripVertical,
  History,
  Star,
} from "lucide-react";
import { Id } from "../../../../convex/_generated/dataModel";
import {
  cn,
  formatDuration,
  formatRelativeDayLabel,
  formatTimeFromEpoch,
  getColorStyle,
} from "@/lib/utils";
import { ScoreBadge } from "./ScoreBadge";
import {
  DRAG_MIME_TASK,
  EnrichedTask,
  epochToDateStr,
  formatSnoozeUntil,
} from "./types";

interface TaskRowProps {
  task: EnrichedTask;
  todayStr: string;
  nowMs: number;
  isDragging: boolean;
  onOpenObject: (id: Id<"objects">) => void;
  onToggleComplete: (id: Id<"objects">) => void;
  onToggleUrgent: (task: EnrichedTask) => void;
  onToggleImportant: (task: EnrichedTask) => void;
  onSnooze: (id: Id<"objects">, days: number | null) => void;
  onQuickSchedule: (task: EnrichedTask) => void;
  onJumpToDate: (dateStr: string) => void;
  onDragStartTask: (id: Id<"objects">) => void;
  onDragEndTask: () => void;
}

export function TaskRow({
  task,
  todayStr,
  nowMs,
  isDragging,
  onOpenObject,
  onToggleComplete,
  onToggleUrgent,
  onToggleImportant,
  onSnooze,
  onQuickSchedule,
  onJumpToDate,
  onDragStartTask,
  onDragEndTask,
}: TaskRowProps) {
  const isDone = task.status === "done";
  const isSnoozed = Boolean(nowMs > 0 && task.hideUntil && task.hideUntil > nowMs);
  const goalStyle = getColorStyle(task.goalColor);
  const scheduledDayStr = task.startAt ? epochToDateStr(task.startAt) : null;

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>) => {
    e.dataTransfer.setData(DRAG_MIME_TASK, task._id);
    e.dataTransfer.setData("text/plain", task._id);
    e.dataTransfer.effectAllowed = "move";
    onDragStartTask(task._id);
  };

  return (
    <div
      data-testid="task-row"
      data-task-id={task._id}
      draggable={!isDone}
      onDragStart={handleDragStart}
      onDragEnd={onDragEndTask}
      className={cn(
        "group relative flex items-start gap-2 rounded-xl border px-2.5 py-2.5 transition-all",
        isDone
          ? "border-transparent bg-[var(--weft-surface-muted)]/40 opacity-70"
          : isSnoozed
            ? "border-dashed border-[var(--weft-border-strong)] bg-[var(--weft-surface-muted)]/35 opacity-80"
            : "border-[var(--weft-border)] bg-[var(--weft-surface)] hover:border-[var(--weft-border-strong)] hover:shadow-[0_2px_8px_rgba(0,0,0,0.03)] dark:hover:shadow-[0_2px_10px_rgba(0,0,0,0.2)]",
        isDragging &&
          "scale-[0.99] border-indigo-400/70 opacity-50 ring-2 ring-indigo-500/20",
        !isDone && "cursor-grab active:cursor-grabbing"
      )}
    >
      {/* Drag grip */}
      <div
        className={cn(
          "mt-1 flex shrink-0 items-center text-[var(--weft-ink-muted)] transition-opacity",
          isDone
            ? "invisible"
            : "opacity-25 group-hover:opacity-80"
        )}
        title="Drag onto calendar to timeblock"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </div>

      {/* Tactile Checkbox */}
      <button
        type="button"
        aria-label={isDone ? "Mark task incomplete" : "Complete task"}
        onClick={(e) => {
          e.stopPropagation();
          onToggleComplete(task._id);
        }}
        className={cn(
          "mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[6px] border transition-all active:scale-90",
          isDone
            ? "border-emerald-500 bg-emerald-500 text-white"
            : task.urgent && task.important
              ? "border-amber-500/70 bg-amber-500/5 hover:border-amber-500 hover:bg-amber-500/15"
              : "border-[var(--weft-border-strong)] bg-[var(--weft-surface)] hover:border-indigo-500 hover:bg-indigo-500/5"
        )}
      >
        {isDone && <Check className="h-3 w-3 stroke-[3]" />}
      </button>

      {/* Main Content */}
      <div className="min-w-0 flex-1">
        {/* Top line: Title + Score Badge */}
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenObject(task._id);
            }}
            className={cn(
              "min-w-0 flex-1 text-left text-[13.5px] font-medium leading-snug transition hover:text-indigo-600 dark:hover:text-indigo-300",
              isDone
                ? "text-[var(--weft-ink-muted)] line-through"
                : "text-[var(--weft-ink)]"
            )}
          >
            {task.title}
          </button>

          <ScoreBadge
            score={task.taskScore}
            breakdown={task.scoreBreakdown}
          />
        </div>

        {/* Metadata pills row */}
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {/* Amplenote Provenance Pill (Parent Note) */}
          {task.parentNoteId && task.parentNoteTitle && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenObject(task.parentNoteId!);
              }}
              title={`Open source note: ${task.parentNoteTitle}`}
              className="inline-flex max-w-[190px] items-center gap-1 rounded-md border border-amber-200/80 bg-amber-50/75 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 transition hover:border-amber-300 hover:bg-amber-100/80 dark:border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-300 dark:hover:bg-amber-500/20"
            >
              <FileText className="h-2.5 w-2.5 shrink-0" />
              <span className="truncate">{task.parentNoteTitle}</span>
            </button>
          )}

          {/* Goal color pill */}
          {task.goalId && task.goalTitle && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenObject(task.goalId!);
              }}
              title={`Open goal: ${task.goalTitle}`}
              className={cn(
                "inline-flex max-w-[165px] items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium transition hover:brightness-95 dark:hover:brightness-110",
                goalStyle.badge
              )}
            >
              <span
                className={cn("h-1.5 w-1.5 shrink-0 rounded-full", goalStyle.dot)}
              />
              <span className="truncate">{task.goalTitle}</span>
            </button>
          )}

          {/* Duration chip */}
          {task.durationMinutes && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--weft-surface-muted)] px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--weft-ink-secondary)]">
              <Clock className="h-2.5 w-2.5 text-[var(--weft-ink-muted)]" />
              {formatDuration(task.durationMinutes)}
            </span>
          )}

          {/* Carried-over pill */}
          {task.isCarriedOver && (
            <span
              title={`Carried over from ${task.originalDate}`}
              className="inline-flex items-center gap-1 rounded-md border border-orange-200/80 bg-orange-50 px-1.5 py-0.5 text-[10.5px] font-medium text-orange-700 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-300"
            >
              <History className="h-2.5 w-2.5" />
              Carried over
            </span>
          )}

          {/* Scheduled timeblock badge */}
          {task.startAt && scheduledDayStr && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onJumpToDate(scheduledDayStr);
              }}
              title="Jump calendar to scheduled timeblock"
              className="inline-flex items-center gap-1 rounded-md border border-indigo-200/80 bg-indigo-50/80 px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
            >
              <CalendarCheck2 className="h-2.5 w-2.5 shrink-0" />
              <span>
                {scheduledDayStr !== todayStr
                  ? `${formatRelativeDayLabel(scheduledDayStr, todayStr)} · `
                  : ""}
                {formatTimeFromEpoch(task.startAt)}
              </span>
            </button>
          )}

          {/* Snoozed indicator */}
          {isSnoozed && task.hideUntil && (
            <span className="inline-flex items-center gap-1 rounded-md border border-violet-200/80 bg-violet-50 px-1.5 py-0.5 text-[10.5px] font-medium text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300">
              <EyeOff className="h-2.5 w-2.5" />
              Until {formatSnoozeUntil(task.hideUntil)}
            </span>
          )}

          {/* Active flags indicator when not hovering (subtle visual cue) */}
          {task.urgent && (
            <span
              title="Urgent"
              className="inline-flex items-center gap-0.5 rounded-md bg-rose-500/10 px-1.5 py-0.5 text-[10.5px] font-medium text-rose-600 dark:text-rose-300"
            >
              <Flame className="h-2.5 w-2.5 fill-current" />
              Urgent
            </span>
          )}
          {task.important && (
            <span
              title="Important"
              className="inline-flex items-center gap-0.5 rounded-md bg-amber-500/12 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-700 dark:text-amber-300"
            >
              <Star className="h-2.5 w-2.5 fill-current" />
              Important
            </span>
          )}
        </div>

        {/* Quick hover actions toolbar */}
        {!isDone && (
          <div className="mt-0 flex max-h-0 flex-wrap items-center gap-1 overflow-hidden opacity-0 transition-all duration-150 group-hover:mt-2 group-hover:max-h-12 group-hover:opacity-100 group-focus-within:mt-2 group-focus-within:max-h-12 group-focus-within:opacity-100">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleUrgent(task);
              }}
              title={task.urgent ? "Remove Urgent" : "Mark Urgent"}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium transition",
                task.urgent
                  ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300"
                  : "border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/70 text-[var(--weft-ink-secondary)] hover:border-rose-300 hover:text-rose-600 dark:hover:text-rose-300"
              )}
            >
              <Flame className="h-3 w-3" />
              <span>Urgent</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleImportant(task);
              }}
              title={task.important ? "Remove Important" : "Mark Important"}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium transition",
                task.important
                  ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                  : "border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/70 text-[var(--weft-ink-secondary)] hover:border-amber-300 hover:text-amber-700 dark:hover:text-amber-300"
              )}
            >
              <Star className="h-3 w-3" />
              <span>Important</span>
            </button>

            <span className="mx-0.5 h-3 w-px bg-[var(--weft-border)]" />

            {isSnoozed ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSnooze(task._id, null);
                }}
                title="Unhide task now"
                className="inline-flex items-center gap-1 rounded-md border border-violet-300 bg-violet-50 px-1.5 py-0.5 text-[11px] font-medium text-violet-700 transition hover:bg-violet-100 dark:border-violet-500/40 dark:bg-violet-500/15 dark:text-violet-300"
              >
                <Eye className="h-3 w-3" />
                <span>Unhide</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSnooze(task._id, 1);
                  }}
                  title="Hide until tomorrow morning"
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/70 px-1.5 py-0.5 text-[11px] font-medium text-[var(--weft-ink-secondary)] transition hover:border-violet-300 hover:bg-violet-50/70 hover:text-violet-700 dark:hover:bg-violet-500/15 dark:hover:text-violet-300"
                >
                  <EyeOff className="h-3 w-3" />
                  <span>+1d</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSnooze(task._id, 3);
                  }}
                  title="Hide for 3 days"
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/70 px-1.5 py-0.5 text-[11px] font-medium text-[var(--weft-ink-secondary)] transition hover:border-violet-300 hover:bg-violet-50/70 hover:text-violet-700 dark:hover:bg-violet-500/15 dark:hover:text-violet-300"
                >
                  <span>+3d</span>
                </button>
              </>
            )}

            <span className="mx-0.5 h-3 w-px bg-[var(--weft-border)]" />

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickSchedule(task);
              }}
              title="Schedule into next open slot on calendar"
              className="inline-flex items-center gap-1 rounded-md border border-indigo-200/80 bg-indigo-50/70 px-1.5 py-0.5 text-[11px] font-medium text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/35 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
            >
              <CalendarPlus className="h-3 w-3" />
              <span>{task.startAt ? "Next slot" : "Schedule"}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
