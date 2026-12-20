"use client";

import { useQuery } from "convex/react";
import {
  CalendarClock,
  Compass,
  Database,
  LayoutGrid,
  Moon,
  Plus,
  Search,
  Sun,
  SunMedium,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../../convex/_generated/api";
import { ActiveView, useWorkspace } from "./WorkspaceContext";
import { cn } from "@/lib/utils";
import { kindDefaultIcon, ObjectIcon } from "@/lib/icons";

interface PaletteItem {
  id: string;
  group: "Views" | "Whiteboards" | "Objects" | "Actions";
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

export function CommandPalette() {
  const { commandOpen } = useWorkspace();
  if (!commandOpen) return null;
  return <CommandPaletteDialog />;
}

function CommandPaletteDialog() {
  const {
    setCommandOpen,
    setActiveView,
    openObject,
    jumpToBoard,
    setCaptureOpen,
    theme,
    toggleTheme,
    todayStr,
  } = useWorkspace();

  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const objects = useQuery(api.objects.listAll, {
    todayStr,
    search: query || undefined,
  });
  const boards = useQuery(api.whiteboards.list, {});

  useEffect(() => {
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, []);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [];

    const views: Array<{ id: ActiveView; label: string; sub: string; icon: React.ReactNode }> = [
      { id: "today", label: "Go to Today", sub: "Twos quick capture & carry-over", icon: <SunMedium className="h-4 w-4 text-amber-500" /> },
      { id: "tasks", label: "Go to Tasks & Calendar", sub: "Amplenote Task Score & timeblocking", icon: <CalendarClock className="h-4 w-4 text-indigo-500" /> },
      { id: "horizons", label: "Go to Horizons", sub: "TimeStripe Day → Life goals", icon: <Compass className="h-4 w-4 text-emerald-500" /> },
      { id: "whiteboards", label: "Go to Whiteboards", sub: "Heptabase spatial canvases", icon: <LayoutGrid className="h-4 w-4 text-violet-500" /> },
      { id: "objects", label: "Go to Objects", sub: "Anytype typed database & views", icon: <Database className="h-4 w-4 text-sky-500" /> },
    ];

    for (const v of views) {
      if (!q || v.label.toLowerCase().includes(q) || v.sub.toLowerCase().includes(q)) {
        list.push({
          id: `view-${v.id}`,
          group: "Views",
          title: v.label,
          subtitle: v.sub,
          icon: v.icon,
          onSelect: () => {
            setActiveView(v.id);
            setCommandOpen(false);
          },
        });
      }
    }

    for (const b of boards ?? []) {
      if (!q || b.title.toLowerCase().includes(q)) {
        list.push({
          id: `board-${b._id}`,
          group: "Whiteboards",
          title: b.title,
          subtitle: `${b.cardCount} cards`,
          icon: <LayoutGrid className="h-4 w-4 text-violet-500" />,
          onSelect: () => {
            jumpToBoard(b._id);
            setCommandOpen(false);
          },
        });
      }
    }

    for (const o of (objects ?? []).slice(0, 12)) {
      list.push({
        id: `obj-${o._id}`,
        group: "Objects",
        title: o.title,
        subtitle: `${o.typeSlug}${o.goalTitle ? ` · ${o.goalTitle}` : ""}`,
        icon: (
          <ObjectIcon
            name={kindDefaultIcon(o.kind)}
            className="h-4 w-4 text-[var(--weft-ink-muted)]"
          />
        ),
        onSelect: () => {
          openObject(o._id);
          setCommandOpen(false);
        },
      });
    }

    if (!q || "quick capture new task note".includes(q)) {
      list.push({
        id: "act-capture",
        group: "Actions",
        title: "Quick Capture new item",
        subtitle: "Add a to-do, note, reminder, or bookmark (⌘J)",
        icon: <Plus className="h-4 w-4 text-indigo-500" />,
        onSelect: () => {
          setCommandOpen(false);
          setCaptureOpen(true);
        },
      });
    }

    if (!q || "theme dark light mode".includes(q)) {
      list.push({
        id: "act-theme",
        group: "Actions",
        title: `Switch to ${theme === "light" ? "Dark" : "Light"} Mode`,
        icon:
          theme === "light" ? (
            <Moon className="h-4 w-4 text-indigo-400" />
          ) : (
            <Sun className="h-4 w-4 text-amber-400" />
          ),
        onSelect: () => {
          toggleTheme();
          setCommandOpen(false);
        },
      });
    }

    return list;
  }, [
    query,
    boards,
    objects,
    theme,
    setActiveView,
    setCommandOpen,
    jumpToBoard,
    openObject,
    setCaptureOpen,
    toggleTheme,
  ]);

  const safeCursor = Math.min(cursor, Math.max(0, items.length - 1));

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => Math.min(items.length - 1, c + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(0, c - 1));
    } else if (e.key === "Enter" && items[safeCursor]) {
      e.preventDefault();
      items[safeCursor].onSelect();
    }
  };

  return (
    <div
      data-testid="command-palette"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[14vh] backdrop-blur-[2px]"
      onClick={() => setCommandOpen(false)}
    >
      <div
        className="w-full max-w-[580px] overflow-hidden rounded-2xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] shadow-2xl weft-fade-in"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-[var(--weft-border)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--weft-ink-muted)]" />
          <input
            ref={inputRef}
            data-testid="command-palette-input"
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
            placeholder="Search objects, whiteboards, or jump to a view…"
            className="flex-1 bg-transparent text-sm text-[var(--weft-ink)] outline-none placeholder:text-[var(--weft-ink-muted)]"
          />
          <kbd className="rounded border border-[var(--weft-border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--weft-ink-muted)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--weft-ink-muted)]">
              No matches for “{query}”
            </div>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={item.onSelect}
                onMouseEnter={() => setCursor(idx)}
                className={cn(
                  "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition",
                  idx === safeCursor
                    ? "bg-[var(--weft-accent-soft)] text-[var(--weft-ink)]"
                    : "text-[var(--weft-ink-secondary)]"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.icon}
                  <div className="min-w-0">
                    <div className="truncate text-[13.5px] font-medium text-[var(--weft-ink)]">
                      {item.title}
                    </div>
                    {item.subtitle && (
                      <div className="truncate text-[11.5px] text-[var(--weft-ink-muted)]">
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                </div>
                <span className="shrink-0 rounded-md bg-[var(--weft-surface-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--weft-ink-muted)]">
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
