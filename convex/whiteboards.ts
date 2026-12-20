import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { Doc } from "./_generated/dataModel";

export const list = query({
  args: {},
  handler: async (ctx) => {
    const boards = await ctx.db.query("whiteboards").collect();
    const placements = await ctx.db.query("boardPlacements").collect();

    const countByBoard = new Map<string, number>();
    for (const p of placements) {
      countByBoard.set(p.boardId, (countByBoard.get(p.boardId) ?? 0) + 1);
    }

    return boards
      .map((b) => ({
        ...b,
        cardCount: countByBoard.get(b._id) ?? 0,
      }))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  },
});

export const getBoard = query({
  args: { boardId: v.id("whiteboards") },
  handler: async (ctx, { boardId }) => {
    const board = await ctx.db.get(boardId);
    if (!board) return null;

    const placements = await ctx.db
      .query("boardPlacements")
      .withIndex("by_board", (q) => q.eq("boardId", boardId))
      .collect();

    const sections = await ctx.db
      .query("boardSections")
      .withIndex("by_board", (q) => q.eq("boardId", boardId))
      .collect();

    const edges = await ctx.db
      .query("boardEdges")
      .withIndex("by_board", (q) => q.eq("boardId", boardId))
      .collect();

    const texts = await ctx.db
      .query("boardTexts")
      .withIndex("by_board", (q) => q.eq("boardId", boardId))
      .collect();

    const subBoards = await ctx.db
      .query("whiteboards")
      .withIndex("by_parent", (q) => q.eq("parentBoardId", boardId))
      .collect();

    // Also compute multi-board presence for every card on this board!
    const allPlacements = await ctx.db.query("boardPlacements").collect();
    const allBoards = await ctx.db.query("whiteboards").collect();
    const boardById = new Map(allBoards.map((b) => [b._id, b]));

    const boardsByObject = new Map<
      string,
      Array<{ boardId: string; title: string; color: string }>
    >();
    for (const ap of allPlacements) {
      const b = boardById.get(ap.boardId);
      if (!b) continue;
      const list = boardsByObject.get(ap.objectId) ?? [];
      if (!list.some((x) => x.boardId === b._id)) {
        list.push({ boardId: b._id, title: b.title, color: b.color });
      }
      boardsByObject.set(ap.objectId, list);
    }

    const enrichedPlacements = (
      await Promise.all(
        placements.map(async (p) => {
          const obj = await ctx.db.get(p.objectId);
          if (!obj) return null;
          const inlineTasks = await ctx.db
            .query("objects")
            .withIndex("by_parentNote", (q) => q.eq("parentNoteId", obj._id))
            .collect();
          const openTasks = inlineTasks.filter(
            (t) => t.status !== "done" && t.status !== "archived"
          ).length;
          const totalTasks = inlineTasks.filter(
            (t) => t.status !== "archived"
          ).length;
          const otherBoards = (boardsByObject.get(obj._id) ?? []).filter(
            (b) => b.boardId !== boardId
          );
          return {
            ...p,
            object: obj,
            openTasks,
            totalTasks,
            otherBoards,
          };
        })
      )
    ).filter((x): x is NonNullable<typeof x> => x !== null);

    return {
      board,
      placements: enrichedPlacements.sort((a, b) => a.zIndex - b.zIndex),
      sections,
      edges,
      texts,
      subBoards,
    };
  },
});

