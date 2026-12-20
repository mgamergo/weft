"use client";

import { useMutation, useQuery } from "convex/react";
import {
  ArrowUpDown,
  Database,
  Kanban,
  LayoutGrid,
  List,
  Plus,
  Search,
  SlidersHorizontal,
  Table2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { useWorkspace } from "@/components/workspace/WorkspaceContext";
import { cn, getColorStyle } from "@/lib/utils";
import { ObjectIcon } from "@/lib/icons";
import { TypeRail } from "./TypeRail";
import { SchemaEditor } from "./SchemaEditor";
import { CustomTypeModal } from "./CustomTypeModal";
import { TableView } from "./TableView";
import { BoardView } from "./BoardView";
import { GalleryView } from "./GalleryView";
import { ListView } from "./ListView";
import {
  type ActiveStatus,
  type EnrichedObject,
  type ObjectTypeItem,
  type SetViewMode,
  type SortOption,
  type StatusFilter,
} from "./types";

const VIEW_TABS: Array<{
  id: SetViewMode;
  label: string;
  testId: string;
  icon: typeof Table2;
}> = [
  { id: "table", label: "Table", testId: "objects-view-table", icon: Table2 },
  { id: "board", label: "Board", testId: "objects-view-board", icon: Kanban },
  {
    id: "gallery",
    label: "Gallery",
    testId: "objects-view-gallery",
    icon: LayoutGrid,
  },
  { id: "list", label: "List", testId: "objects-view-list", icon: List },
];

const STATUS_FILTER_PILLS: Array<{ value: StatusFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In Progress" },
  { value: "done", label: "Done" },
];

export function ObjectsView() {
  const { activeTypeFilter, setActiveTypeFilter, openObject, todayStr } =
    useWorkspace();

  const types = useQuery(api.types.list, {});
  const effectiveTypeFilter =
    activeTypeFilter &&
    types !== undefined &&
    !types.some((t) => t.slug === activeTypeFilter)
      ? null
      : activeTypeFilter;
  const objects = useQuery(api.objects.listAll, {
    todayStr,
    typeSlug: effectiveTypeFilter ?? undefined,
  });

  const createObject = useMutation(api.objects.create);
  const updateObject = useMutation(api.objects.update);
  const toggleComplete = useMutation(api.objects.toggleComplete);

  const [viewMode, setViewMode] = useState<SetViewMode>("table");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("updated");
  const [boardGroupBy, setBoardGroupBy] = useState<"status" | "property">(
    "status"
  );
  const [schemaOpen, setSchemaOpen] = useState(false);
  const [newTypeOpen, setNewTypeOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const typeList = useMemo(() => types ?? [], [types]);

  const typeMap = useMemo(() => {
    const map = new Map<string, ObjectTypeItem>();
    for (const t of typeList) {
      map.set(t.slug, t);
    }
    return map;
  }, [typeList]);

  const selectedType = useMemo(
    () =>
      effectiveTypeFilter ? typeMap.get(effectiveTypeFilter) ?? null : null,
    [effectiveTypeFilter, typeMap]
  );

  const totalCount = useMemo(
    () => typeList.reduce((acc, t) => acc + t.count, 0),
    [typeList]
  );

  const firstSelectProp = useMemo(
    () =>
      selectedType?.properties.find(
        (p) => p.fieldType === "select" && (p.options?.length ?? 0) > 0
      ) ?? null,
    [selectedType]
  );

  const handleSelectType = (slug: string | null) => {
    setActiveTypeFilter(slug);
    if (!slug) {
      setSchemaOpen(false);
    }
    setBoardGroupBy("status");
  };

  const filteredObjects = useMemo(() => {
    const raw = objects ?? [];
    const q = search.trim().toLowerCase();

    const filtered = raw.filter((obj) => {
      if (statusFilter !== "all" && obj.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      if (obj.title.toLowerCase().includes(q)) return true;
      if (obj.body.toLowerCase().includes(q)) return true;
      if (obj.tags.some((t) => t.toLowerCase().includes(q))) return true;
      if (obj.url && obj.url.toLowerCase().includes(q)) return true;
      if (obj.goalTitle && obj.goalTitle.toLowerCase().includes(q)) return true;
      if (obj.properties) {
        for (const val of Object.values(obj.properties)) {
          if (
            val !== null &&
            val !== undefined &&
            String(val).toLowerCase().includes(q)
          ) {
            return true;
          }
        }
      }
      return false;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "title") {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === "score") {
        return b.taskScore - a.taskScore || b.updatedAt - a.updatedAt;
      }
      return b.updatedAt - a.updatedAt;
    });
  }, [objects, search, statusFilter, sortBy]);

  const handleCreateObject = async (opts?: {
    status?: ActiveStatus;
    propertyPatch?: Record<string, unknown>;
  }) => {
    if (creating) return;
    setCreating(true);
    try {
      const targetType = selectedType;
      const typeSlug = targetType?.slug ?? "note";
      const kind = targetType?.defaultKind ?? "note";
      const defaultTitle = targetType
        ? `Untitled ${targetType.name}`
        : "Untitled Object";
      const initialStatus: ActiveStatus =
        opts?.status ?? (statusFilter !== "all" ? statusFilter : "open");

      const id = await createObject({
        title: defaultTitle,
        typeSlug,
        kind,
        status: initialStatus,
        ...(opts?.propertyPatch ? { properties: opts.propertyPatch } : {}),
        ...(kind === "todo" || kind === "reminder"
          ? { scheduledDate: todayStr, carryOver: true }
          : {}),
      });
      openObject(id);
    } finally {
      setCreating(false);
    }
  };

  const handleToggleComplete = (id: Id<"objects">) => {
    toggleComplete({ id });
  };

  const handleUpdateStatus = (id: Id<"objects">, status: ActiveStatus) => {
    updateObject({ id, status });
  };

  const handleUpdateProperty = (
    obj: EnrichedObject,
    key: string,
    value: unknown
  ) => {
    updateObject({
      id: obj._id,
      properties: {
        ...(obj.properties ?? {}),
        [key]: value,
      },
    });
  };

  const selectedStyle = getColorStyle(selectedType?.color ?? "indigo");
  const isLoading = types === undefined || objects === undefined;
  const hasActiveFilters = search.trim().length > 0 || statusFilter !== "all";

  return (
    <div
      data-testid="objects-view"
      className="flex h-full min-h-0 w-full overflow-hidden bg-[var(--weft-bg)]"
    >
      {/* Left Anytype Space Type Rail */}
      <TypeRail
        types={typeList}
        totalCount={totalCount}
        activeTypeFilter={effectiveTypeFilter}
        onSelectType={handleSelectType}
        onOpenNewType={() => setNewTypeOpen(true)}
      />

      {/* Right Main Set Space */}
      <section className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Space Identity Header */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--weft-border)] bg-[var(--weft-surface)] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            {selectedType ? (
              <div
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border shadow-2xs",
                  selectedStyle.badge
                )}
              >
                <ObjectIcon name={selectedType.icon} className="h-4.5 w-4.5" />
              </div>
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-indigo-200/80 bg-indigo-50 text-indigo-600 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                <Database className="h-4.5 w-4.5" />
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-base font-semibold tracking-tight text-[var(--weft-ink)]">
                  {selectedType ? selectedType.pluralName : "All Objects"}
                </h1>
                <span className="rounded-full bg-[var(--weft-surface-muted)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--weft-ink-secondary)]">
                  {filteredObjects.length}
                  {hasActiveFilters && objects
                    ? ` / ${objects.length}`
                    : ""}
                </span>
              </div>
              <p className="truncate text-xs text-[var(--weft-ink-muted)]">
                {selectedType?.description ||
                  "Every note, task, goal, bookmark, and custom object in one unified typed graph."}
              </p>
            </div>
          </div>

          {/* Right Header Actions: Edit Schema + New Object */}
          <div className="flex shrink-0 items-center gap-2">
            {selectedType && (
              <button
                type="button"
                data-testid="objects-schema-btn"
                onClick={() => setSchemaOpen((prev) => !prev)}
                className={cn(
                  "flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition",
                  schemaOpen
                    ? "border-indigo-400 bg-[var(--weft-accent-soft)] text-indigo-700 dark:text-indigo-300"
                    : "border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/60 text-[var(--weft-ink-secondary)] hover:border-[var(--weft-border-strong)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                )}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Edit Schema</span>
                <span className="rounded bg-[var(--weft-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--weft-ink-muted)] border border-[var(--weft-border)]">
                  {selectedType.properties.length}
                </span>
              </button>
            )}

            <button
              type="button"
              data-testid="objects-new-object-btn"
              disabled={creating}
              onClick={() => handleCreateObject()}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-500 active:scale-[0.99] disabled:opacity-55"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New {selectedType ? selectedType.name : "Object"}</span>
            </button>
          </div>
        </header>

        {/* Inline Expandable Property Schema Editor */}
        {selectedType && schemaOpen && (
          <SchemaEditor
            typeDef={selectedType}
            onClose={() => setSchemaOpen(false)}
            onDeleted={() => {
              setSchemaOpen(false);
              setActiveTypeFilter(null);
            }}
          />
        )}

        {/* Toolbar: 4 View Switcher + Search + Status Filter + Sort */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-[var(--weft-border)] bg-[var(--weft-surface)]/80 px-5 py-2.5">
          {/* Left: View Switcher */}
          <div className="inline-flex items-center rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/75 p-0.5">
            {VIEW_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={tab.testId}
                  onClick={() => setViewMode(tab.id)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all",
                    active
                      ? "bg-[var(--weft-surface)] text-[var(--weft-ink)] shadow-2xs"
                      : "text-[var(--weft-ink-secondary)] hover:text-[var(--weft-ink)]"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-3.5 w-3.5",
                      active
                        ? "text-indigo-600 dark:text-indigo-400"
                        : "text-[var(--weft-ink-muted)]"
                    )}
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Right: Search, Status Pills, Sort */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Search Input */}
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--weft-ink-muted)]" />
              <input
                type="text"
                data-testid="objects-search-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Filter ${
                  selectedType
                    ? selectedType.pluralName.toLowerCase()
                    : "objects"
                }…`}
                className="w-[195px] rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/60 py-1.5 pr-7 pl-8 text-xs text-[var(--weft-ink)] placeholder:text-[var(--weft-ink-muted)] outline-none transition focus:w-[235px] focus:border-indigo-500 focus:bg-[var(--weft-surface)]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2 rounded p-0.5 text-[var(--weft-ink-muted)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {/* Status Filter Pills */}
            <div className="inline-flex items-center rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/60 p-0.5">
              {STATUS_FILTER_PILLS.map((pill) => {
                const active = statusFilter === pill.value;
                return (
                  <button
                    key={pill.value}
                    type="button"
                    onClick={() => setStatusFilter(pill.value)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-[11px] font-medium transition",
                      active
                        ? "bg-[var(--weft-surface)] text-[var(--weft-ink)] shadow-2xs"
                        : "text-[var(--weft-ink-secondary)] hover:text-[var(--weft-ink)]"
                    )}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {/* Sort Selector */}
            <div className="relative inline-flex items-center">
              <ArrowUpDown className="pointer-events-none absolute left-2.5 h-3 w-3 text-[var(--weft-ink-muted)]" />
              <select
                aria-label="Sort objects"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="cursor-pointer rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface)] py-1.5 pr-2.5 pl-7 text-xs font-medium text-[var(--weft-ink-secondary)] outline-none transition hover:border-[var(--weft-border-strong)] focus:border-indigo-500"
              >
                <option value="updated">Sort: Updated</option>
                <option value="title">Sort: Title</option>
                <option value="score">Sort: Task Score</option>
              </select>
            </div>
          </div>
        </div>

        {/* Active Set View Canvas */}
        <div className="min-h-0 flex-1 overflow-hidden">
          {isLoading ? (
            <div className="flex h-full items-center justify-center">
              <div className="flex items-center gap-2.5 text-xs text-[var(--weft-ink-muted)]">
                <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-500" />
                Loading object space…
              </div>
            </div>
          ) : filteredObjects.length === 0 && viewMode !== "board" ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <div
                className={cn(
                  "mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border",
                  selectedStyle.badge
                )}
              >
                <ObjectIcon
                  name={selectedType?.icon ?? "Layers"}
                  className="h-6 w-6"
                />
              </div>
              <h2 className="text-sm font-semibold text-[var(--weft-ink)]">
                {hasActiveFilters
                  ? "No matching objects"
                  : `No ${
                      selectedType
                        ? selectedType.pluralName.toLowerCase()
                        : "objects"
                    } yet`}
              </h2>
              <p className="mt-1 max-w-sm text-xs text-[var(--weft-ink-muted)]">
                {hasActiveFilters
                  ? "Try clearing your search query or switching the status filter."
                  : `Create your first ${
                      selectedType ? selectedType.name.toLowerCase() : "object"
                    } to start building this collection.`}
              </p>
              <div className="mt-4 flex items-center gap-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("all");
                    }}
                    className="rounded-xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] px-3 py-1.5 text-xs font-medium text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                  >
                    Clear filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCreateObject()}
                  className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New {selectedType ? selectedType.name : "Object"}
                </button>
              </div>
            </div>
          ) : viewMode === "table" ? (
            <TableView
              objects={filteredObjects}
              selectedType={selectedType}
              typeMap={typeMap}
              onOpenObject={openObject}
              onToggleComplete={handleToggleComplete}
              onUpdateStatus={handleUpdateStatus}
              onUpdateProperty={handleUpdateProperty}
            />
          ) : viewMode === "board" ? (
            <BoardView
              objects={filteredObjects}
              selectedType={selectedType}
              typeMap={typeMap}
              groupBy={boardGroupBy}
              selectProp={firstSelectProp}
              onChangeGroupBy={setBoardGroupBy}
              onOpenObject={openObject}
              onToggleComplete={handleToggleComplete}
              onUpdateStatus={handleUpdateStatus}
              onUpdateProperty={handleUpdateProperty}
              onQuickCreateInColumn={(opts) => handleCreateObject(opts)}
            />
          ) : viewMode === "gallery" ? (
            <GalleryView
              objects={filteredObjects}
              typeMap={typeMap}
              onOpenObject={openObject}
              onToggleComplete={handleToggleComplete}
            />
          ) : (
            <ListView
              objects={filteredObjects}
              typeMap={typeMap}
              onOpenObject={openObject}
              onToggleComplete={handleToggleComplete}
              onUpdateStatus={handleUpdateStatus}
            />
          )}
        </div>
      </section>

      {/* Custom Type Builder Modal */}
      {newTypeOpen && (
        <CustomTypeModal
          onClose={() => setNewTypeOpen(false)}
          onCreated={(slug) => handleSelectType(slug)}
        />
      )}
    </div>
  );
}
