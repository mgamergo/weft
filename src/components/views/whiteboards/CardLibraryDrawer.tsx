"use client";

import { useMemo, useState } from "react";
import {
  Check,
  Crosshair,
  GripVertical,
  Layers,
  Maximize2,
  Plus,
  Search,
  X,
} from "lucide-react";
import { Id } from "../../../../convex/_generated/dataModel";
import { cn, getColorStyle } from "@/lib/utils";
import { kindDefaultIcon, ObjectIcon } from "@/lib/icons";
import { LibraryObject, ObjectTypeItem } from "./types";

interface CardLibraryDrawerProps {
  open: boolean;
  objects: LibraryObject[];
  objectTypes: ObjectTypeItem[];
  placedObjectIds: Set<string>;
  onClose: () => void;
  onPlaceObject: (objectId: Id<"objects">) => void;
  onLocateObject: (objectId: Id<"objects">) => void;
  onInspectObject: (objectId: Id<"objects">) => void;
}

export function CardLibraryDrawer({
  open,
  objects,
  objectTypes,
  placedObjectIds,
  onClose,
  onPlaceObject,
  onLocateObject,
  onInspectObject,
}: CardLibraryDrawerProps) {
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState<string>("all");
  const [presenceFilter, setPresenceFilter] = useState<"all" | "unplaced" | "placed">("all");
  const [placingId, setPlacingId] = useState<string | null>(null);

  const typeMap = useMemo(
    () => new Map(objectTypes.map((t) => [t.slug, t])),
    [objectTypes]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return objects.filter((obj) => {
      if (selectedType !== "all" && obj.typeSlug !== selectedType) return false;
      const isPlaced = placedObjectIds.has(obj._id);
      if (presenceFilter === "unplaced" && isPlaced) return false;
      if (presenceFilter === "placed" && !isPlaced) return false;
      if (q) {
        const hay = `${obj.title} ${obj.body} ${obj.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [objects, search, selectedType, presenceFilter, placedObjectIds]);

  const unplacedCount = useMemo(
    () => objects.filter((o) => !placedObjectIds.has(o._id)).length,
    [objects, placedObjectIds]
  );

  if (!open) return null;

  const handlePlace = async (objectId: Id<"objects">) => {
    setPlacingId(objectId);
    try {
      await onPlaceObject(objectId);
    } finally {
      setPlacingId(null);
    }
  };

  return (
    <aside
      data-testid="whiteboard-library-drawer"
      className="z-30 flex h-full w-[340px] shrink-0 flex-col border-l border-[var(--weft-border)] bg-[var(--weft-surface)] shadow-xl weft-fade-in"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--weft-border)] px-4 py-3">
        <div>
          <h2 className="text-[14px] font-semibold tracking-tight text-[var(--weft-ink)]">
            Card Library
          </h2>
          <p className="text-[11.5px] text-[var(--weft-ink-muted)]">
            Reuse any workspace object across multiple boards
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Close Card Library"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Search & Filters */}
      <div className="space-y-2.5 border-b border-[var(--weft-border)] px-3.5 py-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--weft-ink-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes, tasks, books, goals…"
            className="w-full rounded-xl border border-[var(--weft-border)] bg-[var(--weft-bg)] py-1.5 pl-8 pr-7 text-[12.5px] text-[var(--weft-ink)] placeholder:text-[var(--weft-ink-muted)] focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--weft-ink-muted)] hover:text-[var(--weft-ink)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Presence segmented filter */}
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--weft-surface-muted)] p-0.5 text-[11px] font-medium">
          {(
            [
              { id: "all", label: `All (${objects.length})` },
              { id: "unplaced", label: `Available (${unplacedCount})` },
              { id: "placed", label: `On board (${placedObjectIds.size})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPresenceFilter(tab.id)}
              className={cn(
                "rounded-lg py-1 transition",
                presenceFilter === tab.id
                  ? "bg-[var(--weft-surface)] text-[var(--weft-ink)] shadow-xs"
                  : "text-[var(--weft-ink-muted)] hover:text-[var(--weft-ink)]"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Type filter chips */}
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setSelectedType("all")}
            className={cn(
              "rounded-full border px-2 py-0.5 text-[11px] font-medium transition",
              selectedType === "all"
                ? "border-indigo-500/40 bg-[var(--weft-accent-soft)] text-indigo-700 dark:text-indigo-300"
                : "border-[var(--weft-border)] text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)]"
            )}
          >
            All types
          </button>
          {objectTypes.map((t) => {
            const active = selectedType === t.slug;
            return (
              <button
                key={t._id}
                type="button"
                onClick={() => setSelectedType(active ? "all" : t.slug)}
                className={cn(
                  "flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition",
                  active
                    ? "border-indigo-500/40 bg-[var(--weft-accent-soft)] text-indigo-700 dark:text-indigo-300"
                    : "border-[var(--weft-border)] text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)]"
                )}
              >
                <ObjectIcon name={t.icon} className="h-2.5 w-2.5" />
                <span>{t.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Object List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--weft-border-strong)] p-6 text-center">
            <p className="text-[12.5px] font-medium text-[var(--weft-ink-secondary)]">
              No matching objects
            </p>
            <p className="mt-1 text-[11.5px] text-[var(--weft-ink-muted)]">
              Try clearing your search or switching type filters.
            </p>
          </div>
        ) : (
          filtered.map((obj) => {
            const isPlaced = placedObjectIds.has(obj._id);
            const typeDef = typeMap.get(obj.typeSlug);
            const cs = getColorStyle(typeDef?.color ?? obj.color);
            const iconName = typeDef?.icon ?? kindDefaultIcon(obj.kind);

            return (
              <div
                key={obj._id}
                draggable={!isPlaced}
                onDragStart={(e) => {
                  e.dataTransfer.setData("application/x-weft-object-id", obj._id);
                  e.dataTransfer.effectAllowed = "copy";
                }}
                className={cn(
                  "group rounded-xl border p-2.5 transition",
                  isPlaced
                    ? "border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/45"
                    : "cursor-grab border-[var(--weft-border)] bg-[var(--weft-surface)] hover:border-[var(--weft-border-strong)] hover:shadow-xs active:cursor-grabbing"
                )}
              >
                <div className="flex items-start gap-2">
                  {!isPlaced && (
                    <GripVertical className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--weft-ink-muted)] opacity-45 group-hover:opacity-100" />
                  )}
                  <span
                    className={cn(
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
                      cs.badge
                    )}
                  >
                    <ObjectIcon name={iconName} className="h-3 w-3" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => onInspectObject(obj._id)}
                        className="line-clamp-2 text-left text-[12.5px] font-semibold leading-snug text-[var(--weft-ink)] hover:text-indigo-600 dark:hover:text-indigo-400"
                      >
                        {obj.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => onInspectObject(obj._id)}
                        title="Open in Inspector"
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--weft-ink-muted)] opacity-0 transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)] group-hover:opacity-100"
                      >
                        <Maximize2 className="h-3 w-3" />
                      </button>
                    </div>

                    {obj.body && (
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[var(--weft-ink-muted)]">
                        {obj.body.replace(/[#*_`]/g, "")}
                      </p>
                    )}

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="rounded-md bg-[var(--weft-surface-muted)] px-1.5 py-0.5 text-[10px] font-medium capitalize text-[var(--weft-ink-muted)]">
                          {typeDef?.name ?? obj.typeSlug}
                        </span>
                        {obj.boardCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-medium text-indigo-600 dark:text-indigo-300">
                            <Layers className="h-2.5 w-2.5" />
                            {obj.boardCount} {obj.boardCount === 1 ? "board" : "boards"}
                          </span>
                        )}
                      </div>

                      {isPlaced ? (
                        <div className="flex items-center gap-1">
                          <span className="inline-flex items-center gap-0.5 rounded-lg bg-emerald-500/10 px-1.5 py-0.5 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300">
                            <Check className="h-3 w-3" />
                            On board
                          </span>
                          <button
                            type="button"
                            onClick={() => onLocateObject(obj._id)}
                            title="Pan canvas to this card"
                            className="flex h-6 w-6 items-center justify-center rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] transition hover:border-indigo-400 hover:text-indigo-600"
                          >
                            <Crosshair className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={placingId === obj._id}
                          onClick={() => handlePlace(obj._id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2 py-1 text-[11px] font-medium text-white shadow-xs transition hover:bg-indigo-500 disabled:opacity-50"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Place on board</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer tip */}
      <div className="border-t border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/40 px-3.5 py-2 text-[11px] text-[var(--weft-ink-muted)]">
        Tip: Drag any card onto the canvas or click <strong className="font-medium text-[var(--weft-ink-secondary)]">+ Place on board</strong>. Edits sync live everywhere.
      </div>
    </aside>
  );
}
