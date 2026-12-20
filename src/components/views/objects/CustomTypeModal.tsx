"use client";

import { useMutation } from "convex/react";
import { Plus, Sparkles, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import {
  COLOR_OPTIONS,
  cn,
  getColorStyle,
  type SemanticColor,
} from "@/lib/utils";
import { AVAILABLE_ICONS, ObjectIcon } from "@/lib/icons";
import {
  FIELD_TYPE_OPTIONS,
  KIND_OPTIONS,
  slugifyKey,
  slugifyType,
  type ObjectKind,
  type PropertyFieldType,
} from "./types";

interface DraftProperty {
  id: string;
  label: string;
  fieldType: PropertyFieldType;
  optionsText: string;
}

interface CustomTypeModalProps {
  onClose: () => void;
  onCreated: (slug: string) => void;
}

const PRESET_TEMPLATES: Array<{
  name: string;
  icon: string;
  color: SemanticColor;
  description: string;
  defaultKind: ObjectKind;
  properties: Array<{
    label: string;
    fieldType: PropertyFieldType;
    optionsText?: string;
  }>;
}> = [
  {
    name: "Person",
    icon: "User",
    color: "teal",
    description: "Contacts, collaborators, mentors, and relationship notes.",
    defaultKind: "card",
    properties: [
      { label: "Role", fieldType: "text" },
      {
        label: "Circle",
        fieldType: "select",
        optionsText: "Team, Advisor, Friend, Community",
      },
      { label: "Last Met", fieldType: "date" },
    ],
  },
  {
    name: "Meeting",
    icon: "Calendar",
    color: "sky",
    description: "Structured meeting notes with agenda, date, and follow-ups.",
    defaultKind: "note",
    properties: [
      { label: "Meeting Date", fieldType: "date" },
      {
        label: "Cadence",
        fieldType: "select",
        optionsText: "1:1, Weekly Sync, Review, Kickoff",
      },
      { label: "Follow-up Sent", fieldType: "checkbox" },
    ],
  },
  {
    name: "Recipe",
    icon: "Flame",
    color: "amber",
    description: "Favorite dishes with prep time, cuisine, and star ratings.",
    defaultKind: "card",
    properties: [
      {
        label: "Meal",
        fieldType: "select",
        optionsText: "Breakfast, Lunch, Dinner, Dessert",
      },
      { label: "Prep Minutes", fieldType: "number" },
      { label: "Rating", fieldType: "rating" },
    ],
  },
  {
    name: "Idea",
    icon: "Lightbulb",
    color: "violet",
    description: "Sparks, hypotheses, and product concepts to incubate.",
    defaultKind: "note",
    properties: [
      {
        label: "Stage",
        fieldType: "select",
        optionsText: "Spark, Exploring, Validated, Parked",
      },
      { label: "Conviction", fieldType: "rating" },
    ],
  },
];

export function CustomTypeModal({
  onClose,
  onCreated,
}: CustomTypeModalProps) {
  const createType = useMutation(api.types.create);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState("Sparkles");
  const [color, setColor] = useState<SemanticColor>("indigo");
  const [defaultKind, setDefaultKind] = useState<ObjectKind>("card");
  const [properties, setProperties] = useState<DraftProperty[]>([
    { id: "init-1", label: "", fieldType: "text", optionsText: "" },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => nameInputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [onClose]);

  const colorStyle = getColorStyle(color);

  const applyPreset = (preset: (typeof PRESET_TEMPLATES)[number]) => {
    setName(preset.name);
    setIcon(preset.icon);
    setColor(preset.color);
    setDescription(preset.description);
    setDefaultKind(preset.defaultKind);
    setProperties(
      preset.properties.map((p, idx) => ({
        id: `preset-${idx}-${Date.now()}`,
        label: p.label,
        fieldType: p.fieldType,
        optionsText: p.optionsText ?? "",
      }))
    );
    setError(null);
  };

  const addDraftProp = () => {
    setProperties((prev) => [
      ...prev,
      {
        id: `prop-${Date.now()}-${prev.length}`,
        label: "",
        fieldType: "text",
        optionsText: "",
      },
    ]);
  };

  const updateDraftProp = (id: string, patch: Partial<DraftProperty>) => {
    setProperties((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch } : p))
    );
  };

  const removeDraftProp = (id: string) => {
    setProperties((prev) => prev.filter((p) => p.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Please give your custom type a name.");
      return;
    }

    const validProps: Array<{
      key: string;
      label: string;
      fieldType: PropertyFieldType;
      options?: string[];
    }> = [];
    const seenKeys = new Set<string>();

    for (const p of properties) {
      const propLabel = p.label.trim();
      if (!propLabel) continue;
      const key = slugifyKey(propLabel);
      if (seenKeys.has(key)) {
        setError(`Duplicate property name "${propLabel}".`);
        return;
      }
      seenKeys.add(key);

      if (p.fieldType === "select") {
        const opts = p.optionsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        if (opts.length === 0) {
          setError(
            `Select property "${propLabel}" needs at least one comma-separated option.`
          );
          return;
        }
        validProps.push({
          key,
          label: propLabel,
          fieldType: p.fieldType,
          options: opts,
        });
      } else {
        validProps.push({
          key,
          label: propLabel,
          fieldType: p.fieldType,
        });
      }
    }

    const slug = slugifyType(trimmedName);
    setSubmitting(true);
    setError(null);
    try {
      await createType({
        name: trimmedName,
        pluralName: trimmedName.endsWith("s")
          ? trimmedName
          : `${trimmedName}s`,
        slug,
        icon,
        color,
        description: description.trim(),
        defaultKind,
        properties: validProps,
      });
      onCreated(slug);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create custom type"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      data-testid="custom-type-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-[620px] flex-col overflow-hidden rounded-2xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] shadow-2xl weft-fade-in"
      >
        {/* Header + Live Preview */}
        <div className="flex items-center justify-between border-b border-[var(--weft-border)] px-5 py-4">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-xl border shadow-xs",
                colorStyle.badge
              )}
            >
              <ObjectIcon name={icon} className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-[var(--weft-ink)]">
                {name.trim() ? `New Type: ${name.trim()}` : "Create Custom Object Type"}
              </h2>
              <p className="text-xs text-[var(--weft-ink-muted)]">
                Define a reusable Anytype-style schema with typed properties.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--weft-ink-muted)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Quick Starter Templates */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--weft-ink-muted)]">
              <Sparkles className="h-3 w-3 text-indigo-500" />
              Quick templates
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_TEMPLATES.map((tpl) => {
                const st = getColorStyle(tpl.color);
                return (
                  <button
                    key={tpl.name}
                    type="button"
                    onClick={() => applyPreset(tpl)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/60 px-2.5 py-1 text-xs font-medium text-[var(--weft-ink-secondary)] transition hover:border-indigo-400 hover:bg-[var(--weft-surface)] hover:text-[var(--weft-ink)]"
                  >
                    <span className={cn("h-2 w-2 rounded-full", st.dot)} />
                    <ObjectIcon name={tpl.icon} className="h-3 w-3" />
                    {tpl.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Name & Default Kind */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-xs font-medium text-[var(--weft-ink-secondary)]">
                Type Name <span className="text-rose-500">*</span>
              </span>
              <input
                ref={nameInputRef}
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Person, Meeting, Recipe, Idea…"
                className="w-full rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/50 px-3 py-2 text-sm text-[var(--weft-ink)] outline-none transition focus:border-indigo-500 focus:bg-[var(--weft-surface)]"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-medium text-[var(--weft-ink-secondary)]">
                Default Kind
              </span>
              <select
                value={defaultKind}
                onChange={(e) => setDefaultKind(e.target.value as ObjectKind)}
                className="w-full rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/50 px-3 py-2 text-sm text-[var(--weft-ink)] outline-none transition focus:border-indigo-500 focus:bg-[var(--weft-surface)]"
              >
                {KIND_OPTIONS.map((k) => (
                  <option key={k.value} value={k.value}>
                    {k.label} — {k.desc}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Description */}
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[var(--weft-ink-secondary)]">
              Description
            </span>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What kind of objects belong to this Type?"
              className="w-full rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/50 px-3 py-2 text-xs text-[var(--weft-ink)] outline-none transition focus:border-indigo-500 focus:bg-[var(--weft-surface)]"
            />
          </label>

          {/* Color Picker */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--weft-ink-secondary)]">
              Accent Color
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_OPTIONS.map((c) => {
                const st = getColorStyle(c);
                const selected = color === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    title={c}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs capitalize transition",
                      selected
                        ? cn(st.badge, "ring-2", st.ring)
                        : "border-[var(--weft-border)] bg-[var(--weft-surface)] text-[var(--weft-ink-secondary)] hover:border-[var(--weft-border-strong)]"
                    )}
                  >
                    <span className={cn("h-2.5 w-2.5 rounded-full", st.dot)} />
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Icon Picker */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--weft-ink-secondary)]">
              Icon
            </span>
            <div className="grid grid-cols-11 gap-1.5 rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/40 p-2">
              {AVAILABLE_ICONS.map((iconName) => {
                const selected = icon === iconName;
                return (
                  <button
                    key={iconName}
                    type="button"
                    onClick={() => setIcon(iconName)}
                    title={iconName}
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-lg transition",
                      selected
                        ? cn("border shadow-xs", colorStyle.badge)
                        : "text-[var(--weft-ink-secondary)] hover:bg-[var(--weft-surface)] hover:text-[var(--weft-ink)]"
                    )}
                  >
                    <ObjectIcon name={iconName} className="h-4 w-4" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Initial Custom Properties */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-medium text-[var(--weft-ink-secondary)]">
                  Initial Custom Properties
                </span>
                <p className="text-[11px] text-[var(--weft-ink-muted)]">
                  Add structured fields (select fields also unlock Board view
                  grouping).
                </p>
              </div>
              <button
                type="button"
                onClick={addDraftProp}
                className="flex items-center gap-1 rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] px-2.5 py-1 text-xs font-medium text-[var(--weft-ink-secondary)] transition hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Field
              </button>
            </div>

            <div className="space-y-2">
              {properties.map((prop) => (
                <div
                  key={prop.id}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/40 p-2.5"
                >
                  <input
                    type="text"
                    value={prop.label}
                    onChange={(e) =>
                      updateDraftProp(prop.id, { label: e.target.value })
                    }
                    placeholder="Property label (e.g. Stage)"
                    className="min-w-[140px] flex-1 rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] px-2.5 py-1.5 text-xs text-[var(--weft-ink)] outline-none focus:border-indigo-500"
                  />
                  <select
                    value={prop.fieldType}
                    onChange={(e) =>
                      updateDraftProp(prop.id, {
                        fieldType: e.target.value as PropertyFieldType,
                      })
                    }
                    className="w-[125px] rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] px-2 py-1.5 text-xs text-[var(--weft-ink)] outline-none focus:border-indigo-500"
                  >
                    {FIELD_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {prop.fieldType === "select" && (
                    <input
                      type="text"
                      value={prop.optionsText}
                      onChange={(e) =>
                        updateDraftProp(prop.id, {
                          optionsText: e.target.value,
                        })
                      }
                      placeholder="Option A, Option B, Option C"
                      className="min-w-[170px] flex-[1.2] rounded-lg border border-[var(--weft-border)] bg-[var(--weft-surface)] px-2.5 py-1.5 text-xs text-[var(--weft-ink)] outline-none focus:border-indigo-500"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => removeDraftProp(prop.id)}
                    className="rounded-lg p-1.5 text-[var(--weft-ink-muted)] transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                    title="Remove property"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[var(--weft-border)] bg-[var(--weft-surface-muted)]/35 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--weft-border)] bg-[var(--weft-surface)] px-3.5 py-2 text-xs font-medium text-[var(--weft-ink-secondary)] transition hover:bg-[var(--weft-surface-hover)] hover:text-[var(--weft-ink)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !name.trim()}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:opacity-45"
          >
            <Plus className="h-3.5 w-3.5" />
            {submitting ? "Creating Type…" : "Create Type"}
          </button>
        </div>
      </form>
    </div>
  );
}
