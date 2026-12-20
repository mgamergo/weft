"use client";

import {
  CheckCircle2,
  Circle,
  Columns3,
  GripVertical,
  LayoutGrid,
  Plus,
  Target,
} from "lucide-react";
import { useState } from "react";
import type { Id } from "../../../../convex/_generated/dataModel";
import { cn, getColorStyle } from "@/lib/utils";
import { ObjectIcon } from "@/lib/icons";
import { PropertyBadge } from "./PropertyCell";
import {
  getSelectChipStyle,
  STATUS_OPTIONS,
  type ActiveStatus,
  type EnrichedObject,
  type ObjectTypeItem,
  type PropertyDef,
} from "./types";

interface BoardViewProps {
  objects: EnrichedObject[];
  selectedType: ObjectTypeItem | null;
  typeMap: Map<string, ObjectTypeItem>;
  groupBy: "status" | "property";
  selectProp: PropertyDef | null;
  onChangeGroupBy: (mode: "status" | "property") => void;
  onOpenObject: (id: Id<"objects">) => void;
  onToggleComplete: (id: Id<"objects">) => void;
  onUpdateStatus: (id: Id<"objects">, status: ActiveStatus) => void;
  onUpdateProperty: (
    obj: EnrichedObject,
    key: string,
    value: unknown
  ) => void;
  onQuickCreateInColumn: (opts: {
    status?: ActiveStatus;
    propertyPatch?: Record<string, unknown>;
  }) => void;
}

interface BoardColumn {
  key: string;
  label: string;
  dotClass?: string;
  chipClass?: string;
  items: EnrichedObject[];
  statusValue?: ActiveStatus;
  propertyValue?: string;
}

