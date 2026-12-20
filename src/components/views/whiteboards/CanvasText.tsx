"use client";

import { useEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { Id } from "../../../../convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import { BoardText, RectOverride } from "./types";

type FontSize = BoardText["fontSize"];

const FONT_SIZE_CLASSES: Record<FontSize, string> = {
  sm: "text-[13px] font-medium",
  md: "text-[16px] font-semibold",
  lg: "text-[20px] font-bold tracking-tight",
  xl: "text-[26px] font-bold tracking-tight",
};

interface CanvasTextProps {
  item: BoardText;
  override?: RectOverride;
  selected: boolean;
  autoEdit?: boolean;
  onDoneAutoEdit?: () => void;
  onSelect: () => void;
  onStartDrag: (e: React.PointerEvent, item: BoardText) => void;
  onUpdate: (
    textId: Id<"boardTexts">,
    patch: { text?: string; fontSize?: FontSize }
  ) => void;
  onDelete: (textId: Id<"boardTexts">) => void;
}

export function CanvasText({
  item,
  override,
  selected,
  autoEdit,
  onDoneAutoEdit,
  onSelect,
  onStartDrag,
  onUpdate,
  onDelete,
}: CanvasTextProps) {
  const [editing, setEditing] = useState(Boolean(autoEdit));
  const [draft, setDraft] = useState(item.text);
  const inputRef = useRef<HTMLInputElement>(null);

  const isEditing = editing || Boolean(autoEdit);

  useEffect(() => {
    if (isEditing) {
      const id = setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 20);
      return () => clearTimeout(id);
    }
  }, [isEditing]);

  const x = override?.x ?? item.x;
  const y = override?.y ?? item.y;

  const commit = () => {
    const trimmed = draft.trim();
    setEditing(false);
    onDoneAutoEdit?.();
    if (!trimmed) {
      onDelete(item._id);
      return;
    }
    if (trimmed !== item.text) {
      onUpdate(item._id, { text: trimmed });
    }
  };

  return (
    <div
      style={{ left: x, top: y }}
      onPointerDown={(e) => {
        if (isEditing) return;
        if ((e.target as HTMLElement).closest("button, input")) return;
        e.stopPropagation();
        onSelect();
        onStartDrag(e, item);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setDraft(item.text);
        setEditing(true);
        setTimeout(() => inputRef.current?.focus(), 10);
      }}
      className={cn(
        "group/text absolute z-[15] rounded-xl px-2.5 py-1 transition-shadow select-none",
        isEditing ? "cursor-text" : "cursor-grab active:cursor-grabbing",
        selected
          ? "ring-2 ring-indigo-500/60 bg-[var(--weft-surface)]/80 backdrop-blur-xs"
          : "hover:bg-[var(--weft-surface)]/50"
      )}
    >
      {/* Floating Font Size + Delete Controls */}
      {selected && !isEditing && (
        <div className="absolute -top-9 left-0 z-30 flex items-center gap-0.5 rounded-xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] p-1 shadow-lg">
          {(["sm", "md", "lg", "xl"] as const).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onUpdate(item._id, { fontSize: sz });
              }}
              className={cn(
                "rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold uppercase transition",
                item.fontSize === sz
                  ? "bg-indigo-600 text-white"
                  : "text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)]"
              )}
            >
              {sz}
            </button>
          ))}
          <div className="mx-0.5 h-3.5 w-px bg-[var(--weft-border)]" />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(item._id);
            }}
            title="Delete text heading"
            className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--weft-ink-muted)] transition hover:bg-rose-500/10 hover:text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {isEditing ? (
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") {
              setDraft(item.text);
              setEditing(false);
              onDoneAutoEdit?.();
            }
          }}
          onClick={(e) => e.stopPropagation()}
          style={{ minWidth: 220 }}
          className={cn(
            "rounded-lg border border-indigo-500/60 bg-[var(--weft-surface)] px-2 py-0.5 text-[var(--weft-ink)] outline-none",
            FONT_SIZE_CLASSES[item.fontSize]
          )}
        />
      ) : (
        <div
          className={cn(
            "whitespace-nowrap text-[var(--weft-ink)]",
            FONT_SIZE_CLASSES[item.fontSize]
          )}
        >
          {item.text}
        </div>
      )}
    </div>
  );
}
