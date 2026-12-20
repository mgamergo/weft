"use client";

import { useEffect, useRef, useState } from "react";
import { LayoutGrid, Pin, X } from "lucide-react";
import { Id } from "../../../../convex/_generated/dataModel";
import { cn, COLOR_OPTIONS, getColorStyle, SemanticColor } from "@/lib/utils";
import { ObjectIcon } from "@/lib/icons";
import { BoardListItem } from "./types";

const BOARD_ICONS = [
  "LayoutGrid",
  "Cpu",
  "Sparkles",
  "Rocket",
  "Compass",
  "Lightbulb",
  "FolderKanban",
  "BookOpen",
  "Target",
  "Layers",
  "Flame",
  "Star",
];

interface NewBoardModalProps {
  open: boolean;
  boards: BoardListItem[];
  defaultParentBoardId?: Id<"whiteboards">;
  onClose: () => void;
  onCreate: (args: {
    title: string;
    description?: string;
    color: string;
    icon: string;
    parentBoardId?: Id<"whiteboards">;
    pinned: boolean;
  }) => Promise<void>;
}

export function NewBoardModal(props: NewBoardModalProps) {
  if (!props.open) return null;
  return (
    <NewBoardModalContent
      key={props.defaultParentBoardId ?? "root"}
      boards={props.boards}
      defaultParentBoardId={props.defaultParentBoardId}
      onClose={props.onClose}
      onCreate={props.onCreate}
    />
  );
}

function NewBoardModalContent({
  boards,
  defaultParentBoardId,
  onClose,
  onCreate,
}: Omit<NewBoardModalProps, "open">) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState<SemanticColor>("indigo");
  const [icon, setIcon] = useState("LayoutGrid");
  const [parentBoardId, setParentBoardId] = useState<string>(
    defaultParentBoardId ?? ""
  );
  const [pinned, setPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = setTimeout(() => inputRef.current?.focus(), 25);
    return () => clearTimeout(id);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onCreate({
        title: title.trim(),
        description: description.trim() || undefined,
        color,
        icon,
        parentBoardId: parentBoardId
          ? (parentBoardId as Id<"whiteboards">)
          : undefined,
        pinned,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] overflow-hidden rounded-2xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] shadow-2xl weft-fade-in"
      >
        <div className="flex items-center justify-between border-b border-[var(--weft-border)] px-4 py-3">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-lg border",
                getColorStyle(color).badge
              )}
            >
              <ObjectIcon name={icon} className="h-4 w-4" />
            </span>
            <h2 className="text-[14.5px] font-semibold text-[var(--weft-ink)]">
              {parentBoardId ? "New Sub-Whiteboard" : "New Whiteboard"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <div>
            <label className="mb-1 block text-[11.5px] font-medium text-[var(--weft-ink-secondary)]">
              Board Title
            </label>
            <input
              ref={inputRef}
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Q1 Product Strategy, Literature Map…"
              className="w-full rounded-xl border border-[var(--weft-border-strong)] bg-[var(--weft-bg)] px-3 py-2 text-[13.5px] text-[var(--weft-ink)] placeholder:text-[var(--weft-ink-muted)] focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11.5px] font-medium text-[var(--weft-ink-secondary)]">
              Description (optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What ideas or cards are you synthesizing here?"
              className="w-full rounded-xl border border-[var(--weft-border)] bg-[var(--weft-bg)] px-3 py-2 text-[13px] text-[var(--weft-ink)] placeholder:text-[var(--weft-ink-muted)] focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {/* Color Picker */}
          <div>
            <label className="mb-1.5 block text-[11.5px] font-medium text-[var(--weft-ink-secondary)]">
              Accent Color
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_OPTIONS.map((c) => {
                const cs = getColorStyle(c);
                const selected = color === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    title={c}
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full border transition",
                      selected
                        ? "scale-110 border-[var(--weft-ink)] ring-2 ring-indigo-500/25"
                        : "border-transparent hover:scale-105"
                    )}
                  >
                    <span className={cn("h-5 w-5 rounded-full", cs.dot)} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Icon Picker */}
          <div>
            <label className="mb-1.5 block text-[11.5px] font-medium text-[var(--weft-ink-secondary)]">
              Icon
            </label>
            <div className="grid grid-cols-6 gap-1.5">
              {BOARD_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  className={cn(
                    "flex h-8 items-center justify-center rounded-lg border transition",
                    icon === ic
                      ? "border-indigo-500 bg-[var(--weft-accent-soft)] text-indigo-600 dark:text-indigo-300"
                      : "border-[var(--weft-border)] bg-[var(--weft-bg)] text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)]"
                  )}
                >
                  <ObjectIcon name={ic} className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          {/* Optional Parent Board */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-[var(--weft-ink-secondary)]">
                Parent Board (optional)
              </label>
              <select
                value={parentBoardId}
                onChange={(e) => setParentBoardId(e.target.value)}
                className="w-full rounded-xl border border-[var(--weft-border)] bg-[var(--weft-bg)] px-2.5 py-2 text-[12.5px] text-[var(--weft-ink)] focus:border-indigo-500 focus:outline-none"
              >
                <option value="">None (top-level board)</option>
                {boards.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={() => setPinned((p) => !p)}
                className={cn(
                  "flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-[12.5px] font-medium transition",
                  pinned
                    ? "border-amber-400/60 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                    : "border-[var(--weft-border)] bg-[var(--weft-bg)] text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)]"
                )}
              >
                <Pin className="h-3.5 w-3.5" />
                <span>{pinned ? "Pinned to sidebar" : "Pin to sidebar"}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/40 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-3.5 py-1.5 text-[13px] font-medium text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!title.trim() || submitting}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-1.5 text-[13px] font-medium text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:opacity-50"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>{submitting ? "Creating…" : "Create Board"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
