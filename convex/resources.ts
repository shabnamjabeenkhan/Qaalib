import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { withErrorLogging } from "./logging";

export const generateUploadUrl = mutation({
  args: {},
  handler: withErrorLogging("resources.generateUploadUrl", async (ctx) => ctx.storage.generateUploadUrl()),
});

export const attachResource = mutation({
  args: {
    ownerType: v.string(), // video|module
    ownerId: v.union(v.id("videos"), v.id("modules")),
    kind: v.string(),
    title: v.string(),
    storageId: v.id("_storage"),
    size: v.optional(v.number()),
  },
  handler: withErrorLogging("resources.attachResource", async (ctx, args) => {
    const id = await ctx.db.insert(
      "resources",
      ({
        ...args,
        createdAt: Date.now(),
      } as any)
    );
    return id;
  }),
});

export const listForOwner = query({
  args: { ownerType: v.string(), ownerId: v.union(v.id("videos"), v.id("modules")) },
  handler: withErrorLogging("resources.listForOwner", async (ctx, args) => {
    return await ctx.db
      .query("resources")
      .withIndex("by_owner", (q: any) => q.eq("ownerType", args.ownerType as any).eq("ownerId", args.ownerId as any))
      .order("asc")
      .collect();
  }),
});

export const listWithUrls = query({
  args: { ownerType: v.optional(v.string()), ownerId: v.optional(v.union(v.id("videos"), v.id("modules"))) },
  handler: withErrorLogging("resources.listWithUrls", async (ctx, args) => {
    if (!args.ownerType || !args.ownerId) return [];
    const items = await ctx.db
      .query("resources")
      .withIndex("by_owner", (q: any) => q.eq("ownerType", args.ownerType as any).eq("ownerId", args.ownerId as any))
      .order("asc")
      .collect();
    const withUrls = await Promise.all(items.map(async (r: any) => ({
      ...r,
      url: await ctx.storage.getUrl(r.storageId),
    })));
    return withUrls;
  }),
});

export const deleteResource = mutation({
  args: { id: v.id("resources") },
  handler: withErrorLogging("resources.deleteResource", async (ctx, args) => {
    await ctx.db.delete(args.id);
  }),
});

export const updateResource = mutation({
  args: {
    id: v.id("resources"),
    title: v.optional(v.string()),
    kind: v.optional(v.string()),
  },
  handler: withErrorLogging("resources.updateResource", async (ctx, args) => {
    const update: Record<string, any> = {};
    if (args.title !== undefined) update.title = args.title;
    if (args.kind !== undefined) update.kind = args.kind;
    await ctx.db.patch(args.id, update);
  }),
});

// User private notes per module
export const getUserNotes = query({
  args: { moduleId: v.optional(v.id("modules")) },
  handler: withErrorLogging("resources.getUserNotes", async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const userId = identity.subject;
    if (!args.moduleId) return null;
    return await ctx.db
      .query("user_notes")
      .withIndex("by_user_module", (q: any) => q.eq("userId", userId).eq("moduleId", args.moduleId as any))
      .first();
  }),
});

export const upsertUserNotes = mutation({
  args: { moduleId: v.id("modules"), content: v.optional(v.string()) },
  handler: withErrorLogging("resources.upsertUserNotes", async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");
    const userId = identity.subject;
    const existing = await ctx.db
      .query("user_notes")
      .withIndex("by_user_module", (q: any) => q.eq("userId", userId).eq("moduleId", args.moduleId))
      .first();
    const now = Date.now();
    if (!existing) {
      const id = await ctx.db.insert("user_notes", { userId, moduleId: args.moduleId as any, content: args.content, updatedAt: now });
      return id;
    }
    await ctx.db.patch(existing._id, { content: args.content, updatedAt: now });
    return existing._id;
  }),
});


