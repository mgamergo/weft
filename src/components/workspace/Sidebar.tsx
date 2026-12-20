"use client";

import { useMutation, useQuery } from "convex/react";
import {
  CalendarClock,
  Compass,
  Database,
  HelpCircle,
  LayoutGrid,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Sun,
  SunMedium,
} from "lucide-react";
import { useState } from "react";
import { api } from "../../../convex/_generated/api";
import { ActiveView, useWorkspace } from "./WorkspaceContext";
import { cn, getColorStyle } from "@/lib/utils";
import { kindDefaultIcon, ObjectIcon } from "@/lib/icons";

const NAV_ITEMS: Array<{
  id: ActiveView;
  label: string;
  subtitle: string;
  shortcut: string;
  icon: typeof SunMedium;
}> = [
  {
    id: "today",
    label: "Today",
    subtitle: "Quick capture & carry-over",
    shortcut: "1",
    icon: SunMedium,
  },
  {
    id: "tasks",
    label: "Tasks & Calendar",
    subtitle: "Task Score & timeblocks",
    shortcut: "2",
    icon: CalendarClock,
  },
  {
    id: "horizons",
    label: "Horizons",
    subtitle: "Day → Week → Month → Life",
    shortcut: "3",
    icon: Compass,
  },
  {
    id: "whiteboards",
    label: "Whiteboards",
    subtitle: "Spatial canvas & cards",
    shortcut: "4",
    icon: LayoutGrid,
  },
  {
    id: "objects",
    label: "Objects",
    subtitle: "Types, properties & graph",
    shortcut: "5",
    icon: Database,
  },
];

