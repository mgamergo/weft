"use client";

import { Database, Layers, Plus } from "lucide-react";
import { cn, getColorStyle } from "@/lib/utils";
import { ObjectIcon } from "@/lib/icons";
import type { ObjectTypeItem } from "./types";

interface TypeRailProps {
  types: ObjectTypeItem[];
  totalCount: number;
  activeTypeFilter: string | null;
  onSelectType: (slug: string | null) => void;
  onOpenNewType: () => void;
}

export function TypeRail({
  types,
  totalCount,
  activeTypeFilter,
  onSelectType,
  onOpenNewType,
}: TypeRailProps) {
  const builtInTypes = types.filter((t) => t.isBuiltIn);
  const customTypes = types.filter((t) => !t.isBuiltIn);

  const renderTypeRow = (t: ObjectTypeItem) => {
    const active = activeTypeFilter === t.slug;
    const style = getColorStyle(t.color);

    return (
      <button
        key={t._id}
        type="button"
        data-testid={`type-rail-${t.slug}`}
        onClick={() => onSelectType(t.slug)}
        className={cn(
          "group flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-[13px] transition-all",
          active
            ? "bg-[var(--weft-accent-soft)] font-medium text-indigo-700 dark:text-indigo-300 shadow-[inset_0_0_0_1px_rgba(79,70,229,0.18)]"
            : "text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
        )}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <ObjectIcon
              name={t.icon}
              className={cn(
                "h-3.5 w-3.5",
                active
                  ? "text-indigo-600 dark:text-indigo-400"
                  : "text-[var(--weft-ink-secondary)]"
              )}
            />
            <span
              className={cn(
                "absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full ring-2 ring-[var(--weft-surface)]",
                style.dot
              )}
            />
          </span>
          <span className="truncate">{t.pluralName || t.name}</span>
        </span>

        <span
          className={cn(
            "shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[11px]",
            active
              ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
              : "text-[var(--weft-ink-muted)] group-hover:text-[var(--weft-ink-secondary)]"
          )}
        >
          {t.count}
        </span>
      </button>
    );
  };

  return (
    <aside
      data-testid="objects-type-rail"
      className="flex h-full w-[224px] shrink-0 flex-col border-r border-[var(--weft-border)] bg-[var(--weft-surface)]/75 select-none"
    >
      {/* Space Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--weft-border)] px-3.5">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
            <Database className="h-3.5 w-3.5" />
          </div>
          <span className="text-[13px] font-semibold tracking-tight text-[var(--weft-ink)]">
            Object Space
          </span>
        </div>
        <span className="rounded-md bg-[var(--weft-surface-muted)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--weft-ink-muted)]">
          {types.length} types
        </span>
      </div>

      {/* Type List */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {/* All Objects */}
        <div>
          <button
            type="button"
            data-testid="type-rail-all"
            onClick={() => onSelectType(null)}
            className={cn(
              "group flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-[13px] transition-all",
              activeTypeFilter === null
                ? "bg-[var(--weft-accent-soft)] font-medium text-indigo-700 dark:text-indigo-300 shadow-[inset_0_0_0_1px_rgba(79,70,229,0.18)]"
                : "text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
            )}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)]">
                <Layers
                  className={cn(
                    "h-3.5 w-3.5",
                    activeTypeFilter === null
                      ? "text-indigo-600 dark:text-indigo-400"
                      : "text-[var(--weft-ink-muted)]"
                  )}
                />
              </span>
              <span className="truncate">All Objects</span>
            </span>
            <span
              className={cn(
                "shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[11px]",
                activeTypeFilter === null
                  ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                  : "text-[var(--weft-ink-muted)]"
              )}
            >
              {totalCount}
            </span>
          </button>
        </div>

        {/* Built-in Types */}
        {builtInTypes.length > 0 && (
          <div className="space-y-0.5">
            <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--weft-ink-muted)]">
              Core Types
            </div>
            {builtInTypes.map(renderTypeRow)}
          </div>
        )}

        {/* Custom Types */}
        {customTypes.length > 0 && (
          <div className="space-y-0.5">
            <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--weft-ink-muted)]">
              Custom Types
            </div>
            {customTypes.map(renderTypeRow)}
          </div>
        )}
      </div>

      {/* Footer: + New Type */}
      <div className="shrink-0 border-t border-[var(--weft-border)] p-2.5">
        <button
          type="button"
          data-testid="objects-new-type-btn"
          onClick={onOpenNewType}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--weft-border-strong)] bg-[var(--weft-surface-muted)]/60 px-3 py-2 text-xs font-medium text-[var(--weft-ink-secondary)] transition hover:border-indigo-400 hover:bg-[var(--weft-accent-soft)] hover:text-indigo-700 dark:hover:text-indigo-300"
        >
          <Plus className="h-3.5 w-3.5" />
          New Type
        </button>
      </div>
    </aside>
  );
}
