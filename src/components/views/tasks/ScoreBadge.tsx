"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { EnrichedTask } from "./types";

interface ScoreBadgeProps {
  score: number;
  breakdown: EnrichedTask["scoreBreakdown"];
  compact?: boolean;
}

function getScoreTier(score: number) {
  if (score >= 7.5) {
    return {
      label: "Top Priority",
      pill: "bg-amber-500/15 text-amber-700 border-amber-400/45 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/35",
      dot: "bg-amber-500",
    };
  }
  if (score >= 5.0) {
    return {
      label: "High Leverage",
      pill: "bg-indigo-500/12 text-indigo-700 border-indigo-400/40 dark:bg-indigo-400/15 dark:text-indigo-300 dark:border-indigo-400/35",
      dot: "bg-indigo-500",
    };
  }
  if (score >= 3.0) {
    return {
      label: "Focused Action",
      pill: "bg-sky-500/10 text-sky-700 border-sky-300/50 dark:bg-sky-400/15 dark:text-sky-300 dark:border-sky-400/30",
      dot: "bg-sky-500",
    };
  }
  return {
    label: "Steady",
    pill: "bg-[var(--weft-surface-muted)] text-[var(--weft-ink-secondary)] border-[var(--weft-border)]",
    dot: "bg-zinc-400",
  };
}

export function ScoreBadge({ score, breakdown, compact = false }: ScoreBadgeProps) {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; above: boolean } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const open = hovered || pinned;
  const tier = getScoreTier(score);

  useEffect(() => {
    if (!open || !buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const estimatedHeight = 160;
    const above = rect.bottom + estimatedHeight > window.innerHeight - 16;
    const left = Math.max(
      12,
      Math.min(rect.left, window.innerWidth - 272)
    );
    setPos({
      top: above ? rect.top - 8 : rect.bottom + 8,
      left,
      above,
    });
  }, [open]);

  useEffect(() => {
    if (!pinned) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        buttonRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setPinned(false);
    };
    window.addEventListener("mousedown", handleOutside);
    return () => window.removeEventListener("mousedown", handleOutside);
  }, [pinned]);

  const factorsSummary = breakdown.factors
    .map((f) => `${f.label} +${f.points.toFixed(1)}`)
    .join(" · ");

  return (
    <div
      className="relative inline-flex shrink-0"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        ref={buttonRef}
        type="button"
        data-testid={compact ? undefined : "task-score-badge"}
        onClick={(e) => {
          e.stopPropagation();
          setPinned((p) => !p);
        }}
        title={
          factorsSummary
            ? `Task Score ${score.toFixed(1)} — ${factorsSummary}`
            : `Task Score ${score.toFixed(1)} (Base +1.0)`
        }
        className={cn(
          "inline-flex items-center gap-1 rounded-full border font-mono tabular-nums font-semibold transition select-none",
          compact
            ? "px-1.5 py-0.5 text-[10px] leading-none"
            : "px-2 py-0.5 text-[11px] leading-tight shadow-[0_1px_0_rgba(0,0,0,0.02)] hover:brightness-95 dark:hover:brightness-110",
          tier.pill
        )}
      >
        <span className={cn("h-1.5 w-1.5 rounded-full", tier.dot)} />
        <span>{score.toFixed(1)}</span>
      </button>

      {open && pos && (
        <div
          ref={popoverRef}
          role="tooltip"
          onClick={(e) => e.stopPropagation()}
          style={{
            position: "fixed",
            left: pos.left,
            top: pos.top,
            transform: pos.above ? "translateY(-100%)" : "none",
          }}
          className="z-50 w-[256px] rounded-xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] p-3 text-left shadow-xl shadow-black/10 dark:shadow-black/40 weft-fade-in"
        >
          <div className="mb-2 flex items-center justify-between border-b border-[var(--weft-border)] pb-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span className="text-[12px] font-semibold text-[var(--weft-ink)]">
                Task Score
              </span>
              <span className="rounded-md bg-[var(--weft-surface-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--weft-ink-secondary)]">
                {tier.label}
              </span>
            </div>
            <span className="font-mono text-[13px] font-bold tabular-nums text-[var(--weft-ink)]">
              {score.toFixed(1)}
            </span>
          </div>

          <div className="space-y-1 text-[11.5px]">
            <div className="flex items-center justify-between text-[var(--weft-ink-muted)]">
              <span>Base score</span>
              <span className="font-mono tabular-nums">
                +{breakdown.base.toFixed(1)}
              </span>
            </div>

            {breakdown.factors.length === 0 ? (
              <div className="pt-1 text-[11px] italic text-[var(--weft-ink-muted)]">
                Mark Urgent, Important, or link a Goal to boost priority.
              </div>
            ) : (
              breakdown.factors.map((factor, i) => (
                <div
                  key={`${factor.label}-${i}`}
                  className="flex items-center justify-between text-[var(--weft-ink-secondary)]"
                >
                  <span>{factor.label}</span>
                  <span className="font-mono font-medium tabular-nums text-indigo-600 dark:text-indigo-300">
                    +{factor.points.toFixed(1)}
                  </span>
                </div>
              ))
            )}
          </div>

          {factorsSummary && (
            <div className="mt-2 border-t border-[var(--weft-border)] pt-1.5 text-[10.5px] leading-snug text-[var(--weft-ink-muted)]">
              {factorsSummary}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
