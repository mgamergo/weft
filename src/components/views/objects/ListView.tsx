"use client";

import {
  CheckCircle2,
  Circle,
  ExternalLink,
  LayoutGrid,
  Pin,
  Sparkles,
  Star,
  Target,
} from "lucide-react";
import type { Id } from "../../../../convex/_generated/dataModel";
import { cn, extractDomain, getColorStyle } from "@/lib/utils";
import { ObjectIcon } from "@/lib/icons";
import { PropertyBadge } from "./PropertyCell";
import {
  formatRelativeTime,
  getStatusMeta,
  STATUS_OPTIONS,
  type ActiveStatus,
  type EnrichedObject,
  type ObjectTypeItem,
} from "./types";

interface ListViewProps {
  objects: EnrichedObject[];
  typeMap: Map<string, ObjectTypeItem>;
  onOpenObject: (id: Id<"objects">) => void;
  onToggleComplete: (id: Id<"objects">) => void;
  onUpdateStatus: (id: Id<"objects">, status: ActiveStatus) => void;
}

export function ListView({
  objects,
  typeMap,
  onOpenObject,
  onToggleComplete,
  onUpdateStatus,
}: ListViewProps) {
  return (
    <div
      data-testid="objects-panel-list"
      className="h-full overflow-y-auto px-5 py-4"
    >
      <div className="mx-auto max-w-5xl divide-y divide-[var(--weft-border)] overflow-hidden rounded-2xl border border-[var(--weft-border)] bg-[var(--weft-surface)] shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        {objects.map((obj) => {
          const typeDef = typeMap.get(obj.typeSlug);
          const typeStyle = getColorStyle(typeDef?.color ?? obj.color);
          const statusMeta = getStatusMeta(obj.status);
          const goalStyle = getColorStyle(obj.goalColor);
          const isDone = obj.status === "done";
          const isTaskLike =
            obj.kind === "todo" ||
            obj.kind === "reminder" ||
            obj.typeSlug === "task";
          const populatedProps = (typeDef?.properties ?? []).filter(
            (p) =>
              obj.properties?.[p.key] !== undefined &&
              obj.properties?.[p.key] !== ""
          );

          return (
            <div
              key={obj._id}
              data-testid="objects-row"
              onClick={() => onOpenObject(obj._id)}
              className="group flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-[var(--weft-surface-hover)]/65"
            >
              {/* Left side: complete + type icon + title + url */}
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleComplete(obj._id);
                  }}
                  title={isDone ? "Mark open" : "Mark done"}
                  className={cn(
                    "shrink-0 transition",
                    isDone
                      ? "text-emerald-500"
                      : "text-[var(--weft-ink-muted)]/60 hover:text-indigo-500"
                  )}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <Circle className="h-4 w-4" />
                  )}
                </button>

                <span
                  title={typeDef?.name ?? obj.typeSlug}
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border",
                    typeStyle.badge
                  )}
                >
                  <ObjectIcon name={typeDef?.icon} className="h-3.5 w-3.5" />
                </span>

                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <span
                    className={cn(
                      "truncate text-[13px] font-medium text-[var(--weft-ink)] group-hover:text-indigo-600 dark:group-hover:text-indigo-300",
                      isDone && "line-through opacity-60"
                    )}
                  >
                    {obj.title}
                  </span>
                  {obj.pinned && (
                    <Pin className="h-3 w-3 shrink-0 text-indigo-500" />
                  )}
                  {obj.starred && (
                    <Star
                      className="h-3 w-3 shrink-0 text-amber-500"
                      fill="currentColor"
                    />
                  )}
                  {obj.url && (
                    <span className="hidden items-center gap-1 rounded bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-700 sm:inline-flex dark:text-sky-300">
                      <ExternalLink className="h-2.5 w-2.5" />
                      {extractDomain(obj.url)}
                    </span>
                  )}
                </div>
              </div>

              {/* Right side: properties, goal, score, boards, status, updated */}
              <div className="flex shrink-0 items-center gap-2">
                <div className="hidden items-center gap-1.5 md:flex">
                  {populatedProps.slice(0, 2).map((prop) => (
                    <PropertyBadge
                      key={prop.key}
                      prop={prop}
                      value={obj.properties?.[prop.key]}
                    />
                  ))}
                </div>

                {obj.goalTitle && (
                  <span
                    className={cn(
                      "hidden max-w-[125px] items-center gap-1 truncate rounded-full border px-2 py-0.5 text-[10px] font-medium lg:inline-flex",
                      goalStyle.badge
                    )}
                  >
                    <Target className="h-2.5 w-2.5 shrink-0" />
                    <span className="truncate">{obj.goalTitle}</span>
                  </span>
                )}

                {isTaskLike && obj.taskScore > 0 && (
                  <span
                    title="Task Score"
                    className="hidden items-center gap-0.5 rounded-md bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 sm:inline-flex dark:text-indigo-300"
                  >
                    <Sparkles className="h-2.5 w-2.5" />
                    {obj.taskScore.toFixed(1)}
                  </span>
                )}

                {obj.boardCount > 0 && (
                  <span className="hidden items-center gap-1 rounded-full bg-[var(--weft-surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--weft-ink-secondary)] sm:inline-flex">
                    <LayoutGrid className="h-2.5 w-2.5 text-indigo-500" />
                    {obj.boardCount}
                  </span>
                )}

                {/* Tags */}
                {obj.tags.length > 0 && (
                  <div className="hidden items-center gap-1 xl:flex">
                    {obj.tags.slice(0, 2).map((tag) => (
                      <span
                        key={tag}
                        className="rounded bg-[var(--weft-surface-muted)] px-1.5 py-0.5 text-[10px] text-[var(--weft-ink-muted)]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Inline Status Selector */}
                <div
                  className="relative inline-flex items-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span
                    className={cn(
                      "pointer-events-none absolute left-2 h-1.5 w-1.5 rounded-full",
                      statusMeta.dotClass
                    )}
                  />
                  <select
                    aria-label={`Status for ${obj.title}`}
                    value={obj.status === "archived" ? "open" : obj.status}
                    onChange={(e) =>
                      onUpdateStatus(obj._id, e.target.value as ActiveStatus)
                    }
                    className={cn(
                      "cursor-pointer appearance-none rounded-full border py-0.5 pr-4 pl-4 text-[10px] font-medium outline-none transition hover:brightness-95",
                      statusMeta.pillClass
                    )}
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <span className="w-[54px] text-right font-mono text-[10px] text-[var(--weft-ink-muted)]">
                  {formatRelativeTime(obj.updatedAt)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
