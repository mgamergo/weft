import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const propertyDefinitionValidator = v.object({
  key: v.string(),
  label: v.string(),
  fieldType: v.union(
    v.literal("text"),
    v.literal("number"),
    v.literal("select"),
    v.literal("multi_select"),
    v.literal("date"),
    v.literal("url"),
    v.literal("checkbox"),
    v.literal("rating")
  ),
  options: v.optional(v.array(v.string())),
});

export const kindValidator = v.union(
  v.literal("todo"),
  v.literal("note"),
  v.literal("reminder"),
  v.literal("bookmark"),
  v.literal("goal"),
  v.literal("card")
);

export const statusValidator = v.union(
  v.literal("open"),
  v.literal("in_progress"),
  v.literal("done"),
  v.literal("archived")
);

export const horizonValidator = v.union(
  v.literal("day"),
  v.literal("week"),
  v.literal("month"),
  v.literal("year"),
  v.literal("life")
);

export const recurrenceValidator = v.union(
  v.literal("none"),
  v.literal("daily"),
  v.literal("weekdays"),
  v.literal("weekly"),
  v.literal("monthly")
);

export default defineSchema({
  objectTypes: defineTable({
    slug: v.string(),
    name: v.string(),
    pluralName: v.string(),
    icon: v.string(),
    color: v.string(),
    description: v.string(),
    isBuiltIn: v.boolean(),
    defaultKind: kindValidator,
    properties: v.array(propertyDefinitionValidator),
    createdAt: v.number(),
  }).index("by_slug", ["slug"]),

  objects: defineTable({
    title: v.string(),
    typeSlug: v.string(),
    kind: kindValidator,
    body: v.string(),
    url: v.optional(v.string()),
    status: statusValidator,
    completedAt: v.optional(v.number()),
    pinned: v.boolean(),
    starred: v.boolean(),
    tags: v.array(v.string()),
    properties: v.optional(v.record(v.string(), v.any())),

    // Twos: daily quick capture & automatic carry-over
    scheduledDate: v.optional(v.string()), // YYYY-MM-DD
    originalDate: v.optional(v.string()), // YYYY-MM-DD
    carryOver: v.boolean(),
    reminderTime: v.optional(v.string()), // HH:mm
    sortOrder: v.number(),

    // Amplenote: inline tasks inside notes, Task Score, Hide Until & Calendar timeblocking
    parentNoteId: v.optional(v.id("objects")),
    important: v.boolean(),
    urgent: v.boolean(),
    durationMinutes: v.optional(v.number()),
    startAt: v.optional(v.number()), // epoch ms for calendar timeblock
    dueAt: v.optional(v.number()), // epoch ms
    hideUntil: v.optional(v.number()), // epoch ms
    recurrence: v.optional(recurrenceValidator),
    effort: v.optional(
      v.union(v.literal("low"), v.literal("medium"), v.literal("high"))
    ),

    // TimeStripe: Horizons & Goal hierarchy + optional numeric targets
    horizon: v.optional(horizonValidator),
    horizonPeriod: v.optional(v.string()), // e.g. 2026-12-20, 2026-W51, 2026-12, 2026, life
    goalId: v.optional(v.id("objects")),
    color: v.optional(v.string()),
    targetValue: v.optional(v.number()),
    currentValue: v.optional(v.number()),
    unit: v.optional(v.string()),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_type", ["typeSlug"])
    .index("by_kind", ["kind"])
    .index("by_status", ["status"])
    .index("by_scheduledDate", ["scheduledDate"])
    .index("by_parentNote", ["parentNoteId"])
    .index("by_goal", ["goalId"])
    .index("by_horizon", ["horizon", "horizonPeriod"])
    .index("by_updatedAt", ["updatedAt"]),

  objectLinks: defineTable({
    sourceId: v.id("objects"),
    targetId: v.id("objects"),
    label: v.string(),
    createdAt: v.number(),
  })
    .index("by_source", ["sourceId"])
    .index("by_target", ["targetId"]),

  whiteboards: defineTable({
    title: v.string(),
    description: v.optional(v.string()),
    icon: v.string(),
    color: v.string(),
    parentBoardId: v.optional(v.id("whiteboards")),
    viewportX: v.number(),
    viewportY: v.number(),
    viewportZoom: v.number(),
    pinned: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_parent", ["parentBoardId"]),

  boardPlacements: defineTable({
    boardId: v.id("whiteboards"),
    objectId: v.id("objects"),
    x: v.number(),
    y: v.number(),
    width: v.number(),
    height: v.number(),
    cardColor: v.optional(v.string()),
    collapsed: v.boolean(),
    isMindMapNode: v.optional(v.boolean()),
    sectionId: v.optional(v.id("boardSections")),
    zIndex: v.number(),
  })
    .index("by_board", ["boardId"])
    .index("by_object", ["objectId"]),

  boardSections: defineTable({
    boardId: v.id("whiteboards"),
    title: v.string(),
    x: v.number(),
    y: v.number(),
    width: v.number(),
    height: v.number(),
    color: v.string(),
  }).index("by_board", ["boardId"]),

  boardEdges: defineTable({
    boardId: v.id("whiteboards"),
    sourcePlacementId: v.id("boardPlacements"),
    targetPlacementId: v.id("boardPlacements"),
    label: v.optional(v.string()),
    style: v.union(
      v.literal("solid"),
      v.literal("dashed"),
      v.literal("mindmap")
    ),
    color: v.optional(v.string()),
  }).index("by_board", ["boardId"]),

  boardTexts: defineTable({
    boardId: v.id("whiteboards"),
    text: v.string(),
    x: v.number(),
    y: v.number(),
    fontSize: v.union(
      v.literal("sm"),
      v.literal("md"),
      v.literal("lg"),
      v.literal("xl")
    ),
  }).index("by_board", ["boardId"]),
});
