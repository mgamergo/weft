"use client";

import { useMutation, useQuery } from "convex/react";
import {
  Bookmark,
  CheckCircle2,
  CheckSquare,
  FileText,
  Layers,
  Sparkles,
} from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { useWorkspace } from "@/components/workspace/WorkspaceContext";
import { cn, formatRelativeDayLabel } from "@/lib/utils";
import { CarriedOverCard } from "./CarriedOverCard";
import { DayHeaderRibbon } from "./DayHeaderRibbon";
import { QuickCaptureBar } from "./QuickCaptureBar";
import { StreamItemRow } from "./StreamItemRow";
import { TodayFocusRail } from "./TodayFocusRail";
import {
  type DayStreamItem,
  type StreamFilter,
  isBookmarkItem,
  isNoteItem,
  isTaskItem,
} from "./types";

const FILTER_OPTIONS: Array<{
  id: StreamFilter;
  label: string;
  icon: typeof Layers;
}> = [
  { id: "all", label: "All", icon: Layers },
  { id: "todos", label: "To-dos", icon: CheckSquare },
  { id: "notes", label: "Notes", icon: FileText },
  { id: "bookmarks", label: "Bookmarks", icon: Bookmark },
  { id: "completed", label: "Completed", icon: CheckCircle2 },
];

