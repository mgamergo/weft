"use client";

import { useMutation, useQuery } from "convex/react";
import { ArrowRightLeft, LayoutGrid, Plus, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import { useWorkspace } from "@/components/workspace/WorkspaceContext";
import { cn } from "@/lib/utils";
import { BoardHeader } from "./BoardHeader";
import { CanvasCard } from "./CanvasCard";
import { CanvasEdges } from "./CanvasEdges";
import { CanvasSection } from "./CanvasSection";
import { CanvasText } from "./CanvasText";
import { CardLibraryDrawer } from "./CardLibraryDrawer";
import { FloatingToolbar } from "./FloatingToolbar";
import { NewBoardModal } from "./NewBoardModal";
import {
  BoardSection,
  BoardText,
  CanvasTool,
  clampZoom,
  EdgeStyle,
  EnrichedPlacement,
  getEffectivePlacementRect,
  isPlacementInsideSection,
  Point,
  RectOverride,
  Viewport,
} from "./types";

type ActiveInteraction =
  | {
      type: "pan";
      startClientX: number;
      startClientY: number;
      startVpX: number;
      startVpY: number;
    }
  | {
      type: "drag-card";
      placementId: Id<"boardPlacements">;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
      lastX: number;
      lastY: number;
      moved: boolean;
    }
  | {
      type: "resize-card";
      placementId: Id<"boardPlacements">;
      startClientX: number;
      startClientY: number;
      origW: number;
      origH: number;
      lastW: number;
      lastH: number;
      moved: boolean;
    }
  | {
      type: "drag-section";
      sectionId: Id<"boardSections">;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
      lastX: number;
      lastY: number;
      moved: boolean;
      contained: Array<{
        id: Id<"boardPlacements">;
        origX: number;
        origY: number;
      }>;
    }
  | {
      type: "resize-section";
      sectionId: Id<"boardSections">;
      startClientX: number;
      startClientY: number;
      origW: number;
      origH: number;
      lastW: number;
      lastH: number;
      moved: boolean;
    }
  | {
      type: "drag-text";
      textId: Id<"boardTexts">;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
      lastX: number;
      lastY: number;
      moved: boolean;
    }
  | {
      type: "connect-port";
      sourceId: Id<"boardPlacements">;
      startClientX: number;
      startClientY: number;
      moved: boolean;
    };

export function WhiteboardsView() {
  const {
    activeBoardId,
    setActiveBoardId,
    openObject,
    todayStr,
    commandOpen,
    captureOpen,
    shortcutsOpen,
    selectedObjectId,
  } = useWorkspace();

  const boards = useQuery(api.whiteboards.list);
  const allObjects = useQuery(api.objects.listAll, { todayStr });
  const objectTypes = useQuery(api.types.list);

  // Respect activeBoardId if set & valid, otherwise auto-select first board
  const effectiveBoardId = useMemo<Id<"whiteboards"> | null>(() => {
    if (!boards || boards.length === 0) return null;
    if (activeBoardId && boards.some((b) => b._id === activeBoardId)) {
      return activeBoardId;
    }
    return boards[0]._id;
  }, [boards, activeBoardId]);

  useEffect(() => {
    if (effectiveBoardId && effectiveBoardId !== activeBoardId) {
      setActiveBoardId(effectiveBoardId);
    }
  }, [effectiveBoardId, activeBoardId, setActiveBoardId]);

  const boardData = useQuery(
    api.whiteboards.getBoard,
    effectiveBoardId ? { boardId: effectiveBoardId } : "skip"
  );

  // Convex Mutations
  const createBoard = useMutation(api.whiteboards.createBoard);
  const updateBoard = useMutation(api.whiteboards.updateBoard);
  const deleteBoard = useMutation(api.whiteboards.deleteBoard);
  const placeObject = useMutation(api.whiteboards.placeObject);
  const createCardOnBoard = useMutation(api.whiteboards.createCardOnBoard);
  const updatePlacement = useMutation(api.whiteboards.updatePlacement);
  const removePlacement = useMutation(api.whiteboards.removePlacement);
  const createSection = useMutation(api.whiteboards.createSection);
  const updateSection = useMutation(api.whiteboards.updateSection);
  const removeSection = useMutation(api.whiteboards.removeSection);
  const createEdge = useMutation(api.whiteboards.createEdge);
  const removeEdge = useMutation(api.whiteboards.removeEdge);
  const createText = useMutation(api.whiteboards.createText);
  const updateText = useMutation(api.whiteboards.updateText);
  const removeText = useMutation(api.whiteboards.removeText);
  const updateObject = useMutation(api.objects.update);

  // Viewport state
  const [viewport, setViewport] = useState<Viewport>({ x: 40, y: 30, zoom: 0.95 });
  const viewportRef = useRef<Viewport>(viewport);

  useEffect(() => {
    viewportRef.current = viewport;
  }, [viewport]);

  const canvasRef = useRef<HTMLDivElement>(null);
  const initializedBoardRef = useRef<string | null>(null);
  const viewportSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const staggerRef = useRef(0);

  // Selection & UI state
  const [activeTool, setActiveTool] = useState<CanvasTool>("select");
  const [edgeStyle, setEdgeStyle] = useState<EdgeStyle>("solid");
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [newBoardModal, setNewBoardModal] = useState<{
    open: boolean;
    parentBoardId?: Id<"whiteboards">;
  }>({ open: false });

  const [selectedCardId, setSelectedCardId] = useState<Id<"boardPlacements"> | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<Id<"boardSections"> | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<Id<"boardEdges"> | null>(null);
  const [selectedTextId, setSelectedTextId] = useState<Id<"boardTexts"> | null>(null);
  const [autoEditCardId, setAutoEditCardId] = useState<Id<"boardPlacements"> | null>(null);
  const [autoEditTextId, setAutoEditTextId] = useState<Id<"boardTexts"> | null>(null);

  const [connectingFromId, setConnectingFromId] = useState<Id<"boardPlacements"> | null>(null);
  const [connectCursor, setConnectCursor] = useState<Point | null>(null);
  const [isPortDragging, setIsPortDragging] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  // Optimistic local position/size overrides during smooth 60fps dragging/resizing
  const [cardOverrides, setCardOverrides] = useState<Record<string, RectOverride>>({});
  const [sectionOverrides, setSectionOverrides] = useState<Record<string, RectOverride>>({});
  const [textOverrides, setTextOverrides] = useState<Record<string, RectOverride>>({});

  const interactionRef = useRef<ActiveInteraction | null>(null);

  // Reset selections & initialize viewport when switching boards
  useEffect(() => {
    if (!boardData?.board) return;
    if (initializedBoardRef.current !== boardData.board._id) {
      initializedBoardRef.current = boardData.board._id;
      const nextVp: Viewport = {
        x: boardData.board.viewportX ?? 40,
        y: boardData.board.viewportY ?? 30,
        zoom: clampZoom(boardData.board.viewportZoom ?? 0.95),
      };
      setViewport(nextVp);
      setSelectedCardId(null);
      setSelectedSectionId(null);
      setSelectedEdgeId(null);
      setSelectedTextId(null);
      setConnectingFromId(null);
      setConnectCursor(null);
      setActiveTool("select");
      setCardOverrides({});
      setSectionOverrides({});
      setTextOverrides({});
      staggerRef.current = 0;
    }
  }, [boardData?.board]);

  const scheduleViewportSave = useCallback(
    (vp: Viewport) => {
      if (!effectiveBoardId) return;
      if (viewportSaveTimerRef.current) clearTimeout(viewportSaveTimerRef.current);
      viewportSaveTimerRef.current = setTimeout(() => {
        void updateBoard({
          boardId: effectiveBoardId,
          viewportX: Math.round(vp.x),
          viewportY: Math.round(vp.y),
          viewportZoom: clampZoom(vp.zoom),
        });
      }, 650);
    },
    [effectiveBoardId, updateBoard]
  );

  useEffect(() => {
    return () => {
      if (viewportSaveTimerRef.current) clearTimeout(viewportSaveTimerRef.current);
    };
  }, []);

  const updateViewport = useCallback(
    (updater: Viewport | ((prev: Viewport) => Viewport), persist = true) => {
      setViewport((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        viewportRef.current = next;
        if (persist) scheduleViewportSave(next);
        return next;
      });
    },
    [scheduleViewportSave]
  );

  const screenToCanvas = useCallback((clientX: number, clientY: number): Point => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 100, y: 100 };
    const vp = viewportRef.current;
    return {
      x: (clientX - rect.left - vp.x) / vp.zoom,
      y: (clientY - rect.top - vp.y) / vp.zoom,
    };
  }, []);

  const getViewportCenterCanvas = useCallback((): Point => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const vp = viewportRef.current;
    if (!rect) return { x: 240, y: 180 };
    const offset = (staggerRef.current % 6) * 26;
    staggerRef.current += 1;
    return {
      x: Math.round((rect.width / 2 - vp.x) / vp.zoom + offset),
      y: Math.round((rect.height / 2 - vp.y) / vp.zoom + offset),
    };
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedCardId(null);
    setSelectedSectionId(null);
    setSelectedEdgeId(null);
    setSelectedTextId(null);
  }, []);

  const zoomAtPoint = useCallback(
    (nextZoomRaw: number, screenX?: number, screenY?: number) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      const nextZoom = clampZoom(nextZoomRaw);
      updateViewport((prev) => {
        const cx = screenX !== undefined && rect ? screenX - rect.left : (rect?.width ?? 800) / 2;
        const cy = screenY !== undefined && rect ? screenY - rect.top : (rect?.height ?? 600) / 2;
        const worldX = (cx - prev.x) / prev.zoom;
        const worldY = (cy - prev.y) / prev.zoom;
        return {
          x: cx - worldX * nextZoom,
          y: cy - worldY * nextZoom,
          zoom: nextZoom,
        };
      });
    },
    [updateViewport]
  );

  const handleFitToView = useCallback(() => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || !boardData) return;

    const boxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    for (const p of boardData.placements) {
      const r = getEffectivePlacementRect(p);
      boxes.push({ x1: r.x, y1: r.y, x2: r.x + r.width, y2: r.y + r.height });
    }
    for (const s of boardData.sections) {
      boxes.push({ x1: s.x, y1: s.y, x2: s.x + s.width, y2: s.y + s.height });
    }
    for (const t of boardData.texts) {
      boxes.push({ x1: t.x, y1: t.y, x2: t.x + 280, y2: t.y + 42 });
    }

    if (boxes.length === 0) {
      updateViewport({ x: 40, y: 30, zoom: 1 });
      return;
    }

    const minX = Math.min(...boxes.map((b) => b.x1));
    const minY = Math.min(...boxes.map((b) => b.y1));
    const maxX = Math.max(...boxes.map((b) => b.x2));
    const maxY = Math.max(...boxes.map((b) => b.y2));

    const contentW = Math.max(120, maxX - minX);
    const contentH = Math.max(120, maxY - minY);
    const padding = 88;
    const availW = Math.max(200, rect.width - padding * 2);
    const availH = Math.max(200, rect.height - padding * 2);

    const fitZoom = clampZoom(Math.min(availW / contentW, availH / contentH, 1.15));
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    updateViewport({
      x: rect.width / 2 - centerX * fitZoom,
      y: rect.height / 2 - centerY * fitZoom,
      zoom: fitZoom,
    });
  }, [boardData, updateViewport]);

  // Mouse-wheel zoom (non-passive listener so browser page zoom doesn't fire on Ctrl+wheel)
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
        const factor = e.ctrlKey || e.metaKey ? 0.008 : 0.0018;
        const delta = -e.deltaY * factor;
        const nextZoom = clampZoom(viewportRef.current.zoom * Math.exp(delta));
        zoomAtPoint(nextZoom, e.clientX, e.clientY);
      } else {
        updateViewport((prev) => ({
          ...prev,
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY,
        }));
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAtPoint, updateViewport]);

  // Global pointer move / up handler for buttery-smooth 60fps drag, resize, pan, and connect
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const act = interactionRef.current;
      if (!act) {
        if (connectingFromId) {
          setConnectCursor(screenToCanvas(e.clientX, e.clientY));
        }
        return;
      }

      if (act.type === "pan") {
        const dx = e.clientX - act.startClientX;
        const dy = e.clientY - act.startClientY;
        updateViewport(
          {
            x: act.startVpX + dx,
            y: act.startVpY + dy,
            zoom: viewportRef.current.zoom,
          },
          false
        );
        return;
      }

      if (act.type === "connect-port") {
        if (
          Math.abs(e.clientX - act.startClientX) > 6 ||
          Math.abs(e.clientY - act.startClientY) > 6
        ) {
          act.moved = true;
        }
        setConnectCursor(screenToCanvas(e.clientX, e.clientY));
        return;
      }

      const zoom = viewportRef.current.zoom;
      const dx = (e.clientX - act.startClientX) / zoom;
      const dy = (e.clientY - act.startClientY) / zoom;

      if (act.type === "drag-card") {
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) act.moved = true;
        act.lastX = Math.round(act.origX + dx);
        act.lastY = Math.round(act.origY + dy);
        setCardOverrides((prev) => ({
          ...prev,
          [act.placementId]: {
            ...prev[act.placementId],
            x: act.lastX,
            y: act.lastY,
          },
        }));
      } else if (act.type === "resize-card") {
        act.moved = true;
        act.lastW = Math.max(200, Math.round(act.origW + dx));
        act.lastH = Math.max(84, Math.round(act.origH + dy));
        setCardOverrides((prev) => ({
          ...prev,
          [act.placementId]: {
            ...prev[act.placementId],
            width: act.lastW,
            height: act.lastH,
          },
        }));
      } else if (act.type === "drag-section") {
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) act.moved = true;
        const rdx = Math.round(dx);
        const rdy = Math.round(dy);
        act.lastX = act.origX + rdx;
        act.lastY = act.origY + rdy;
        setSectionOverrides((prev) => ({
          ...prev,
          [act.sectionId]: {
            ...prev[act.sectionId],
            x: act.lastX,
            y: act.lastY,
          },
        }));
        if (act.contained.length > 0) {
          setCardOverrides((prev) => {
            const next = { ...prev };
            for (const c of act.contained) {
              next[c.id] = {
                ...next[c.id],
                x: c.origX + rdx,
                y: c.origY + rdy,
              };
            }
            return next;
          });
        }
      } else if (act.type === "resize-section") {
        act.moved = true;
        act.lastW = Math.max(240, Math.round(act.origW + dx));
        act.lastH = Math.max(160, Math.round(act.origH + dy));
        setSectionOverrides((prev) => ({
          ...prev,
          [act.sectionId]: {
            ...prev[act.sectionId],
            width: act.lastW,
            height: act.lastH,
          },
        }));
      } else if (act.type === "drag-text") {
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) act.moved = true;
        act.lastX = Math.round(act.origX + dx);
        act.lastY = Math.round(act.origY + dy);
        setTextOverrides((prev) => ({
          ...prev,
          [act.textId]: {
            ...prev[act.textId],
            x: act.lastX,
            y: act.lastY,
          },
        }));
      }
    };

    const onPointerUp = () => {
      const act = interactionRef.current;
      if (!act) return;
      interactionRef.current = null;

      if (act.type === "pan") {
        setIsPanning(false);
        scheduleViewportSave(viewportRef.current);
        return;
      }

      if (act.type === "connect-port") {
        setIsPortDragging(false);
        // If user dragged from port and released on empty canvas, cancel connection
        if (act.moved) {
          setConnectCursor(null);
          setConnectingFromId(null);
        }
        return;
      }

      if (act.type === "drag-card") {
        if (!act.moved) {
          setCardOverrides((prev) => {
            const next = { ...prev };
            delete next[act.placementId];
            return next;
          });
          return;
        }
        const maxZ = (boardData?.placements ?? []).reduce(
          (m, p) => Math.max(m, p.zIndex),
          0
        );
        void updatePlacement({
          placementId: act.placementId,
          x: act.lastX,
          y: act.lastY,
          zIndex: maxZ + 1,
        }).finally(() => {
          setCardOverrides((prev) => {
            const next = { ...prev };
            delete next[act.placementId];
            return next;
          });
        });
      } else if (act.type === "resize-card") {
        if (!act.moved) return;
        void updatePlacement({
          placementId: act.placementId,
          width: act.lastW,
          height: act.lastH,
        }).finally(() => {
          setCardOverrides((prev) => {
            const next = { ...prev };
            delete next[act.placementId];
            return next;
          });
        });
      } else if (act.type === "drag-section") {
        if (!act.moved) {
          setSectionOverrides((prev) => {
            const next = { ...prev };
            delete next[act.sectionId];
            return next;
          });
          return;
        }
        const deltaX = act.lastX - act.origX;
        const deltaY = act.lastY - act.origY;
        const containedIds = act.contained.map((c) => c.id);
        void updateSection({
          sectionId: act.sectionId,
          x: act.lastX,
          y: act.lastY,
          deltaX,
          deltaY,
        }).finally(() => {
          setSectionOverrides((prev) => {
            const next = { ...prev };
            delete next[act.sectionId];
            return next;
          });
          if (containedIds.length > 0) {
            setCardOverrides((prev) => {
              const next = { ...prev };
              for (const id of containedIds) delete next[id];
              return next;
            });
          }
        });
      } else if (act.type === "resize-section") {
        if (!act.moved) return;
        void updateSection({
          sectionId: act.sectionId,
          width: act.lastW,
          height: act.lastH,
        }).finally(() => {
          setSectionOverrides((prev) => {
            const next = { ...prev };
            delete next[act.sectionId];
            return next;
          });
        });
      } else if (act.type === "drag-text") {
        if (!act.moved) {
          setTextOverrides((prev) => {
            const next = { ...prev };
            delete next[act.textId];
            return next;
          });
          return;
        }
        void updateText({
          textId: act.textId,
          x: act.lastX,
          y: act.lastY,
        }).finally(() => {
          setTextOverrides((prev) => {
            const next = { ...prev };
            delete next[act.textId];
            return next;
          });
        });
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [
    boardData?.placements,
    connectingFromId,
    scheduleViewportSave,
    screenToCanvas,
    updatePlacement,
    updateSection,
    updateText,
    updateViewport,
  ]);

  // Actions
  const handleAddCardAt = useCallback(
    async (x: number, y: number, title = "New Card") => {
      if (!effectiveBoardId) return;
      const { placementId } = await createCardOnBoard({
        boardId: effectiveBoardId,
        title,
        x: Math.round(x),
        y: Math.round(y),
      });
      clearSelection();
      setSelectedCardId(placementId);
      setAutoEditCardId(placementId);
    },
    [effectiveBoardId, createCardOnBoard, clearSelection]
  );

  const handleAddCardCenter = useCallback(() => {
    const pt = getViewportCenterCanvas();
    void handleAddCardAt(pt.x - 140, pt.y - 85);
  }, [getViewportCenterCanvas, handleAddCardAt]);

  const handleAddSectionCenter = useCallback(async () => {
    if (!effectiveBoardId) return;
    const pt = getViewportCenterCanvas();
    const sectionId = await createSection({
      boardId: effectiveBoardId,
      title: "New Section",
      x: Math.round(pt.x - 240),
      y: Math.round(pt.y - 160),
      width: 480,
      height: 320,
      color: "indigo",
    });
    clearSelection();
    setSelectedSectionId(sectionId);
  }, [effectiveBoardId, getViewportCenterCanvas, createSection, clearSelection]);

  const handleAddTextCenter = useCallback(async () => {
    if (!effectiveBoardId) return;
    const pt = getViewportCenterCanvas();
    const textId = await createText({
      boardId: effectiveBoardId,
      text: "Section Heading",
      x: Math.round(pt.x - 100),
      y: Math.round(pt.y - 20),
      fontSize: "lg",
    });
    clearSelection();
    setSelectedTextId(textId);
    setAutoEditTextId(textId);
  }, [effectiveBoardId, getViewportCenterCanvas, createText, clearSelection]);

  // Heptabase Mind Map Quick-Branch (Tab or + Branch button)
  const handleBranchMindMap = useCallback(
    async (source: EnrichedPlacement) => {
      if (!effectiveBoardId || !boardData) return;
      const existingChildIds = new Set(
        boardData.edges
          .filter((e) => e.sourcePlacementId === source._id)
          .map((e) => e.targetPlacementId)
      );
      const existingChildren = boardData.placements.filter((p) =>
        existingChildIds.has(p._id)
      );

      const branchX = Math.round(source.x + source.width + 95);
      let branchY: number;
      if (existingChildren.length === 0) {
        branchY = Math.round(source.y + Math.max(0, (source.height - 90) / 2));
      } else {
        const lowestBottom = Math.max(
          ...existingChildren.map((c) => c.y + (c.collapsed ? 64 : c.height))
        );
        branchY = Math.round(lowestBottom + 24);
      }

      const { placementId } = await createCardOnBoard({
        boardId: effectiveBoardId,
        title: "New Branch",
        x: branchX,
        y: branchY,
        cardColor: source.cardColor ?? "default",
        isMindMapNode: true,
        connectFromPlacementId: source._id,
        edgeStyle: "mindmap",
      });
      clearSelection();
      setSelectedCardId(placementId);
      setAutoEditCardId(placementId);
    },
    [effectiveBoardId, boardData, createCardOnBoard, clearSelection]
  );

  // Connect cards logic (toolbar Connect mode OR port handle drag)
  const handleCompleteConnectTarget = useCallback(
    async (targetPlacementId: Id<"boardPlacements">) => {
      if (!effectiveBoardId) return;
      if (!connectingFromId) {
        setConnectingFromId(targetPlacementId);
        return;
      }
      if (connectingFromId === targetPlacementId) {
        setConnectingFromId(null);
        setConnectCursor(null);
        return;
      }
      const sourceId = connectingFromId;
      interactionRef.current = null;
      setIsPortDragging(false);
      setConnectingFromId(null);
      setConnectCursor(null);
      await createEdge({
        boardId: effectiveBoardId,
        sourcePlacementId: sourceId,
        targetPlacementId,
        style: edgeStyle,
      });
    },
    [effectiveBoardId, connectingFromId, createEdge, edgeStyle]
  );

  // Keyboard shortcuts (Space to pan, Tab to Mind Map branch, Delete selected edge/text, V/N/S/C/T/L/0/+/-)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        commandOpen ||
        captureOpen ||
        shortcutsOpen ||
        selectedObjectId ||
        newBoardModal.open
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isEditing) return;

      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      if (e.key === "Escape") {
        setActiveTool("select");
        setConnectingFromId(null);
        setConnectCursor(null);
        clearSelection();
        return;
      }

      if (e.key === "Tab" && selectedCardId && boardData) {
        e.preventDefault();
        const card = boardData.placements.find((p) => p._id === selectedCardId);
        if (card) void handleBranchMindMap(card);
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedEdgeId) {
          e.preventDefault();
          const id = selectedEdgeId;
          setSelectedEdgeId(null);
          void removeEdge({ edgeId: id });
        } else if (selectedTextId) {
          e.preventDefault();
          const id = selectedTextId;
          setSelectedTextId(null);
          void removeText({ textId: id });
        }
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const lower = e.key.toLowerCase();
      if (lower === "v") setActiveTool("select");
      else if (lower === "c") {
        setActiveTool((t) => (t === "connect" ? "select" : "connect"));
        setConnectingFromId(null);
        setConnectCursor(null);
      } else if (lower === "n") {
        e.preventDefault();
        handleAddCardCenter();
      } else if (lower === "s") {
        e.preventDefault();
        void handleAddSectionCenter();
      } else if (lower === "t") {
        e.preventDefault();
        void handleAddTextCenter();
      } else if (lower === "l") {
        e.preventDefault();
        setLibraryOpen((o) => !o);
      } else if (e.key === "0") {
        e.preventDefault();
        handleFitToView();
      } else if (e.key === "=" || e.key === "+") {
        e.preventDefault();
        zoomAtPoint(viewportRef.current.zoom + 0.15);
      } else if (e.key === "-") {
        e.preventDefault();
        zoomAtPoint(viewportRef.current.zoom - 0.15);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpacePressed(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [
    commandOpen,
    captureOpen,
    shortcutsOpen,
    selectedObjectId,
    newBoardModal.open,
    selectedCardId,
    selectedEdgeId,
    selectedTextId,
    boardData,
    clearSelection,
    handleBranchMindMap,
    removeEdge,
    removeText,
    handleAddCardCenter,
    handleAddSectionCenter,
    handleAddTextCenter,
    handleFitToView,
    zoomAtPoint,
  ]);

  const placedObjectIds = useMemo(
    () => new Set((boardData?.placements ?? []).map((p) => p.objectId)),
    [boardData?.placements]
  );

  const typeIconBySlug = useMemo(
    () => new Map((objectTypes ?? []).map((t) => [t.slug, t.icon])),
    [objectTypes]
  );

  const activeBoardMeta = useMemo(
    () => (boards ?? []).find((b) => b._id === effectiveBoardId) ?? null,
    [boards, effectiveBoardId]
  );

  const handlePlaceFromLibrary = useCallback(
    async (objectId: Id<"objects">, coords?: Point) => {
      if (!effectiveBoardId) return;
      const pt = coords ?? getViewportCenterCanvas();
      const placementId = await placeObject({
        boardId: effectiveBoardId,
        objectId,
        x: Math.round(pt.x - 140),
        y: Math.round(pt.y - 85),
      });
      clearSelection();
      setSelectedCardId(placementId);
    },
    [effectiveBoardId, getViewportCenterCanvas, placeObject, clearSelection]
  );

  const handleLocateObject = useCallback(
    (objectId: Id<"objects">) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      const p = boardData?.placements.find((pl) => pl.objectId === objectId);
      if (!rect || !p) return;
      const zoom = Math.max(0.9, viewportRef.current.zoom);
      const cx = p.x + p.width / 2;
      const cy = p.y + (p.collapsed ? 32 : p.height / 2);
      updateViewport({
        x: rect.width / 2 - cx * zoom,
        y: rect.height / 2 - cy * zoom,
        zoom,
      });
      clearSelection();
      setSelectedCardId(p._id);
    },
    [boardData?.placements, updateViewport, clearSelection]
  );

  const isConnectActive = activeTool === "connect" || connectingFromId !== null;

  return (
    <div
      data-testid="whiteboards-view"
      className="flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-[var(--weft-bg)]"
    >
      {/* Top Board Switcher Bar & Sub-Whiteboards */}
      <BoardHeader
        boards={boards ?? []}
        activeBoard={activeBoardMeta}
        subBoards={boardData?.subBoards ?? []}
        zoom={viewport.zoom}
        libraryOpen={libraryOpen}
        totalObjectsCount={allObjects?.length}
        placedCount={boardData?.placements.length ?? 0}
        onSelectBoard={(id) => setActiveBoardId(id)}
        onOpenNewBoard={(parentBoardId) =>
          setNewBoardModal({ open: true, parentBoardId })
        }
        onTogglePin={() => {
          if (!activeBoardMeta) return;
          void updateBoard({
            boardId: activeBoardMeta._id,
            pinned: !activeBoardMeta.pinned,
          });
        }}
        onRenameBoard={(title) => {
          if (!activeBoardMeta) return;
          void updateBoard({ boardId: activeBoardMeta._id, title });
        }}
        onDeleteBoard={async (boardId) => {
          await deleteBoard({ boardId });
          if (boardId === effectiveBoardId) {
            const next = (boards ?? []).find((b) => b._id !== boardId);
            setActiveBoardId(next ? next._id : null);
          }
        }}
        onZoomIn={() => zoomAtPoint(viewport.zoom + 0.15)}
        onZoomOut={() => zoomAtPoint(viewport.zoom - 0.15)}
        onResetZoom={() => zoomAtPoint(1)}
        onFitToView={handleFitToView}
        onToggleLibrary={() => setLibraryOpen((o) => !o)}
      />

      {/* Main Workspace: Spatial Canvas + Slide-In Card Library Drawer */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {boards !== undefined && boards.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <LayoutGrid className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-semibold text-[var(--weft-ink)]">
              Create your first spatial whiteboard
            </h2>
            <p className="mt-1 max-w-md text-[13.5px] text-[var(--weft-ink-secondary)]">
              Arrange reusable Note Cards, organize them in translucent Sections,
              draw visual connections, and branch Mind Maps — all backed by your
              single workspace object store.
            </p>
            <button
              type="button"
              onClick={() => setNewBoardModal({ open: true })}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-[13.5px] font-medium text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" />
              <span>Create Whiteboard</span>
            </button>
          </div>
        ) : (
          <div
            ref={canvasRef}
            data-testid="whiteboard-canvas"
            style={{
              backgroundPosition: `${viewport.x}px ${viewport.y}px`,
              backgroundSize: `${24 * viewport.zoom}px ${24 * viewport.zoom}px`,
            }}
            onPointerDown={(e) => {
              // Pan on empty canvas drag, Space+drag, or middle mouse button
              if (e.button === 1 || spacePressed || e.target === canvasRef.current) {
                if (e.button !== 0 && e.button !== 1) return;
                if (activeTool === "connect" && connectingFromId) {
                  setConnectingFromId(null);
                  setConnectCursor(null);
                  return;
                }
                clearSelection();
                setIsPanning(true);
                interactionRef.current = {
                  type: "pan",
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  startVpX: viewportRef.current.x,
                  startVpY: viewportRef.current.y,
                };
              }
            }}
            onDoubleClick={(e) => {
              if (e.target !== canvasRef.current) return;
              const pt = screenToCanvas(e.clientX, e.clientY);
              void handleAddCardAt(pt.x - 140, pt.y - 85);
            }}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes("application/x-weft-object-id")) {
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
              }
            }}
            onDrop={(e) => {
              const objId = e.dataTransfer.getData("application/x-weft-object-id");
              if (!objId) return;
              e.preventDefault();
              const pt = screenToCanvas(e.clientX, e.clientY);
              void handlePlaceFromLibrary(objId as Id<"objects">, pt);
            }}
            className={cn(
              "weft-dot-grid relative flex-1 overflow-hidden select-none",
              isPanning
                ? "cursor-grabbing"
                : spacePressed
                  ? "cursor-grab"
                  : activeTool === "connect"
                    ? "cursor-crosshair"
                    : "cursor-default"
            )}
          >
            {/* Floating Left Canvas Toolbar (Heptabase style) */}
            <FloatingToolbar
              activeTool={activeTool}
              edgeStyle={edgeStyle}
              libraryOpen={libraryOpen}
              onSelectTool={(tool) => {
                setActiveTool(tool);
                setConnectingFromId(null);
                setConnectCursor(null);
              }}
              onChangeEdgeStyle={setEdgeStyle}
              onAddCard={handleAddCardCenter}
              onAddSection={() => void handleAddSectionCenter()}
              onAddText={() => void handleAddTextCenter()}
              onToggleLibrary={() => setLibraryOpen((o) => !o)}
            />

            {/* Connect Mode Floating Banner */}
            {activeTool === "connect" && (
              <div className="pointer-events-auto absolute left-1/2 top-4 z-30 flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-indigo-400/50 bg-[var(--weft-surface)]/95 px-3.5 py-1.5 text-[12px] font-medium text-[var(--weft-ink)] shadow-lg backdrop-blur-md weft-fade-in">
                <ArrowRightLeft className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>
                  {connectingFromId
                    ? "Now click a target card to complete the connection"
                    : "Click a source card, then a target card to connect"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTool("select");
                    setConnectingFromId(null);
                    setConnectCursor(null);
                  }}
                  className="ml-1 flex h-5 w-5 items-center justify-center rounded-full text-[var(--weft-ink-muted)] hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Transformed Spatial Canvas World */}
            <div
              style={{
                transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
                transformOrigin: "0 0",
              }}
              className="pointer-events-none absolute left-0 top-0 h-0 w-0"
            >
              {/* Sections Layer (behind edges & cards) */}
              <div className="pointer-events-auto">
                {(boardData?.sections ?? []).map((section: BoardSection) => (
                  <CanvasSection
                    key={section._id}
                    section={section}
                    override={sectionOverrides[section._id]}
                    selected={selectedSectionId === section._id}
                    onSelect={() => {
                      clearSelection();
                      setSelectedSectionId(section._id);
                    }}
                    onStartDrag={(e, sec) => {
                      if (spacePressed) {
                        setIsPanning(true);
                        interactionRef.current = {
                          type: "pan",
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          startVpX: viewportRef.current.x,
                          startVpY: viewportRef.current.y,
                        };
                        return;
                      }
                      const contained = (boardData?.placements ?? [])
                        .filter((p) => isPlacementInsideSection(p, sec))
                        .map((p) => ({ id: p._id, origX: p.x, origY: p.y }));
                      interactionRef.current = {
                        type: "drag-section",
                        sectionId: sec._id,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        origX: sec.x,
                        origY: sec.y,
                        lastX: sec.x,
                        lastY: sec.y,
                        moved: false,
                        contained,
                      };
                    }}
                    onStartResize={(e, sec) => {
                      interactionRef.current = {
                        type: "resize-section",
                        sectionId: sec._id,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        origW: sec.width,
                        origH: sec.height,
                        lastW: sec.width,
                        lastH: sec.height,
                        moved: false,
                      };
                    }}
                    onUpdateTitle={(sectionId, title) =>
                      void updateSection({ sectionId, title })
                    }
                    onUpdateColor={(sectionId, color) =>
                      void updateSection({ sectionId, color })
                    }
                    onDelete={(sectionId) => {
                      if (selectedSectionId === sectionId) setSelectedSectionId(null);
                      void removeSection({ sectionId });
                    }}
                  />
                ))}
              </div>

              {/* Curved SVG Connections Layer */}
              <div className="pointer-events-auto">
                <CanvasEdges
                  edges={boardData?.edges ?? []}
                  placements={boardData?.placements ?? []}
                  cardOverrides={cardOverrides}
                  selectedEdgeId={selectedEdgeId}
                  connectingFromId={connectingFromId}
                  connectCursor={connectCursor}
                  activeEdgeStyle={edgeStyle}
                  onSelectEdge={(edgeId) => {
                    clearSelection();
                    setSelectedEdgeId(edgeId);
                  }}
                  onDeleteEdge={(edgeId) => {
                    setSelectedEdgeId(null);
                    void removeEdge({ edgeId });
                  }}
                />
              </div>

              {/* Standalone Text Headings Layer */}
              <div className="pointer-events-auto">
                {(boardData?.texts ?? []).map((item: BoardText) => (
                  <CanvasText
                    key={item._id}
                    item={item}
                    override={textOverrides[item._id]}
                    selected={selectedTextId === item._id}
                    autoEdit={autoEditTextId === item._id}
                    onDoneAutoEdit={() => setAutoEditTextId(null)}
                    onSelect={() => {
                      clearSelection();
                      setSelectedTextId(item._id);
                    }}
                    onStartDrag={(e, t) => {
                      interactionRef.current = {
                        type: "drag-text",
                        textId: t._id,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        origX: t.x,
                        origY: t.y,
                        lastX: t.x,
                        lastY: t.y,
                        moved: false,
                      };
                    }}
                    onUpdate={(textId, patch) => void updateText({ textId, ...patch })}
                    onDelete={(textId) => {
                      if (selectedTextId === textId) setSelectedTextId(null);
                      void removeText({ textId });
                    }}
                  />
                ))}
              </div>

              {/* Multi-Board Reusable Note Cards Layer */}
              <div className="pointer-events-auto">
                {(boardData?.placements ?? []).map((placement) => (
                  <CanvasCard
                    key={placement._id}
                    placement={placement}
                    typeIcon={typeIconBySlug.get(placement.object.typeSlug)}
                    override={cardOverrides[placement._id]}
                    selected={selectedCardId === placement._id}
                    isConnectMode={isConnectActive}
                    isPortDragging={isPortDragging}
                    isConnectSource={connectingFromId === placement._id}
                    autoEditTitle={autoEditCardId === placement._id}
                    onDoneAutoEdit={() => setAutoEditCardId(null)}
                    onSelect={() => {
                      clearSelection();
                      setSelectedCardId(placement._id);
                    }}
                    onStartDrag={(e, p) => {
                      if (spacePressed) {
                        setIsPanning(true);
                        interactionRef.current = {
                          type: "pan",
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          startVpX: viewportRef.current.x,
                          startVpY: viewportRef.current.y,
                        };
                        return;
                      }
                      interactionRef.current = {
                        type: "drag-card",
                        placementId: p._id,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        origX: p.x,
                        origY: p.y,
                        lastX: p.x,
                        lastY: p.y,
                        moved: false,
                      };
                    }}
                    onStartResize={(e, p) => {
                      interactionRef.current = {
                        type: "resize-card",
                        placementId: p._id,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        origW: p.width,
                        origH: p.height,
                        lastW: p.width,
                        lastH: p.height,
                        moved: false,
                      };
                    }}
                    onStartConnectFromPort={(e, placementId) => {
                      setConnectingFromId(placementId);
                      setIsPortDragging(true);
                      setConnectCursor(screenToCanvas(e.clientX, e.clientY));
                      interactionRef.current = {
                        type: "connect-port",
                        sourceId: placementId,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        moved: false,
                      };
                    }}
                    onCompleteConnectTarget={(targetId) =>
                      void handleCompleteConnectTarget(targetId)
                    }
                    onInspect={(objectId) => openObject(objectId)}
                    onJumpToBoard={(boardId) => setActiveBoardId(boardId)}
                    onUpdateTitle={(objectId, title) =>
                      void updateObject({ id: objectId, title })
                    }
                    onChangeColor={(placementId, cardColor) =>
                      void updatePlacement({ placementId, cardColor })
                    }
                    onToggleCollapse={(placementId, collapsed) =>
                      void updatePlacement({ placementId, collapsed })
                    }
                    onBranchMindMap={(p) => void handleBranchMindMap(p)}
                    onRemoveFromBoard={(placementId) => {
                      if (selectedCardId === placementId) setSelectedCardId(null);
                      void removePlacement({ placementId });
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Empty Board Helper Overlay */}
            {boardData &&
              boardData.placements.length === 0 &&
              boardData.sections.length === 0 &&
              boardData.texts.length === 0 && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="pointer-events-auto max-w-sm rounded-2xl border border-[var(--weft-border)] bg-[var(--weft-surface)]/90 p-5 text-center shadow-sm backdrop-blur-md">
                    <Sparkles className="mx-auto mb-2 h-5 w-5 text-indigo-500" />
                    <p className="text-[13.5px] font-semibold text-[var(--weft-ink)]">
                      Blank spatial canvas
                    </p>
                    <p className="mt-1 text-[12px] text-[var(--weft-ink-muted)]">
                      Double-click anywhere to create a new Note Card, or open
                      the Card Library to reuse existing workspace objects.
                    </p>
                    <div className="mt-3.5 flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={handleAddCardCenter}
                        className="rounded-xl bg-indigo-600 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-indigo-500"
                      >
                        + New Card
                      </button>
                      <button
                        type="button"
                        onClick={() => setLibraryOpen(true)}
                        className="rounded-xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] px-3 py-1.5 text-[12px] font-medium text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface-hover)]"
                      >
                        Open Card Library
                      </button>
                    </div>
                  </div>
                </div>
              )}

            {/* Bottom-Left Subtle Status & Keyboard Hints Pill */}
            {boardData && (
              <div className="pointer-events-none absolute bottom-3.5 left-4 z-20 hidden items-center gap-2.5 rounded-full border border-[var(--weft-border)] bg-[var(--weft-surface)]/85 px-3 py-1 text-[11px] text-[var(--weft-ink-muted)] shadow-xs backdrop-blur-md md:flex">
                <span className="font-medium text-[var(--weft-ink-secondary)]">
                  {boardData.placements.length}{" "}
                  {boardData.placements.length === 1 ? "card" : "cards"}
                </span>
                <span>·</span>
                <span>
                  {boardData.sections.length}{" "}
                  {boardData.sections.length === 1 ? "section" : "sections"}
                </span>
                <span>·</span>
                <span>
                  {boardData.edges.length}{" "}
                  {boardData.edges.length === 1 ? "link" : "links"}
                </span>
                <span className="text-[var(--weft-border-strong)]">|</span>
                <span>Double-click: New card</span>
                <span>·</span>
                <span>Tab: Mind map branch</span>
                <span>·</span>
                <span>Drag canvas: Pan</span>
              </div>
            )}
          </div>
        )}

        {/* Right Slide-In Card Library Drawer */}
        <CardLibraryDrawer
          open={libraryOpen}
          objects={allObjects ?? []}
          objectTypes={objectTypes ?? []}
          placedObjectIds={placedObjectIds}
          onClose={() => setLibraryOpen(false)}
          onPlaceObject={(objectId) => void handlePlaceFromLibrary(objectId)}
          onLocateObject={handleLocateObject}
          onInspectObject={(objectId) => openObject(objectId)}
        />
      </div>

      {/* New Board / Sub-Whiteboard Modal */}
      <NewBoardModal
        open={newBoardModal.open}
        boards={boards ?? []}
        defaultParentBoardId={newBoardModal.parentBoardId}
        onClose={() => setNewBoardModal({ open: false })}
        onCreate={async (args) => {
          const newId = await createBoard(args);
          setActiveBoardId(newId);
        }}
      />
    </div>
  );
}
