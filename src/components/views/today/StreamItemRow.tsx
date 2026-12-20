"use client";

import { useMutation } from "convex/react";
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bell,
  Bookmark,
  Check,
  Clock,
  ExternalLink,
  FileText,
  Flame,
  LayoutGrid,
  Star,
  Trash2,
  Zap,
} from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import {
  cn,
  extractDomain,
  formatDuration,
  getColorStyle,
  offsetDateStr,
} from "@/lib/utils";
import {
  type DayStreamItem,
  formatReminderTimeLabel,
  formatScoreTooltip,
  getBodyExcerpt,
  getScorePillStyle,
  isBookmarkItem,
  isTaskItem,
} from "./types";

interface StreamItemRowProps {
  item: DayStreamItem;
  activeDate: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onOpenObject: (id: Id<"objects">) => void;
}

export function StreamItemRow({
  item,
  activeDate,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
  onOpenObject,
}: StreamItemRowProps) {
  const toggleComplete = useMutation(api.objects.toggleComplete);
  const updateObject = useMutation(api.objects.update);
  const removeObject = useMutation(api.objects.remove);

  const isTask = isTaskItem(item);
  const isBookmark = isBookmarkItem(item);
  const isDone = item.status === "done";
  const goalStyle = getColorStyle(item.goalColor);
  const noteExcerpt = !isTask && !isBookmark ? getBodyExcerpt(item.body) : "";
  const domain = isBookmark ? extractDomain(item.url) : "";
  const nextDate = offsetDateStr(activeDate, 1);

  const hasMetaChips = Boolean(
    (isTask &&
      (item.reminderTime ||
        item.urgent ||
        item.important ||
        !isDone ||
        item.durationMinutes)) ||
      (item.parentNoteId && item.parentNoteTitle) ||
      item.goalTitle ||
      item.boardCount > 0
  );

  const handleMoveToNextDay = () => {
    updateObject({
      id: item._id,
      scheduledDate: nextDate,
      ...(item.horizon === "day" ? { horizonPeriod: nextDate } : {}),
    });
  };

  return (
    <div
      data-testid="today-item-row"
      data-kind={item.kind}
      data-status={item.status}
      role="button"
      tabIndex={0}
      onClick={() => onOpenObject(item._id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpenObject(item._id);
        }
      }}
      className={cn(
        "group relative flex items-start gap-3 rounded-xl border border-transparent px-3.5 py-2.5 transition-all duration-150 cursor-pointer",
        "hover:border-[var(--weft-border)] hover:bg-[var(--weft-surface)] hover:shadow-2xs",
        isDone && "opacity-70 hover:opacity-95"
      )}
    >
      {/* Left Leading Control: Checkbox for Tasks/Reminders, Amber Icon for Notes, Sky Icon for Bookmarks */}
      {isTask ? (
        <button
          type="button"
          aria-label={isDone ? `Mark "${item.title}" open` : `Complete "${item.title}"`}
          onClick={(e) => {
            e.stopPropagation();
            toggleComplete({ id: item._id });
          }}
          className={cn(
            "mt-0.5 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-md border-[1.5px] transition-all active:scale-90",
            isDone
              ? "border-emerald-500 bg-emerald-500 text-white shadow-2xs"
              : item.urgent
                ? "border-rose-400/80 bg-[var(--weft-surface)] text-transparent hover:border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                : item.kind === "reminder"
                  ? "border-violet-400/80 bg-[var(--weft-surface)] text-transparent hover:border-violet-500 hover:bg-violet-50 dark:hover:bg-violet-500/15"
                  : "border-[var(--weft-border-strong)] bg-[var(--weft-surface)] text-transparent hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-500/15"
          )}
        >
          <Check className="h-3 w-3" strokeWidth={3} />
        </button>
      ) : isBookmark ? (
        <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-sky-200/80 bg-sky-50 text-sky-600 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300">
          <Bookmark className="h-3.5 w-3.5" />
        </div>
      ) : (
        <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-amber-200/80 bg-amber-50 text-amber-600 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
          <FileText className="h-3.5 w-3.5" />
        </div>
      )}

      {/* Center Content */}
      <div className="min-w-0 flex-1">
        {/* Title Line */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span
            className={cn(
              "text-[14px] font-medium leading-snug text-[var(--weft-ink)]",
              isDone && "line-through text-[var(--weft-ink-muted)]"
            )}
          >
            {item.title}
          </span>

          {/* Star indicator when starred (stays visible even without hover) */}
          {item.starred && (
            <Star
              className="h-3.5 w-3.5 shrink-0 text-amber-500"
              fill="currentColor"
              aria-label="Starred"
            />
          )}

          {/* Bookmark Domain Badge + External Link */}
          {isBookmark && domain && (
            <span className="inline-flex items-center gap-1 rounded-md border border-sky-200/80 bg-sky-50/80 px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300">
              {domain}
            </span>
          )}

          {isBookmark && item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              title={`Open ${item.url}`}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-sky-600 transition hover:bg-sky-500/10 dark:text-sky-400"
            >
              <span>Open</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        {/* Note 1-line body excerpt */}
        {!isTask && !isBookmark && noteExcerpt && (
          <p className="mt-0.5 line-clamp-1 text-[12.5px] text-[var(--weft-ink-secondary)]">
            {noteExcerpt}
          </p>
        )}

        {/* Metadata Chips Row */}
        {hasMetaChips && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {/* Reminder Time Pill */}
          {isTask && item.reminderTime && (
            <span
              title={`Reminder at ${item.reminderTime}`}
              className="inline-flex items-center gap-1 rounded-md border border-violet-200/80 bg-violet-50 px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300"
            >
              <Bell className="h-2.5 w-2.5" />
              {formatReminderTimeLabel(item.reminderTime)}
            </span>
          )}

          {/* Urgent Flame Badge */}
          {isTask && item.urgent && (
            <span className="inline-flex items-center gap-1 rounded-md border border-rose-200/80 bg-rose-50 px-1.5 py-0.5 text-[10.5px] font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
              <Flame className="h-2.5 w-2.5" />
              Urgent
            </span>
          )}

          {/* Important Badge */}
          {isTask && item.important && (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-200/80 bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
              <AlertCircle className="h-2.5 w-2.5" />
              Important
            </span>
          )}

          {/* Amplenote Transparent Task Score Pill */}
          {isTask && !isDone && (
            <span
              title={formatScoreTooltip(item)}
              className={cn(
                "inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 font-mono text-[10.5px] font-semibold",
                getScorePillStyle(item.taskScore)
              )}
            >
              <Zap className="h-2.5 w-2.5" />
              {item.taskScore.toFixed(1)}
            </span>
          )}

          {/* Duration Pill (if set on task) */}
          {isTask && item.durationMinutes && !isDone && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/60 px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--weft-ink-muted)]">
              <Clock className="h-2.5 w-2.5" />
              {formatDuration(item.durationMinutes)}
            </span>
          )}

          {/* Parent Note Chip (clickable to open parent note) */}
          {item.parentNoteId && item.parentNoteTitle && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenObject(item.parentNoteId!);
              }}
              title={`Open parent note: ${item.parentNoteTitle}`}
              className="inline-flex max-w-[190px] items-center gap-1 rounded-md border border-amber-200/75 bg-amber-50/75 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-800 transition hover:bg-amber-100/80 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300 dark:hover:bg-amber-500/20"
            >
              <FileText className="h-2.5 w-2.5 shrink-0" />
              <span className="truncate">{item.parentNoteTitle}</span>
            </button>
          )}

          {/* Goal Color Pill */}
          {item.goalTitle && (
            <span
              className={cn(
                "inline-flex max-w-[180px] items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-medium",
                goalStyle.badge
              )}
            >
              <span
                className={cn("h-1.5 w-1.5 shrink-0 rounded-full", goalStyle.dot)}
              />
              <span className="truncate">{item.goalTitle}</span>
            </span>
          )}

          {/* Whiteboard Presence Indicator */}
          {item.boardCount > 0 && (
            <span
              title={`Placed on ${item.boardCount} ${item.boardCount === 1 ? "whiteboard" : "whiteboards"}`}
              className="inline-flex items-center gap-1 rounded-md border border-indigo-200/70 bg-indigo-50/70 px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
            >
              <LayoutGrid className="h-2.5 w-2.5" />
              <span>{item.boardCount}</span>
            </span>
          )}
        </div>
        )}
      </div>

      {/* Hover Action Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex shrink-0 items-center gap-0.5 rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface)]/95 p-0.5 opacity-0 shadow-xs transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {/* Star Toggle */}
        <button
          type="button"
          onClick={() => updateObject({ id: item._id, starred: !item.starred })}
          title={item.starred ? "Unstar" : "Star"}
          aria-label={item.starred ? "Unstar item" : "Star item"}
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-lg transition hover:bg-[var(--weft-surface-hover)]",
            item.starred
              ? "text-amber-500"
              : "text-[var(--weft-ink-muted)] hover:text-[var(--weft-ink)]"
          )}
        >
          <Star
            className="h-3.5 w-3.5"
            fill={item.starred ? "currentColor" : "none"}
          />
        </button>

        {/* Urgent Toggle */}
        <button
          type="button"
          onClick={() => updateObject({ id: item._id, urgent: !item.urgent })}
          title={item.urgent ? "Remove urgent" : "Mark urgent"}
          aria-label={item.urgent ? "Remove urgent" : "Mark urgent"}
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-lg transition hover:bg-[var(--weft-surface-hover)]",
            item.urgent
              ? "text-rose-500"
              : "text-[var(--weft-ink-muted)] hover:text-rose-500"
          )}
        >
          <Flame className="h-3.5 w-3.5" />
        </button>

        {/* Move to Tomorrow / Next Day */}
        <button
          type="button"
          onClick={handleMoveToNextDay}
          title="Move to tomorrow"
          aria-label="Move to tomorrow"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-indigo-600 dark:hover:text-indigo-300"
        >
          <ArrowRight className="h-3.5 w-3.5" />
        </button>

        {/* Reorder Up */}
        <button
          type="button"
          disabled={!canMoveUp}
          onClick={onMoveUp}
          title="Move up"
          aria-label="Move up"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)] disabled:pointer-events-none disabled:opacity-30"
        >
          <ArrowUp className="h-3.5 w-3.5" />
        </button>

        {/* Reorder Down */}
        <button
          type="button"
          disabled={!canMoveDown}
          onClick={onMoveDown}
          title="Move down"
          aria-label="Move down"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)] disabled:pointer-events-none disabled:opacity-30"
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </button>

        {/* Delete */}
        <button
          type="button"
          onClick={() => removeObject({ id: item._id })}
          title="Delete"
          aria-label="Delete item"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--weft-ink-muted)] transition hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