export function TodayView() {
  const { todayStr, openObject, setActiveView } = useWorkspace();
  const [activeDate, setActiveDate] = useState<string>(todayStr);
  const [filter, setFilter] = useState<StreamFilter>("all");
  const [captureValue, setCaptureValue] = useState("");
  const [shortcutSignal, setShortcutSignal] = useState(0);
  const captureInputRef = useRef<HTMLInputElement | null>(null);

  const dayStream = useQuery(api.objects.getDayStream, {
    dateStr: activeDate,
    todayStr,
  });
  const allObjects = useQuery(api.objects.listAll, { todayStr });
  const updateObject = useMutation(api.objects.update);

  const goals = useMemo(() => {
    return (allObjects ?? []).filter(
      (o) => o.kind === "goal" || o.typeSlug === "goal"
    );
  }, [allObjects]);

  const items = useMemo(() => dayStream?.items ?? [], [dayStream]);
  const carriedOver = useMemo(() => dayStream?.carriedOver ?? [], [dayStream]);
  const dayCounts = useMemo(() => dayStream?.dayCounts ?? {}, [dayStream]);
  const isViewingToday = dayStream?.isViewingToday ?? activeDate === todayStr;

  // Derived stream stats & filter counts
  const stats = useMemo(() => {
    let totalTodos = 0;
    let completedTodos = 0;
    let notesCount = 0;
    let bookmarksCount = 0;
    let completedAll = 0;
    let highPriorityCount = 0;

    for (const item of items) {
      const done = item.status === "done";
      if (done) completedAll += 1;

      if (isTaskItem(item)) {
        totalTodos += 1;
        if (done) {
          completedTodos += 1;
        } else if (item.urgent || item.important) {
          highPriorityCount += 1;
        }
      } else if (isBookmarkItem(item)) {
        bookmarksCount += 1;
      } else {
        notesCount += 1;
      }
    }

    return {
      totalTodos,
      completedTodos,
      openTodos: totalTodos - completedTodos,
      notesCount,
      bookmarksCount,
      completedAll,
      highPriorityCount,
    };
  }, [items]);

  const filterCounts: Record<StreamFilter, number> = {
    all: items.length,
    todos: stats.totalTodos,
    notes: stats.notesCount,
    bookmarks: stats.bookmarksCount,
    completed: stats.completedAll,
  };

  const filteredItems = useMemo(() => {
    switch (filter) {
      case "todos":
        return items.filter(isTaskItem);
      case "notes":
        return items.filter(isNoteItem);
      case "bookmarks":
        return items.filter(isBookmarkItem);
      case "completed":
        return items.filter((item) => item.status === "done");
      default:
        return items;
    }
  }, [items, filter]);

  // Swap sortOrder reliably between adjacent items in the current list
  const handleReorder = useCallback(
    async (visibleIndex: number, direction: -1 | 1) => {
      const targetIndex = visibleIndex + direction;
      if (targetIndex < 0 || targetIndex >= filteredItems.length) return;

      const currentItem = filteredItems[visibleIndex];
      const neighborItem = filteredItems[targetIndex];
      if (!currentItem || !neighborItem) return;

      if (currentItem.sortOrder !== neighborItem.sortOrder) {
        await Promise.all([
          updateObject({
            id: currentItem._id,
            sortOrder: neighborItem.sortOrder,
          }),
          updateObject({
            id: neighborItem._id,
            sortOrder: currentItem.sortOrder,
          }),
        ]);
        return;
      }

      // Fallback when two items share identical sortOrder (e.g. seeded items):
      // Normalize the full day's list order with cleanly spaced values after swapping.
      const reordered: DayStreamItem[] = [...items];
      const fullIdxA = reordered.findIndex((i) => i._id === currentItem._id);
      const fullIdxB = reordered.findIndex((i) => i._id === neighborItem._id);
      if (fullIdxA === -1 || fullIdxB === -1) return;

      [reordered[fullIdxA], reordered[fullIdxB]] = [
        reordered[fullIdxB],
        reordered[fullIdxA],
      ];

      const base = 1000;
      await Promise.all(
        reordered.map((item, idx) =>
          updateObject({
            id: item._id,
            sortOrder: base + idx * 1000,
          })
        )
      );
    },
    [filteredItems, items, updateObject]
  );

  const handleInsertShortcut = useCallback((prefix: string) => {
    setCaptureValue(prefix);
    setShortcutSignal((n) => n + 1);
    setTimeout(() => {
      const el = captureInputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(prefix.length, prefix.length);
      }
    }, 10);
  }, []);

  const dayLabel = formatRelativeDayLabel(activeDate, todayStr);

  return (
    <div
      data-testid="today-view"
      className="flex h-full min-h-0 flex-col bg-[var(--weft-bg)]"
    >
      {/* Header & 7-Day Switcher Strip */}
      <DayHeaderRibbon
        activeDate={activeDate}
        todayStr={todayStr}
        dayCounts={dayCounts}
        openCount={stats.openTodos}
        completedCount={stats.completedTodos}
        carriedOverCount={carriedOver.length}
        onSelectDate={setActiveDate}
      />

      {/* Scrollable Main Area + Right Focus Rail */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[1180px] items-start gap-6 px-5 py-6 sm:px-7">
          {/* Primary Column: Capture + Carried Over + Things Stream */}
          <div className="min-w-0 flex-1 space-y-5">
            {/* Frictionless Twos-Style Quick Capture Bar */}
            <QuickCaptureBar
              activeDate={activeDate}
              goals={goals}
              inputRef={captureInputRef}
              value={captureValue}
              onValueChange={setCaptureValue}
              shortcutSignal={shortcutSignal}
            />

            {/* Carried-Over Auto-Rollover Section (when viewing Today) */}
            {isViewingToday && carriedOver.length > 0 && (
              <CarriedOverCard
                items={carriedOver}
                todayStr={todayStr}
                onOpenObject={openObject}
              />
            )}

            {/* Stream Card ("Things") */}
            <section className="rounded-2xl border border-[var(--weft-border)] bg-[var(--weft-surface)]/80 shadow-2xs">
              {/* Filter Pills Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--weft-border)] px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-1">
                  {FILTER_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const count = filterCounts[opt.id];
                    const isActive = filter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFilter(opt.id)}
                        aria-pressed={isActive}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition",
                          isActive
                            ? "bg-[var(--weft-accent-soft)] text-indigo-700 dark:text-indigo-300"
                            : "text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{opt.label}</span>
                        <span
                          className={cn(
                            "rounded-md px-1.5 py-0.25 font-mono text-[10.5px]",
                            isActive
                              ? "bg-indigo-600/12 text-indigo-700 dark:bg-indigo-400/20 dark:text-indigo-200"
                              : "bg-[var(--weft-surface-muted)] text-[var(--weft-ink-muted)]"
                          )}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <span className="hidden text-[11px] text-[var(--weft-ink-muted)] sm:inline">
                  Click any thing to inspect
                </span>
              </div>

              {/* Stream Body */}
              <div className="p-2">
                {dayStream === undefined ? (
                  <div className="space-y-2 p-2">
                    {[1, 2, 3, 4].map((n) => (
                      <div
                        key={n}
                        className="h-12 animate-pulse rounded-xl bg-[var(--weft-surface-muted)]/70"
                      />
                    ))}
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/60 text-[var(--weft-ink-muted)]">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    {items.length === 0 ? (
                      <>
                        <h3 className="mt-3 text-sm font-semibold text-[var(--weft-ink)]">
                          A quiet slate for {dayLabel.toLowerCase()}
                        </h3>
                        <p className="mt-1 max-w-[340px] text-xs leading-relaxed text-[var(--weft-ink-muted)]">
                          Capture a to-do, jot a note with{" "}
                          <code className="rounded bg-[var(--weft-surface-muted)] px-1 py-0.5 font-mono text-[11px]">
                            {"//"}
                          </code>
                          , set a reminder with{" "}
                          <code className="rounded bg-[var(--weft-surface-muted)] px-1 py-0.5 font-mono text-[11px]">
                            @15:00
                          </code>
                          , or paste a URL above.
                        </p>
                        <button
                          type="button"
                          onClick={() => captureInputRef.current?.focus()}
                          className="mt-3.5 rounded-xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--weft-ink)] shadow-2xs transition hover:bg-[var(--weft-surface-hover)]"
                        >
                          Write your first thing
                        </button>
                      </>
                    ) : (
                      <>
                        <h3 className="mt-3 text-sm font-semibold text-[var(--weft-ink)]">
                          No {filter} on {dayLabel.toLowerCase()}
                        </h3>
                        <p className="mt-1 text-xs text-[var(--weft-ink-muted)]">
                          You have {items.length}{" "}
                          {items.length === 1 ? "thing" : "things"} captured for
                          this day.
                        </p>
                        <button
                          type="button"
                          onClick={() => setFilter("all")}
                          className="mt-3 rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface)] px-3 py-1.5 text-xs font-medium text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                        >
                          Show all things
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="space-y-0.5 weft-fade-in">
                    {filteredItems.map((item, idx) => (
                      <StreamItemRow
                        key={item._id}
                        item={item}
                        activeDate={activeDate}
                        canMoveUp={idx > 0}
                        canMoveDown={idx < filteredItems.length - 1}
                        onMoveUp={() => handleReorder(idx, -1)}
                        onMoveDown={() => handleReorder(idx, 1)}
                        onOpenObject={openObject}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Right-Side "Today's Focus" Summary Rail (xl: screens) */}
          <TodayFocusRail
            activeDate={activeDate}
            todayStr={todayStr}
            totalTodos={stats.totalTodos}
            completedTodos={stats.completedTodos}
            notesAndBookmarksCount={stats.notesCount + stats.bookmarksCount}
            carriedOverCount={isViewingToday ? carriedOver.length : 0}
            highPriorityCount={stats.highPriorityCount}
            onOpenObject={openObject}
            onJumpToView={setActiveView}
            onInsertShortcut={handleInsertShortcut}
          />
        </div>
      </div>
    </div>
  );
}
