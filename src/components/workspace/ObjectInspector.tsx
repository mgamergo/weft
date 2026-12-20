"use client";

import { useMutation, useQuery } from "convex/react";
import {
  AlertCircle,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Compass,
  ExternalLink,
  EyeOff,
  FileText,
  Flame,
  LayoutGrid,
  Link2,
  Maximize2,
  Minimize2,
  Pin,
  Plus,
  Sparkles,
  Star,
  Tag,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../../../convex/_generated/api";
import { Id } from "../../../convex/_generated/dataModel";
import { useWorkspace } from "./WorkspaceContext";
import {
  cn,
  extractDomain,
  formatDuration,
  formatTimeFromEpoch,
  getColorStyle,
  getIsoWeekStr,
  getMonthStr,
  getYearStr,
} from "@/lib/utils";
import { ObjectIcon } from "@/lib/icons";

const DURATIONS = [10, 15, 30, 45, 60, 90, 120];
const HORIZONS = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "year", label: "Year" },
  { id: "life", label: "Life" },
] as const;

export function ObjectInspector() {
  const {
    selectedObjectId,
    openObject,
    closeObject,
    jumpToBoard,
    todayStr,
  } = useWorkspace();

  const detail = useQuery(
    api.objects.getDetail,
    selectedObjectId ? { id: selectedObjectId, todayStr } : "skip"
  );
  const allTypes = useQuery(api.types.list, {});
  const allObjects = useQuery(api.objects.listAll, { todayStr });
  const allBoards = useQuery(api.whiteboards.list, {});

  const updateObject = useMutation(api.objects.update);
  const toggleComplete = useMutation(api.objects.toggleComplete);
  const createObject = useMutation(api.objects.create);
  const removeObject = useMutation(api.objects.remove);
  const addLink = useMutation(api.objects.addLink);
  const removeLink = useMutation(api.objects.removeLink);
  const placeObject = useMutation(api.whiteboards.placeObject);

  const [expanded, setExpanded] = useState(false);
  const [drafts, setDrafts] = useState<{
    id: string;
    title: string;
    body: string;
    url: string;
  } | null>(null);
  const [tagInput, setTagInput] = useState("");
  const [inlineTaskTitle, setInlineTaskTitle] = useState("");
  const [showBoardPicker, setShowBoardPicker] = useState(false);
  const [showLinkPicker, setShowLinkPicker] = useState(false);
  const [showScoreDetails, setShowScoreDetails] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const obj = detail?.object;

  const titleDraft = obj
    ? drafts?.id === obj._id
      ? drafts.title
      : obj.title
    : "";
  const bodyDraft = obj
    ? drafts?.id === obj._id
      ? drafts.body
      : obj.body
    : "";
  const urlDraft = obj
    ? drafts?.id === obj._id
      ? drafts.url
      : (obj.url ?? "")
    : "";

  const setTitleDraft = (val: string) => {
    if (!obj) return;
    setDrafts({
      id: obj._id,
      title: val,
      body: bodyDraft,
      url: urlDraft,
    });
  };
  const setBodyDraft = (val: string) => {
    if (!obj) return;
    setDrafts({
      id: obj._id,
      title: titleDraft,
      body: val,
      url: urlDraft,
    });
  };
  const setUrlDraft = (val: string) => {
    if (!obj) return;
    setDrafts({
      id: obj._id,
      title: titleDraft,
      body: bodyDraft,
      url: val,
    });
  };

  if (!selectedObjectId) return null;

  if (!detail || !obj) {
    return (
      <div className="fixed inset-y-0 right-0 z-40 flex w-[460px] max-w-[95vw] items-center justify-center border-l border-[var(--weft-border)] bg-[var(--weft-surface)] shadow-2xl">
        <div className="text-sm text-[var(--weft-ink-muted)]">Loading object…</div>
      </div>
    );
  }

  const goals = (allObjects ?? []).filter(
    (o) => (o.kind === "goal" || o.typeSlug === "goal") && o._id !== obj._id
  );
  const isTask =
    obj.kind === "todo" || obj.kind === "reminder" || obj.typeSlug === "task";
  const isGoal = obj.kind === "goal" || obj.typeSlug === "goal";
  const typeColor = getColorStyle(detail.typeDef?.color ?? obj.color);
  const isHidden = Boolean(obj.hideUntil && obj.hideUntil > nowMs);

  const saveTitle = () => {
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== obj.title) {
      updateObject({ id: obj._id, title: trimmed });
    }
  };

  const saveBody = () => {
    if (bodyDraft !== obj.body) {
      updateObject({ id: obj._id, body: bodyDraft });
    }
  };

  const saveUrl = () => {
    const trimmed = urlDraft.trim();
    if (trimmed !== (obj.url ?? "")) {
      updateObject({ id: obj._id, url: trimmed || null });
    }
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tagInput.trim().toLowerCase().replace(/^#/, "");
    if (!cleaned || obj.tags.includes(cleaned)) {
      setTagInput("");
      return;
    }
    updateObject({ id: obj._id, tags: [...obj.tags, cleaned] });
    setTagInput("");
  };

  const handleRemoveTag = (tag: string) => {
    updateObject({
      id: obj._id,
      tags: obj.tags.filter((t) => t !== tag),
    });
  };

  const handleAddInlineTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = inlineTaskTitle.trim();
    if (!t) return;
    await createObject({
      title: t,
      kind: "todo",
      typeSlug: "task",
      parentNoteId: obj._id,
      scheduledDate: todayStr,
      goalId: obj.goalId,
      carryOver: true,
    });
    setInlineTaskTitle("");
  };

  const handlePropertyChange = (key: string, value: unknown) => {
    updateObject({
      id: obj._id,
      properties: {
        ...(obj.properties ?? {}),
        [key]: value,
      },
    });
  };

  const handleHorizonChange = (h: string) => {
    if (!h) {
      updateObject({ id: obj._id, horizon: null, horizonPeriod: null });
      return;
    }
    const period =
      h === "day"
        ? todayStr
        : h === "week"
          ? getIsoWeekStr(todayStr)
          : h === "month"
            ? getMonthStr(todayStr)
            : h === "year"
              ? getYearStr(todayStr)
              : "life";
    updateObject({
      id: obj._id,
      horizon: h as "day" | "week" | "month" | "year" | "life",
      horizonPeriod: period,
      ...(h === "day" ? { scheduledDate: todayStr } : {}),
    });
  };

  const handleSnooze = (days: number | null) => {
    if (days === null) {
      updateObject({ id: obj._id, hideUntil: null });
    } else {
      const target = new Date();
      target.setDate(target.getDate() + days);
      target.setHours(9, 0, 0, 0);
      updateObject({ id: obj._id, hideUntil: target.getTime() });
    }
  };

  const handleDelete = async () => {
    await removeObject({ id: obj._id });
    closeObject();
  };

  const handleTypeChange = (nextSlug: string) => {
    const nextType = allTypes?.find((t) => t.slug === nextSlug);
    if (!nextType) return;
    updateObject({
      id: obj._id,
      typeSlug: nextType.slug,
      kind: nextType.defaultKind,
    });
  };

  const availableBoardsToAdd = (allBoards ?? []).filter(
    (b) => !detail.boards.some((existing) => existing.boardId === b._id)
  );

  const linkableObjects = (allObjects ?? [])
    .filter(
      (o) =>
        o._id !== obj._id &&
        !detail.outgoingLinks.some((l) => l.objectId === o._id)
    )
    .slice(0, 12);

  return (
    <div
      data-testid="object-inspector"
      className={cn(
        "fixed inset-y-0 right-0 z-40 flex flex-col border-l border-[var(--weft-border)] bg-[var(--weft-surface)] shadow-2xl transition-all duration-200 weft-fade-in",
        expanded ? "w-[680px] max-w-[95vw]" : "w-[470px] max-w-[95vw]"
      )}
    >
      {/* Top Toolbar */}
      <div className="flex h-13 shrink-0 items-center justify-between border-b border-[var(--weft-border)] px-4">
        <div className="flex items-center gap-2">
          {/* Anytype Type Switcher */}
          <div className="relative flex items-center">
            <span
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-medium",
                typeColor.badge
              )}
            >
              <ObjectIcon
                name={detail.typeDef?.icon}
                className="h-3.5 w-3.5"
              />
              <select
                aria-label="Object Type"
                value={obj.typeSlug}
                onChange={(e) => handleTypeChange(e.target.value)}
                className="cursor-pointer bg-transparent pr-1 text-xs font-medium outline-none"
              >
                {(allTypes ?? []).map((t) => (
                  <option
                    key={t._id}
                    value={t.slug}
                    className="bg-[var(--weft-surface)] text-[var(--weft-ink)]"
                  >
                    {t.name}
                  </option>
                ))}
              </select>
            </span>
          </div>

          {(isTask || isGoal) && (
            <button
              type="button"
              data-testid="inspector-toggle-complete"
              onClick={() => toggleComplete({ id: obj._id })}
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition",
                obj.status === "done"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : "border-[var(--weft-border)] bg-[var(--weft-surface-muted)] text-[var(--weft-ink-secondary)] hover:text-[var(--weft-ink)]"
              )}
            >
              {obj.status === "done" ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Completed
                </>
              ) : (
                <>
                  <Circle className="h-3.5 w-3.5" />
                  Mark done
                </>
              )}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => updateObject({ id: obj._id, starred: !obj.starred })}
            title="Star"
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-lg transition hover:bg-[var(--weft-surface-hover)]",
              obj.starred
                ? "text-amber-500"
                : "text-[var(--weft-ink-muted)] hover:text-[var(--weft-ink)]"
            )}
          >
            <Star
              className="h-4 w-4"
              fill={obj.starred ? "currentColor" : "none"}
            />
          </button>
          <button
            type="button"
            onClick={() => updateObject({ id: obj._id, pinned: !obj.pinned })}
            title="Pin to sidebar"
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-lg transition hover:bg-[var(--weft-surface-hover)]",
              obj.pinned
                ? "text-indigo-500"
                : "text-[var(--weft-ink-muted)] hover:text-[var(--weft-ink)]"
            )}
          >
            <Pin className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            title={expanded ? "Compact width" : "Wide view"}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
          >
            {expanded ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            data-testid="inspector-delete"
            onClick={handleDelete}
            title="Delete object"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--weft-ink-muted)] transition hover:bg-rose-500/10 hover:text-rose-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            data-testid="inspector-close"
            onClick={closeObject}
            title="Close (Esc)"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {/* Parent Note Breadcrumb (Amplenote inline task provenance!) */}
        {detail.parentNote && (
          <button
            type="button"
            onClick={() => openObject(detail.parentNote!._id)}
            className="flex items-center gap-1.5 rounded-lg border border-amber-200/80 bg-amber-50/70 px-2.5 py-1.5 text-xs font-medium text-amber-800 transition hover:bg-amber-100/70 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Inline task inside note:</span>
            <span className="underline decoration-amber-400/70 underline-offset-2">
              {detail.parentNote.title}
            </span>
            <ArrowUpRight className="h-3 w-3" />
          </button>
        )}

        {/* Editable Title */}
        <div>
          <input
            type="text"
            data-testid="inspector-title"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            }}
            placeholder="Untitled"
            className={cn(
              "w-full bg-transparent text-xl font-semibold tracking-tight text-[var(--weft-ink)] outline-none placeholder:text-[var(--weft-ink-muted)]",
              obj.status === "done" && "line-through opacity-65"
            )}
          />

          {/* Bookmark URL bar */}
          {(obj.kind === "bookmark" || obj.url) && (
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/60 px-2.5 py-1.5">
              <Link2 className="h-3.5 w-3.5 shrink-0 text-sky-500" />
              <input
                type="url"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                onBlur={saveUrl}
                placeholder="https://…"
                className="min-w-0 flex-1 bg-transparent text-xs text-[var(--weft-ink-secondary)] outline-none"
              />
              {obj.url && (
                <a
                  href={obj.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-sky-600 hover:bg-sky-500/10 dark:text-sky-400"
                >
                  {extractDomain(obj.url)}
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Amplenote Task Score + Priority + Scheduling Section */}
        {isTask && (
          <div className="rounded-2xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/45 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    updateObject({ id: obj._id, urgent: !obj.urgent })
                  }
                  className={cn(
                    "flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition",
                    obj.urgent
                      ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300"
                      : "border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] hover:text-[var(--weft-ink)]"
                  )}
                >
                  <Flame className="h-3.5 w-3.5" />
                  Urgent
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateObject({ id: obj._id, important: !obj.important })
                  }
                  className={cn(
                    "flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition",
                    obj.important
                      ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                      : "border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] hover:text-[var(--weft-ink)]"
                  )}
                >
                  <AlertCircle className="h-3.5 w-3.5" />
                  Important
                </button>
              </div>

              {/* Transparent Task Score Pill */}
              <button
                type="button"
                onClick={() => setShowScoreDetails((s) => !s)}
                className="flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-mono text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/35 dark:bg-indigo-500/15 dark:text-indigo-300"
                title="Click to see Amplenote Task Score breakdown"
              >
                <Sparkles className="h-3 w-3" />
                Score {detail.scoreBreakdown.total.toFixed(1)}
              </button>
            </div>

            {showScoreDetails && (
              <div className="rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface)] p-2.5 text-xs space-y-1">
                <div className="font-medium text-[var(--weft-ink-secondary)]">
                  Task Score breakdown (base 1.0)
                </div>
                {detail.scoreBreakdown.factors.length === 0 ? (
                  <div className="text-[var(--weft-ink-muted)]">
                    No active boosts yet. Mark Urgent/Important, link a Goal, or set a deadline.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {detail.scoreBreakdown.factors.map((f) => (
                      <span
                        key={f.label}
                        className="rounded-md bg-[var(--weft-surface-muted)] px-2 py-0.5 font-mono text-[11px] text-[var(--weft-ink-secondary)]"
                      >
                        {f.label} +{f.points.toFixed(1)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Schedule Date, Duration, Carry-Over */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <label className="space-y-1">
                <span className="flex items-center gap-1 text-[11px] text-[var(--weft-ink-muted)]">
                  <Calendar className="h-3 w-3" /> Day list (Twos)
                </span>
                <input
                  type="date"
                  value={obj.scheduledDate ?? ""}
                  onChange={(e) =>
                    updateObject({
                      id: obj._id,
                      scheduledDate: e.target.value || null,
                    })
                  }
                  className="w-full rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] px-2.5 py-1.5 text-xs text-[var(--weft-ink)] outline-none focus:border-indigo-500"
                />
              </label>

              <label className="space-y-1">
                <span className="flex items-center gap-1 text-[11px] text-[var(--weft-ink-muted)]">
                  <Clock className="h-3 w-3" /> Duration
                </span>
                <select
                  value={obj.durationMinutes ?? 30}
                  onChange={(e) =>
                    updateObject({
                      id: obj._id,
                      durationMinutes: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] px-2.5 py-1.5 text-xs text-[var(--weft-ink)] outline-none focus:border-indigo-500"
                >
                  {DURATIONS.map((m) => (
                    <option key={m} value={m}>
                      {formatDuration(m)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Hide Until (Amplenote Snooze) + Timeblock Info */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
              <div className="flex items-center gap-1.5">
                <EyeOff className="h-3.5 w-3.5 text-[var(--weft-ink-muted)]" />
                <span className="text-[11px] text-[var(--weft-ink-muted)]">
                  Hide until:
                </span>
                {isHidden ? (
                  <button
                    type="button"
                    onClick={() => handleSnooze(null)}
                    className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 hover:bg-amber-500/25 dark:text-amber-300"
                  >
                    Until {new Date(obj.hideUntil!).toLocaleDateString()} ×
                  </button>
                ) : (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleSnooze(1)}
                      className="rounded-md border border-[var(--weft-border)] bg-[var(--weft-surface)] px-1.5 py-0.5 text-[11px] text-[var(--weft-ink-secondary)] hover:border-indigo-400"
                    >
                      +1d
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSnooze(3)}
                      className="rounded-md border border-[var(--weft-border)] bg-[var(--weft-surface)] px-1.5 py-0.5 text-[11px] text-[var(--weft-ink-secondary)] hover:border-indigo-400"
                    >
                      +3d
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSnooze(7)}
                      className="rounded-md border border-[var(--weft-border)] bg-[var(--weft-surface)] px-1.5 py-0.5 text-[11px] text-[var(--weft-ink-secondary)] hover:border-indigo-400"
                    >
                      +1w
                    </button>
                  </div>
                )}
              </div>

              {obj.startAt && (
                <div className="flex items-center gap-1 rounded-md bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                  <Clock className="h-3 w-3" />
                  {formatTimeFromEpoch(obj.startAt)}
                  <button
                    type="button"
                    onClick={() => updateObject({ id: obj._id, startAt: null })}
                    className="ml-1 opacity-70 hover:opacity-100"
                    title="Clear calendar timeblock"
                  >
                    ×
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TimeStripe Horizon & Goal Alignment */}
        <div className="rounded-2xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/35 p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--weft-ink-secondary)]">
              <Compass className="h-3.5 w-3.5 text-indigo-500" />
              Horizon & Goal Alignment
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--weft-ink-muted)]">
                TimeStripe Horizon
              </span>
              <select
                value={obj.horizon ?? ""}
                onChange={(e) => handleHorizonChange(e.target.value)}
                className="w-full rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] px-2.5 py-1.5 text-xs text-[var(--weft-ink)] outline-none focus:border-indigo-500"
              >
                <option value="">None</option>
                {HORIZONS.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-[var(--weft-ink-muted)]">
                Parent Goal
              </span>
              <select
                value={obj.goalId ?? ""}
                onChange={(e) =>
                  updateObject({
                    id: obj._id,
                    goalId: e.target.value
                      ? (e.target.value as Id<"objects">)
                      : null,
                  })
                }
                className="w-full rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] px-2.5 py-1.5 text-xs text-[var(--weft-ink)] outline-none focus:border-indigo-500"
              >
                <option value="">Unlinked</option>
                {goals.map((g) => (
                  <option key={g._id} value={g._id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Numeric Goal Progress (for Goals) */}
          {isGoal && (
            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--weft-ink-muted)]">
                    Current
                  </span>
                  <input
                    type="number"
                    value={obj.currentValue ?? ""}
                    onChange={(e) =>
                      updateObject({
                        id: obj._id,
                        currentValue:
                          e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                    placeholder="0"
                    className="w-full rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] px-2 py-1 text-xs outline-none"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--weft-ink-muted)]">
                    Target
                  </span>
                  <input
                    type="number"
                    value={obj.targetValue ?? ""}
                    onChange={(e) =>
                      updateObject({
                        id: obj._id,
                        targetValue:
                          e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                    placeholder="100"
                    className="w-full rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] px-2 py-1 text-xs outline-none"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--weft-ink-muted)]">
                    Unit
                  </span>
                  <input
                    type="text"
                    value={obj.unit ?? ""}
                    onChange={(e) =>
                      updateObject({
                        id: obj._id,
                        unit: e.target.value || null,
                      })
                    }
                    placeholder="km, users…"
                    className="w-full rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] px-2 py-1 text-xs outline-none"
                  />
                </label>
              </div>
              {detail.childGoalItems.length > 0 && (
                <div className="space-y-1 pt-1">
                  <div className="text-[11px] font-medium text-[var(--weft-ink-muted)]">
                    Linked milestones & tasks ({detail.childGoalItems.length})
                  </div>
                  {detail.childGoalItems.map((child) => (
                    <button
                      key={child._id}
                      type="button"
                      onClick={() => openObject(child._id)}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-xs text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface)]"
                    >
                      <span
                        className={cn(
                          "truncate",
                          child.status === "done" && "line-through opacity-60"
                        )}
                      >
                        {child.title}
                      </span>
                      <Target className="h-3 w-3 shrink-0 opacity-50" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Anytype Custom Typed Properties */}
        {detail.typeDef && detail.typeDef.properties.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--weft-ink-muted)]">
              {detail.typeDef.name} Properties
            </div>
            <div className="divide-y divide-[var(--weft-border)] rounded-2xl border border-[var(--weft-border)] bg-[var(--weft-surface)]">
              {detail.typeDef.properties.map((prop) => {
                const currentVal = obj.properties?.[prop.key];
                return (
                  <div
                    key={prop.key}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                  >
                    <span className="shrink-0 text-[var(--weft-ink-muted)]">
                      {prop.label}
                    </span>
                    {prop.fieldType === "select" ? (
                      <select
                        value={String(currentVal ?? "")}
                        onChange={(e) =>
                          handlePropertyChange(prop.key, e.target.value)
                        }
                        className="max-w-[200px] rounded-md bg-[var(--weft-surface-muted)] px-2 py-1 text-xs text-[var(--weft-ink)] outline-none"
                      >
                        <option value="">—</option>
                        {(prop.options ?? []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : prop.fieldType === "rating" ? (
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => handlePropertyChange(prop.key, n)}
                            className={cn(
                              "p-0.5 transition",
                              Number(currentVal ?? 0) >= n
                                ? "text-amber-500"
                                : "text-zinc-300 dark:text-zinc-700"
                            )}
                          >
                            <Star
                              className="h-3.5 w-3.5"
                              fill={
                                Number(currentVal ?? 0) >= n
                                  ? "currentColor"
                                  : "none"
                              }
                            />
                          </button>
                        ))}
                      </div>
                    ) : prop.fieldType === "checkbox" ? (
                      <input
                        type="checkbox"
                        checked={Boolean(currentVal)}
                        onChange={(e) =>
                          handlePropertyChange(prop.key, e.target.checked)
                        }
                        className="h-4 w-4 rounded accent-indigo-600"
                      />
                    ) : (
                      <input
                        type={
                          prop.fieldType === "number"
                            ? "number"
                            : prop.fieldType === "date"
                              ? "date"
                              : "text"
                        }
                        value={String(currentVal ?? "")}
                        onChange={(e) =>
                          handlePropertyChange(
                            prop.key,
                            prop.fieldType === "number"
                              ? Number(e.target.value)
                              : e.target.value
                          )
                        }
                        placeholder="Empty"
                        className="w-44 rounded-md bg-transparent px-2 py-0.5 text-right text-xs text-[var(--weft-ink)] outline-none focus:bg-[var(--weft-surface-muted)]"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tags */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {obj.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--weft-border)] bg-[var(--weft-surface-muted)] px-2 py-0.5 text-[11px] text-[var(--weft-ink-secondary)]"
              >
                #{tag}
                <button
                  type="button"
                  onClick={() => handleRemoveTag(tag)}
                  className="opacity-60 hover:opacity-100"
                >
                  ×
                </button>
              </span>
            ))}
            <form onSubmit={handleAddTag} className="inline-flex items-center">
              <div className="flex items-center gap-1 rounded-full border border-dashed border-[var(--weft-border-strong)] px-2 py-0.5 text-[11px]">
                <Tag className="h-2.5 w-2.5 text-[var(--weft-ink-muted)]" />
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  placeholder="Add tag…"
                  className="w-16 bg-transparent text-[11px] outline-none placeholder:text-[var(--weft-ink-muted)]"
                />
              </div>
            </form>
          </div>
        </div>

        {/* Rich Notes Body */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--weft-ink-muted)]">
            Notes & Context
          </div>
          <textarea
            data-testid="inspector-body"
            value={bodyDraft}
            onChange={(e) => setBodyDraft(e.target.value)}
            onBlur={saveBody}
            rows={5}
            placeholder="Write freely… thoughts, synthesis, meeting notes, or context."
            className="w-full resize-y rounded-2xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/35 p-3 text-[13.5px] leading-relaxed text-[var(--weft-ink)] outline-none transition focus:border-indigo-400 focus:bg-[var(--weft-surface)]"
          />
        </div>

        {/* Amplenote Inline Tasks inside this Note/Object */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--weft-ink-muted)]">
              Inline Tasks ({detail.inlineTasks.length})
            </span>
            <span className="text-[10.5px] text-[var(--weft-ink-muted)]">
              Synced live to Today & Ranked Tasks
            </span>
          </div>

          <div className="space-y-1">
            {detail.inlineTasks.map((t) => (
              <div
                key={t._id}
                className="group flex items-center gap-2 rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface)] px-2.5 py-2 text-xs transition hover:border-[var(--weft-border-strong)]"
              >
                <button
                  type="button"
                  onClick={() => toggleComplete({ id: t._id })}
                  className={cn(
                    "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition",
                    t.status === "done"
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : "border-zinc-400 hover:border-indigo-500"
                  )}
                >
                  {t.status === "done" && <Check className="h-3 w-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => openObject(t._id)}
                  className={cn(
                    "min-w-0 flex-1 truncate text-left text-[13px] hover:text-indigo-600 dark:hover:text-indigo-400",
                    t.status === "done" && "line-through opacity-55"
                  )}
                >
                  {t.title}
                </button>
                <span className="font-mono text-[10.5px] text-[var(--weft-ink-muted)]">
                  {t.taskScore.toFixed(1)}
                </span>
              </div>
            ))}

            <form
              onSubmit={handleAddInlineTask}
              className="flex items-center gap-2 rounded-xl border border-dashed border-[var(--weft-border-strong)] px-2.5 py-1.5"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--weft-ink-muted)]" />
              <input
                type="text"
                data-testid="inspector-add-inline-task"
                value={inlineTaskTitle}
                onChange={(e) => setInlineTaskTitle(e.target.value)}
                placeholder="Add inline task inside this note… (Enter)"
                className="flex-1 bg-transparent text-xs text-[var(--weft-ink)] outline-none placeholder:text-[var(--weft-ink-muted)]"
              />
            </form>
          </div>
        </div>

        {/* Heptabase Multi-Board Presence */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--weft-ink-muted)]">
              <LayoutGrid className="h-3.5 w-3.5" />
              Appears on Whiteboards ({detail.boards.length})
            </span>
            {availableBoardsToAdd.length > 0 && (
              <button
                type="button"
                onClick={() => setShowBoardPicker((v) => !v)}
                className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-indigo-600 hover:bg-indigo-500/10 dark:text-indigo-400"
              >
                <Plus className="h-3 w-3" /> Place on board
              </button>
            )}
          </div>

          {showBoardPicker && (
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/60 p-2">
              {availableBoardsToAdd.map((b) => (
                <button
                  key={b._id}
                  type="button"
                  onClick={async () => {
                    await placeObject({
                      boardId: b._id,
                      objectId: obj._id,
                      x: 160 + Math.round(Math.random() * 240),
                      y: 140 + Math.round(Math.random() * 180),
                    });
                    setShowBoardPicker(false);
                  }}
                  className="rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] px-2.5 py-1 text-xs hover:border-indigo-400"
                >
                  + {b.title}
                </button>
              ))}
            </div>
          )}

          {detail.boards.length === 0 ? (
            <div className="text-xs text-[var(--weft-ink-muted)]">
              Not placed on any whiteboard yet.
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {detail.boards.map((b) => {
                const cs = getColorStyle(b.color);
                return (
                  <button
                    key={b.placementId}
                    type="button"
                    onClick={() => jumpToBoard(b.boardId)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition hover:opacity-85",
                      cs.badge
                    )}
                  >
                    <span className={cn("h-2 w-2 rounded-full", cs.dot)} />
                    {b.title}
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Anytype Links & Backlinks */}
        <div className="space-y-2 pb-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--weft-ink-muted)]">
              <Link2 className="h-3.5 w-3.5" />
              Links & Backlinks (
              {detail.outgoingLinks.length + detail.backlinks.length})
            </span>
            <button
              type="button"
              onClick={() => setShowLinkPicker((v) => !v)}
              className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-indigo-600 hover:bg-indigo-500/10 dark:text-indigo-400"
            >
              <Plus className="h-3 w-3" /> Link object
            </button>
          </div>

          {showLinkPicker && (
            <div className="max-h-36 overflow-y-auto rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/60 p-1.5 space-y-0.5">
              {linkableObjects.map((o) => (
                <button
                  key={o._id}
                  type="button"
                  onClick={async () => {
                    await addLink({
                      sourceId: obj._id,
                      targetId: o._id,
                      label: "related to",
                    });
                    setShowLinkPicker(false);
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-xs hover:bg-[var(--weft-surface)]"
                >
                  <span className="truncate">{o.title}</span>
                  <span className="text-[10px] text-[var(--weft-ink-muted)]">
                    {o.typeSlug}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="space-y-1">
            {detail.outgoingLinks.map((l) => (
              <div
                key={l.linkId}
                className="flex items-center justify-between rounded-lg bg-[var(--weft-surface-muted)]/50 px-2.5 py-1.5 text-xs"
              >
                <button
                  type="button"
                  onClick={() => openObject(l.objectId)}
                  className="flex items-center gap-1.5 truncate text-left hover:text-indigo-600 dark:hover:text-indigo-400"
                >
                  <span className="text-[10.5px] text-[var(--weft-ink-muted)]">
                    → {l.label}
                  </span>
                  <span className="truncate font-medium">{l.title}</span>
                </button>
                <button
                  type="button"
                  onClick={() => removeLink({ linkId: l.linkId })}
                  className="text-[var(--weft-ink-muted)] hover:text-rose-500"
                >
                  ×
                </button>
              </div>
            ))}
            {detail.backlinks.map((l) => (
              <div
                key={l.linkId}
                className="flex items-center justify-between rounded-lg bg-[var(--weft-surface-muted)]/35 px-2.5 py-1.5 text-xs"
              >
                <button
                  type="button"
                  onClick={() => openObject(l.objectId)}
                  className="flex items-center gap-1.5 truncate text-left hover:text-indigo-600 dark:hover:text-indigo-400"
                >
                  <span className="text-[10.5px] text-[var(--weft-ink-muted)]">
                    ← {l.label}
                  </span>
                  <span className="truncate font-medium">{l.title}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
