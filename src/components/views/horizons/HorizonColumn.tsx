"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  CalendarRange,
  CheckSquare,
  Compass,
  Flag,
  Plus,
  SunMedium,
  Target,
  X,
} from "lucide-react";
import { Id } from "../../../../convex/_generated/dataModel";
import {
  cn,
  COLOR_OPTIONS,
  getColorStyle,
  SemanticColor,
} from "@/lib/utils";
import {
  HORIZON_LABELS,
  HorizonColumnConfig,
  HorizonId,
  HorizonItem,
} from "./types";
import { HorizonCard } from "./HorizonCard";

const COLUMN_ICONS: Record<HorizonId, typeof SunMedium> = {
  day: SunMedium,
  week: CalendarDays,
  month: CalendarRange,
  year: Flag,
  life: Compass,
};

interface HorizonColumnProps {
  config: HorizonColumnConfig;
  periodLabel: string;
  periodValue: string;
  items: HorizonItem[];
  goals: HorizonItem[];
  activeLineageGoalId: string | null;
  focusedGoalId: string | null;
  lineageIds: Set<string>;
  draggingItemId: string | null;
  draggingFromHorizon: HorizonId | null;
  isDropTarget: boolean;
  onDragStart: (e: React.DragEvent, item: HorizonItem, from: HorizonId) => void;
  onDragEnd: () => void;
  onDragOverColumn: (e: React.DragEvent, horizon: HorizonId) => void;
  onDragLeaveColumn: (e: React.DragEvent, horizon: HorizonId) => void;
  onDropOnColumn: (e: React.DragEvent, horizon: HorizonId) => void;
  onOpenObject: (id: Id<"objects">) => void;
  onToggleComplete: (id: Id<"objects">) => void;
  onMoveHorizon: (id: Id<"objects">, targetHorizon: HorizonId) => void;
  onIncrementTarget: (item: HorizonItem, delta: number) => Promise<void> | void;
  onHoverGoal: (goalId: string | null) => void;
  onToggleFocusGoal: (goalId: string) => void;
  onQuickAdd: (payload: {
    title: string;
    kind: "todo" | "goal";
    horizon: HorizonId;
    horizonPeriod: string;
    goalId?: Id<"objects">;
    color?: SemanticColor;
  }) => Promise<void>;
}

