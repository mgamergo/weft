import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { Doc, Id } from "./_generated/dataModel";
import {
  horizonValidator,
  kindValidator,
  recurrenceValidator,
  statusValidator,
} from "./schema";
import { computeTaskScore } from "./scoring";

function isTaskLike(obj: Doc<"objects">): boolean {
  return obj.kind === "todo" || obj.kind === "reminder" || obj.typeSlug === "task";
}

function enrichWithScore(
  obj: Doc<"objects">,
  nowMs: number,
  todayStr: string,
  goalMap: Map<string, Doc<"objects">>,
  noteMap: Map<string, Doc<"objects">>,
  boardCountMap: Map<string, number>
) {
  const score = computeTaskScore(obj, nowMs, todayStr);
  const goal = obj.goalId ? goalMap.get(obj.goalId) : undefined;
  const parentNote = obj.parentNoteId ? noteMap.get(obj.parentNoteId) : undefined;
  const isCarriedOver =
    Boolean(obj.originalDate && obj.originalDate < todayStr) &&
    obj.status !== "done" &&
    obj.status !== "archived";

  return {
    ...obj,
    taskScore: score.total,
    scoreBreakdown: score,
    isCarriedOver,
    goalTitle: goal?.title,
    goalColor: goal?.color ?? "indigo",
    parentNoteTitle: parentNote?.title,
    boardCount: boardCountMap.get(obj._id) ?? 0,
  };
}

/**
 * List all non-archived objects with rich computed metadata (score, goal info, parent note, board counts).
 */
