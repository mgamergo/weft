"use client";

import {
  CheckCircle2,
  Circle,
  ExternalLink,
  LayoutGrid,
  Pin,
  Star,
  Target,
} from "lucide-react";
import type { Id } from "../../../../convex/_generated/dataModel";
import { cn, extractDomain, getColorStyle } from "@/lib/utils";
import { ObjectIcon } from "@/lib/icons";
import { PropertyBadge } from "./PropertyCell";
import {
  getStatusMeta,
  type EnrichedObject,
  type ObjectTypeItem,
} from "./types";

interface GalleryViewProps {
  objects: EnrichedObject[];
  typeMap: Map<string, ObjectTypeItem>;
  onOpenObject: (id: Id<"objects">) => void;
  onToggleComplete: (id: Id<"objects">) => void;
}

export function GalleryView({
  objects,
  typeMap,
  onOpenObject,
  onToggleComplete,
}: GalleryViewProps) {
  return (
    <div
      data-testid="objects-panel-gallery"
      className="h-full overflow-y-auto px-5 py-4"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {objects.map((obj) => {
          const typeDef = typeMap.get(obj.typeSlug);
          const typeStyle = getColorStyle(typeDef?.color ?? obj.color);
          const statusMeta = getStatusMeta(obj.status);
          const goalStyle = getColorStyle(obj.goalColor);
          const isDone = obj.status === "done";
          const populatedProps = (typeDef?.properties ?? []).filter(
            (p) =>
              obj.properties?.[p.key] !== undefined &&
              obj.properties?.[p.key] !== ""
          );

          return (
            <article
              key={obj._id}
              data-testid="objects-row"
              onClick={() => onOpenObject(obj._id)}
              className="group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[var(--weft-border)] bg-[var(--weft-surface)] shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--weft-border-strong)] hover:shadow-lg"
            >
              {/* Colored Accent Bar */}
              <div className={cn("h-1.5 w-full", typeStyle.bar)} />

              {/* Tinted Header Band */}
              <div
                className={cn(
                  "flex items-center justify-between gap-2 border-b border-[var(--weft-border)] px-3.5 py-2.5",
                  typeStyle.cardBg
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border shadow-2xs",
                      typeStyle.badge
                    )}
                  >
                    <ObjectIcon name={typeDef?.icon} className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-[11px] font-semibold text-[var(--weft-ink-secondary)]">
                      {typeDef?.name ?? obj.typeSlug}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {obj.pinned && (
                    <Pin className="h-3 w-3 text-indigo-500" />
                  )}
                  {obj.starred && (
                    <Star
                      className="h-3 w-3 text-amber-500"
                      fill="currentColor"
                    />
                  )}
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                      statusMeta.pillClass
                    )}
                  >
                    <span
                      className={cn("h-1.5 w-1.5 rounded-full", statusMeta.dotClass)}
                    />
                    {statusMeta.label}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleComplete(obj._id);
                    }}
                    title={isDone ? "Mark open" : "Mark done"}
                    className={cn(
                      "rounded-full p-0.5 transition",
                      isDone
                        ? "text-emerald-500"
                        : "text-[var(--weft-ink-muted)]/60 hover:text-indigo-500"
                    )}
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <Circle className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Card Body */}
              <div className="flex flex-1 flex-col p-3.5">
                <h3
                  className={cn(
                    "text-[14px] font-semibold leading-snug text-[var(--weft-ink)] transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-300",
                    isDone && "line-through opacity-60"
                  )}
                >
                  {obj.title}
                </h3>

                {obj.url && (
                  <a
                    href={
                      obj.url.startsWith("http")
                        ? obj.url
                        : `https://${obj.url}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="mt-1 inline-flex w-fit max-w-full items-center gap-1 rounded-md bg-sky-500/10 px-1.5 py-0.5 text-[11px] font-medium text-sky-700 hover:underline dark:text-sky-300"
                  >
                    <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                    <span className="truncate">{extractDomain(obj.url)}</span>
                  </a>
                )}

                {obj.body.trim().length > 0 ? (
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--weft-ink-secondary)]">
                    {obj.body}
                  </p>
                ) : (
                  <p className="mt-2 text-xs italic text-[var(--weft-ink-muted)]/60">
                    No notes yet…
                  </p>
                )}

                {/* Custom Properties */}
                {populatedProps.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {populatedProps.map((prop) => (
                      <PropertyBadge
                        key={prop.key}
                        prop={prop}
                        value={obj.properties?.[prop.key]}
                      />
                    ))}
                  </div>
                )}

                {/* Spacer */}
                <div className="flex-1" />

                {/* Footer: Goal, Tags, Whiteboard Presence */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--weft-border)] pt-2.5">
                  <div className="flex flex-wrap items-center gap-1 min-w-0">
                    {obj.goalTitle && (
                      <span
                        className={cn(
                          "inline-flex max-w-[130px] items-center gap-1 truncate rounded-full border px-2 py-0.5 text-[10px] font-medium",
                          goalStyle.badge
                        )}
                      >
                        <Target className="h-2.5 w-2.5 shrink-0" />
                        <span className="truncate">{obj.goalTitle}</span>
                      </span>
                    )}
                    {obj.tags.slice(0, 2).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-[var(--weft-surface-muted)] px-1.5 py-0.5 text-[10px] text-[var(--weft-ink-muted)]"
                      >
                        #{tag}
                      </span>
                    ))}
                    {obj.tags.length > 2 && (
                      <span className="text-[10px] text-[var(--weft-ink-muted)]">
                        +{obj.tags.length - 2}
                      </span>
                    )}
                  </div>

                  {obj.boardCount > 0 && (
                    <span
                      title={`Placed on ${obj.boardCount} ${
                        obj.boardCount === 1 ? "whiteboard" : "whiteboards"
                      }`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-indigo-200/80 bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-medium text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
                    >
                      <LayoutGrid className="h-2.5 w-2.5" />
                      {obj.boardCount}{" "}
                      {obj.boardCount === 1 ? "board" : "boards"}
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
