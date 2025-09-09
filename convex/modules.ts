import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const createModule = mutation({
  args: {
    slug: v.string(),
    title: v.string(),
    order: v.optional(v.number()),
    subject: v.optional(v.string()),
    examBoard: v.optional(v.string()),
    tier: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const id = await ctx.db.insert("modules", {
      ...args,
      createdAt: Date.now(),
    });
    return id;
  },
});

export const listModules = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("modules").order("asc").collect();
  },
});

export const updateModule = mutation({
  args: {
    id: v.id("modules"),
    title: v.optional(v.string()),
    slug: v.optional(v.string()),
    order: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      title: args.title,
      slug: args.slug,
      order: args.order,
    });
  },
});

export const deleteModule = mutation({
  args: { id: v.id("modules") },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});

export const seedPlaceholders = mutation({
  args: { count: v.number() },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query("modules").collect();
    if (existing.length >= args.count) return existing.length;
    const toCreate = args.count - existing.length;
    const ops = Array.from({ length: toCreate }).map((_, i) =>
      ctx.db.insert("modules", {
        slug: `module-${existing.length + i + 1}`,
        title: `Module ${existing.length + i + 1}`,
        order: existing.length + i + 1,
        createdAt: Date.now(),
      })
    );
    await Promise.all(ops);
    return args.count;
  },
});


