"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Id } from "../../../convex/_generated/dataModel";
import { getTodayStr } from "@/lib/utils";

export type ActiveView =
  | "today"
  | "tasks"
  | "horizons"
  | "whiteboards"
  | "objects";

interface WorkspaceContextValue {
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;
  selectedObjectId: Id<"objects"> | null;
  openObject: (id: Id<"objects">) => void;
  closeObject: () => void;
  activeBoardId: Id<"whiteboards"> | null;
  setActiveBoardId: (id: Id<"whiteboards"> | null) => void;
  jumpToBoard: (id: Id<"whiteboards">) => void;
  activeTypeFilter: string | null;
  setActiveTypeFilter: (slug: string | null) => void;
  jumpToObjects: (typeSlug?: string | null) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  captureOpen: boolean;
  setCaptureOpen: (open: boolean) => void;
  shortcutsOpen: boolean;
  setShortcutsOpen: (open: boolean) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  theme: "light" | "dark";
  toggleTheme: () => void;
  todayStr: string;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const VALID_VIEWS: ActiveView[] = [
  "today",
  "tasks",
  "horizons",
  "whiteboards",
  "objects",
];

export function WorkspaceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [activeView, setActiveViewState] = useState<ActiveView>("today");
  const [selectedObjectId, setSelectedObjectId] =
    useState<Id<"objects"> | null>(null);
  const [activeBoardId, setActiveBoardId] = useState<Id<"whiteboards"> | null>(
    null
  );
  const [activeTypeFilter, setActiveTypeFilter] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [todayStr, setTodayStr] = useState<string>(() => getTodayStr());

  // Sync initial view, todayStr & theme from URL / localStorage
  useEffect(() => {
    setTodayStr(getTodayStr());
    const params = new URLSearchParams(window.location.search);
    const v = params.get("view") as ActiveView | null;
    if (v && VALID_VIEWS.includes(v)) {
      setActiveViewState(v);
    }

    const savedTheme = localStorage.getItem("weft-theme");
    if (savedTheme === "dark") {
      setTheme("dark");
      document.documentElement.classList.add("dark");
    } else {
      setTheme("light");
      document.documentElement.classList.remove("dark");
    }
  }, []);

  const setActiveView = useCallback((view: ActiveView) => {
    setActiveViewState(view);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("view", view);
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      document.documentElement.classList.toggle("dark", next === "dark");
      localStorage.setItem("weft-theme", next);
      return next;
    });
  }, []);

  const openObject = useCallback((id: Id<"objects">) => {
    setSelectedObjectId(id);
  }, []);

  const closeObject = useCallback(() => {
    setSelectedObjectId(null);
  }, []);

  const jumpToBoard = useCallback(
    (id: Id<"whiteboards">) => {
      setActiveBoardId(id);
      setActiveView("whiteboards");
    },
    [setActiveView]
  );

  const jumpToObjects = useCallback(
    (typeSlug?: string | null) => {
      if (typeSlug !== undefined) setActiveTypeFilter(typeSlug);
      setActiveView("objects");
    },
    [setActiveView]
  );

  // Global keyboard shortcuts (1-5 views, Cmd/Ctrl+K command palette, Cmd/Ctrl+J quick capture, ? shortcuts, Esc close)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((o) => !o);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setCaptureOpen((o) => !o);
        return;
      }

      if (e.key === "Escape") {
        if (commandOpen) setCommandOpen(false);
        else if (captureOpen) setCaptureOpen(false);
        else if (shortcutsOpen) setShortcutsOpen(false);
        else if (selectedObjectId) setSelectedObjectId(null);
        return;
      }

      if (isEditing || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "1") setActiveView("today");
      else if (e.key === "2") setActiveView("tasks");
      else if (e.key === "3") setActiveView("horizons");
      else if (e.key === "4") setActiveView("whiteboards");
      else if (e.key === "5") setActiveView("objects");
      else if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((o) => !o);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    commandOpen,
    captureOpen,
    shortcutsOpen,
    selectedObjectId,
    setActiveView,
  ]);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      activeView,
      setActiveView,
      selectedObjectId,
      openObject,
      closeObject,
      activeBoardId,
      setActiveBoardId,
      jumpToBoard,
      activeTypeFilter,
      setActiveTypeFilter,
      jumpToObjects,
      commandOpen,
      setCommandOpen,
      captureOpen,
      setCaptureOpen,
      shortcutsOpen,
      setShortcutsOpen,
      sidebarCollapsed,
      setSidebarCollapsed,
      theme,
      toggleTheme,
      todayStr,
    }),
    [
      activeView,
      setActiveView,
      selectedObjectId,
      openObject,
      closeObject,
      activeBoardId,
      jumpToBoard,
      activeTypeFilter,
      jumpToObjects,
      commandOpen,
      captureOpen,
      shortcutsOpen,
      sidebarCollapsed,
      theme,
      toggleTheme,
      todayStr,
    ]
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