export function Sidebar() {
  const {
    activeView,
    setActiveView,
    openObject,
    closeObject,
    setActiveBoardId,
    setActiveTypeFilter,
    jumpToBoard,
    setCommandOpen,
    setCaptureOpen,
    setShortcutsOpen,
    sidebarCollapsed,
    setSidebarCollapsed,
    theme,
    toggleTheme,
    todayStr,
  } = useWorkspace();

  const summary = useQuery(api.objects.getSidebarSummary, { todayStr });
  const ensureSeeded = useMutation(api.seed.ensureSeeded);
  const [resetting, setResetting] = useState(false);

  const badgeFor = (id: ActiveView): number | undefined => {
    if (!summary) return undefined;
    switch (id) {
      case "today":
        return summary.todayOpenCount;
      case "tasks":
        return summary.openTasksCount;
      case "horizons":
        return summary.goalsCount;
      case "whiteboards":
        return summary.whiteboardsCount;
      case "objects":
        return summary.totalObjects;
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await ensureSeeded({ todayStr, forceReset: true });
      closeObject();
      setActiveBoardId(null);
      setActiveTypeFilter(null);
    } finally {
      setResetting(false);
    }
  };

  return (
    <aside
      data-testid="sidebar"
      className={cn(
        "flex h-full shrink-0 flex-col border-r border-[var(--weft-border)] bg-[var(--weft-surface)] transition-all duration-200 select-none",
        sidebarCollapsed ? "w-[64px]" : "w-[252px]"
      )}
    >
      {/* Brand Header */}
      <div className="flex h-14 items-center justify-between px-3.5">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-indigo-600 text-white shadow-sm shadow-indigo-500/20">
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 7h16" />
              <path d="M4 17h16" />
              <path d="M8 4v16" />
              <path d="M16 4v16" />
            </svg>
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[15px] font-semibold tracking-tight text-[var(--weft-ink)]">
                  Weft
                </span>
                <span className="rounded-md bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-indigo-600 dark:text-indigo-300">
                  5-in-1
                </span>
              </div>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Quick Actions: Search & Capture */}
      <div className="space-y-1.5 px-2.5 pb-3">
        <button
          type="button"
          data-testid="open-quick-capture"
          onClick={() => setCaptureOpen(true)}
          className={cn(
            "flex w-full items-center gap-2 rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-500 active:scale-[0.99]",
            sidebarCollapsed ? "justify-center p-2" : "justify-between px-3 py-2"
          )}
          title="Quick Capture (⌘J)"
        >
          <span className="flex items-center gap-2 text-[13px] font-medium">
            <Plus className="h-4 w-4" />
            {!sidebarCollapsed && "Quick Capture"}
          </span>
          {!sidebarCollapsed && (
            <kbd className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px] text-white/95">
              ⌘J
            </kbd>
          )}
        </button>

        <button
          type="button"
          data-testid="open-command-palette"
          onClick={() => setCommandOpen(true)}
          className={cn(
            "flex w-full items-center gap-2 rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/70 text-[var(--weft-ink-secondary)] transition hover:border-[var(--weft-border-strong)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]",
            sidebarCollapsed ? "justify-center p-2" : "justify-between px-3 py-1.5"
          )}
          title="Search & Jump (⌘K)"
        >
          <span className="flex items-center gap-2 text-[13px]">
            <Search className="h-3.5 w-3.5" />
            {!sidebarCollapsed && "Search anything…"}
          </span>
          {!sidebarCollapsed && (
            <kbd className="rounded border border-[var(--weft-border)] bg-[var(--weft-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--weft-ink-muted)]">
              ⌘K
            </kbd>
          )}
        </button>
      </div>

      {/* Primary 5 Lenses */}
      <nav className="flex-1 overflow-y-auto px-2.5 pb-4">
        {!sidebarCollapsed && (
          <div className="mb-1.5 px-2 text-[11px] font-medium uppercase tracking-wider text-[var(--weft-ink-muted)]">
            Lenses
          </div>
        )}
        <div className="space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            const count = badgeFor(item.id);
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`nav-${item.id}`}
                onClick={() => setActiveView(item.id)}
                title={sidebarCollapsed ? `${item.label} (${item.shortcut})` : undefined}
                className={cn(
                  "group flex w-full items-center rounded-xl transition-all",
                  sidebarCollapsed
                    ? "justify-center p-2.5"
                    : "justify-between px-2.5 py-2",
                  active
                    ? "bg-[var(--weft-accent-soft)] text-indigo-700 dark:text-indigo-300 font-medium"
                    : "text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                )}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      active
                        ? "text-indigo-600 dark:text-indigo-400"
                        : "text-[var(--weft-ink-muted)] group-hover:text-[var(--weft-ink-secondary)]"
                    )}
                  />
                  {!sidebarCollapsed && (
                    <span className="truncate text-[13.5px]">{item.label}</span>
                  )}
                </span>
                {!sidebarCollapsed && (
                  <span className="flex items-center gap-1.5">
                    {count !== undefined && count > 0 && (
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 font-mono text-[10.5px] leading-none",
                          active
                            ? "bg-indigo-600/15 text-indigo-700 dark:bg-indigo-400/20 dark:text-indigo-200"
                            : "bg-[var(--weft-surface-muted)] text-[var(--weft-ink-muted)]"
                        )}
                      >
                        {count}
                      </span>
                    )}
                    <span className="font-mono text-[10px] text-[var(--weft-ink-muted)] opacity-0 transition group-hover:opacity-100">
                      {item.shortcut}
                    </span>
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Pinned Whiteboards */}
        {!sidebarCollapsed &&
          summary &&
          summary.pinnedWhiteboards.length > 0 && (
            <div className="mt-6">
              <div className="mb-1.5 flex items-center justify-between px-2 text-[11px] font-medium uppercase tracking-wider text-[var(--weft-ink-muted)]">
                <span>Pinned Boards</span>
              </div>
              <div className="space-y-0.5">
                {summary.pinnedWhiteboards.map((b) => {
                  const cs = getColorStyle(b.color);
                  return (
                    <button
                      key={b._id}
                      type="button"
                      onClick={() => jumpToBoard(b._id)}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                    >
                      <span
                        className={cn("h-2 w-2 shrink-0 rounded-full", cs.dot)}
                      />
                      <span className="truncate">{b.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

        {/* Pinned Objects */}
        {!sidebarCollapsed && summary && summary.pinnedObjects.length > 0 && (
          <div className="mt-5">
            <div className="mb-1.5 flex items-center gap-1 px-2 text-[11px] font-medium uppercase tracking-wider text-[var(--weft-ink-muted)]">
              <Pin className="h-3 w-3" />
              <span>Pinned</span>
            </div>
            <div className="space-y-0.5">
              {summary.pinnedObjects.map((obj) => (
                <button
                  key={obj._id}
                  type="button"
                  onClick={() => openObject(obj._id)}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                >
                  <ObjectIcon
                    name={kindDefaultIcon(obj.kind)}
                    className="h-3.5 w-3.5 shrink-0 text-[var(--weft-ink-muted)]"
                  />
                  <span className="truncate">{obj.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </nav>

      {/* Footer Utilities */}
      <div className="border-t border-[var(--weft-border)] p-2.5">
        <div
          className={cn(
            "flex items-center",
            sidebarCollapsed ? "flex-col gap-1.5" : "justify-between"
          )}
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              data-testid="toggle-theme"
              onClick={toggleTheme}
              title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              title="Keyboard shortcuts (?)"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          </div>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={handleResetDemo}
              disabled={resetting}
              title="Reset workspace to demo data"
              className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11.5px] text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)] disabled:opacity-50"
            >
              <RotateCcw
                className={cn("h-3 w-3", resetting && "animate-spin")}
              />
              <span>{resetting ? "Resetting…" : "Reset demo"}</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
