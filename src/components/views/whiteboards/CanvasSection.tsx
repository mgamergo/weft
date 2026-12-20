"use client";

import { useState } from "react";
import { GripHorizontal, Palette, Trash2 } from "lucide-react";
import { Id } from "../../../../convex/_generated/dataModel";
import { cn, getColorStyle, SemanticColor } from "@/lib/utils";
import { BoardSection, RectOverride, SECTION_COLORS } from "./types";

interface CanvasSectionProps {
  section: BoardSection;
  override?: RectOverride;
  selected: boolean;
  onSelect: () => void;
  onStartDrag: (e: React.PointerEvent, section: BoardSection) => void;
  onStartResize: (e: React.PointerEvent, section: BoardSection) => void;
  onUpdateTitle: (sectionId: Id<"boardSections">, title: string) => void;
  onUpdateColor: (sectionId: Id<"boardSections">, color: string) => void;
  onDelete: (sectionId: Id<"boardSections">) => void;
}

export function CanvasSection({
  section,
  override,
  selected,
  onSelect,
  onStartDrag,
  onStartResize,
  onUpdateTitle,
  onUpdateColor,
  onDelete,
}: CanvasSectionProps) {
  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(section.title);
  const [colorMenuOpen, setColorMenuOpen] = useState(false);

  const x = override?.x ?? section.x;
  const y = override?.y ?? section.y;
  const width = override?.width ?? section.width;
  const height = override?.height ?? section.height;

  const cs = getColorStyle(section.color);

  const commitTitle = () => {
    const trimmed = titleDraft.trim();
    setEditing(false);
    if (trimmed && trimmed !== section.title) {
      onUpdateTitle(section._id, trimmed);
    } else {
      setTitleDraft(section.title);
    }
  };

  return (
    <div
      data-testid="whiteboard-section"
      data-section-id={section._id}
      style={{
        left: x,
        top: y,
        width,
        height,
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      className={cn(
        "group/section absolute z-[2] rounded-2xl border-2 border-dashed transition-shadow",
        cs.sectionBg,
        cs.border,
        selected && "ring-2 ring-indigo-500/40 border-solid"
      )}
    >
      {/* Top Draggable Header Bar */}
      <div
        onPointerDown={(e) => {
          if (editing) return;
          if ((e.target as HTMLElement).closest("button, input")) return;
          e.stopPropagation();
          onSelect();
          onStartDrag(e, section);
        }}
        className="flex cursor-grab items-center justify-between gap-2 rounded-t-2xl px-3.5 py-2.5 active:cursor-grabbing select-none"
      >
        <div className="flex min-w-0 items-center gap-2">
          <GripHorizontal className="h-3.5 w-3.5 shrink-0 text-[var(--weft-ink-muted)] opacity-60 group-hover/section:opacity-100" />
          <span className={cn("h-2 w-2 shrink-0 rounded-full", cs.dot)} />
          {editing ? (
            <input
              autoFocus
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitTitle();
                if (e.key === "Escape") {
                  setTitleDraft(section.title);
                  setEditing(false);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="w-48 rounded-md border border-indigo-500/60 bg-[var(--weft-surface)] px-1.5 py-0.5 text-[13px] font-semibold text-[var(--weft-ink)] outline-none"
            />
          ) : (
            <button
              type="button"
              onDoubleClick={(e) => {
                e.stopPropagation();
                setTitleDraft(section.title);
                setEditing(true);
              }}
              title="Double-click to rename section"
              className="truncate text-left text-[13px] font-semibold tracking-tight text-[var(--weft-ink)]"
            >
              {section.title}
            </button>
          )}
        </div>

        {/* Section controls (visible on hover or selection) */}
        <div
          className={cn(
            "relative flex items-center gap-1 transition-opacity",
            selected || colorMenuOpen
              ? "opacity-100"
              : "opacity-0 group-hover/section:opacity-100"
          )}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setColorMenuOpen((o) => !o);
            }}
            title="Change section color"
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--weft-surface)]/80 text-[var(--weft-ink-secondary)] shadow-xs transition hover:bg-[var(--weft-surface)] hover:text-[var(--weft-ink)]"
          >
            <Palette className="h-3.5 w-3.5" />
          </button>

          {colorMenuOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-full z-40 mt-1 flex items-center gap-1 rounded-xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] p-1.5 shadow-xl weft-fade-in"
            >
              {SECTION_COLORS.map((c: SemanticColor) => {
                const cStyle = getColorStyle(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      onUpdateColor(section._id, c);
                      setColorMenuOpen(false);
                    }}
                    title={c}
                    className={cn(
                      "flex h-5 w-5 items-center justify-center rounded-full transition hover:scale-110",
                      section.color === c && "ring-2 ring-[var(--weft-ink)]"
                    )}
                  >
                    <span className={cn("h-3.5 w-3.5 rounded-full", cStyle.dot)} />
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(section._id);
            }}
            title="Remove section (cards inside remain on board)"
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--weft-surface)]/80 text-[var(--weft-ink-muted)] shadow-xs transition hover:bg-rose-500/15 hover:text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom-right resize handle */}
      <div
        onPointerDown={(e) => {
          e.stopPropagation();
          onSelect();
          onStartResize(e, section);
        }}
        title="Resize section"
        className="absolute bottom-1 right-1 flex h-5 w-5 cursor-nwse-resize items-end justify-end p-1 opacity-0 transition group-hover/section:opacity-100"
      >
        <span className="h-2.5 w-2.5 rounded-br-sm border-b-2 border-r-2 border-[var(--weft-ink-muted)]/60" />
      </div>
    </div>
  );
}