export function HorizonColumn({
  config,
  periodLabel,
  periodValue,
  items,
  goals,
  activeLineageGoalId,
  focusedGoalId,
  lineageIds,
  draggingItemId,
  draggingFromHorizon,
  isDropTarget,
  onDragStart,
  onDragEnd,
  onDragOverColumn,
  onDragLeaveColumn,
  onDropOnColumn,
  onOpenObject,
  onToggleComplete,
  onMoveHorizon,
  onIncrementTarget,
  onHoverGoal,
  onToggleFocusGoal,
  onQuickAdd,
}: HorizonColumnProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [draftKind, setDraftKind] = useState<"todo" | "goal">(
    config.defaultKind
  );
  const [parentGoalId, setParentGoalId] = useState<string>("");
  const [draftColor, setDraftColor] = useState<SemanticColor>(
    config.defaultColor
  );
  const [submitting, setSubmitting] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const Icon = COLUMN_ICONS[config.id];

  const openComposer = () => {
    setDraftKind(config.defaultKind);
    setParentGoalId(focusedGoalId ?? "");
    setDraftColor(config.defaultColor);
    setComposerOpen(true);
  };

  useEffect(() => {
    if (!composerOpen) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 10);
    return () => clearTimeout(timer);
  }, [composerOpen]);

  const doneCount = items.filter((i) => i.status === "done").length;
  const isValidDropTarget =
    isDropTarget && draggingFromHorizon !== null && draggingFromHorizon !== config.id;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await onQuickAdd({
        title: trimmed,
        kind: draftKind,
        horizon: config.id,
        horizonPeriod: periodValue,
        goalId: parentGoalId ? (parentGoalId as Id<"objects">) : undefined,
        color: draftKind === "goal" ? draftColor : undefined,
      });
      setTitle("");
      inputRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      data-testid={`horizon-col-${config.id}`}
      onDragOver={(e) => onDragOverColumn(e, config.id)}
      onDragLeave={(e) => onDragLeaveColumn(e, config.id)}
      onDrop={(e) => onDropOnColumn(e, config.id)}
      className={cn(
        "relative flex h-full min-w-[272px] flex-1 flex-col overflow-hidden rounded-2xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/55 transition-all duration-150",
        isValidDropTarget && ["ring-2 shadow-lg", config.dropRing, config.dropBg]
      )}
    >
      {/* Subtle color-coded top accent rule */}
      <div
        aria-hidden="true"
        className={cn("h-[3px] w-full shrink-0 bg-gradient-to-r", config.accentGradient)}
      />

      {/* Column Header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--weft-border)] bg-[var(--weft-surface)]/80 px-3.5 py-2.5 backdrop-blur-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--weft-surface-muted)]",
              config.accentText
            )}
          >
            <Icon className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <h3 className="text-[13.5px] font-semibold tracking-tight text-[var(--weft-ink)]">
                {config.title}
              </h3>
              <span className="truncate font-mono text-[11px] font-medium text-[var(--weft-ink-muted)]">
                {periodLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {doneCount > 0 && (
            <span
              title={`${doneCount} completed`}
              className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-emerald-700 dark:text-emerald-300"
            >
              {doneCount}✓
            </span>
          )}
          <span className="flex h-5 min-w-[22px] items-center justify-center rounded-full bg-[var(--weft-surface-muted)] px-1.5 font-mono text-[11px] font-semibold tabular-nums text-[var(--weft-ink-secondary)]">
            {items.length}
          </span>
        </div>
      </div>

      {/* Scrollable Card Stack */}
      <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-2.5">
        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--weft-border)] px-4 py-8 text-center">
            <Icon className="mb-1.5 h-5 w-5 text-[var(--weft-ink-muted)]/60" />
            <p className="text-xs font-medium text-[var(--weft-ink-secondary)]">
              No {config.title.toLowerCase()} items yet
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--weft-ink-muted)]">
              Drop a card here or add below
            </p>
          </div>
        ) : (
          items.map((item) => {
            const lineageState = !activeLineageGoalId
              ? "idle"
              : lineageIds.has(item._id)
                ? "highlighted"
                : "dimmed";

            return (
              <HorizonCard
                key={item._id}
                item={item}
                columnId={config.id}
                lineageState={lineageState}
                isFocusedRoot={focusedGoalId === item._id}
                isDragging={draggingItemId === item._id}
                onOpen={onOpenObject}
                onToggleComplete={onToggleComplete}
                onMoveHorizon={onMoveHorizon}
                onIncrementTarget={onIncrementTarget}
                onHoverGoal={onHoverGoal}
                onToggleFocusGoal={onToggleFocusGoal}
                onDragStart={onDragStart}
                onDragEnd={onDragEnd}
              />
            );
          })
        )}

        {/* Drop target cue */}
        {isValidDropTarget && (
          <div className="flex items-center justify-center rounded-xl border-2 border-dashed border-[var(--weft-accent)]/50 bg-[var(--weft-accent-soft)] py-3 text-xs font-medium text-[var(--weft-accent)] weft-fade-in">
            Drop to move to {config.title}
          </div>
        )}
      </div>

      {/* Inline Quick-Add Footer */}
      <div className="shrink-0 border-t border-[var(--weft-border)] bg-[var(--weft-surface)]/75 p-2">
        {!composerOpen ? (
          <button
            type="button"
            data-testid={`horizon-add-btn-${config.id}`}
            onClick={openComposer}
            className="flex w-full items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add to {config.title}</span>
          </button>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-2 rounded-xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] p-2.5 shadow-sm weft-fade-in"
          >
            {/* Kind toggle (Task vs Goal) + Close */}
            <div className="flex items-center justify-between gap-1">
              <div className="inline-flex rounded-lg bg-[var(--weft-surface-muted)] p-0.5">
                <button
                  type="button"
                  onClick={() => setDraftKind("todo")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition",
                    draftKind === "todo"
                      ? "bg-[var(--weft-surface)] text-[var(--weft-ink)] shadow-2xs"
                      : "text-[var(--weft-ink-muted)] hover:text-[var(--weft-ink)]"
                  )}
                >
                  <CheckSquare className="h-3 w-3" />
                  Task
                </button>
                <button
                  type="button"
                  onClick={() => setDraftKind("goal")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition",
                    draftKind === "goal"
                      ? "bg-[var(--weft-surface)] text-[var(--weft-ink)] shadow-2xs"
                      : "text-[var(--weft-ink-muted)] hover:text-[var(--weft-ink)]"
                  )}
                >
                  <Target className="h-3 w-3" />
                  Goal
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setComposerOpen(false);
                  setTitle("");
                }}
                aria-label="Cancel add"
                className="rounded-md p-1 text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Title input */}
            <input
              ref={inputRef}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  setComposerOpen(false);
                  setTitle("");
                }
              }}
              placeholder={
                draftKind === "goal"
                  ? `New ${config.title} goal…`
                  : `New task for ${config.title.toLowerCase()}…`
              }
              className="w-full rounded-lg border border-[var(--weft-border)] bg-[var(--weft-bg)] px-2.5 py-1.5 text-xs text-[var(--weft-ink)] placeholder:text-[var(--weft-ink-muted)] focus:border-[var(--weft-accent)] focus:outline-none"
            />

            {/* Parent Goal selector */}
            <select
              value={parentGoalId}
              onChange={(e) => setParentGoalId(e.target.value)}
              aria-label="Link to parent goal"
              className="w-full truncate rounded-lg border border-[var(--weft-border)] bg-[var(--weft-bg)] px-2 py-1 text-[11px] text-[var(--weft-ink-secondary)] focus:border-[var(--weft-accent)] focus:outline-none"
            >
              <option value="">No parent goal</option>
              {goals.map((g) => {
                const hLabel = g.horizon
                  ? HORIZON_LABELS[g.horizon as HorizonId]
                  : "Goal";
                return (
                  <option key={g._id} value={g._id}>
                    [{hLabel}] {g.title}
                  </option>
                );
              })}
            </select>

            {/* Goal color selector + submit */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              {draftKind === "goal" ? (
                <div className="flex items-center gap-1">
                  {COLOR_OPTIONS.slice(0, 6).map((c) => {
                    const style = getColorStyle(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setDraftColor(c)}
                        title={c}
                        aria-label={`Goal color ${c}`}
                        className={cn(
                          "h-4 w-4 rounded-full transition-transform",
                          style.dot,
                          draftColor === c
                            ? "scale-110 ring-2 ring-[var(--weft-ink)]/40 ring-offset-1 ring-offset-[var(--weft-surface)]"
                            : "opacity-65 hover:opacity-100"
                        )}
                      />
                    );
                  })}
                </div>
              ) : (
                <span className="text-[10.5px] text-[var(--weft-ink-muted)]">
                  Enter to save
                </span>
              )}

              <button
                type="submit"
                disabled={!title.trim() || submitting}
                className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs transition hover:bg-indigo-500 disabled:opacity-45"
              >
                {submitting ? "Adding…" : "Add"}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
