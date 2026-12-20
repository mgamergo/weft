"use client";

import { Check, ExternalLink, Star } from "lucide-react";
import { useState } from "react";
import { cn, extractDomain } from "@/lib/utils";
import { getSelectChipStyle, type PropertyDef } from "./types";

interface PropertyCellProps {
  prop: PropertyDef;
  value: unknown;
  onChange: (nextVal: unknown) => void;
  compact?: boolean;
}

/**
 * Inline-editable Anytype property cell for Table View.
 */
export function PropertyCell({
  prop,
  value,
  onChange,
  compact = false,
}: PropertyCellProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const startEditing = () => {
    setDraft(value === undefined || value === null ? "" : String(value));
    setEditing(true);
  };

  if (prop.fieldType === "rating") {
    const rating = Number(value ?? 0);
    return (
      <div
        className="flex items-center gap-0.5"
        onClick={(e) => e.stopPropagation()}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            title={`Set ${prop.label} to ${n}`}
            onClick={() => onChange(rating === n ? 0 : n)}
            className={cn(
              "rounded p-0.5 transition hover:scale-110",
              rating >= n
                ? "text-amber-500"
                : "text-zinc-300 hover:text-amber-400/70 dark:text-zinc-700"
            )}
          >
            <Star
              className={compact ? "h-3 w-3" : "h-3.5 w-3.5"}
              fill={rating >= n ? "currentColor" : "none"}
            />
          </button>
        ))}
      </div>
    );
  }

  if (prop.fieldType === "checkbox") {
    const checked = Boolean(value);
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onChange(!checked);
        }}
        className={cn(
          "flex h-4 w-4 items-center justify-center rounded border transition",
          checked
            ? "border-indigo-600 bg-indigo-600 text-white"
            : "border-[var(--weft-border-strong)] bg-[var(--weft-surface)] hover:border-indigo-400"
        )}
        aria-label={`Toggle ${prop.label}`}
      >
        {checked && <Check className="h-3 w-3" strokeWidth={2.5} />}
      </button>
    );
  }

  if (prop.fieldType === "select") {
    const strVal = typeof value === "string" ? value : "";
    const chipStyle = getSelectChipStyle(strVal, prop.options);
    return (
      <div onClick={(e) => e.stopPropagation()} className="inline-flex">
        <select
          value={strVal}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "max-w-[155px] cursor-pointer truncate rounded-full border px-2 py-0.5 text-[11px] font-medium outline-none transition hover:brightness-95 focus:ring-2 focus:ring-indigo-500/30",
            strVal
              ? chipStyle
              : "border-dashed border-[var(--weft-border)] bg-transparent text-[var(--weft-ink-muted)] hover:border-[var(--weft-border-strong)]"
          )}
        >
          <option value="">—</option>
          {(prop.options ?? []).map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>
    );
  }

  if (prop.fieldType === "multi_select") {
    const arr = Array.isArray(value)
      ? value.map(String)
      : typeof value === "string" && value
        ? [value]
        : [];
    return (
      <div
        className="flex flex-wrap items-center gap-1"
        onClick={(e) => e.stopPropagation()}
      >
        {arr.length > 0 ? (
          arr.map((opt) => (
            <span
              key={opt}
              className={cn(
                "rounded-full border px-2 py-0.5 text-[11px] font-medium",
                getSelectChipStyle(opt, prop.options)
              )}
            >
              {opt}
            </span>
          ))
        ) : (
          <span className="text-xs text-[var(--weft-ink-muted)]">—</span>
        )}
      </div>
    );
  }

  if (prop.fieldType === "date") {
    const strVal = typeof value === "string" ? value : "";
    return (
      <input
        type="date"
        value={strVal}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => onChange(e.target.value)}
        className="w-[122px] rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-xs text-[var(--weft-ink-secondary)] outline-none transition hover:border-[var(--weft-border)] hover:bg-[var(--weft-surface-muted)]/60 focus:border-indigo-500 focus:bg-[var(--weft-surface)]"
      />
    );
  }

  if (prop.fieldType === "url") {
    const strVal = typeof value === "string" ? value : "";
    if (!editing && strVal) {
      return (
        <div
          className="group/url flex items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <a
            href={strVal.startsWith("http") ? strVal : `https://${strVal}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex max-w-[140px] items-center gap-1 truncate rounded-md bg-sky-500/10 px-1.5 py-0.5 text-[11px] font-medium text-sky-700 hover:underline dark:text-sky-300"
          >
            <ExternalLink className="h-2.5 w-2.5 shrink-0" />
            <span className="truncate">{extractDomain(strVal)}</span>
          </a>
          <button
            type="button"
            onClick={startEditing}
            className="rounded px-1 text-[10px] text-[var(--weft-ink-muted)] opacity-0 transition hover:bg-[var(--weft-surface-hover)] group-hover/url:opacity-100"
          >
            edit
          </button>
        </div>
      );
    }
  }

  const commit = () => {
    setEditing(false);
    if (prop.fieldType === "number") {
      const next = draft.trim() === "" ? "" : Number(draft);
      if (next !== value) onChange(next);
    } else {
      const next = draft.trim();
      if (next !== (value ?? "")) onChange(next);
    }
  };

  if (editing) {
    return (
      <input
        type={prop.fieldType === "number" ? "number" : "text"}
        autoFocus
        value={draft}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") {
            setDraft(value === undefined || value === null ? "" : String(value));
            setEditing(false);
          }
        }}
        placeholder={`Enter ${prop.label.toLowerCase()}…`}
        className="w-full min-w-[90px] max-w-[160px] rounded-md border border-indigo-500 bg-[var(--weft-surface)] px-2 py-0.5 text-xs text-[var(--weft-ink)] outline-none ring-2 ring-indigo-500/20"
      />
    );
  }

  const displayStr =
    value === undefined || value === null || value === "" ? "" : String(value);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        startEditing();
      }}
      className={cn(
        "max-w-[160px] truncate rounded-md px-1.5 py-0.5 text-left text-xs transition hover:bg-[var(--weft-surface-hover)]",
        displayStr
          ? "text-[var(--weft-ink-secondary)]"
          : "text-[var(--weft-ink-muted)]/60"
      )}
      title={displayStr || `Click to edit ${prop.label}`}
    >
      {displayStr || "—"}
    </button>
  );
}

/**
 * Compact pill representation of a custom property for Gallery, Board, and List views.
 */
export function PropertyBadge({
  prop,
  value,
}: {
  prop: PropertyDef;
  value: unknown;
}) {
  if (value === undefined || value === null || value === "") return null;

  if (prop.fieldType === "rating") {
    const rating = Number(value);
    if (!rating) return null;
    return (
      <span
        title={`${prop.label}: ${rating}/5`}
        className="inline-flex items-center gap-0.5 rounded-full border border-amber-200/80 bg-amber-50/90 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            className={cn(
              "h-2.5 w-2.5",
              n <= rating ? "text-amber-500" : "text-amber-300/40 dark:text-amber-700/40"
            )}
            fill={n <= rating ? "currentColor" : "none"}
          />
        ))}
      </span>
    );
  }

  if (prop.fieldType === "checkbox") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
          value
            ? "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
            : "border-[var(--weft-border)] bg-[var(--weft-surface-muted)] text-[var(--weft-ink-muted)]"
        )}
      >
        <Check className="h-2.5 w-2.5" />
        {prop.label}
      </span>
    );
  }

  if (prop.fieldType === "select") {
    const str = String(value);
    return (
      <span
        title={`${prop.label}: ${str}`}
        className={cn(
          "inline-flex max-w-[130px] items-center truncate rounded-full border px-2 py-0.5 text-[10px] font-medium",
          getSelectChipStyle(str, prop.options)
        )}
      >
        {str}
      </span>
    );
  }

  if (prop.fieldType === "url") {
    const str = String(value);
    return (
      <span
        title={str}
        className="inline-flex max-w-[130px] items-center gap-1 truncate rounded-full border border-sky-200/80 bg-sky-50 px-2 py-0.5 text-[10px] font-medium text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300"
      >
        <ExternalLink className="h-2.5 w-2.5 shrink-0" />
        <span className="truncate">{extractDomain(str)}</span>
      </span>
    );
  }

  return (
    <span
      title={`${prop.label}: ${String(value)}`}
      className="inline-flex max-w-[140px] items-center gap-1 truncate rounded-full border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/80 px-2 py-0.5 text-[10px] text-[var(--weft-ink-secondary)]"
    >
      <span className="text-[var(--weft-ink-muted)]">{prop.label}:</span>
      <span className="truncate font-medium text-[var(--weft-ink)]">
        {String(value)}
      </span>
    </span>
  );
}
