"use client";

import { useState } from "react";
import {
  Clock,
  FileText,
  Flame,
  Plus,
  Star,
  Target,
} from "lucide-react";
import { Id } from "../../../../convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import { EnrichedObject, QUICK_DURATIONS } from "./types";

interface TaskQuickAddProps {
  notes: EnrichedObject[];
  goals: EnrichedObject[];
  defaultParentNoteId?: Id<"objects">;
  defaultGoalId?: Id<"objects">;
  onCreateTask: (payload: {
    title: string;
    urgent: boolean;
    important: boolean;
    durationMinutes: number;
    parentNoteId?: Id<"objects">;
    goalId?: Id<"objects">;
  }) => Promise<void>;
}

export function TaskQuickAdd({
  notes,
  goals,
  defaultParentNoteId,
  defaultGoalId,
  onCreateTask,
}: TaskQuickAddProps) {
  const [title, setTitle] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [important, setImportant] = useState(false);
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [parentNoteId, setParentNoteId] = useState<string>("");
  const [goalId, setGoalId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [focused, setFocused] = useState(false);

  const effectiveParentNoteId = (parentNoteId ||
    defaultParentNoteId ||
    "") as Id<"objects"> | "";
  const effectiveGoalId = (goalId || defaultGoalId || "") as Id<"objects"> | "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await onCreateTask({
        title: trimmed,
        urgent,
        important,
        durationMinutes,
        parentNoteId: effectiveParentNoteId || undefined,
        goalId: effectiveGoalId || undefined,
      });
      setTitle("");
      setUrgent(false);
      setImportant(false);
      setDurationMinutes(30);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        "rounded-2xl border bg-[var(--weft-surface)] transition-all",
        focused
          ? "border-indigo-500/60 shadow-sm shadow-indigo-500/10 ring-2 ring-indigo-500/10"
          : "border-[var(--weft-border)] hover:border-[var(--weft-border-strong)]"
      )}
    >
      {/* Top input row */}
      <div className="flex items-center gap-2.5 px-3.5 py-2.5">
        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
          <Plus className="h-3.5 w-3.5" />
        </div>
        <input
          type="text"
          data-testid="tasks-quick-add-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Add a task to rank & timeblock… (Enter to save)"
          className="min-w-0 flex-1 bg-transparent text-[13.5px] text-[var(--weft-ink)] placeholder:text-[var(--weft-ink-muted)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!title.trim() || submitting}
          className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1 text-[12px] font-medium text-white shadow-xs transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitting ? "Adding…" : "Add"}
        </button>
      </div>

      {/* Inline Amplenote metadata toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/45 px-3 py-2 rounded-b-2xl">
        {/* Urgent toggle */}
        <button
          type="button"
          onClick={() => setUrgent((u) => !u)}
          title="Mark Urgent (+2.5 Task Score)"
          className={cn(
            "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11.5px] font-medium transition",
            urgent
              ? "border-rose-400/50 bg-rose-500/12 text-rose-700 dark:border-rose-400/40 dark:text-rose-300"
              : "border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] hover:border-[var(--weft-border-strong)] hover:text-[var(--weft-ink)]"
          )}
        >
          <Flame className={cn("h-3 w-3", urgent && "fill-current")} />
          <span>Urgent</span>
        </button>

        {/* Important toggle */}
        <button
          type="button"
          onClick={() => setImportant((i) => !i)}
          title="Mark Important (+3.0 Task Score)"
          className={cn(
            "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11.5px] font-medium transition",
            important
              ? "border-amber-400/60 bg-amber-500/15 text-amber-700 dark:border-amber-400/40 dark:text-amber-300"
              : "border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] hover:border-[var(--weft-border-strong)] hover:text-[var(--weft-ink)]"
          )}
        >
          <Star className={cn("h-3 w-3", important && "fill-current")} />
          <span>Important</span>
        </button>

        {/* Duration pills */}
        <div className="flex items-center gap-0.5 rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] p-0.5">
          <Clock className="ml-1.5 mr-0.5 h-3 w-3 text-[var(--weft-ink-muted)]" />
          {QUICK_DURATIONS.map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => setDurationMinutes(mins)}
              className={cn(
                "rounded-md px-1.5 py-0.5 font-mono text-[11px] transition",
                durationMinutes === mins
                  ? "bg-indigo-600 text-white font-medium"
                  : "text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
              )}
            >
              {mins}m
            </button>
          ))}
        </div>

        {/* Optional Parent Note selector (Amplenote inline task inside a note) */}
        <div className="relative flex items-center">
          <FileText className="pointer-events-none absolute left-2 h-3 w-3 text-[var(--weft-ink-muted)]" />
          <select
            aria-label="Parent Note"
            value={parentNoteId}
            onChange={(e) => setParentNoteId(e.target.value)}
            className="max-w-[160px] truncate rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] py-1 pl-6 pr-2 text-[11.5px] text-[var(--weft-ink-secondary)] transition hover:border-[var(--weft-border-strong)] focus:border-indigo-500 focus:outline-none"
          >
            <option value="">
              {defaultParentNoteId ? "Current note filter" : "Parent Note…"}
            </option>
            {notes.map((note) => (
              <option key={note._id} value={note._id}>
                {note.title}
              </option>
            ))}
          </select>
        </div>

        {/* Optional Goal selector */}
        {goals.length > 0 && (
          <div className="relative flex items-center">
            <Target className="pointer-events-none absolute left-2 h-3 w-3 text-[var(--weft-ink-muted)]" />
            <select
              aria-label="Align Goal"
              value={goalId}
              onChange={(e) => setGoalId(e.target.value)}
              className="max-w-[140px] truncate rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] py-1 pl-6 pr-2 text-[11.5px] text-[var(--weft-ink-secondary)] transition hover:border-[var(--weft-border-strong)] focus:border-indigo-500 focus:outline-none"
            >
              <option value="">
                {defaultGoalId ? "Current goal filter" : "Goal…"}
              </option>
              {goals.map((g) => (
                <option key={g._id} value={g._id}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </form>
  );
}