export const listAll = query({
  args: {
    todayStr: v.optional(v.string()),
    includeArchived: v.optional(v.boolean()),
    typeSlug: v.optional(v.string()),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const nowMs = Date.now();
    const todayStr = args.todayStr ?? new Date(nowMs).toISOString().slice(0, 10);

    const allObjects = args.typeSlug
      ? await ctx.db
          .query("objects")
          .withIndex("by_type", (q) => q.eq("typeSlug", args.typeSlug!))
          .collect()
      : await ctx.db.query("objects").collect();

    const fullObjects = args.typeSlug
      ? await ctx.db.query("objects").collect()
      : allObjects;

    const placements = await ctx.db.query("boardPlacements").collect();
    const boardCountMap = new Map<string, number>();
    for (const p of placements) {
      boardCountMap.set(p.objectId, (boardCountMap.get(p.objectId) ?? 0) + 1);
    }

    const goalMap = new Map<string, Doc<"objects">>();
    const noteMap = new Map<string, Doc<"objects">>();
    for (const o of fullObjects) {
      if (o.kind === "goal" || o.typeSlug === "goal") goalMap.set(o._id, o);
      noteMap.set(o._id, o);
    }

    let filtered = allObjects.filter((o) =>
      args.includeArchived ? true : o.status !== "archived"
    );

    if (args.search && args.search.trim().length > 0) {
      const q = args.search.trim().toLowerCase();
      filtered = filtered.filter(
        (o) =>
          o.title.toLowerCase().includes(q) ||
          o.body.toLowerCase().includes(q) ||
          o.tags.some((t) => t.toLowerCase().includes(q)) ||
          (o.url && o.url.toLowerCase().includes(q))
      );
    }

    return filtered
      .map((o) =>
        enrichWithScore(o, nowMs, todayStr, goalMap, noteMap, boardCountMap)
      )
      .sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

/**
 * Twos-style Daily Stream query:
 * Returns items scheduled for `dateStr`, PLUS (when `dateStr === todayStr`) any unfinished carry-over tasks from earlier dates!
 */
export const getDayStream = query({
  args: {
    dateStr: v.string(), // YYYY-MM-DD
    todayStr: v.string(), // YYYY-MM-DD
  },
  handler: async (ctx, { dateStr, todayStr }) => {
    const nowMs = Date.now();
    const allObjects = await ctx.db.query("objects").collect();
    const placements = await ctx.db.query("boardPlacements").collect();

    const boardCountMap = new Map<string, number>();
    for (const p of placements) {
      boardCountMap.set(p.objectId, (boardCountMap.get(p.objectId) ?? 0) + 1);
    }

    const goalMap = new Map<string, Doc<"objects">>();
    const noteMap = new Map<string, Doc<"objects">>();
    for (const o of allObjects) {
      if (o.kind === "goal" || o.typeSlug === "goal") goalMap.set(o._id, o);
      noteMap.set(o._id, o);
    }

    const isViewingToday = dateStr === todayStr;

    const scheduledForDay: ReturnType<typeof enrichWithScore>[] = [];
    const carriedOver: ReturnType<typeof enrichWithScore>[] = [];

    for (const o of allObjects) {
      if (o.status === "archived") continue;
      if (o.scheduledDate === dateStr) {
        scheduledForDay.push(
          enrichWithScore(o, nowMs, todayStr, goalMap, noteMap, boardCountMap)
        );
      } else if (
        isViewingToday &&
        o.carryOver &&
        isTaskLike(o) &&
        o.status !== "done" &&
        o.scheduledDate &&
        o.scheduledDate < todayStr
      ) {
        carriedOver.push(
          enrichWithScore(o, nowMs, todayStr, goalMap, noteMap, boardCountMap)
        );
      }
    }

    scheduledForDay.sort((a, b) => a.sortOrder - b.sortOrder || b.createdAt - a.createdAt);
    carriedOver.sort(
      (a, b) =>
        (a.scheduledDate ?? "").localeCompare(b.scheduledDate ?? "") ||
        b.taskScore - a.taskScore
    );

    // Recent days summary (for quick day switcher dots)
    const dayCounts: Record<string, { total: number; openTodos: number }> = {};
    for (const o of allObjects) {
      if (o.status === "archived" || !o.scheduledDate) continue;
      const entry = dayCounts[o.scheduledDate] ?? { total: 0, openTodos: 0 };
      entry.total += 1;
      if (isTaskLike(o) && o.status !== "done") entry.openTodos += 1;
      dayCounts[o.scheduledDate] = entry;
    }

    return {
      dateStr,
      isViewingToday,
      items: scheduledForDay,
      carriedOver,
      dayCounts,
    };
  },
});

/**
 * Amplenote-style Ranked Tasks + Calendar Timeblocks query.
 */
export const getRankedTasks = query({
  args: {
    todayStr: v.string(),
    showHidden: v.optional(v.boolean()),
    showCompleted: v.optional(v.boolean()),
    goalId: v.optional(v.id("objects")),
    parentNoteId: v.optional(v.id("objects")),
    onlyImportant: v.optional(v.boolean()),
    onlyUrgent: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const nowMs = Date.now();
    const allObjects = await ctx.db.query("objects").collect();
    const placements = await ctx.db.query("boardPlacements").collect();

    const boardCountMap = new Map<string, number>();
    for (const p of placements) {
      boardCountMap.set(p.objectId, (boardCountMap.get(p.objectId) ?? 0) + 1);
    }

    const goalMap = new Map<string, Doc<"objects">>();
    const noteMap = new Map<string, Doc<"objects">>();
    for (const o of allObjects) {
      if (o.kind === "goal" || o.typeSlug === "goal") goalMap.set(o._id, o);
      noteMap.set(o._id, o);
    }

    const allTasks = allObjects.filter(
      (o) => o.status !== "archived" && isTaskLike(o)
    );

    let hiddenCount = 0;
    const activeTasks: ReturnType<typeof enrichWithScore>[] = [];
    const completedTasks: ReturnType<typeof enrichWithScore>[] = [];
    const timeblockedTasks: ReturnType<typeof enrichWithScore>[] = [];

    for (const t of allTasks) {
      const enriched = enrichWithScore(
        t,
        nowMs,
        args.todayStr,
        goalMap,
        noteMap,
        boardCountMap
      );

      if (t.startAt) {
        timeblockedTasks.push(enriched);
      }

      if (args.goalId && t.goalId !== args.goalId) continue;
      if (args.parentNoteId && t.parentNoteId !== args.parentNoteId) continue;
      if (args.onlyImportant && !t.important) continue;
      if (args.onlyUrgent && !t.urgent) continue;

      if (t.status === "done") {
        completedTasks.push(enriched);
        continue;
      }

      const isHidden = Boolean(t.hideUntil && t.hideUntil > nowMs);
      if (isHidden) {
        hiddenCount += 1;
        if (!args.showHidden) continue;
      }

      activeTasks.push(enriched);
    }

    activeTasks.sort((a, b) => b.taskScore - a.taskScore || a.createdAt - b.createdAt);
    completedTasks.sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));
    timeblockedTasks.sort((a, b) => (a.startAt ?? 0) - (b.startAt ?? 0));

    return {
      tasks: activeTasks,
      completed: args.showCompleted ? completedTasks : [],
      completedCount: completedTasks.length,
      hiddenCount,
      timeblocked: timeblockedTasks,
    };
  },
});

/**
 * TimeStripe-style Horizons query:
 * Groups items into Day / Week / Month / Year / Life columns + computes Goal progress + surfaces unlinked tasks for Weekly Review.
 */
export const getHorizonsData = query({
  args: {
    todayStr: v.string(),
    weekPeriod: v.string(), // e.g. 2026-W51
    monthPeriod: v.string(), // e.g. 2026-12
    yearPeriod: v.string(), // e.g. 2026
  },
  handler: async (ctx, { todayStr, weekPeriod, monthPeriod, yearPeriod }) => {
    const nowMs = Date.now();
    const allObjects = await ctx.db.query("objects").collect();
    const placements = await ctx.db.query("boardPlacements").collect();

    const boardCountMap = new Map<string, number>();
    for (const p of placements) {
      boardCountMap.set(p.objectId, (boardCountMap.get(p.objectId) ?? 0) + 1);
    }

    const goalMap = new Map<string, Doc<"objects">>();
    const noteMap = new Map<string, Doc<"objects">>();
    for (const o of allObjects) {
      if (o.kind === "goal" || o.typeSlug === "goal") goalMap.set(o._id, o);
      noteMap.set(o._id, o);
    }

    const active = allObjects.filter((o) => o.status !== "archived");

    // Compute child progress for every goal
    const goalStats = new Map<string, { total: number; done: number }>();
    for (const o of active) {
      if (o.goalId) {
        const s = goalStats.get(o.goalId) ?? { total: 0, done: 0 };
        s.total += 1;
        if (o.status === "done") s.done += 1;
        goalStats.set(o.goalId, s);
      }
    }

    const enrichHorizonItem = (o: Doc<"objects">) => {
      const base = enrichWithScore(o, nowMs, todayStr, goalMap, noteMap, boardCountMap);
      const stats = goalStats.get(o._id) ?? { total: 0, done: 0 };
      const computedProgress =
        o.targetValue && o.targetValue > 0
          ? Math.min(100, Math.round(((o.currentValue ?? 0) / o.targetValue) * 100))
          : stats.total > 0
            ? Math.round((stats.done / stats.total) * 100)
            : o.status === "done"
              ? 100
              : 0;
      return {
        ...base,
        linkedTotal: stats.total,
        linkedDone: stats.done,
        progressPct: computedProgress,
      };
    };

    const columns = {
      day: [] as ReturnType<typeof enrichHorizonItem>[],
      week: [] as ReturnType<typeof enrichHorizonItem>[],
      month: [] as ReturnType<typeof enrichHorizonItem>[],
      year: [] as ReturnType<typeof enrichHorizonItem>[],
      life: [] as ReturnType<typeof enrichHorizonItem>[],
    };

    const unlinkedTasks: ReturnType<typeof enrichHorizonItem>[] = [];
    const goals: ReturnType<typeof enrichHorizonItem>[] = [];

    for (const o of active) {
      const enriched = enrichHorizonItem(o);
      if (o.kind === "goal" || o.typeSlug === "goal") {
        goals.push(enriched);
      }

      if (
        o.horizon === "day" ||
        (!o.horizon &&
          isTaskLike(o) &&
          (o.scheduledDate === todayStr ||
            (o.carryOver &&
              o.status !== "done" &&
              o.scheduledDate &&
              o.scheduledDate < todayStr)))
      ) {
        columns.day.push(enriched);
      } else if (o.horizon === "week") {
        columns.week.push(enriched);
      } else if (o.horizon === "month") {
        columns.month.push(enriched);
      } else if (o.horizon === "year") {
        columns.year.push(enriched);
      } else if (o.horizon === "life") {
        columns.life.push(enriched);
      }

      if (isTaskLike(o) && o.status !== "done" && !o.goalId) {
        unlinkedTasks.push(enriched);
      }
    }

    for (const key of Object.keys(columns) as Array<keyof typeof columns>) {
      columns[key].sort((a, b) => {
        if (a.status === "done" && b.status !== "done") return 1;
        if (a.status !== "done" && b.status === "done") return -1;
        return a.sortOrder - b.sortOrder || b.taskScore - a.taskScore;
      });
    }

    unlinkedTasks.sort((a, b) => b.taskScore - a.taskScore);

    return {
      periods: {
        day: todayStr,
        week: weekPeriod,
        month: monthPeriod,
        year: yearPeriod,
        life: "life",
      },
      columns,
      goals,
      unlinkedTasks,
    };
  },
});

/**
 * Full detail view for the Universal Object Inspector (includes inline tasks, parent note, goal, whiteboards it appears on, links & backlinks).
 */
export const getDetail = query({
  args: {
    id: v.id("objects"),
    todayStr: v.optional(v.string()),
  },
  handler: async (ctx, { id, todayStr }) => {
    const obj = await ctx.db.get(id);
    if (!obj) return null;

    const nowMs = Date.now();
    const effectiveToday = todayStr ?? new Date(nowMs).toISOString().slice(0, 10);

    const typeDef = await ctx.db
      .query("objectTypes")
      .withIndex("by_slug", (q) => q.eq("slug", obj.typeSlug))
      .unique();

    const inlineTasks = await ctx.db
      .query("objects")
      .withIndex("by_parentNote", (q) => q.eq("parentNoteId", id))
      .collect();

    const childGoalItems = await ctx.db
      .query("objects")
      .withIndex("by_goal", (q) => q.eq("goalId", id))
      .collect();

    const parentNote = obj.parentNoteId
      ? await ctx.db.get(obj.parentNoteId)
      : null;

    const goal = obj.goalId ? await ctx.db.get(obj.goalId) : null;

    // Heptabase multi-board placements
    const placements = await ctx.db
      .query("boardPlacements")
      .withIndex("by_object", (q) => q.eq("objectId", id))
      .collect();

    const boards: Array<{
      placementId: Id<"boardPlacements">;
      boardId: Id<"whiteboards">;
      title: string;
      icon: string;
      color: string;
    }> = [];

    for (const p of placements) {
      const b = await ctx.db.get(p.boardId);
      if (b) {
        boards.push({
          placementId: p._id,
          boardId: b._id,
          title: b.title,
          icon: b.icon,
          color: b.color,
        });
      }
    }

    // Explicit graph links + backlinks
    const outgoingRaw = await ctx.db
      .query("objectLinks")
      .withIndex("by_source", (q) => q.eq("sourceId", id))
      .collect();
    const incomingRaw = await ctx.db
      .query("objectLinks")
      .withIndex("by_target", (q) => q.eq("targetId", id))
      .collect();

    const outgoingLinks = (
      await Promise.all(
        outgoingRaw.map(async (l) => {
          const target = await ctx.db.get(l.targetId);
          return target
            ? {
                linkId: l._id,
                label: l.label,
                objectId: target._id,
                title: target.title,
                typeSlug: target.typeSlug,
                kind: target.kind,
              }
            : null;
        })
      )
    ).filter((x): x is NonNullable<typeof x> => x !== null);

    const backlinks = (
      await Promise.all(
        incomingRaw.map(async (l) => {
          const source = await ctx.db.get(l.sourceId);
          return source
            ? {
                linkId: l._id,
                label: l.label,
                objectId: source._id,
                title: source.title,
                typeSlug: source.typeSlug,
                kind: source.kind,
              }
            : null;
        })
      )
    ).filter((x): x is NonNullable<typeof x> => x !== null);

    const scoreBreakdown = computeTaskScore(obj, nowMs, effectiveToday);

    return {
      object: obj,
      typeDef,
      scoreBreakdown,
      inlineTasks: inlineTasks
        .filter((t) => t.status !== "archived")
        .map((t) => ({
          ...t,
          taskScore: computeTaskScore(t, nowMs, effectiveToday).total,
        }))
        .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt),
      childGoalItems: childGoalItems.filter((c) => c.status !== "archived"),
      parentNote,
      goal,
      boards,
      outgoingLinks,
      backlinks,
    };
  },
});

