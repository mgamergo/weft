"use client";

import {
  ArrowRightLeft,
  Frame,
  Library,
  MousePointer2,
  StickyNote,
  Type,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CanvasTool, EdgeStyle } from "./types";

interface FloatingToolbarProps {
  activeTool: CanvasTool;
  edgeStyle: EdgeStyle;
  libraryOpen: boolean;
  onSelectTool: (tool: CanvasTool) => void;
  onChangeEdgeStyle: (style: EdgeStyle) => void;
  onAddCard: () => void;
  onAddSection: () => void;
  onAddText: () => void;
  onToggleLibrary: () => void;
}

export function FloatingToolbar({
  activeTool,
  edgeStyle,
  libraryOpen,
  onSelectTool,
  onChangeEdgeStyle,
  onAddCard,
  onAddSection,
  onAddText,
  onToggleLibrary,
}: FloatingToolbarProps) {
  return (
    <div
      data-testid="whiteboard-toolbar"
      className="pointer-events-auto absolute left-4 top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-1 rounded-2xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)]/95 p-1.5 shadow-lg shadow-black/5 backdrop-blur-md dark:shadow-black/30"
    >
      <ToolbarButton
        icon={MousePointer2}
        label="Select / Pan (V)"
        active={activeTool === "select"}
        onClick={() => onSelectTool("select")}
      />

      <div className="my-0.5 h-px w-6 bg-[var(--weft-border)]" />

      <ToolbarButton
        testId="whiteboard-add-card-btn"
        icon={StickyNote}
        label="New Card (N)"
        onClick={onAddCard}
      />

      <ToolbarButton
        icon={Frame}
        label="New Section (S)"
        onClick={onAddSection}
      />

      <div className="relative">
        <ToolbarButton
          icon={ArrowRightLeft}
          label="Connect Cards (C)"
          active={activeTool === "connect"}
          onClick={() =>
            onSelectTool(activeTool === "connect" ? "select" : "connect")
          }
        />

        {/* Edge Style Mini-Picker when Connect Tool is active */}
        {activeTool === "connect" && (
          <div className="absolute left-full top-1/2 ml-2.5 flex -translate-y-1/2 items-center gap-1 rounded-xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] p-1 shadow-xl weft-fade-in">
            {(
              [
                { id: "solid", label: "Solid" },
                { id: "dashed", label: "Dashed" },
                { id: "mindmap", label: "Branch" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeEdgeStyle(opt.id)}
                className={cn(
                  "rounded-lg px-2 py-1 text-[11px] font-medium transition whitespace-nowrap",
                  edgeStyle === opt.id
                    ? "bg-indigo-600 text-white"
                    : "text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <ToolbarButton
        icon={Type}
        label="Text Heading (T)"
        onClick={onAddText}
      />

      <div className="my-0.5 h-px w-6 bg-[var(--weft-border)]" />

      <ToolbarButton
        icon={Library}
        label="Card Library (L)"
        active={libraryOpen}
        onClick={onToggleLibrary}
      />
    </div>
  );
}

function ToolbarButton({
  icon: Icon,
  label,
  active = false,
  testId,
  onClick,
}: {
  icon: typeof MousePointer2;
  label: string;
  active?: boolean;
  testId?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      title={label}
      aria-label={label}
      className={cn(
        "group relative flex h-9 w-9 items-center justify-center rounded-xl transition-all",
        active
          ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/25"
          : "text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)] active:scale-95"
      )}
    >
      <Icon className="h-[18px] w-[18px]" />
      <span className="pointer-events-none absolute left-full ml-2.5 hidden whitespace-nowrap rounded-lg border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] px-2 py-1 text-[11.5px] font-medium text-[var(--weft-ink)] shadow-md group-hover:block">
        {label}
      </span>
    </button>
  );
}
