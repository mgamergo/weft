"use client";

import { useMutation, useQuery } from "convex/react";
import {
  AlertCircle,
  Bell,
  Bookmark,
  CheckSquare,
  FileText,
  Flame,
  Target,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "../../../convex/_generated/api";
import { Id } from "../../../convex/_generated/dataModel";
import { useWorkspace } from "./WorkspaceContext";
import { cn, looksLikeUrl } from "@/lib/utils";

type CaptureKind = "todo" | "note" | "reminder" | "bookmark" | "goal";

const KINDS: Array<{ id: CaptureKind; label: string; icon: typeof CheckSquare }> = [
  { id: "todo", label: "To-do", icon: CheckSquare },
  { id: "note", label: "Note", icon: FileText },
  { id: "reminder", label: "Reminder", icon: Bell },
  { id: "bookmark", label: "Bookmark", icon: Bookmark },
  { id: "goal", label: "Goal", icon: Target },
];

export function QuickCaptureModal() {
  const { captureOpen, setCaptureOpen, todayStr, openObject } = useWorkspace();
  const createObject = useMutation(api.objects.create);
  const allObjects = useQuery(api.objects.listAll, captureOpen ? { todayStr } : "skip");

  const [text, setText] = useState("");
  const [kind, setKind] = useState<CaptureKind>("todo");
  const [urgent, setUrgent] = useState(false);
  const [important, setImportant] = useState(false);
  const [goalId, setGoalId] = useState<string>("");
  const [scheduledDate, setScheduledDate] = useState(todayStr);
  const [submitting, setSubmitting] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (captureOpen) {
      setText("");
      setKind("todo");
      setUrgent(false);
      setImportant(false);
      setGoalId("");
      setScheduledDate(todayStr);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [captureOpen, todayStr]);

  if (!captureOpen) return null;

  const goals = (allObjects ?? []).filter(
    (o) => o.kind === "goal" || o.typeSlug === "goal"
  );

  const handleTextChange = (val: string) => {
    setText(val);
    if (looksLikeUrl(val)) {
      setKind("bookmark");
    }
  };

  const handleSubmit = async (e: React.FormEvent, openAfter = false) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      const isUrl = looksLikeUrl(trimmed);
      const id = await createObject({
        title: isUrl ? trimmed.replace(/^https?:\/\//, "").slice(0, 64) : trimmed,
        url: isUrl || kind === "bookmark" ? trimmed : undefined,
        kind,
        typeSlug:
          kind === "todo" || kind === "reminder"
            ? "task"
            : kind === "bookmark"
              ? "bookmark"
              : kind === "goal"
                ? "goal"
                : "note",
        scheduledDate: kind === "goal" ? undefined : scheduledDate,
        horizon: kind === "goal" ? "month" : kind === "todo" ? "day" : undefined,
        horizonPeriod:
          kind === "goal"
            ? todayStr.slice(0, 7)
            : kind === "todo"
              ? scheduledDate
              : undefined,
        urgent,
        important,
        goalId: goalId ? (goalId as Id<"objects">) : undefined,
        carryOver: kind === "todo" || kind === "reminder",
      });
      setCaptureOpen(false);
      if (openAfter) openObject(id);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      data-testid="quick-capture-modal"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[16vh] backdrop-blur-[2px]"
      onClick={() => setCaptureOpen(false)}
    >
      <form
        onSubmit={(e) => handleSubmit(e, false)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[560px] overflow-hidden rounded-2xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] shadow-2xl weft-fade-in"
      >
        <div className="flex items-center justify-between border-b border-[var(--weft-border)] px-4 py-2.5">
          <div className="flex items-center gap-1">
            {KINDS.map((k) => {
              const Icon = k.icon;
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setKind(k.id)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition",
                    kind === k.id
                      ? "bg-[var(--weft-accent-soft)] text-indigo-700 dark:text-indigo-300"
                      : "text-[var(--weft-ink-muted)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {k.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setCaptureOpen(false)}
            className="rounded-lg p-1 text-[var(--weft-ink-muted)] hover:bg-[var(--weft-surface-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4">
          <input
            ref={inputRef}
            data-testid="quick-capture-input"
            type="text"
            value={text}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder={
              kind === "bookmark"
                ? "Paste a URL to save as a Bookmark…"
                : kind === "goal"
                  ? "Name a milestone or goal…"
                  : "Capture anything into Today — no organizing required…"
            }
            className="w-full bg-transparent text-base font-medium text-[var(--weft-ink)] outline-none placeholder:text-[var(--weft-ink-muted)]"
          />

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {(kind === "todo" || kind === "reminder") && (
              <>
                <button
                  type="button"
                  onClick={() => setUrgent((u) => !u)}
                  className={cn(
                    "flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition",
                    urgent
                      ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300"
                      : "border-[var(--weft-border)] text-[var(--weft-ink-secondary)]"
                  )}
                >
                  <Flame className="h-3 w-3" /> Urgent
                </button>
                <button
                  type="button"
                  onClick={() => setImportant((i) => !i)}
                  className={cn(
                    "flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition",
                    important
                      ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                      : "border-[var(--weft-border)] text-[var(--weft-ink-secondary)]"
                  )}
                >
                  <AlertCircle className="h-3 w-3" /> Important
                </button>
              </>
            )}

            {kind !== "goal" && (
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/60 px-2 py-1 text-xs text-[var(--weft-ink)] outline-none"
              />
            )}

            <select
              value={goalId}
              onChange={(e) => setGoalId(e.target.value)}
              className="max-w-[200px] rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/60 px-2 py-1 text-xs text-[var(--weft-ink)] outline-none"
            >
              <option value="">Link to Goal (optional)</option>
              {goals.map((g) => (
                <option key={g._id} value={g._id}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/40 px-4 py-2.5">
          <span className="text-[11.5px] text-[var(--weft-ink-muted)]">
            Saved once — immediately visible across all 5 lenses
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => handleSubmit(e, true)}
              disabled={!text.trim() || submitting}
              className="rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] px-3 py-1.5 text-xs font-medium text-[var(--weft-ink)] transition hover:bg-[var(--weft-surface-hover)] disabled:opacity-40"
            >
              Save & Inspect
            </button>
            <button
              type="submit"
              data-testid="quick-capture-submit"
              disabled={!text.trim() || submitting}
              className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-40"
            >
              Capture ↵
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