/**
 * Create any Object (used by Twos quick capture, Amplenote inline task, TimeStripe Horizon add, Heptabase card create, Anytype object create).
 */
export const create = mutation({
  args: {
    title: v.string(),
    typeSlug: v.optional(v.string()),
    kind: v.optional(kindValidator),
    body: v.optional(v.string()),
    url: v.optional(v.string()),
    status: v.optional(statusValidator),
    tags: v.optional(v.array(v.string())),
    properties: v.optional(v.record(v.string(), v.any())),
    scheduledDate: v.optional(v.string()),
    carryOver: v.optional(v.boolean()),
    reminderTime: v.optional(v.string()),
    parentNoteId: v.optional(v.id("objects")),
    important: v.optional(v.boolean()),
    urgent: v.optional(v.boolean()),
    durationMinutes: v.optional(v.number()),
    startAt: v.optional(v.number()),
    dueAt: v.optional(v.number()),
    hideUntil: v.optional(v.number()),
    recurrence: v.optional(recurrenceValidator),
    horizon: v.optional(horizonValidator),
    horizonPeriod: v.optional(v.string()),
    goalId: v.optional(v.id("objects")),
    color: v.optional(v.string()),
    targetValue: v.optional(v.number()),
    currentValue: v.optional(v.number()),
    unit: v.optional(v.string()),
    pinned: v.optional(v.boolean()),
    starred: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const kind = args.kind ?? (args.url ? "bookmark" : "todo");
    const typeSlug =
      args.typeSlug ??
      (kind === "todo" || kind === "reminder"
        ? "task"
        : kind === "bookmark"
          ? "bookmark"
          : kind === "goal"
            ? "goal"
            : "note");

    const id = await ctx.db.insert("objects", {
      title: args.title.trim() || "Untitled",
      typeSlug,
      kind,
      body: args.body ?? "",
      url: args.url,
      status: args.status ?? "open",
      pinned: args.pinned ?? false,
      starred: args.starred ?? false,
      tags: args.tags ?? [],
      properties: args.properties ?? {},
      scheduledDate: args.scheduledDate,
      originalDate: args.scheduledDate,
      carryOver: args.carryOver ?? (kind === "todo" || kind === "reminder"),
      reminderTime: args.reminderTime,
      sortOrder: now,
      parentNoteId: args.parentNoteId,
      important: args.important ?? false,
      urgent: args.urgent ?? false,
      durationMinutes:
        args.durationMinutes ?? (kind === "todo" || kind === "reminder" ? 30 : undefined),
      startAt: args.startAt,
      dueAt: args.dueAt,
      hideUntil: args.hideUntil,
      recurrence: args.recurrence ?? "none",
      horizon: args.horizon,
      horizonPeriod: args.horizonPeriod,
      goalId: args.goalId,
      color: args.color,
      targetValue: args.targetValue,
      currentValue: args.currentValue,
      unit: args.unit,
      createdAt: now,
      updatedAt: now,
    });

    return id;
  },
});