export function BoardView({
  objects,
  selectedType,
  typeMap,
  groupBy,
  selectProp,
  onChangeGroupBy,
  onOpenObject,
  onToggleComplete,
  onUpdateStatus,
  onUpdateProperty,
  onQuickCreateInColumn,
}: BoardViewProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);

  const effectiveGroupBy =
    groupBy === "property" && selectProp ? "property" : "status";

  const columns: BoardColumn[] =
    effectiveGroupBy === "property" && selectProp
      ? [
          ...(selectProp.options ?? []).map((opt) => ({
            key: `prop:${opt}`,
            label: opt,
            chipClass: getSelectChipStyle(opt, selectProp.options),
            propertyValue: opt,
            items: objects.filter(
              (o) => String(o.properties?.[selectProp.key] ?? "") === opt
            ),
          })),
          {
            key: "prop:__unassigned__",
            label: "Unassigned",
            dotClass: "bg-zinc-400",
            propertyValue: "",
            items: objects.filter((o) => {
              const val = String(o.properties?.[selectProp.key] ?? "");
              return !val || !(selectProp.options ?? []).includes(val);
            }),
          },
        ]
      : STATUS_OPTIONS.map((st) => ({
          key: `status:${st.value}`,
          label: st.label,
          dotClass: st.dotClass,
          statusValue: st.value,
          items: objects.filter((o) => o.status === st.value),
        }));

  const handleDragStart = (e: React.DragEvent, obj: EnrichedObject) => {
    setDraggingId(obj._id);
    e.dataTransfer.setData("text/plain", obj._id);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDragOverCol(null);
  };

  const handleDrop = (e: React.DragEvent, col: BoardColumn) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData("text/plain") || draggingId;
    setDraggingId(null);
    setDragOverCol(null);
    if (!droppedId) return;

    const targetObj = objects.find((o) => o._id === droppedId);
    if (!targetObj) return;

    if (effectiveGroupBy === "status" && col.statusValue) {
      if (targetObj.status !== col.statusValue) {
        onUpdateStatus(targetObj._id, col.statusValue);
      }
    } else if (
      effectiveGroupBy === "property" &&
      selectProp &&
      col.propertyValue !== undefined
    ) {
      const current = String(targetObj.properties?.[selectProp.key] ?? "");
      if (current !== col.propertyValue) {
        onUpdateProperty(targetObj, selectProp.key, col.propertyValue);
      }
    }
  };

  return (
    <div
      data-testid="objects-panel-board"
      className="flex h-full flex-col overflow-hidden"
    >
      {/* Optional Group-by switcher when active Type has a select property */}
      {selectProp && (
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--weft-border)] bg-[var(--weft-surface)]/50 px-5 py-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="flex items-center gap-1.5 text-[var(--weft-ink-muted)]">
              <Columns3 className="h-3.5 w-3.5" />
              Group columns by:
            </span>
            <div className="inline-flex rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface-muted)] p-0.5">
              <button
                type="button"
                onClick={() => onChangeGroupBy("status")}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11px] font-medium transition",
                  effectiveGroupBy === "status"
                    ? "bg-[var(--weft-surface)] text-[var(--weft-ink)] shadow-2xs"
                    : "text-[var(--weft-ink-secondary)] hover:text-[var(--weft-ink)]"
                )}
              >
                Status
              </button>
              <button
                type="button"
                onClick={() => onChangeGroupBy("property")}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11px] font-medium transition",
                  effectiveGroupBy === "property"
                    ? "bg-[var(--weft-surface)] text-[var(--weft-ink)] shadow-2xs"
                    : "text-[var(--weft-ink-secondary)] hover:text-[var(--weft-ink)]"
                )}
              >
                {selectProp.label}
              </button>
            </div>
          </div>
          <span className="text-[11px] text-[var(--weft-ink-muted)]">
            Drag cards between columns to update live
          </span>
        </div>
      )}

      {/* Horizontal Columns */}
      <div className="flex flex-1 gap-4 overflow-x-auto px-5 py-4">
        {columns.map((col) => {
          const isOver = dragOverCol === col.key;
          return (
            <div
              key={col.key}
              data-testid={`board-column-${col.key}`}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (dragOverCol !== col.key) setDragOverCol(col.key);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setDragOverCol(null);
                }
              }}
              onDrop={(e) => handleDrop(e, col)}
              className={cn(
                "flex h-full w-[300px] shrink-0 flex-col rounded-2xl border bg-[var(--weft-surface-muted)]/55 transition-all",
                isOver
                  ? "border-indigo-400 bg-indigo-500/[0.06] ring-2 ring-indigo-500/25"
                  : "border-[var(--weft-border)]"
              )}
            >
              {/* Column Header */}
              <div className="flex shrink-0 items-center justify-between px-3.5 py-3">
                <div className="flex items-center gap-2 min-w-0">
                  {col.chipClass ? (
                    <span
                      className={cn(
                        "truncate rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                        col.chipClass
                      )}
                    >
                      {col.label}
                    </span>
                  ) : (
                    <>
                      <span
                        className={cn(
                          "h-2 w-2 shrink-0 rounded-full",
                          col.dotClass ?? "bg-zinc-400"
                        )}
                      />
                      <span className="truncate text-[13px] font-semibold text-[var(--weft-ink)]">
                        {col.label}
                      </span>
                    </>
                  )}
                  <span className="rounded-full bg-[var(--weft-surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--weft-ink-muted)] border border-[var(--weft-border)]">
                    {col.items.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onQuickCreateInColumn(
                      effectiveGroupBy === "status"
                        ? { status: col.statusValue }
                        : selectProp && col.propertyValue
                          ? {
                              propertyPatch: {
                                [selectProp.key]: col.propertyValue,
                              },
                            }
                          : {}
                    )
                  }
                  title={`Add ${selectedType?.name ?? "Object"} to ${col.label}`}
                  className="flex h-6 w-6 items-center justify-center rounded-lg text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface)] hover:text-[var(--weft-ink)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Cards List */}
              <div className="flex-1 space-y-2.5 overflow-y-auto px-2.5 pb-3">
                {col.items.length === 0 ? (
                  <div
                    className={cn(
                      "flex h-24 items-center justify-center rounded-xl border border-dashed text-xs text-[var(--weft-ink-muted)] transition",
                      isOver
                        ? "border-indigo-400 bg-indigo-500/5 text-indigo-600 dark:text-indigo-300"
                        : "border-[var(--weft-border)]"
                    )}
                  >
                    {isOver ? "Drop here" : "No objects"}
                  </div>
                ) : (
                  col.items.map((obj) => {
                    const typeDef = typeMap.get(obj.typeSlug);
                    const typeStyle = getColorStyle(
                      typeDef?.color ?? obj.color
                    );
                    const goalStyle = getColorStyle(obj.goalColor);
                    const isDone = obj.status === "done";
                    const isDragging = draggingId === obj._id;
                    const visibleProps = (typeDef?.properties ?? []).filter(
                      (p) =>
                        !(
                          effectiveGroupBy === "property" &&
                          selectProp?.key === p.key
                        ) &&
                        obj.properties?.[p.key] !== undefined &&
                        obj.properties?.[p.key] !== ""
                    );

                    return (
                      <div
                        key={obj._id}
                        data-testid="objects-row"
                        draggable
                        onDragStart={(e) => handleDragStart(e, obj)}
                        onDragEnd={handleDragEnd}
                        onClick={() => onOpenObject(obj._id)}
                        className={cn(
                          "group relative cursor-pointer rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface)] p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all hover:border-[var(--weft-border-strong)] hover:shadow-md",
                          isDragging && "opacity-45 scale-[0.98]"
                        )}
                      >
                        {/* Top metadata row */}
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium",
                              typeStyle.badge
                            )}
                          >
                            <ObjectIcon
                              name={typeDef?.icon}
                              className="h-2.5 w-2.5"
                            />
                            {typeDef?.name ?? obj.typeSlug}
                          </span>
                          <div className="flex items-center gap-1">
                            <GripVertical className="h-3.5 w-3.5 cursor-grab text-[var(--weft-ink-muted)]/40 opacity-0 transition group-hover:opacity-100" />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleComplete(obj._id);
                              }}
                              title={isDone ? "Mark open" : "Mark done"}
                              className={cn(
                                "transition",
                                isDone
                                  ? "text-emerald-500"
                                  : "text-[var(--weft-ink-muted)]/60 hover:text-indigo-500"
                              )}
                            >
                              {isDone ? (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              ) : (
                                <Circle className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Title */}
                        <div
                          className={cn(
                            "text-[13px] font-medium leading-snug text-[var(--weft-ink)] group-hover:text-indigo-600 dark:group-hover:text-indigo-300",
                            isDone && "line-through opacity-60"
                          )}
                        >
                          {obj.title}
                        </div>

                        {/* Body excerpt */}
                        {obj.body.trim().length > 0 && (
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[var(--weft-ink-muted)]">
                            {obj.body}
                          </p>
                        )}

                        {/* Custom property chips */}
                        {visibleProps.length > 0 && (
                          <div className="mt-2 flex flex-wrap items-center gap-1">
                            {visibleProps.slice(0, 3).map((prop) => (
                              <PropertyBadge
                                key={prop.key}
                                prop={prop}
                                value={obj.properties?.[prop.key]}
                              />
                            ))}
                          </div>
                        )}

                        {/* Footer: Goal, Boards, Tags */}
                        {(obj.goalTitle ||
                          obj.boardCount > 0 ||
                          obj.tags.length > 0) && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[var(--weft-border)] pt-2">
                            {obj.goalTitle && (
                              <span
                                className={cn(
                                  "inline-flex max-w-[140px] items-center gap-1 truncate rounded-full border px-1.5 py-0.5 text-[10px] font-medium",
                                  goalStyle.badge
                                )}
                              >
                                <Target className="h-2.5 w-2.5 shrink-0" />
                                <span className="truncate">{obj.goalTitle}</span>
                              </span>
                            )}
                            {obj.boardCount > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--weft-surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--weft-ink-secondary)]">
                                <LayoutGrid className="h-2.5 w-2.5 text-indigo-500" />
                                {obj.boardCount}
                              </span>
                            )}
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
                      </div>
                    );
                  })
                )}

                <button
                  type="button"
                  onClick={() =>
                    onQuickCreateInColumn(
                      effectiveGroupBy === "status"
                        ? { status: col.statusValue }
                        : selectProp && col.propertyValue
                          ? {
                              propertyPatch: {
                                [selectProp.key]: col.propertyValue,
                              },
                            }
                          : {}
                    )
                  }
                  className="flex w-full items-center justify-center gap-1 rounded-xl border border-transparent py-1.5 text-xs font-medium text-[var(--weft-ink-muted)] transition hover:border-[var(--weft-border)] hover:bg-[var(--weft-surface)] hover:text-[var(--weft-ink)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add {selectedType?.name ?? "Object"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