export const createBoard = mutation({
  args: {
    title: v.string(),
    description: v.optional(v.string()),
    icon: v.optional(v.string()),
    color: v.optional(v.string()),
    parentBoardId: v.optional(v.id("whiteboards")),
    pinned: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert("whiteboards", {
      title: args.title.trim() || "Untitled Whiteboard",
      description: args.description ?? "",
      icon: args.icon ?? "LayoutGrid",
      color: args.color ?? "indigo",
      parentBoardId: args.parentBoardId,
      viewportX: 0,
      viewportY: 0,
      viewportZoom: 1,
      pinned: args.pinned ?? false,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const updateBoard = mutation({
  args: {
    boardId: v.id("whiteboards"),
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    icon: v.optional(v.string()),
    color: v.optional(v.string()),
    pinned: v.optional(v.boolean()),
    viewportX: v.optional(v.number()),
    viewportY: v.optional(v.number()),
    viewportZoom: v.optional(v.number()),
  },
  handler: async (ctx, { boardId, ...fields }) => {
    const patch: Record<string, unknown> = { updatedAt: Date.now() };
    for (const [k, val] of Object.entries(fields)) {
      if (val !== undefined) patch[k] = val;
    }
    await ctx.db.patch(boardId, patch);
  },
});

export const deleteBoard = mutation({
  args: { boardId: v.id("whiteboards") },
  handler: async (ctx, { boardId }) => {
    // Delete placements (NOT the underlying objects — Heptabase single-source-of-truth!)
    const placements = await ctx.db
      .query("boardPlacements")
      .withIndex("by_board", (q) => q.eq("boardId", boardId))
      .collect();
    for (const p of placements) await ctx.db.delete(p._id);

    const sections = await ctx.db
      .query("boardSections")
      .withIndex("by_board", (q) => q.eq("boardId", boardId))
      .collect();
    for (const s of sections) await ctx.db.delete(s._id);

    const edges = await ctx.db
      .query("boardEdges")
      .withIndex("by_board", (q) => q.eq("boardId", boardId))
      .collect();
    for (const e of edges) await ctx.db.delete(e._id);

    const texts = await ctx.db
      .query("boardTexts")
      .withIndex("by_board", (q) => q.eq("boardId", boardId))
      .collect();
    for (const t of texts) await ctx.db.delete(t._id);

    await ctx.db.delete(boardId);
  },
});

/**
 * Place an existing Object onto a Whiteboard (reusable across multiple boards without duplication!).
 */
export const placeObject = mutation({
  args: {
    boardId: v.id("whiteboards"),
    objectId: v.id("objects"),
    x: v.number(),
    y: v.number(),
    width: v.optional(v.number()),
    height: v.optional(v.number()),
    cardColor: v.optional(v.string()),
    isMindMapNode: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("boardPlacements")
      .withIndex("by_board", (q) => q.eq("boardId", args.boardId))
      .collect();

    const already = existing.find((p) => p.objectId === args.objectId);
    if (already) {
      await ctx.db.patch(already._id, { x: args.x, y: args.y });
      return already._id;
    }

    const maxZ = existing.reduce((m, p) => Math.max(m, p.zIndex), 0);
    await ctx.db.patch(args.boardId, { updatedAt: Date.now() });

    return await ctx.db.insert("boardPlacements", {
      boardId: args.boardId,
      objectId: args.objectId,
      x: args.x,
      y: args.y,
      width: args.width ?? 280,
      height: args.height ?? 170,
      cardColor: args.cardColor ?? "default",
      collapsed: false,
      isMindMapNode: args.isMindMapNode ?? false,
      zIndex: maxZ + 1,
    });
  },
});

/**
 * Create a brand new Note Card directly on a Whiteboard (creates the Object AND places it).
 */
export const createCardOnBoard = mutation({
  args: {
    boardId: v.id("whiteboards"),
    title: v.string(),
    body: v.optional(v.string()),
    x: v.number(),
    y: v.number(),
    cardColor: v.optional(v.string()),
    isMindMapNode: v.optional(v.boolean()),
    connectFromPlacementId: v.optional(v.id("boardPlacements")),
    edgeStyle: v.optional(
      v.union(v.literal("solid"), v.literal("dashed"), v.literal("mindmap"))
    ),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const objectId = await ctx.db.insert("objects", {
      title: args.title.trim() || "New Card",
      typeSlug: "note",
      kind: "card",
      body: args.body ?? "",
      status: "open",
      pinned: false,
      starred: false,
      tags: [],
      properties: {},
      carryOver: false,
      sortOrder: now,
      important: false,
      urgent: false,
      createdAt: now,
      updatedAt: now,
    });

    const existing = await ctx.db
      .query("boardPlacements")
      .withIndex("by_board", (q) => q.eq("boardId", args.boardId))
      .collect();
    const maxZ = existing.reduce((m, p) => Math.max(m, p.zIndex), 0);

    const placementId = await ctx.db.insert("boardPlacements", {
      boardId: args.boardId,
      objectId,
      x: args.x,
      y: args.y,
      width: args.isMindMapNode ? 220 : 280,
      height: args.isMindMapNode ? 90 : 170,
      cardColor: args.cardColor ?? "default",
      collapsed: false,
      isMindMapNode: args.isMindMapNode ?? false,
      zIndex: maxZ + 1,
    });

    if (args.connectFromPlacementId) {
      await ctx.db.insert("boardEdges", {
        boardId: args.boardId,
        sourcePlacementId: args.connectFromPlacementId,
        targetPlacementId: placementId,
        style: args.edgeStyle ?? (args.isMindMapNode ? "mindmap" : "solid"),
      });
    }

    await ctx.db.patch(args.boardId, { updatedAt: now });
    return { objectId, placementId };
  },
});

export const updatePlacement = mutation({
  args: {
    placementId: v.id("boardPlacements"),
    x: v.optional(v.number()),
    y: v.optional(v.number()),
    width: v.optional(v.number()),
    height: v.optional(v.number()),
    cardColor: v.optional(v.string()),
    collapsed: v.optional(v.boolean()),
    zIndex: v.optional(v.number()),
  },
  handler: async (ctx, { placementId, ...patch }) => {
    const existing = await ctx.db.get(placementId);
    if (!existing) return;
    const clean: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(patch)) {
      if (val !== undefined) clean[k] = val;
    }
    await ctx.db.patch(placementId, clean);
    await ctx.db.patch(existing.boardId, { updatedAt: Date.now() });
  },
});

export const removePlacement = mutation({
  args: { placementId: v.id("boardPlacements") },
  handler: async (ctx, { placementId }) => {
    const p = await ctx.db.get(placementId);
    if (!p) return;
    const edges = await ctx.db
      .query("boardEdges")
      .withIndex("by_board", (q) => q.eq("boardId", p.boardId))
      .collect();
    for (const e of edges) {
      if (e.sourcePlacementId === placementId || e.targetPlacementId === placementId) {
        await ctx.db.delete(e._id);
      }
    }
    await ctx.db.delete(placementId);
    await ctx.db.patch(p.boardId, { updatedAt: Date.now() });
  },
});

export const createSection = mutation({
  args: {
    boardId: v.id("whiteboards"),
    title: v.string(),
    x: v.number(),
    y: v.number(),
    width: v.optional(v.number()),
    height: v.optional(v.number()),
    color: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.boardId, { updatedAt: Date.now() });
    return await ctx.db.insert("boardSections", {
      boardId: args.boardId,
      title: args.title.trim() || "Section",
      x: args.x,
      y: args.y,
      width: args.width ?? 620,
      height: args.height ?? 380,
      color: args.color ?? "indigo",
    });
  },
});

export const updateSection = mutation({
  args: {
    sectionId: v.id("boardSections"),
    title: v.optional(v.string()),
    x: v.optional(v.number()),
    y: v.optional(v.number()),
    width: v.optional(v.number()),
    height: v.optional(v.number()),
    color: v.optional(v.string()),
    deltaX: v.optional(v.number()),
    deltaY: v.optional(v.number()),
  },
  handler: async (ctx, { sectionId, deltaX, deltaY, ...patch }) => {
    const section = await ctx.db.get(sectionId);
    if (!section) return;

    const clean: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(patch)) {
      if (val !== undefined) clean[k] = val;
    }
    await ctx.db.patch(sectionId, clean);

    // Move cards inside the section together when dragging a section!
    if ((deltaX || deltaY) && (deltaX !== 0 || deltaY !== 0)) {
      const placements = await ctx.db
        .query("boardPlacements")
        .withIndex("by_board", (q) => q.eq("boardId", section.boardId))
        .collect();
      for (const p of placements) {
        const cx = p.x + p.width / 2;
        const cy = p.y + p.height / 2;
        const inside =
          cx >= section.x &&
          cx <= section.x + section.width &&
          cy >= section.y &&
          cy <= section.y + section.height;
        if (inside) {
          await ctx.db.patch(p._id, {
            x: p.x + (deltaX ?? 0),
            y: p.y + (deltaY ?? 0),
          });
        }
      }
    }
    await ctx.db.patch(section.boardId, { updatedAt: Date.now() });
  },
});

export const removeSection = mutation({
  args: { sectionId: v.id("boardSections") },
  handler: async (ctx, { sectionId }) => {
    await ctx.db.delete(sectionId);
  },
});

export const createEdge = mutation({
  args: {
    boardId: v.id("whiteboards"),
    sourcePlacementId: v.id("boardPlacements"),
    targetPlacementId: v.id("boardPlacements"),
    label: v.optional(v.string()),
    style: v.optional(
      v.union(v.literal("solid"), v.literal("dashed"), v.literal("mindmap"))
    ),
    color: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (args.sourcePlacementId === args.targetPlacementId) return null;
    const existing = await ctx.db
      .query("boardEdges")
      .withIndex("by_board", (q) => q.eq("boardId", args.boardId))
      .collect();
    const dup = existing.find(
      (e) =>
        e.sourcePlacementId === args.sourcePlacementId &&
        e.targetPlacementId === args.targetPlacementId
    );
    if (dup) return dup._id;

    await ctx.db.patch(args.boardId, { updatedAt: Date.now() });
    return await ctx.db.insert("boardEdges", {
      boardId: args.boardId,
      sourcePlacementId: args.sourcePlacementId,
      targetPlacementId: args.targetPlacementId,
      label: args.label,
      style: args.style ?? "solid",
      color: args.color,
    });
  },
});

export const removeEdge = mutation({
  args: { edgeId: v.id("boardEdges") },
  handler: async (ctx, { edgeId }) => {
    await ctx.db.delete(edgeId);
  },
});

export const createText = mutation({
  args: {
    boardId: v.id("whiteboards"),
    text: v.string(),
    x: v.number(),
    y: v.number(),
    fontSize: v.optional(
      v.union(v.literal("sm"), v.literal("md"), v.literal("lg"), v.literal("xl"))
    ),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("boardTexts", {
      boardId: args.boardId,
      text: args.text,
      x: args.x,
      y: args.y,
      fontSize: args.fontSize ?? "lg",
    });
  },
});

export const updateText = mutation({
  args: {
    textId: v.id("boardTexts"),
    text: v.optional(v.string()),
    x: v.optional(v.number()),
    y: v.optional(v.number()),
    fontSize: v.optional(
      v.union(v.literal("sm"), v.literal("md"), v.literal("lg"), v.literal("xl"))
    ),
  },
  handler: async (ctx, { textId, ...fields }) => {
    const patch: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(fields)) {
      if (val !== undefined) patch[k] = val;
    }
    await ctx.db.patch(textId, patch);
  },
});

export const removeText = mutation({
  args: { textId: v.id("boardTexts") },
  handler: async (ctx, { textId }) => {
    await ctx.db.delete(textId);
  },
});

export const getObjectBoards = query({
  args: { objectId: v.id("objects") },
  handler: async (ctx, { objectId }) => {
    const placements = await ctx.db
      .query("boardPlacements")
      .withIndex("by_object", (q) => q.eq("objectId", objectId))
      .collect();
    const result: Array<{ board: Doc<"whiteboards">; placement: Doc<"boardPlacements"> }> = [];
    for (const placement of placements) {
      const board = await ctx.db.get(placement.boardId);
      if (board) result.push({ board, placement });
    }
    return result;
  },
});