/**
 * Patch any Object fields — immediately reflects across all 5 views!
 */
export const update = mutation({
  args: {
    id: v.id("objects"),
    title: v.optional(v.string()),
    typeSlug: v.optional(v.string()),
    kind: v.optional(kindValidator),
    body: v.optional(v.string()),
    url: v.optional(v.union(v.string(), v.null())),
    status: v.optional(statusValidator),
    pinned: v.optional(v.boolean()),
    starred: v.optional(v.boolean()),
    tags: v.optional(v.array(v.string())),
    properties: v.optional(v.record(v.string(), v.any())),
    scheduledDate: v.optional(v.union(v.string(), v.null())),
    carryOver: v.optional(v.boolean()),
    reminderTime: v.optional(v.union(v.string(), v.null())),
    sortOrder: v.optional(v.number()),
    parentNoteId: v.optional(v.union(v.id("objects"), v.null())),
    important: v.optional(v.boolean()),
    urgent: v.optional(v.boolean()),
    durationMinutes: v.optional(v.union(v.number(), v.null())),
    startAt: v.optional(v.union(v.number(), v.null())),
    dueAt: v.optional(v.union(v.number(), v.null())),
    hideUntil: v.optional(v.union(v.number(), v.null())),
    recurrence: v.optional(recurrenceValidator),
    effort: v.optional(
      v.union(v.literal("low"), v.literal("medium"), v.literal("high"), v.null())
    ),
    horizon: v.optional(v.union(horizonValidator, v.null())),
    horizonPeriod: v.optional(v.union(v.string(), v.null())),
    goalId: v.optional(v.union(v.id("objects"), v.null())),
    color: v.optional(v.union(v.string(), v.null())),
    targetValue: v.optional(v.union(v.number(), v.null())),
    currentValue: v.optional(v.union(v.number(), v.null())),
    unit: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, { id, ...fields }) => {
    const existing = await ctx.db.get(id);
    if (!existing) throw new Error("Object not found");

    const patch: Record<string, unknown> = { updatedAt: Date.now() };
    for (const [k, val] of Object.entries(fields)) {
      if (val === undefined) continue;
      if (val === null) {
        patch[k] = undefined;
      } else {
        patch[k] = val;
      }
    }

    if (fields.status === "done" && existing.status !== "done") {
      patch.completedAt = Date.now();
    } else if (fields.status && fields.status !== "done" && existing.status === "done") {
      patch.completedAt = undefined;
    }

    await ctx.db.patch(id, patch);
    return id;
  },
});

