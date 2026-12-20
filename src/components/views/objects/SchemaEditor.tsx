"use client";

import { useMutation } from "convex/react";
import {
  AlertTriangle,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { cn, getColorStyle } from "@/lib/utils";
import {
  FIELD_TYPE_OPTIONS,
  slugifyKey,
  type ObjectTypeItem,
  type PropertyFieldType,
} from "./types";

interface SchemaEditorProps {
  typeDef: ObjectTypeItem;
  onClose: () => void;
  onDeleted: () => void;
}

export function SchemaEditor({
  typeDef,
  onClose,
  onDeleted,
}: SchemaEditorProps) {
  const addProperty = useMutation(api.types.addProperty);
  const removeProperty = useMutation(api.types.removeProperty);
  const removeType = useMutation(api.types.remove);

  const [label, setLabel] = useState("");
  const [fieldType, setFieldType] = useState<PropertyFieldType>("text");
  const [optionsText, setOptionsText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const colorStyle = getColorStyle(typeDef.color);

  const handleAddProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = label.trim();
    if (!trimmed) {
      setError("Property label is required.");
      return;
    }

    const key = slugifyKey(trimmed);
    if (typeDef.properties.some((p) => p.key === key)) {
      setError(`A property with key "${key}" already exists on ${typeDef.name}.`);
      return;
    }

    const parsedOptions =
      fieldType === "select" || fieldType === "multi_select"
        ? optionsText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

    if (
      (fieldType === "select" || fieldType === "multi_select") &&
      (!parsedOptions || parsedOptions.length === 0)
    ) {
      setError("Provide at least one comma-separated option for Select fields.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await addProperty({
        typeId: typeDef._id,
        property: {
          key,
          label: trimmed,
          fieldType,
          ...(parsedOptions ? { options: parsedOptions } : {}),
        },
      });
      setLabel("");
      setFieldType("text");
      setOptionsText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add property");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveProperty = async (propertyKey: string) => {
    try {
      await removeProperty({ typeId: typeDef._id, propertyKey });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to remove property"
      );
    }
  };

  const handleDeleteType = async () => {
    setDeleting(true);
    try {
      await removeType({ id: typeDef._id });
      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete type");
      setDeleting(false);
    }
  };

  return (
    <div
      data-testid="schema-editor-panel"
      className="border-b border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/55 px-5 py-4 weft-fade-in"
    >
      <div className="mx-auto max-w-5xl space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-indigo-500" />
              <h3 className="text-sm font-semibold text-[var(--weft-ink)]">
                {typeDef.name} Property Schema
              </h3>
              <span
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[10px] font-medium",
                  colorStyle.badge
                )}
              >
                {typeDef.isBuiltIn ? "Built-in Type" : "Custom Type"}
              </span>
              <span className="rounded-md bg-[var(--weft-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--weft-ink-muted)] border border-[var(--weft-border)]">
                default: {typeDef.defaultKind}
              </span>
            </div>
            <p className="text-xs text-[var(--weft-ink-muted)]">
              Properties defined here appear as editable columns in Table view,
              grouping options in Board view, and fields in the Object
              Inspector.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {!typeDef.isBuiltIn && !confirmDelete && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Type
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
              title="Close schema editor"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Confirm delete banner for custom types */}
        {confirmDelete && !typeDef.isBuiltIn && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300/80 bg-rose-50 px-3.5 py-2.5 text-xs dark:border-rose-500/40 dark:bg-rose-950/40">
            <div className="flex items-center gap-2 text-rose-800 dark:text-rose-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>
                Delete <strong>{typeDef.name}</strong>? Its{" "}
                <strong>{typeDef.count}</strong>{" "}
                {typeDef.count === 1 ? "object" : "objects"} will be safely
                reassigned to <strong>Note</strong> so no data is lost.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] px-2.5 py-1 text-xs font-medium text-[var(--weft-ink-secondary)] hover:text-[var(--weft-ink)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteType}
                className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-rose-500 disabled:opacity-50"
              >
                {deleting ? "Deleting…" : "Confirm Delete"}
              </button>
            </div>
          </div>
        )}

        {/* Current Properties */}
        <div className="rounded-2xl border border-[var(--weft-border)] bg-[var(--weft-surface)] overflow-hidden">
          {typeDef.properties.length === 0 ? (
            <div className="px-4 py-4 text-center text-xs text-[var(--weft-ink-muted)]">
              No custom properties on {typeDef.name} yet. Add one below to
              enrich this Type&apos;s schema.
            </div>
          ) : (
            <div className="divide-y divide-[var(--weft-border)]">
              {typeDef.properties.map((prop) => (
                <div
                  key={prop.key}
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <span className="font-medium text-[var(--weft-ink)]">
                      {prop.label}
                    </span>
                    <span className="rounded bg-[var(--weft-surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--weft-ink-muted)]">
                      {prop.key}
                    </span>
                    <span className="rounded-full border border-indigo-200/80 bg-indigo-50 px-2 py-0.5 text-[10px] font-medium capitalize text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                      {prop.fieldType.replace("_", " ")}
                    </span>
                    {prop.options && prop.options.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        {prop.options.map((opt) => (
                          <span
                            key={opt}
                            className="rounded-md border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/70 px-1.5 py-0.5 text-[10px] text-[var(--weft-ink-secondary)]"
                          >
                            {opt}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveProperty(prop.key)}
                    title={`Remove ${prop.label}`}
                    className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-[var(--weft-ink-muted)] transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add Property Form */}
        <form
          onSubmit={handleAddProperty}
          className="flex flex-wrap items-end gap-2.5 rounded-2xl border border-[var(--weft-border)] bg-[var(--weft-surface)] p-3"
        >
          <label className="min-w-[160px] flex-1 space-y-1">
            <span className="text-[11px] font-medium text-[var(--weft-ink-muted)]">
              New property label
            </span>
            <input
              type="text"
              value={label}
              onChange={(e) => {
                setLabel(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g. Priority, Author, Rating…"
              className="w-full rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/50 px-2.5 py-1.5 text-xs text-[var(--weft-ink)] outline-none transition focus:border-indigo-500 focus:bg-[var(--weft-surface)]"
            />
          </label>

          <label className="w-[140px] space-y-1">
            <span className="text-[11px] font-medium text-[var(--weft-ink-muted)]">
              Field type
            </span>
            <select
              value={fieldType}
              onChange={(e) => {
                setFieldType(e.target.value as PropertyFieldType);
                if (error) setError(null);
              }}
              className="w-full rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/50 px-2.5 py-1.5 text-xs text-[var(--weft-ink)] outline-none focus:border-indigo-500 focus:bg-[var(--weft-surface)]"
            >
              {FIELD_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          {fieldType === "select" && (
            <label className="min-w-[200px] flex-[1.3] space-y-1">
              <span className="text-[11px] font-medium text-[var(--weft-ink-muted)]">
                Options (comma-separated)
              </span>
              <input
                type="text"
                value={optionsText}
                onChange={(e) => {
                  setOptionsText(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Draft, Review, Published"
                className="w-full rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/50 px-2.5 py-1.5 text-xs text-[var(--weft-ink)] outline-none transition focus:border-indigo-500 focus:bg-[var(--weft-surface)]"
              />
            </label>
          )}

          <button
            type="submit"
            disabled={submitting || !label.trim()}
            className="flex h-[30px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-45"
          >
            <Plus className="h-3.5 w-3.5" />
            {submitting ? "Adding…" : "Add Property"}
          </button>
        </form>

        {error && (
          <div className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
