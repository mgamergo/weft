"use client";

import { Trash2 } from "lucide-react";
import { Id } from "../../../../convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import {
  BoardEdge,
  computeEdgeCurve,
  computePointCurve,
  EdgeStyle,
  EnrichedPlacement,
  getEffectivePlacementRect,
  Point,
  RectOverride,
} from "./types";

interface CanvasEdgesProps {
  edges: BoardEdge[];
  placements: EnrichedPlacement[];
  cardOverrides: Record<string, RectOverride>;
  selectedEdgeId: Id<"boardEdges"> | null;
  connectingFromId: Id<"boardPlacements"> | null;
  connectCursor: Point | null;
  activeEdgeStyle: EdgeStyle;
  onSelectEdge: (edgeId: Id<"boardEdges">) => void;
  onDeleteEdge: (edgeId: Id<"boardEdges">) => void;
}

const EDGE_COLORS: Record<string, string> = {
  indigo: "#6366f1",
  emerald: "#10b981",
  amber: "#f59e0b",
  rose: "#f43f5e",
  violet: "#8b5cf6",
  sky: "#0ea5e9",
  teal: "#14b8a6",
  slate: "#64748b",
};

export function CanvasEdges({
  edges,
  placements,
  cardOverrides,
  selectedEdgeId,
  connectingFromId,
  connectCursor,
  activeEdgeStyle,
  onSelectEdge,
  onDeleteEdge,
}: CanvasEdgesProps) {
  const placementMap = new Map(placements.map((p) => [p._id, p]));

  const renderedEdges = edges
    .map((edge) => {
      const source = placementMap.get(edge.sourcePlacementId);
      const target = placementMap.get(edge.targetPlacementId);
      if (!source || !target) return null;

      const sRect = getEffectivePlacementRect(source, cardOverrides[source._id]);
      const tRect = getEffectivePlacementRect(target, cardOverrides[target._id]);
      const curve = computeEdgeCurve(sRect, tRect, edge.style);

      return { edge, curve };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  let previewCurve: ReturnType<typeof computePointCurve> | null = null;
  if (connectingFromId && connectCursor) {
    const source = placementMap.get(connectingFromId);
    if (source) {
      const sRect = getEffectivePlacementRect(source, cardOverrides[source._id]);
      previewCurve = computePointCurve(sRect, connectCursor, activeEdgeStyle);
    }
  }

  return (
    <>
      <svg
        width="1"
        height="1"
        className="pointer-events-none absolute left-0 top-0 z-[5] overflow-visible"
      >
        <defs>
          <marker
            id="weft-arrow-default"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="currentColor" />
          </marker>
          <marker
            id="weft-arrow-selected"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#4f46e5" />
          </marker>
          <marker
            id="weft-arrow-mindmap"
            viewBox="0 0 10 10"
            refX="6"
            refY="5"
            markerWidth="4.5"
            markerHeight="4.5"
            orient="auto"
          >
            <circle cx="5" cy="5" r="3.2" fill="currentColor" />
          </marker>
        </defs>

        {renderedEdges.map(({ edge, curve }) => {
          const isSelected = selectedEdgeId === edge._id;
          const isMindmap = edge.style === "mindmap";
          const isDashed = edge.style === "dashed";
          const customStroke = edge.color ? EDGE_COLORS[edge.color] : undefined;
          const strokeColor = isSelected
            ? "#4f46e5"
            : customStroke ??
              (isMindmap ? "#818cf8" : "var(--weft-ink-muted)");

          return (
            <g
              key={edge._id}
              style={{ color: strokeColor }}
              className="pointer-events-auto cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                onSelectEdge(edge._id);
              }}
            >
              {/* Wide invisible hit target for easy clicking */}
              <path
                d={curve.path}
                fill="none"
                stroke="transparent"
                strokeWidth={16}
              />
              {/* Visible curved path */}
              <path
                d={curve.path}
                fill="none"
                stroke={strokeColor}
                strokeWidth={isSelected ? 2.6 : isMindmap ? 2.1 : 1.75}
                strokeOpacity={isSelected ? 1 : isMindmap ? 0.85 : 0.65}
                strokeDasharray={isDashed ? "6 5" : undefined}
                strokeLinecap="round"
                markerEnd={
                  isSelected
                    ? "url(#weft-arrow-selected)"
                    : isMindmap
                      ? "url(#weft-arrow-mindmap)"
                      : "url(#weft-arrow-default)"
                }
                className="transition-[stroke-width,stroke-opacity] duration-150"
              />
            </g>
          );
        })}

        {/* Live preview wire while connecting */}
        {previewCurve && (
          <g style={{ color: "#4f46e5" }}>
            <path
              d={previewCurve.path}
              fill="none"
              stroke="#4f46e5"
              strokeWidth={2}
              strokeDasharray="6 4"
              strokeLinecap="round"
              markerEnd="url(#weft-arrow-selected)"
            />
          </g>
        )}
      </svg>

      {/* Midpoint label pills & delete button for selected edge */}
      {renderedEdges.map(({ edge, curve }) => {
        const isSelected = selectedEdgeId === edge._id;
        if (!edge.label && !isSelected) return null;

        return (
          <div
            key={`label-${edge._id}`}
            style={{
              left: curve.midX,
              top: curve.midY,
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectEdge(edge._id);
            }}
            className="absolute z-[18] -translate-x-1/2 -translate-y-1/2 flex items-center gap-1"
          >
            {edge.label && (
              <span
                className={cn(
                  "cursor-pointer whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium shadow-xs backdrop-blur-sm transition select-none",
                  isSelected
                    ? "border-indigo-500 bg-indigo-600 text-white"
                    : "border-[var(--weft-border-strong)] bg-[var(--weft-surface)]/95 text-[var(--weft-ink-secondary)] hover:border-indigo-400 hover:text-[var(--weft-ink)]"
                )}
              >
                {edge.label}
              </span>
            )}
            {isSelected && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteEdge(edge._id);
                }}
                title="Delete connection (Delete)"
                className="flex items-center gap-1 rounded-full border border-rose-400/50 bg-rose-600 px-2 py-0.5 text-[11px] font-medium text-white shadow-md transition hover:bg-rose-500"
              >
                <Trash2 className="h-3 w-3" />
                <span>Remove</span>
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}