export const toggleComplete = mutation({
  args: { id: v.id("objects") },
  handler: async (ctx, { id }) => {
    const obj = await ctx.db.get(id);
    if (!obj) throw new Error("Object not found");
    const nextDone = obj.status !== "done";
    await ctx.db.patch(id, {
      status: nextDone ? "done" : "open",
      completedAt: nextDone ? Date.now() : undefined,
      updatedAt: Date.now(),
    });
    return { status: nextDone ? "done" : "open" };
  },
});

/**
 * Twos carry-over action: pull carried-over unfinished tasks explicitly onto today's list.
 */
export const carryOverToDate = mutation({
  args: {
    ids: v.array(v.id("objects")),
    targetDate: v.string(),
  },
  handler: async (ctx, { ids, targetDate }) => {
    const now = Date.now();
    for (let i = 0; i < ids.length; i++) {
      const obj = await ctx.db.get(ids[i]);
      if (!obj) continue;
      await ctx.db.patch(ids[i], {
        scheduledDate: targetDate,
        originalDate: obj.originalDate ?? obj.scheduledDate,
        horizon: obj.horizon === "day" ? "day" : obj.horizon,
        horizonPeriod: obj.horizon === "day" ? targetDate : obj.horizonPeriod,
        updatedAt: now,
      });
    }
    return ids.length;
  },
});

