import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { kindValidator, propertyDefinitionValidator } from "./schema";

export const list = query({
  args: {},
  handler: async (ctx) => {
    const types = await ctx.db.query("objectTypes").collect();
    const objects = await ctx.db.query("objects").collect();
    const counts: Record<string, number> = {};
    for (const obj of objects) {
      if (obj.status !== "archived") {
        counts[obj.typeSlug] = (counts[obj.typeSlug] ?? 0) + 1;
      }
    }
    return types
      .map((t) => ({
        ...t,
        count: counts[t.slug] ?? 0,
      }))
      .sort((a, b) => a.createdAt - b.createdAt);
  },
});

export const getBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    return await ctx.db
      .query("objectTypes")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    pluralName: v.optional(v.string()),
    slug: v.optional(v.string()),
    icon: v.string(),
    color: v.string(),
    description: v.optional(v.string()),
    defaultKind: v.optional(kindValidator),
    properties: v.optional(v.array(propertyDefinitionValidator)),
  },
  handler: async (ctx, args) => {
    const rawSlug =
      args.slug ??
      args.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    const slug = rawSlug || `type-${Date.now()}`;
    const existing = await ctx.db
      .query("objectTypes")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (existing) {
      throw new Error(`Type with slug "${slug}" already exists`);
    }

    return await ctx.db.insert("objectTypes", {
      slug,
      name: args.name.trim(),
      pluralName: args.pluralName?.trim() || `${args.name.trim()}s`,
      icon: args.icon,
      color: args.color,
      description: args.description ?? "",
      isBuiltIn: false,
      defaultKind: args.defaultKind ?? "card",
      properties: args.properties ?? [],
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("objectTypes"),
    name: v.optional(v.string()),
    pluralName: v.optional(v.string()),
    icon: v.optional(v.string()),
    color: v.optional(v.string()),
    description: v.optional(v.string()),
    properties: v.optional(v.array(propertyDefinitionValidator)),
  },
  handler: async (ctx, { id, ...patch }) => {
    const existing = await ctx.db.get(id);
    if (!existing) throw new Error("Type not found");
    const cleanPatch: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(patch)) {
      if (val !== undefined) cleanPatch[k] = val;
    }
    await ctx.db.patch(id, cleanPatch);
    return id;
  },
});

export const addProperty = mutation({
  args: {
    typeId: v.id("objectTypes"),
    property: propertyDefinitionValidator,
  },
  handler: async (ctx, { typeId, property }) => {
    const type = await ctx.db.get(typeId);
    if (!type) throw new Error("Type not found");
    const exists = type.properties.some((p) => p.key === property.key);
    if (exists) {
      throw new Error(`Property "${property.key}" already exists on ${type.name}`);
    }
    await ctx.db.patch(typeId, {
      properties: [...type.properties, property],
    });
    return typeId;
  },
});

export const removeProperty = mutation({
  args: {
    typeId: v.id("objectTypes"),
    propertyKey: v.string(),
  },
  handler: async (ctx, { typeId, propertyKey }) => {
    const type = await ctx.db.get(typeId);
    if (!type) throw new Error("Type not found");
    await ctx.db.patch(typeId, {
      properties: type.properties.filter((p) => p.key !== propertyKey),
    });
    return typeId;
  },
});

export const remove = mutation({
  args: { id: v.id("objectTypes") },
  handler: async (ctx, { id }) => {
    const type = await ctx.db.get(id);
    if (!type) return;
    if (type.isBuiltIn) {
      throw new Error("Built-in types cannot be deleted");
    }
    // Reassign objects of this type to "note" so no data is lost
    const objs = await ctx.db
      .query("objects")
      .withIndex("by_type", (q) => q.eq("typeSlug", type.slug))
      .collect();
    for (const o of objs) {
      await ctx.db.patch(o._id, { typeSlug: "note", updatedAt: Date.now() });
    }
    await ctx.db.delete(id);
  },
});
