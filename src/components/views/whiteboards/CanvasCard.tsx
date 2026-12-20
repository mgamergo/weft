"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Circle,
  ExternalLink,
  GitBranch,
  Globe,
  Layers,
  Maximize2,
  Palette,
  Trash2,
} from "lucide-react";
import { Id } from "../../../../convex/_generated/dataModel";
import { cn, extractDomain, getColorStyle } from "@/lib/utils";
import { kindDefaultIcon, ObjectIcon } from "@/lib/icons";
import {
  CARD_COLORS,
  CardColor,
  COLLAPSED_CARD_HEIGHT,
  EnrichedPlacement,
  RectOverride,
} from "./types";

interface CanvasCardProps {
  placement: EnrichedPlacement;
  typeIcon?: string;
  override?: RectOverride;
  selected: boolean;
  isConnectMode: boolean;
  isPortDragging: boolean;
  isConnectSource: boolean;
  autoEditTitle?: boolean;
  onDoneAutoEdit?: () => void;
  onSelect: () => void;
  onStartDrag: (e: React.PointerEvent, placement: EnrichedPlacement) => void;
  onStartResize: (e: React.PointerEvent, placement: EnrichedPlacement) => void;
  onStartConnectFromPort: (
    e: React.PointerEvent,
    placementId: Id<"boardPlacements">
  ) => void;
  onCompleteConnectTarget: (placementId: Id<"boardPlacements">) => void;
  onInspect: (objectId: Id<"objects">) => void;
  onJumpToBoard: (boardId: Id<"whiteboards">) => void;
  onUpdateTitle: (objectId: Id<"objects">, title: string) => void;
  onChangeColor: (placementId: Id<"boardPlacements">, color: string) => void;
  onToggleCollapse: (placementId: Id<"boardPlacements">, collapsed: boolean) => void;
  onBranchMindMap: (placement: EnrichedPlacement) => void;
  onRemoveFromBoard: (placementId: Id<"boardPlacements">) => void;
}

/**
 * Lightweight markdown preview renderer for spatial note cards.
 */