/**
 * Move an object to a TimeStripe Horizon column (and optionally adjust its scheduledDate if moved to Day).
 */
export const moveToHorizon = mutation({
  args: {
    id: v.id("objects"),
    horizon: horizonValidator,
    horizonPeriod: v.string(),
    todayStr: v.optional(v.string()),
  },
  handler: async (ctx, { id, horizon, horizonPeriod, todayStr }) => {
    const obj = await ctx.db.get(id);
    if (!obj) throw new Error("Object not found");
    const patch: Record<string, unknown> = {
      horizon,
      horizonPeriod,
      updatedAt: Date.now(),
    };
    if (horizon === "day") {
      patch.scheduledDate = todayStr ?? horizonPeriod;
    }
    await ctx.db.patch(id, patch);
    return id;
  },
});

/**
 * Create a bidirectional link between two Objects (Anytype / Heptabase backlinks).
 */
export const addLink = mutation({
  args: {
    sourceId: v.id("objects"),
    targetId: v.id("objects"),
    label: v.optional(v.string()),
  },
  handler: async (ctx, { sourceId, targetId, label }) => {
    if (sourceId === targetId) return null;
    const existing = await ctx.db
      .query("objectLinks")
      .withIndex("by_source", (q) => q.eq("sourceId", sourceId))
      .collect();
    if (existing.some((l) => l.targetId === targetId)) {
      return existing.find((l) => l.targetId === targetId)!._id;
    }
    return await ctx.db.insert("objectLinks", {
      sourceId,
      targetId,
      label: label?.trim() || "relates to",
      createdAt: Date.now(),
    });
  },
});

