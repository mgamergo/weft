"use client";

import { useMutation } from "convex/react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Flame,
  History,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import {
  cn,
  formatRelativeDayLabel,
  getColorStyle,
} from "@/lib/utils";
import {
  type DayStreamItem,
  formatScoreTooltip,
  getScorePillStyle,
} from "./types";

interface CarriedOverCardProps {
  items: DayStreamItem[];
  todayStr: string;
  onOpenObject: (id: Id<"objects">) => void;
}

export function CarriedOverCard({
  items,
  todayStr,
  onOpenObject,
}: CarriedOverCardProps) {
  const toggleComplete = useMutation(api.objects.toggleComplete);
  const carryOverToDate = useMutation(api.objects.carryOverToDate);

  const [collapsed, setCollapsed] = useState(false);
  const [movingAll, setMovingAll] = useState(false);
  const [movingId, setMovingId] = useState<string | null>(null);

  if (items.length === 0) return null;

  const handleMoveAll = async () => {
    if (movingAll) return;
    setMovingAll(true);
    try {
      await carryOverToDate({
        ids: items.map((i) => i._id),
        targetDate: todayStr,
      });
    } finally {
      setMovingAll(false);
    }
  };

  const handleMoveOne = async (id: Id<"objects">) => {
    setMovingId(id);
    try {
      await carryOverToDate({
        ids: [id],
        targetDate: todayStr,
      });
    } finally {
      setMovingId(null);
    }
  };

  return (
    <section
      data-testid="today-carried-section"
      className="overflow-hidden rounded-2xl border border-amber-300/80 bg-gradient-to-b from-amber-50/85 to-amber-50/40 shadow-2xs dark:border-amber-500/35 dark:from-amber-950/35 dark:to-amber-950/15 weft-fade-in"
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-expanded={!collapsed}
          className="flex min-w-0 items-center gap-2 text-left transition hover:opacity-80"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300">
            <History className="h-3.5 w-3.5" />
          </span>
          <span className="text-[13.5px] font-semibold tracking-tight text-amber-950 dark:text-amber-100">
            Carried over from earlier days
          </span>
          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800 dark:bg-amber-400/20 dark:text-amber-200">
            {items.length}
          </span>
          <span className="text-amber-700/70 dark:text-amber-300/70">
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>
        </button>

        <button
          type="button"
          data-testid="today-carry-all-btn"
          disabled={movingAll}
          onClick={handleMoveAll}
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/60 bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-2xs transition hover:bg-amber-500 active:scale-[0.98] disabled:opacity-50 dark:border-amber-400/30 dark:bg-amber-500 dark:text-amber-950 dark:hover:bg-amber-400"
        >
          <span>{movingAll ? "Moving…" : "Move all to Today"}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Collapsible Carried-Over List */}
      {!collapsed && (
        <div className="divide-y divide-amber-200/70 border-t border-amber-200/70 bg-[var(--weft-surface)]/75 dark:divide-amber-500/15 dark:border-amber-500/20 dark:bg-[var(--weft-surface)]/45">
          {items.map((item) => {
            const originDate = item.scheduledDate ?? item.originalDate;
            const fromLabel = originDate
              ? formatRelativeDayLabel(originDate, todayStr)
              : "Earlier";
            const goalStyle = getColorStyle(item.goalColor);
            const isMoving = movingId === item._id;

            return (
              <div
                key={item._id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenObject(item._id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpenObject(item._id);
                  }
                }}
                className="group flex items-center gap-3 px-4 py-2.5 transition hover:bg-amber-50/70 dark:hover:bg-amber-500/10 cursor-pointer"
              >
                {/* Complete Checkbox */}
                <button
                  type="button"
                  aria-label={`Complete "${item.title}"`}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleComplete({ id: item._id });
                  }}
                  className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border-[1.5px] border-amber-500/70 bg-[var(--weft-surface)] text-transparent transition hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-600 dark:border-amber-400/50 dark:hover:border-emerald-400 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-300"
                >
                  <Check className="h-3 w-3" strokeWidth={2.75} />
                </button>

                {/* Title & Badges */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-[13.5px] font-medium text-[var(--weft-ink)]">
                      {item.title}
                    </span>

                    {/* From <date> pill */}
                    <span className="inline-flex items-center rounded-md border border-amber-200/90 bg-amber-100/70 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                      From {fromLabel}
                    </span>

                    {item.urgent && (
                      <span
                        title="Urgent"
                        className="inline-flex items-center gap-0.5 rounded-md border border-rose-200/80 bg-rose-50 px-1.5 py-0.5 text-[10.5px] font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                      >
                        <Flame className="h-2.5 w-2.5" />
                      </span>
                    )}

                    {item.important && (
                      <span
                        title="Important"
                        className="inline-flex items-center gap-0.5 rounded-md border border-amber-200/80 bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                      >
                        <AlertCircle className="h-2.5 w-2.5" />
                      </span>
                    )}

                    {/* Task Score Pill */}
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

                    {/* Goal Badge */}
                    {item.goalTitle && (
                      <span
                        className={cn(
                          "inline-flex max-w-[160px] items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-medium",
                          goalStyle.badge
                        )}
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 shrink-0 rounded-full",
                            goalStyle.dot
                          )}
                        />
                        <span className="truncate">{item.goalTitle}</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Single-item "→ Today" Button */}
                <button
                  type="button"
                  disabled={isMoving}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleMoveOne(item._id);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-300/80 bg-[var(--weft-surface)] px-2.5 py-1 text-[11.5px] font-medium text-amber-900 shadow-2xs transition hover:border-amber-400 hover:bg-amber-100/80 disabled:opacity-50 dark:border-amber-500/35 dark:bg-amber-950/50 dark:text-amber-200 dark:hover:bg-amber-500/25"
                >
                  <span>{isMoving ? "…" : "→ Today"}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
