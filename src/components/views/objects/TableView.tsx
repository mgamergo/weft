"use client";

import {
  CheckCircle2,
  Circle,
  ExternalLink,
  LayoutGrid,
  Pin,
  Star,
  Target,
} from "lucide-react";
import type { Id } from "../../../../convex/_generated/dataModel";
import { cn, extractDomain, getColorStyle } from "@/lib/utils";
import { ObjectIcon } from "@/lib/icons";
import { PropertyCell } from "./PropertyCell";
import {
  getStatusMeta,
  STATUS_OPTIONS,
  type ActiveStatus,
  type EnrichedObject,
  type ObjectTypeItem,
} from "./types";

interface TableViewProps {
  objects: EnrichedObject[];
  selectedType: ObjectTypeItem | null;
  typeMap: Map<string, ObjectTypeItem>;
  onOpenObject: (id: Id<"objects">) => void;
  onToggleComplete: (id: Id<"objects">) => void;
  onUpdateStatus: (id: Id<"objects">, status: ActiveStatus) => void;
  onUpdateProperty: (
    obj: EnrichedObject,
    key: string,
    value: unknown
  ) => void;
}

export function TableView({
  objects,
  selectedType,
  typeMap,
  onOpenObject,
  onToggleComplete,
  onUpdateStatus,
  onUpdateProperty,
}: TableViewProps) {
  const customProps = selectedType?.properties ?? [];

  return (
    <div
      data-testid="objects-panel-table"
      className="h-full overflow-auto px-5 py-4"
    >
      <div className="overflow-x-auto rounded-2xl border border-[var(--weft-border)] bg-[var(--weft-surface)] shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <table className="w-full min-w-[740px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/75 text-[11px] font-semibold uppercase tracking-wider text-[var(--weft-ink-muted)]">
              <th className="sticky top-0 z-10 min-w-[220px] max-w-[300px] bg-[var(--weft-surface-muted)]/95 px-3 py-2.5 backdrop-blur-xs">
                Title
              </th>
              <th className="sticky top-0 z-10 w-[104px] bg-[var(--weft-surface-muted)]/95 px-2.5 py-2.5 backdrop-blur-xs">
                Type
              </th>
              <th className="sticky top-0 z-10 w-[116px] bg-[var(--weft-surface-muted)]/95 px-2.5 py-2.5 backdrop-blur-xs">
                Status
              </th>
              {customProps.map((prop) => (
                <th
                  key={prop.key}
                  className="sticky top-0 z-10 min-w-[120px] bg-[var(--weft-surface-muted)]/95 px-2.5 py-2.5 backdrop-blur-xs"
                >
                  <span className="inline-flex items-center gap-1">
                    {prop.label}
                  </span>
                </th>
              ))}
              <th className="sticky top-0 z-10 w-[148px] bg-[var(--weft-surface-muted)]/95 px-2.5 py-2.5 backdrop-blur-xs">
                Goal
              </th>
              <th className="sticky top-0 z-10 w-[68px] bg-[var(--weft-surface-muted)]/95 px-2 py-2.5 text-center backdrop-blur-xs">
                Boards
              </th>
              <th className="sticky top-0 z-10 min-w-[125px] bg-[var(--weft-surface-muted)]/95 px-2.5 py-2.5 backdrop-blur-xs">
                Tags
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--weft-border)]">
            {objects.map((obj) => {
              const typeDef = typeMap.get(obj.typeSlug);
              const typeStyle = getColorStyle(typeDef?.color ?? obj.color);
              const statusMeta = getStatusMeta(obj.status);
              const goalStyle = getColorStyle(obj.goalColor);
              const isDone = obj.status === "done";

              return (
                <tr
                  key={obj._id}
                  data-testid="objects-row"
                  onClick={() => onOpenObject(obj._id)}
                  className="group cursor-pointer transition-colors hover:bg-[var(--weft-surface-hover)]/65"
                >
                  {/* Title */}
                  <td className="max-w-[280px] px-3 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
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
                            ? "text-emerald-500 hover:text-emerald-600"
                            : "text-[var(--weft-ink-muted)]/60 hover:text-indigo-500"
                        )}
                      >
                        {isDone ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          <Circle className="h-4 w-4" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "truncate text-[13px] font-medium text-[var(--weft-ink)] group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors",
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
                        </div>
                        {obj.url && (
                          <div className="mt-0.5 flex items-center gap-1 text-[11px] text-sky-600 dark:text-sky-400">
                            <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                            <span className="truncate">
                              {extractDomain(obj.url)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Type Badge */}
                  <td className="px-2.5 py-2.5">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
                        typeStyle.badge
                      )}
                    >
                      <ObjectIcon
                        name={typeDef?.icon}
                        className="h-3 w-3 shrink-0"
                      />
                      {typeDef?.name ?? obj.typeSlug}
                    </span>
                  </td>

                  {/* Inline Status Pill */}
                  <td
                    className="px-2.5 py-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="relative inline-flex items-center">
                      <span
                        className={cn(
                          "pointer-events-none absolute left-2 h-1.5 w-1.5 rounded-full",
                          statusMeta.dotClass
                        )}
                      />
                      <select
                        aria-label={`Status for ${obj.title}`}
                        value={
                          obj.status === "archived" ? "open" : obj.status
                        }
                        onChange={(e) =>
                          onUpdateStatus(
                            obj._id,
                            e.target.value as ActiveStatus
                          )
                        }
                        className={cn(
                          "cursor-pointer appearance-none rounded-full border py-0.5 pr-5 pl-4.5 text-[11px] font-medium outline-none transition hover:brightness-95 focus:ring-2 focus:ring-indigo-500/30",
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
                  </td>

                  {/* Dynamic Custom Properties */}
                  {customProps.map((prop) => (
                    <td key={prop.key} className="px-3 py-2.5">
                      <PropertyCell
                        prop={prop}
                        value={obj.properties?.[prop.key]}
                        onChange={(val) =>
                          onUpdateProperty(obj, prop.key, val)
                        }
                      />
                    </td>
                  ))}

                  {/* Goal Pill */}
                  <td className="px-2.5 py-2.5">
                    {obj.goalTitle && obj.goalId ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenObject(obj.goalId!);
                        }}
                        className={cn(
                          "inline-flex max-w-[136px] items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition hover:brightness-95",
                          goalStyle.badge
                        )}
                        title={obj.goalTitle}
                      >
                        <Target className="h-3 w-3 shrink-0" />
                        <span className="truncate">{obj.goalTitle}</span>
                      </button>
                    ) : (
                      <span className="text-[var(--weft-ink-muted)]/60">—</span>
                    )}
                  </td>

                  {/* Boards Count */}
                  <td className="px-2 py-2.5 text-center">
                    {obj.boardCount > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--weft-border)] bg-[var(--weft-surface-muted)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--weft-ink-secondary)]">
                        <LayoutGrid className="h-3 w-3 text-indigo-500" />
                        {obj.boardCount}
                      </span>
                    ) : (
                      <span className="text-[var(--weft-ink-muted)]/50">0</span>
                    )}
                  </td>

                  {/* Tags */}
                  <td className="px-3 py-2.5">
                    {obj.tags.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1">
                        {obj.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-[var(--weft-surface-muted)] px-1.5 py-0.5 text-[11px] text-[var(--weft-ink-secondary)]"
                          >
                            #{tag}
                          </span>
                        ))}
                        {obj.tags.length > 3 && (
                          <span className="text-[10px] text-[var(--weft-ink-muted)]">
                            +{obj.tags.length - 3}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-[var(--weft-ink-muted)]/50">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