export const removeLink = mutation({
  args: { linkId: v.id("objectLinks") },
  handler: async (ctx, { linkId }) => {
    await ctx.db.delete(linkId);
  },
});

export const remove = mutation({
  args: { id: v.id("objects") },
  handler: async (ctx, { id }) => {
    // Clean up whiteboard placements, edges, and links
    const placements = await ctx.db
      .query("boardPlacements")
      .withIndex("by_object", (q) => q.eq("objectId", id))
      .collect();

    for (const p of placements) {
      const edges = await ctx.db
        .query("boardEdges")
        .withIndex("by_board", (q) => q.eq("boardId", p.boardId))
        .collect();
      for (const e of edges) {
        if (e.sourcePlacementId === p._id || e.targetPlacementId === p._id) {
          await ctx.db.delete(e._id);
        }
      }
      await ctx.db.delete(p._id);
    }

    const outLinks = await ctx.db
      .query("objectLinks")
      .withIndex("by_source", (q) => q.eq("sourceId", id))
      .collect();
    for (const l of outLinks) await ctx.db.delete(l._id);

    const inLinks = await ctx.db
      .query("objectLinks")
      .withIndex("by_target", (q) => q.eq("targetId", id))
      .collect();
    for (const l of inLinks) await ctx.db.delete(l._id);

    // Detach any inline child tasks or goal children cleanly
    const childTasks = await ctx.db
      .query("objects")
      .withIndex("by_parentNote", (q) => q.eq("parentNoteId", id))
      .collect();
    for (const ct of childTasks) {
      await ctx.db.patch(ct._id, { parentNoteId: undefined });
    }

    const goalChildren = await ctx.db
      .query("objects")
      .withIndex("by_goal", (q) => q.eq("goalId", id))
      .collect();
    for (const gc of goalChildren) {
      await ctx.db.patch(gc._id, { goalId: undefined });
    }

    await ctx.db.delete(id);
  },
});

export const getSidebarSummary = query({
  args: { todayStr: v.string() },
  handler: async (ctx, { todayStr }) => {
    const nowMs = Date.now();
    const objects = await ctx.db.query("objects").collect();
    const whiteboards = await ctx.db.query("whiteboards").collect();
    const types = await ctx.db.query("objectTypes").collect();

    let todayOpenCount = 0;
    let openTasksCount = 0;
    let goalsCount = 0;
    let totalObjects = 0;

    const pinnedObjects: Array<{
      _id: Id<"objects">;
      title: string;
      typeSlug: string;
      kind: string;
    }> = [];

    for (const o of objects) {
      if (o.status === "archived") continue;
      totalObjects += 1;
      if (o.pinned) {
        pinnedObjects.push({
          _id: o._id,
          title: o.title,
          typeSlug: o.typeSlug,
          kind: o.kind,
        });
      }
      if (o.kind === "goal" || o.typeSlug === "goal") {
        if (o.status !== "done") goalsCount += 1;
      }
      if (isTaskLike(o) && o.status !== "done") {
        const isHidden = Boolean(o.hideUntil && o.hideUntil > nowMs);
        if (!isHidden) openTasksCount += 1;
        if (
          o.scheduledDate === todayStr ||
          (o.carryOver && o.scheduledDate && o.scheduledDate < todayStr)
        ) {
          todayOpenCount += 1;
        }
      }
    }

    return {
      todayOpenCount,
      openTasksCount,
      goalsCount,
      whiteboardsCount: whiteboards.length,
      totalObjects,
      typesCount: types.length,
      pinnedObjects: pinnedObjects.slice(0, 8),
      pinnedWhiteboards: whiteboards
        .filter((w) => w.pinned)
        .map((w) => ({ _id: w._id, title: w.title, icon: w.icon, color: w.color })),
    };
  },
});
