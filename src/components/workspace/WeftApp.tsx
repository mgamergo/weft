"use client";

import { Sidebar } from "./Sidebar";
import { ObjectInspector } from "./ObjectInspector";
import { CommandPalette } from "./CommandPalette";
import { QuickCaptureModal } from "./QuickCaptureModal";
import { ShortcutsModal } from "./ShortcutsModal";
import { useWorkspace, WorkspaceProvider } from "./WorkspaceContext";
import { TodayView } from "@/components/views/today";
import { TasksCalendarView } from "@/components/views/tasks";
import { HorizonsView } from "@/components/views/horizons";
import { WhiteboardsView } from "@/components/views/whiteboards";
import { ObjectsView } from "@/components/views/objects";

function WorkspaceShell() {
  const { activeView } = useWorkspace();

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--weft-bg)] text-[var(--weft-ink)]">
      <Sidebar />
      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        {activeView === "today" && <TodayView />}
        {activeView === "tasks" && <TasksCalendarView />}
        {activeView === "horizons" && <HorizonsView />}
        {activeView === "whiteboards" && <WhiteboardsView />}
        {activeView === "objects" && <ObjectsView />}
      </main>
      <ObjectInspector />
      <CommandPalette />
      <QuickCaptureModal />
      <ShortcutsModal />
    </div>
  );
}

export function WeftApp() {
  return (
    <WorkspaceProvider>
      <WorkspaceShell />
    </WorkspaceProvider>
  );
}
