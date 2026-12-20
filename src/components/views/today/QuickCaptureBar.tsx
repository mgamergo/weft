"use client";

import { useMutation } from "convex/react";
import {
  AlertCircle,
  Bell,
  Bookmark,
  CheckSquare,
  CornerDownLeft,
  FileText,
  Flame,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import {
  type FormEvent,
  type RefObject,
  useMemo,
  useState,
} from "react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import { cn, looksLikeUrl } from "@/lib/utils";
import {
  type AllObjectItem,
  type CaptureKind,
  formatReminderTimeLabel,
  parseCaptureInput,
} from "./types";

interface QuickCaptureBarProps {
  activeDate: string;
  goals: AllObjectItem[];
  inputRef: RefObject<HTMLInputElement | null>;
  value: string;
  onValueChange: (val: string) => void;
  shortcutSignal?: number;
}

const KIND_PILLS: Array<{
  id: CaptureKind;
  label: string;
  icon: typeof CheckSquare;
  activeClass: string;
}> = [
  {
    id: "todo",
    label: "To-do",
    icon: CheckSquare,
    activeClass:
      "border-indigo-200/90 bg-indigo-50 text-indigo-700 dark:border-indigo-500/35 dark:bg-indigo-500/15 dark:text-indigo-300",
  },
  {
    id: "note",
    label: "Note",
    icon: FileText,
    activeClass:
      "border-amber-200/90 bg-amber-50 text-amber-800 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-300",
  },
  {
    id: "reminder",
    label: "Reminder",
    icon: Bell,
    activeClass:
      "border-violet-200/90 bg-violet-50 text-violet-700 dark:border-violet-500/35 dark:bg-violet-500/15 dark:text-violet-300",
  },
  {
    id: "bookmark",
    label: "Bookmark",
    icon: Bookmark,
    activeClass:
      "border-sky-200/90 bg-sky-50 text-sky-700 dark:border-sky-500/35 dark:bg-sky-500/15 dark:text-sky-300",
  },
];

export function QuickCaptureBar({
  activeDate,
  goals,
  inputRef,
  value,
  onValueChange,
  shortcutSignal = 0,
}: QuickCaptureBarProps) {
  const createObject = useMutation(api.objects.create);

  const [kind, setKind] = useState<CaptureKind>("todo");
  const [lockedSignal, setLockedSignal] = useState<number | null>(null);
  const [urgent, setUrgent] = useState(false);
  const [important, setImportant] = useState(false);
  const [goalId, setGoalId] = useState<string>("");
  const [manualReminderTime, setManualReminderTime] = useState<string>("");
  const [focused, setFocused] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const kindLockedByUser = lockedSignal === shortcutSignal;

  const parsed = useMemo(() => parseCaptureInput(value), [value]);

  const effectiveKind: CaptureKind =
    !kindLockedByUser && parsed.detectedKind ? parsed.detectedKind : kind;

  const effectiveReminderTime =
    parsed.detectedReminderTime ?? (manualReminderTime || undefined);

  const handleInputChange = (nextVal: string) => {
    onValueChange(nextVal);
    if (!nextVal.trim()) {
      setLockedSignal(null);
      setManualReminderTime("");
      return;
    }

    const nextParsed = parseCaptureInput(nextVal);
    if (nextParsed.detectedKind) {
      if (!kindLockedByUser || nextParsed.detectedTrigger === "url") {
        setKind(nextParsed.detectedKind);
        if (nextParsed.detectedTrigger === "url") {
          setLockedSignal(null);
        }
      }
      if (nextParsed.detectedReminderTime) {
        setManualReminderTime(nextParsed.detectedReminderTime);
      }
    }
  };

  const handleSelectKind = (nextKind: CaptureKind) => {
    setKind(nextKind);
    setLockedSignal(shortcutSignal);
    inputRef.current?.focus();
  };

  const canSubmit =
    !submitting &&
    (parsed.cleanTitle.length > 0 || Boolean(parsed.extractedUrl));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const rawTrimmed = value.trim();
    if (!rawTrimmed || submitting) return;

    const finalParsed = parseCaptureInput(value);
    const chosenKind = effectiveKind;
    const isUrl = looksLikeUrl(rawTrimmed);

    const title =
      finalParsed.cleanTitle ||
      (isUrl
        ? rawTrimmed.replace(/^https?:\/\//i, "").slice(0, 72)
        : "");

    if (!title) return;

    const url =
      isUrl || chosenKind === "bookmark"
        ? finalParsed.extractedUrl ?? (isUrl ? rawTrimmed : undefined)
        : undefined;

    const typeSlug =
      chosenKind === "todo" || chosenKind === "reminder"
        ? "task"
        : chosenKind === "bookmark"
          ? "bookmark"
          : "note";

    setSubmitting(true);
    try {
      await createObject({
        title,
        url,
        kind: chosenKind,
        typeSlug,
        scheduledDate: activeDate,
        carryOver: chosenKind === "todo" || chosenKind === "reminder",
        reminderTime:
          chosenKind === "reminder" ? effectiveReminderTime : undefined,
        horizon: chosenKind === "todo" ? "day" : undefined,
        horizonPeriod: chosenKind === "todo" ? activeDate : undefined,
        urgent: chosenKind === "todo" || chosenKind === "reminder" ? urgent : false,
        important:
          chosenKind === "todo" || chosenKind === "reminder" ? important : false,
        goalId: goalId ? (goalId as Id<"objects">) : undefined,
      });

      onValueChange("");
      setManualReminderTime("");
      setUrgent(false);
      setImportant(false);
      setLockedSignal(null);
      setKind("todo");
      inputRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  const activeKindMeta =
    KIND_PILLS.find((k) => k.id === effectiveKind) ?? KIND_PILLS[0];
  const ActiveIcon = activeKindMeta.icon;

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        "rounded-2xl border bg-[var(--weft-surface)] transition-all duration-200",
        focused
          ? "border-indigo-400/70 shadow-md shadow-indigo-500/8 ring-4 ring-indigo-500/8 dark:border-indigo-400/50 dark:ring-indigo-400/12"
          : "border-[var(--weft-border-strong)] shadow-xs hover:border-[var(--weft-border-strong)]"
      )}
    >
      {/* Main Input Row */}
      <div className="flex items-center gap-3 px-4 py-3.5">
        <div
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-colors",
            activeKindMeta.activeClass
          )}
        >
          <ActiveIcon className="h-4 w-4" />
        </div>

        <input
          ref={inputRef}
          data-testid="today-capture-input"
          type="text"
          value={value}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Write anything… to-do, note, reminder, or paste a URL"
          className="min-w-0 flex-1 bg-transparent text-[15px] font-medium text-[var(--weft-ink)] outline-none placeholder:font-normal placeholder:text-[var(--weft-ink-muted)]"
        />

        {/* Auto-detected subtle feedback pill */}
        {parsed.detectedTrigger && (
          <span className="hidden items-center gap-1 rounded-lg bg-[var(--weft-surface-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--weft-ink-secondary)] sm:inline-flex">
            <Sparkles className="h-3 w-3 text-indigo-500" />
            {parsed.detectedTrigger === "url"
              ? "Bookmark"
              : parsed.detectedTrigger === "reminder-time" &&
                  parsed.detectedReminderTime
                ? `Reminder · ${formatReminderTimeLabel(parsed.detectedReminderTime)}`
                : parsed.detectedTrigger === "note-prefix"
                  ? "Note"
                  : "To-do"}
          </span>
        )}

        <button
          type="submit"
          data-testid="today-capture-submit"
          disabled={!canSubmit}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-medium text-white shadow-xs transition hover:bg-indigo-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span>Add</span>
          <CornerDownLeft className="h-3 w-3 opacity-80" />
        </button>
      </div>

      {/* Bottom Metadata Bar: Kind Pills + Priority + Reminder Time + Goal Link */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/35 px-3.5 py-2 rounded-b-2xl">
        {/* Kind Selector Pills */}
        <div className="flex flex-wrap items-center gap-1">
          {KIND_PILLS.map((pill) => {
            const Icon = pill.icon;
            const isActive = effectiveKind === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => handleSelectKind(pill.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition",
                  isActive
                    ? pill.activeClass
                    : "border-transparent text-[var(--weft-ink-muted)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                )}
              >
                <Icon className="h-3 w-3" />
                {pill.label}
              </button>
            );
          })}
        </div>

        {/* Toggles + Reminder Time + Goal Dropdown */}
        <div className="flex flex-wrap items-center gap-1.5">
          {effectiveKind === "reminder" && (
            <div className="inline-flex items-center gap-1 rounded-lg border border-violet-200/80 bg-violet-50/70 px-2 py-0.5 text-[11.5px] text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300">
              <Bell className="h-3 w-3 shrink-0" />
              <input
                type="time"
                aria-label="Reminder time"
                value={effectiveReminderTime ?? ""}
                onChange={(e) => setManualReminderTime(e.target.value)}
                className="bg-transparent font-mono text-[11.5px] outline-none"
              />
              {effectiveReminderTime && (
                <button
                  type="button"
                  onClick={() => setManualReminderTime("")}
                  title="Clear time"
                  className="rounded p-0.5 hover:bg-violet-200/60 dark:hover:bg-violet-500/25"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              )}
            </div>
          )}

          {(effectiveKind === "todo" || effectiveKind === "reminder") && (
            <>
              <button
                type="button"
                onClick={() => setUrgent((u) => !u)}
                aria-pressed={urgent}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11.5px] font-medium transition",
                  urgent
                    ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300"
                    : "border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                )}
              >
                <Flame className="h-3 w-3" />
                Urgent
              </button>

              <button
                type="button"
                onClick={() => setImportant((i) => !i)}
                aria-pressed={important}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11.5px] font-medium transition",
                  important
                    ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                    : "border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                )}
              >
                <AlertCircle className="h-3 w-3" />
                Important
              </button>
            </>
          )}

          {/* Optional Goal Link Dropdown */}
          <div className="relative inline-flex items-center">
            <Target className="pointer-events-none absolute left-2 h-3 w-3 text-[var(--weft-ink-muted)]" />
            <select
              aria-label="Link to goal"
              value={goalId}
              onChange={(e) => setGoalId(e.target.value)}
              className={cn(
                "max-w-[165px] cursor-pointer truncate rounded-lg border bg-[var(--weft-surface)] py-1 pr-2 pl-6 text-[11.5px] font-medium outline-none transition",
                goalId
                  ? "border-indigo-300/80 text-indigo-700 dark:border-indigo-500/40 dark:text-indigo-300"
                  : "border-[var(--weft-border)] text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)]"
              )}
            >
              <option value="">Link Goal…</option>
              {goals.map((g) => (
                <option
                  key={g._id}
                  value={g._id}
                  className="bg-[var(--weft-surface)] text-[var(--weft-ink)]"
                >
                  {g.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </form>
  );
}
