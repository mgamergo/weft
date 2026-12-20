"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  FolderTree,
  Library,
  Maximize2,
  Minus,
  Pin,
  Plus,
  Trash2,
} from "lucide-react";
import { Doc, Id } from "../../../../convex/_generated/dataModel";
import { cn, getColorStyle } from "@/lib/utils";
import { ObjectIcon } from "@/lib/icons";
import { BoardListItem, getAncestorChain, MAX_ZOOM, MIN_ZOOM } from "./types";

interface BoardHeaderProps {
  boards: BoardListItem[];
  activeBoard: BoardListItem | null;
  subBoards: Doc<"whiteboards">[];
  zoom: number;
  libraryOpen: boolean;
  totalObjectsCount?: number;
  placedCount: number;
  onSelectBoard: (boardId: Id<"whiteboards">) => void;
  onOpenNewBoard: (defaultParentId?: Id<"whiteboards">) => void;
  onTogglePin: () => void;
  onRenameBoard: (title: string) => void;
  onDeleteBoard: (boardId: Id<"whiteboards">) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitToView: () => void;
  onToggleLibrary: () => void;
}

export function BoardHeader({
  boards,
  activeBoard,
  subBoards,
  zoom,
  libraryOpen,
  totalObjectsCount,
  placedCount,
  onSelectBoard,
  onOpenNewBoard,
  onTogglePin,
  onRenameBoard,
  onDeleteBoard,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitToView,
  onToggleLibrary,
}: BoardHeaderProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<Id<"whiteboards"> | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const closeDropdown = () => {
    setDropdownOpen(false);
    setConfirmDeleteId(null);
  };

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
        setConfirmDeleteId(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [dropdownOpen]);

  const ancestorChain = activeBoard
    ? getAncestorChain(activeBoard._id, boards)
    : [];
  const parents = ancestorChain.slice(0, -1);
  const activeColor = getColorStyle(activeBoard?.color);

  const commitTitle = () => {
    const trimmed = titleDraft.trim();
    setEditingTitle(false);
    if (trimmed && activeBoard && trimmed !== activeBoard.title) {
      onRenameBoard(trimmed);
    }
  };

  const topLevelBoards = boards.filter((b) => !b.parentBoardId);
  const childBoardsByParent = new Map<string, BoardListItem[]>();
  for (const b of boards) {
    if (b.parentBoardId) {
      const arr = childBoardsByParent.get(b.parentBoardId) ?? [];
      arr.push(b);
      childBoardsByParent.set(b.parentBoardId, arr);
    }
  }

  return (
    <header className="z-30 flex shrink-0 flex-col border-b border-[var(--weft-border)] bg-[var(--weft-surface)]/95 backdrop-blur-md">
      {/* Main row */}
      <div className="flex h-13 items-center justify-between gap-3 px-4">
        {/* Left: Board Switcher + Quick Pills + New Board */}
        <div
          data-testid="whiteboard-board-switcher"
          className="flex min-w-0 flex-1 items-center gap-2"
        >
          {/* Dropdown trigger */}
          <div ref={dropdownRef} className="relative">
            {editingTitle && activeBoard ? (
              <input
                autoFocus
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={commitTitle}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitTitle();
                  if (e.key === "Escape") setEditingTitle(false);
                }}
                className="h-8 w-56 rounded-lg border border-indigo-500/60 bg-[var(--weft-surface)] px-2.5 text-[13.5px] font-semibold text-[var(--weft-ink)] outline-none ring-2 ring-indigo-500/20"
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (dropdownOpen) closeDropdown();
                  else setDropdownOpen(true);
                }}
                onDoubleClick={(e) => {
                  if (!activeBoard) return;
                  e.stopPropagation();
                  setDropdownOpen(false);
                  setTitleDraft(activeBoard.title);
                  setEditingTitle(true);
                }}
                title="Switch whiteboard (double-click to rename)"
                className={cn(
                  "flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition",
                  dropdownOpen
                    ? "border-indigo-500/40 bg-[var(--weft-accent-soft)] text-[var(--weft-ink)]"
                    : "border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/60 text-[var(--weft-ink)] hover:border-[var(--weft-border-strong)] hover:bg-[var(--weft-surface-hover)]"
                )}
              >
                {activeBoard ? (
                  <>
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
                        activeColor.badge
                      )}
                    >
                      <ObjectIcon name={activeBoard.icon} className="h-3.5 w-3.5" />
                    </span>
                    <span className="max-w-[200px] truncate text-[13.5px] font-semibold tracking-tight">
                      {activeBoard.title}
                    </span>
                    <span className="rounded-full bg-[var(--weft-surface)] px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--weft-ink-muted)]">
                      {placedCount}
                    </span>
                  </>
                ) : (
                  <span className="text-[13px] text-[var(--weft-ink-muted)]">
                    Select board
                  </span>
                )}
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 text-[var(--weft-ink-muted)] transition-transform",
                    dropdownOpen && "rotate-180"
                  )}
                />
              </button>
            )}

            {/* Switcher Popover */}
            {dropdownOpen && (
              <div className="absolute left-0 top-full z-50 mt-1.5 w-80 overflow-hidden rounded-2xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] shadow-xl weft-fade-in">
                <div className="flex items-center justify-between border-b border-[var(--weft-border)] px-3 py-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--weft-ink-muted)]">
                    Whiteboards ({boards.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      onOpenNewBoard();
                    }}
                    className="flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11.5px] font-medium text-indigo-600 transition hover:bg-indigo-500/10 dark:text-indigo-400"
                  >
                    <Plus className="h-3 w-3" />
                    New
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto p-1.5">
                  {boards.length === 0 ? (
                    <div className="px-3 py-6 text-center text-xs text-[var(--weft-ink-muted)]">
                      No whiteboards yet.
                    </div>
                  ) : (
                    topLevelBoards.map((board) => {
                      const children = childBoardsByParent.get(board._id) ?? [];
                      return (
                        <div key={board._id} className="space-y-0.5">
                          <BoardDropdownRow
                            board={board}
                            isActive={activeBoard?._id === board._id}
                            confirmDelete={confirmDeleteId === board._id}
                            onSelect={() => {
                              onSelectBoard(board._id);
                              setDropdownOpen(false);
                            }}
                            onAskDelete={() => setConfirmDeleteId(board._id)}
                            onCancelDelete={() => setConfirmDeleteId(null)}
                            onConfirmDelete={() => {
                              onDeleteBoard(board._id);
                              setConfirmDeleteId(null);
                              setDropdownOpen(false);
                            }}
                          />
                          {children.map((child) => (
                            <BoardDropdownRow
                              key={child._id}
                              board={child}
                              nested
                              isActive={activeBoard?._id === child._id}
                              confirmDelete={confirmDeleteId === child._id}
                              onSelect={() => {
                                onSelectBoard(child._id);
                                setDropdownOpen(false);
                              }}
                              onAskDelete={() => setConfirmDeleteId(child._id)}
                              onCancelDelete={() => setConfirmDeleteId(null)}
                              onConfirmDelete={() => {
                                onDeleteBoard(child._id);
                                setConfirmDeleteId(null);
                                setDropdownOpen(false);
                              }}
                            />
                          ))}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Quick Board Pills (desktop) */}
          <div className="hidden items-center gap-1 overflow-x-auto lg:flex">
            {topLevelBoards.slice(0, 4).map((b) => {
              const isActive = activeBoard?._id === b._id;
              const cs = getColorStyle(b.color);
              return (
                <button
                  key={b._id}
                  type="button"
                  onClick={() => onSelectBoard(b._id)}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12.5px] transition",
                    isActive
                      ? "bg-[var(--weft-accent-soft)] font-medium text-indigo-700 dark:text-indigo-300"
                      : "text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                  )}
                >
                  <span className={cn("h-1.5 w-1.5 rounded-full", cs.dot)} />
                  <span className="max-w-[140px] truncate">{b.title}</span>
                  <span className="font-mono text-[10.5px] text-[var(--weft-ink-muted)]">
                    {b.cardCount}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Pin current board */}
          {activeBoard && (
            <button
              type="button"
              onClick={onTogglePin}
              title={activeBoard.pinned ? "Unpin board from sidebar" : "Pin board to sidebar"}
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition",
                activeBoard.pinned
                  ? "border-amber-300/60 bg-amber-50 text-amber-600 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                  : "border-transparent text-[var(--weft-ink-muted)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
              )}
            >
              <Pin className="h-3.5 w-3.5" />
            </button>
          )}

          {/* New Board button */}
          <button
            type="button"
            data-testid="whiteboard-new-board-btn"
            onClick={() => onOpenNewBoard()}
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface)] px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--weft-ink-secondary)] shadow-xs transition hover:border-[var(--weft-border-strong)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New Board</span>
          </button>
        </div>

        {/* Right: Zoom Controls + Card Library Toggle */}
        <div className="flex shrink-0 items-center gap-2">
          <div className="flex items-center rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/60 p-0.5">
            <button
              type="button"
              onClick={onZoomOut}
              disabled={zoom <= MIN_ZOOM + 0.001}
              title="Zoom out (-)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface)] hover:text-[var(--weft-ink)] disabled:opacity-35"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onResetZoom}
              title="Reset zoom to 100%"
              className="min-w-[46px] rounded-lg px-1.5 py-1 text-center font-mono text-[11.5px] font-medium text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface)] hover:text-[var(--weft-ink)]"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={onZoomIn}
              disabled={zoom >= MAX_ZOOM - 0.001}
              title="Zoom in (+)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface)] hover:text-[var(--weft-ink)] disabled:opacity-35"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <div className="mx-0.5 h-4 w-px bg-[var(--weft-border)]" />
            <button
              type="button"
              onClick={onFitToView}
              title="Fit all cards to view (0)"
              className="flex h-7 items-center gap-1 rounded-lg px-2 text-[11.5px] font-medium text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface)] hover:text-[var(--weft-ink)]"
            >
              <Maximize2 className="h-3 w-3" />
              <span className="hidden md:inline">Fit</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="whiteboard-library-btn"
            onClick={onToggleLibrary}
            className={cn(
              "flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12.5px] font-medium transition",
              libraryOpen
                ? "border-indigo-500/40 bg-indigo-600 text-white shadow-sm shadow-indigo-600/20"
                : "border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] hover:border-[var(--weft-border-strong)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
            )}
          >
            <Library className="h-3.5 w-3.5" />
            <span>Card Library</span>
            {totalObjectsCount !== undefined && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none",
                  libraryOpen
                    ? "bg-white/20 text-white"
                    : "bg-[var(--weft-surface-muted)] text-[var(--weft-ink-muted)]"
                )}
              >
                {totalObjectsCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Secondary Context Strip: Breadcrumbs & Sub-Whiteboards */}
      {activeBoard && (parents.length > 0 || subBoards.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/35 px-4 py-1.5 text-[12px]">
          <div className="flex flex-wrap items-center gap-1.5">
            {parents.length > 0 && (
              <div className="flex items-center gap-1 text-[var(--weft-ink-secondary)]">
                {parents.map((ancestor) => {
                  const cs = getColorStyle(ancestor.color);
                  return (
                    <span key={ancestor._id} className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSelectBoard(ancestor._id)}
                        className="flex items-center gap-1.5 rounded-md px-1.5 py-0.5 font-medium transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                      >
                        <span className={cn("h-1.5 w-1.5 rounded-full", cs.dot)} />
                        <span>{ancestor.title}</span>
                      </button>
                      <ChevronRight className="h-3 w-3 text-[var(--weft-ink-muted)]" />
                    </span>
                  );
                })}
                <span className="font-semibold text-[var(--weft-ink)]">
                  {activeBoard.title}
                </span>
              </div>
            )}

            {parents.length > 0 && subBoards.length > 0 && (
              <span className="mx-1 h-3.5 w-px bg-[var(--weft-border-strong)]" />
            )}

            {subBoards.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-[var(--weft-ink-muted)]">
                  <FolderTree className="h-3 w-3" />
                  Sub-boards:
                </span>
                {subBoards.map((sb) => {
                  const cs = getColorStyle(sb.color);
                  return (
                    <button
                      key={sb._id}
                      type="button"
                      onClick={() => onSelectBoard(sb._id)}
                      className={cn(
                        "flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[12px] font-medium transition hover:brightness-95 dark:hover:brightness-110",
                        cs.badge
                      )}
                    >
                      <ObjectIcon name={sb.icon} className="h-3 w-3" />
                      <span>{sb.title}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenNewBoard(activeBoard._id)}
            className="flex items-center gap-1 rounded-md px-2 py-0.5 text-[11.5px] font-medium text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
          >
            <Plus className="h-3 w-3" />
            <span>Sub-board</span>
          </button>
        </div>
      )}
    </header>
  );
}

function BoardDropdownRow({
  board,
  nested = false,
  isActive,
  confirmDelete,
  onSelect,
  onAskDelete,
  onCancelDelete,
  onConfirmDelete,
}: {
  board: BoardListItem;
  nested?: boolean;
  isActive: boolean;
  confirmDelete: boolean;
  onSelect: () => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}) {
  const cs = getColorStyle(board.color);

  if (confirmDelete) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-300/60 bg-rose-50 px-2.5 py-2 text-[11.5px] dark:border-rose-500/30 dark:bg-rose-950/40">
        <span className="text-rose-700 dark:text-rose-200">
          Delete board? Cards stay in Library.
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onConfirmDelete}
            className="rounded-md bg-rose-600 px-2 py-0.5 font-medium text-white hover:bg-rose-500"
          >
            Delete
          </button>
          <button
            type="button"
            onClick={onCancelDelete}
            className="rounded-md px-1.5 py-0.5 text-[var(--weft-ink-secondary)] hover:bg-black/5 dark:hover:bg-white/10"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 transition",
        nested && "pl-6",
        isActive
          ? "bg-[var(--weft-accent-soft)] text-indigo-700 dark:text-indigo-300"
          : "text-[var(--weft-ink)] hover:bg-[var(--weft-surface-hover)]"
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
      >
        <span
          className={cn(
            "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border",
            cs.badge
          )}
        >
          <ObjectIcon name={board.icon} className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-medium">{board.title}</span>
            {board.pinned && (
              <Pin className="h-2.5 w-2.5 shrink-0 text-amber-500" />
            )}
          </div>
          {board.description && (
            <p className="truncate text-[11px] text-[var(--weft-ink-muted)]">
              {board.description}
            </p>
          )}
        </div>
      </button>

      <div className="flex shrink-0 items-center gap-1">
        <span className="rounded-full bg-[var(--weft-surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--weft-ink-muted)]">
          {board.cardCount}
        </span>
        {isActive && <Check className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onAskDelete();
          }}
          title="Delete whiteboard (objects remain in workspace)"
          className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--weft-ink-muted)] opacity-0 transition hover:bg-rose-500/10 hover:text-rose-600 group-hover:opacity-100"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
