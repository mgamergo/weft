import { FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import { Doc, Id } from "../../../../convex/_generated/dataModel";
import { SemanticColor } from "@/lib/utils";

export type BoardListItem = FunctionReturnType<typeof api.whiteboards.list>[number];
export type BoardData = NonNullable<FunctionReturnType<typeof api.whiteboards.getBoard>>;
export type EnrichedPlacement = BoardData["placements"][number];
export type BoardSection = Doc<"boardSections">;
export type BoardEdge = Doc<"boardEdges">;
export type BoardText = Doc<"boardTexts">;
export type LibraryObject = FunctionReturnType<typeof api.objects.listAll>[number];
export type ObjectTypeItem = FunctionReturnType<typeof api.types.list>[number];

export type CanvasTool = "select" | "connect";
export type EdgeStyle = "solid" | "dashed" | "mindmap";

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface RectOverride {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

export interface Point {
  x: number;
  y: number;
}

export type CardColor =
  | "default"
  | "indigo"
  | "emerald"
  | "amber"
  | "rose"
  | "violet"
  | "sky";

export const CARD_COLORS: CardColor[] = [
  "default",
  "indigo",
  "emerald",
  "amber",
  "rose",
  "violet",
  "sky",
];

export const SECTION_COLORS: SemanticColor[] = [
  "indigo",
  "emerald",
  "amber",
  "rose",
  "violet",
  "sky",
  "teal",
  "slate",
];

export const MIN_ZOOM = 0.35;
export const MAX_ZOOM = 1.8;

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(zoom * 1000) / 1000));
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const COLLAPSED_CARD_HEIGHT = 64;

export function getEffectivePlacementRect(
  placement: Pick<EnrichedPlacement, "_id" | "x" | "y" | "width" | "height" | "collapsed">,
  override?: RectOverride
): Rect {
  const x = override?.x ?? placement.x;
  const y = override?.y ?? placement.y;
  const width = override?.width ?? placement.width;
  const height = placement.collapsed
    ? COLLAPSED_CARD_HEIGHT
    : (override?.height ?? placement.height);
  return { x, y, width, height };
}

export interface EdgeCurve {
  path: string;
  midX: number;
  midY: number;
  start: Point;
  end: Point;
}

/**
 * Computes a smooth cubic Bézier path between two rectangular nodes (or a node and a cursor point).
 * Mind-map edges always prefer horizontal right->left or left->right branching like Heptabase.
 */
export function computeEdgeCurve(
  source: Rect,
  target: Rect,
  style: EdgeStyle
): EdgeCurve {
  const sCx = source.x + source.width / 2;
  const sCy = source.y + source.height / 2;
  const tCx = target.x + target.width / 2;
  const tCy = target.y + target.height / 2;

  const dx = tCx - sCx;
  const dy = tCy - sCy;

  let sx: number;
  let sy: number;
  let tx: number;
  let ty: number;
  let c1x: number;
  let c1y: number;
  let c2x: number;
  let c2y: number;

  // Mind-map edges prefer horizontal branching when separated horizontally,
  // but route cleanly vertically when cards are stacked directly above/below.
  const useHorizontal =
    style === "mindmap"
      ? Math.abs(dx) >= source.width * 0.35 || Math.abs(dy) < 48
      : Math.abs(dx) * 0.85 >= Math.abs(dy);

  if (useHorizontal) {
    const goingRight = dx >= 0;
    sx = goingRight ? source.x + source.width : source.x;
    sy = sCy;
    tx = goingRight ? target.x : target.x + target.width;
    ty = tCy;

    const span = Math.max(48, Math.min(180, Math.abs(tx - sx) * 0.48));
    c1x = goingRight ? sx + span : sx - span;
    c1y = sy;
    c2x = goingRight ? tx - span : tx + span;
    c2y = ty;
  } else {
    const goingDown = dy >= 0;
    sx = sCx;
    sy = goingDown ? source.y + source.height : source.y;
    tx = tCx;
    ty = goingDown ? target.y : target.y + target.height;

    const span = Math.max(44, Math.min(160, Math.abs(ty - sy) * 0.48));
    c1x = sx;
    c1y = goingDown ? sy + span : sy - span;
    c2x = tx;
    c2y = goingDown ? ty - span : ty + span;
  }

  // Exact midpoint of cubic Bézier at t = 0.5
  const midX = 0.125 * sx + 0.375 * c1x + 0.375 * c2x + 0.125 * tx;
  const midY = 0.125 * sy + 0.375 * c1y + 0.375 * c2y + 0.125 * ty;

  const path = `M ${sx} ${sy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${tx} ${ty}`;
  return {
    path,
    midX,
    midY,
    start: { x: sx, y: sy },
    end: { x: tx, y: ty },
  };
}

export function computePointCurve(source: Rect, targetPoint: Point, style: EdgeStyle): EdgeCurve {
  return computeEdgeCurve(
    source,
    { x: targetPoint.x, y: targetPoint.y, width: 1, height: 1 },
    style
  );
}

/**
 * Checks whether a card's center falls inside a section rectangle (mirrors convex/whiteboards.ts).
 */
export function isPlacementInsideSection(
  placement: Pick<EnrichedPlacement, "x" | "y" | "width" | "height">,
  section: Pick<BoardSection, "x" | "y" | "width" | "height">
): boolean {
  const cx = placement.x + placement.width / 2;
  const cy = placement.y + placement.height / 2;
  return (
    cx >= section.x &&
    cx <= section.x + section.width &&
    cy >= section.y &&
    cy <= section.y + section.height
  );
}

export function getAncestorChain(
  boardId: Id<"whiteboards">,
  boards: BoardListItem[]
): BoardListItem[] {
  const map = new Map(boards.map((b) => [b._id, b]));
  const chain: BoardListItem[] = [];
  const visited = new Set<string>();
  let current = map.get(boardId);
  while (current && !visited.has(current._id)) {
    visited.add(current._id);
    chain.unshift(current);
    current = current.parentBoardId ? map.get(current.parentBoardId) : undefined;
  }
  return chain;
}