function renderBodyPreview(body: string) {
  const lines = body
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .slice(0, 8);

  if (lines.length === 0) return null;

  return (
    <div className="space-y-1 text-[12px] leading-relaxed text-[var(--weft-ink-secondary)]">
      {lines.map((line, i) => {
        if (line.startsWith("### ") || line.startsWith("## ") || line.startsWith("# ")) {
          const text = line.replace(/^#{1,3}\s+/, "");
          return (
            <p
              key={i}
              className="truncate font-semibold text-[var(--weft-ink)]"
            >
              {stripInlineMarkdown(text)}
            </p>
          );
        }
        if (/^[-*]\s+\[x\]/i.test(line)) {
          return (
            <p key={i} className="flex items-start gap-1.5 line-through opacity-70">
              <span className="mt-0.5 text-emerald-500">✓</span>
              <span className="truncate">{stripInlineMarkdown(line.replace(/^[-*]\s+\[x\]\s*/i, ""))}</span>
            </p>
          );
        }
        if (/^[-*]\s+\[\s\]/.test(line)) {
          return (
            <p key={i} className="flex items-start gap-1.5">
              <span className="mt-0.5 text-[var(--weft-ink-muted)]">○</span>
              <span className="truncate">{stripInlineMarkdown(line.replace(/^[-*]\s+\[\s\]\s*/, ""))}</span>
            </p>
          );
        }
        if (/^[-*•]\s+/.test(line)) {
          return (
            <p key={i} className="flex items-start gap-1.5">
              <span className="mt-0.5 text-[var(--weft-ink-muted)]">•</span>
              <span className="line-clamp-2">{stripInlineMarkdown(line.replace(/^[-*•]\s+/, ""))}</span>
            </p>
          );
        }
        return (
          <p key={i} className="line-clamp-2">
            {stripInlineMarkdown(line)}
          </p>
        );
      })}
    </div>
  );
}

function stripInlineMarkdown(str: string): string {
  return str
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
}

export function CanvasCard({
  placement,
  typeIcon,
  override,
  selected,
  isConnectMode,
  isPortDragging,
  isConnectSource,
  autoEditTitle,
  onDoneAutoEdit,
  onSelect,
  onStartDrag,
  onStartResize,
  onStartConnectFromPort,
  onCompleteConnectTarget,
  onInspect,
  onJumpToBoard,
  onUpdateTitle,
  onChangeColor,
  onToggleCollapse,
  onBranchMindMap,
  onRemoveFromBoard,
}: CanvasCardProps) {
  const { object, openTasks, totalTasks, otherBoards } = placement;

  const [editingTitle, setEditingTitle] = useState(Boolean(autoEditTitle));
  const [titleDraft, setTitleDraft] = useState(object.title);
  const [colorMenuOpen, setColorMenuOpen] = useState(false);
  const [boardsMenuOpen, setBoardsMenuOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const isEditingTitle = editingTitle || Boolean(autoEditTitle);

  useEffect(() => {
    if (isEditingTitle) {
      const id = setTimeout(() => {
        titleInputRef.current?.focus();
        titleInputRef.current?.select();
      }, 20);
      return () => clearTimeout(id);
    }
  }, [isEditingTitle]);

  useEffect(() => {
    if (!colorMenuOpen && !confirmRemove) return;
    const onDown = (e: PointerEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        setColorMenuOpen(false);
        setConfirmRemove(false);
      }
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [colorMenuOpen, confirmRemove]);

  const x = override?.x ?? placement.x;
  const y = override?.y ?? placement.y;
  const width = override?.width ?? placement.width;
  const height = placement.collapsed
    ? COLLAPSED_CARD_HEIGHT
    : (override?.height ?? placement.height);

  const colorKey = placement.cardColor ?? "default";
  const cs = getColorStyle(colorKey);
  const doneTasks = Math.max(0, totalTasks - openTasks);
  const isTask = object.kind === "todo" || object.kind === "reminder";
  const isDone = object.status === "done";
  const iconName = typeIcon ?? kindDefaultIcon(object.kind);

  const commitTitle = () => {
    const trimmed = titleDraft.trim();
    setEditingTitle(false);
    onDoneAutoEdit?.();
    if (trimmed && trimmed !== object.title) {
      onUpdateTitle(object._id, trimmed);
    } else {
      setTitleDraft(object.title);
    }
  };

  return (
    <div
      ref={cardRef}
      data-testid="whiteboard-card"
      data-placement-id={placement._id}
      data-object-id={object._id}
      style={{
        left: x,
        top: y,
        width,
        height: placement.collapsed ? "auto" : height,
        minHeight: placement.collapsed ? COLLAPSED_CARD_HEIGHT : 80,
        zIndex: selected ? 40 : 10 + Math.min(placement.zIndex, 25),
      }}
      onPointerDown={(e) => {
        if (isEditingTitle) return;
        if ((e.target as HTMLElement).closest("[data-card-control]")) return;
        e.stopPropagation();

        if (isConnectMode) {
          onCompleteConnectTarget(placement._id);
          return;
        }
        onSelect();
        onStartDrag(e, placement);
      }}
      onPointerUp={(e) => {
        // Supports drag-from-port onto this card
        if (isPortDragging && !isConnectSource) {
          e.stopPropagation();
          onCompleteConnectTarget(placement._id);
        }
      }}
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).closest("[data-card-control], input")) return;
        e.stopPropagation();
        onInspect(object._id);
      }}
      className={cn(
        "group/card absolute flex flex-col rounded-2xl border shadow-sm transition-shadow select-none",
        cs.cardBg,
        cs.border,
        placement.isMindMapNode && "rounded-xl",
        isConnectMode && "cursor-crosshair hover:ring-2 hover:ring-indigo-500",
        !isConnectMode && "cursor-grab active:cursor-grabbing",
        selected &&
          "ring-2 ring-indigo-500 shadow-lg shadow-indigo-500/10 border-indigo-400/70 dark:border-indigo-400/60",
        isConnectSource &&
          "ring-2 ring-indigo-600 shadow-lg shadow-indigo-500/20"
      )}
    >
      {/* Floating Card Quick Action Toolbar (shown when selected or hovered) */}
      {!isConnectMode && (
        <div
          data-card-control="true"
          className={cn(
            "absolute -top-9 right-0 z-30 flex items-center gap-0.5 rounded-xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)]/95 p-1 shadow-lg backdrop-blur-md transition-opacity",
            selected || colorMenuOpen || confirmRemove
              ? "opacity-100 pointer-events-auto"
              : "opacity-0 pointer-events-none group-hover/card:opacity-100 group-hover/card:pointer-events-auto"
          )}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInspect(object._id);
            }}
            title="Open in Object Inspector (double-click card)"
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
          >
            <Maximize2 className="h-3 w-3" />
            <span>Inspect</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onBranchMindMap(placement);
            }}
            title="Create connected Mind Map branch (Tab)"
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-indigo-600 transition hover:bg-indigo-500/10 dark:text-indigo-400"
          >
            <GitBranch className="h-3 w-3" />
            <span>+ Branch</span>
          </button>

          <div className="mx-0.5 h-3.5 w-px bg-[var(--weft-border)]" />

          {/* Color tint switcher */}
          <div className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setColorMenuOpen((o) => !o);
                setConfirmRemove(false);
              }}
              title="Card accent color"
              className="flex h-6 w-6 items-center justify-center rounded-lg text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
            >
              <Palette className="h-3.5 w-3.5" />
            </button>
            {colorMenuOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-full z-40 mt-1.5 flex items-center gap-1 rounded-xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] p-1.5 shadow-xl weft-fade-in"
              >
                {CARD_COLORS.map((c: CardColor) => {
                  const swatch = getColorStyle(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        onChangeColor(placement._id, c);
                        setColorMenuOpen(false);
                      }}
                      title={c}
                      className={cn(
                        "flex h-5 w-5 items-center justify-center rounded-full transition hover:scale-110",
                        colorKey === c && "ring-2 ring-[var(--weft-ink)]"
                      )}
                    >
                      <span
                        className={cn(
                          "h-3.5 w-3.5 rounded-full border border-black/10",
                          c === "default"
                            ? "bg-[var(--weft-surface)] dark:bg-zinc-600"
                            : swatch.dot
                        )}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Collapse / Expand toggle */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(placement._id, !placement.collapsed);
            }}
            title={placement.collapsed ? "Expand card" : "Collapse card"}
            className="flex h-6 w-6 items-center justify-center rounded-lg text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
          >
            {placement.collapsed ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" />
            )}
          </button>

          {/* Remove from board (keeps underlying object) */}
          <div className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setConfirmRemove((c) => !c);
                setColorMenuOpen(false);
              }}
              title="Remove from this board (keeps underlying object in workspace)"
              className="flex h-6 w-6 items-center justify-center rounded-lg text-[var(--weft-ink-muted)] transition hover:bg-rose-500/10 hover:text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>

            {confirmRemove && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-full z-50 mt-1.5 w-60 rounded-xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] p-2.5 text-[11.5px] shadow-xl weft-fade-in"
              >
                <p className="font-medium text-[var(--weft-ink)]">
                  Remove from this board?
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-[var(--weft-ink-muted)]">
                  Only removes this placement. The underlying object stays safe
                  in your workspace &amp; other boards.
                </p>
                <div className="mt-2 flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(false)}
                    className="rounded-lg px-2 py-1 text-[11px] text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmRemove(false);
                      onRemoveFromBoard(placement._id);
                    }}
                    className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-rose-500"
                  >
                    Remove card
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Connection Port Handles (Left / Right / Top / Bottom) */}
      {(["left", "right", "top", "bottom"] as const).map((side) => {
        const posClass =
          side === "left"
            ? "-left-2 top-1/2 -translate-y-1/2"
            : side === "right"
              ? "-right-2 top-1/2 -translate-y-1/2"
              : side === "top"
                ? "left-1/2 -top-2 -translate-x-1/2"
                : "left-1/2 -bottom-2 -translate-x-1/2";
        return (
          <button
            key={side}
            type="button"
            data-card-control="true"
            onPointerDown={(e) => {
              e.stopPropagation();
              onStartConnectFromPort(e, placement._id);
            }}
            title="Drag or click to connect to another card"
            className={cn(
              "absolute z-20 h-3.5 w-3.5 rounded-full border-2 border-[var(--weft-surface)] bg-indigo-500 shadow-xs transition-all hover:scale-125",
              posClass,
              selected || isConnectMode
                ? "opacity-100"
                : "opacity-0 group-hover/card:opacity-100"
            )}
          />
        );
      })}

      {/* Card Header */}
      <div className="flex items-start gap-2 px-3 pt-2.5 pb-1.5">
        <span
          className={cn(
            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
            cs.badge
          )}
        >
          {isTask ? (
            isDone ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Circle className="h-3.5 w-3.5" />
            )
          ) : (
            <ObjectIcon name={iconName} className="h-3.5 w-3.5" />
          )}
        </span>

        <div className="min-w-0 flex-1">
          {isEditingTitle ? (
            <input
              ref={titleInputRef}
              data-card-control="true"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitTitle();
                if (e.key === "Escape") {
                  setTitleDraft(object.title);
                  setEditingTitle(false);
                  onDoneAutoEdit?.();
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-md border border-indigo-500/60 bg-[var(--weft-surface)] px-1.5 py-0.5 text-[13px] font-semibold text-[var(--weft-ink)] outline-none"
            />
          ) : (
            <h3
              onClick={(e) => {
                if (selected && !isConnectMode) {
                  e.stopPropagation();
                  setTitleDraft(object.title);
                  setEditingTitle(true);
                  setTimeout(() => titleInputRef.current?.focus(), 10);
                }
              }}
              title={
                selected
                  ? "Click to rename · Double-click card to inspect"
                  : object.title
              }
              className={cn(
                "line-clamp-2 text-[13.5px] font-semibold leading-snug tracking-tight text-[var(--weft-ink)]",
                isDone && "line-through opacity-60",
                selected && "cursor-text"
              )}
            >
              {object.title}
            </h3>
          )}
        </div>
      </div>

      {/* Card Body Preview (hidden when collapsed) */}
      {!placement.collapsed && (
        <div className="relative min-h-0 flex-1 overflow-hidden px-3 py-1">
          {object.url && (
            <a
              data-card-control="true"
              href={object.url}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="mb-1.5 inline-flex max-w-full items-center gap-1 rounded-md border border-[var(--weft-border)] bg-[var(--weft-surface)]/80 px-1.5 py-0.5 text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              <Globe className="h-3 w-3 shrink-0" />
              <span className="truncate">{extractDomain(object.url)}</span>
              <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-70" />
            </a>
          )}
          {object.body ? (
            renderBodyPreview(object.body)
          ) : (
            <p className="text-[11.5px] italic text-[var(--weft-ink-muted)]">
              Double-click to write notes or add tasks…
            </p>
          )}
        </div>
      )}

      {/* Footer Chips: Inline Tasks + HEPTABASE Multi-Board Badge + Tags */}
      {(totalTasks > 0 || otherBoards.length > 0 || (!placement.collapsed && object.tags.length > 0)) && (
        <div
          data-card-control="true"
          className="relative flex flex-wrap items-center gap-1.5 border-t border-[var(--weft-border)]/70 px-3 py-1.5"
        >
          {/* Inline Tasks Count Chip */}
          {totalTasks > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInspect(object._id);
              }}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition",
                openTasks === 0
                  ? "border-emerald-300/70 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : "border-[var(--weft-border)] bg-[var(--weft-surface)]/85 text-[var(--weft-ink-secondary)] hover:border-indigo-400"
              )}
            >
              <CheckSquare className="h-3 w-3" />
              <span>
                {doneTasks}/{totalTasks} tasks
              </span>
            </button>
          )}

          {/* HEPTABASE MULTI-BOARD BADGE */}
          {otherBoards.length > 0 && (
            <div
              className="relative"
              onMouseEnter={() => setBoardsMenuOpen(true)}
              onMouseLeave={() => setBoardsMenuOpen(false)}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setBoardsMenuOpen((o) => !o);
                }}
                className="inline-flex items-center gap-1 rounded-full border border-indigo-300/80 bg-indigo-50/90 px-2 py-0.5 text-[10.5px] font-medium text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/40 dark:bg-indigo-500/20 dark:text-indigo-200 dark:hover:bg-indigo-500/30"
              >
                <Layers className="h-3 w-3" />
                <span>
                  Also on {otherBoards.length}{" "}
                  {otherBoards.length === 1 ? "other board" : "other boards"}
                </span>
              </button>

              {boardsMenuOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-full left-0 z-50 mb-1.5 w-56 rounded-xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] p-1.5 shadow-xl weft-fade-in"
                >
                  <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--weft-ink-muted)]">
                    Jump to shared board
                  </div>
                  <div className="space-y-0.5">
                    {otherBoards.map((b) => {
                      const bStyle = getColorStyle(b.color);
                      return (
                        <button
                          key={b.boardId}
                          type="button"
                          onClick={() => {
                            setBoardsMenuOpen(false);
                            onJumpToBoard(b.boardId as Id<"whiteboards">);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12px] font-medium text-[var(--weft-ink)] transition hover:bg-[var(--weft-surface-hover)]"
                        >
                          <span
                            className={cn("h-2 w-2 shrink-0 rounded-full", bStyle.dot)}
                          />
                          <span className="truncate">{b.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Subtle tags when expanded & no clutter */}
          {!placement.collapsed &&
            otherBoards.length === 0 &&
            object.tags.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-[var(--weft-surface-muted)]/90 px-1.5 py-0.5 text-[10px] text-[var(--weft-ink-muted)]"
              >
                #{tag}
              </span>
            ))}
        </div>
      )}

      {/* Bottom-Right Resize Handle (when expanded) */}
      {!placement.collapsed && !isConnectMode && (
        <div
          data-card-control="true"
          onPointerDown={(e) => {
            e.stopPropagation();
            onSelect();
            onStartResize(e, placement);
          }}
          title="Resize card"
          className="absolute bottom-0.5 right-0.5 flex h-4 w-4 cursor-nwse-resize items-end justify-end p-0.5 opacity-0 transition group-hover/card:opacity-100"
        >
          <span className="h-2 w-2 rounded-br-xs border-b-2 border-r-2 border-[var(--weft-ink-muted)]/60" />
        </div>
      )}
    </div>
  );
}
