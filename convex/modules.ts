import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { withErrorLogging } from "./logging";

export const createModule = mutation({
  args: {
    slug: v.string(),
    title: v.string(),
    order: v.optional(v.number()),
    subject: v.optional(v.string()),
    examBoard: v.optional(v.string()),
    tier: v.optional(v.string()),
    previewUnlocked: v.optional(v.boolean()),
  },
  handler: withErrorLogging("modules.createModule", async (ctx, args) => {
    const id = await ctx.db.insert(
      "modules",
      ({
        ...args,
        createdAt: Date.now(),
      } as any)
    );
    return id;
  }),
});

export const listModules = query({
  args: {},
  handler: withErrorLogging("modules.listModules", async (ctx) => {
    const mods = await ctx.db.query("modules").collect();
    // Sort by explicit `order` first (ascending), then by createdAt as a stable fallback
    return mods
      .slice()
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.POSITIVE_INFINITY;
        const bo = typeof b.order === "number" ? b.order : Number.POSITIVE_INFINITY;
        if (ao !== bo) return ao - bo;
        const ac = typeof a.createdAt === "number" ? a.createdAt : 0;
        const bc = typeof b.createdAt === "number" ? b.createdAt : 0;
        return ac - bc;
      });
  }),
});

export const updateModule = mutation({
  args: {
    id: v.id("modules"),
    title: v.optional(v.string()),
    slug: v.optional(v.string()),
    order: v.optional(v.number()),
    previewUnlocked: v.optional(v.boolean()),
  },
  handler: withErrorLogging("modules.updateModule", async (ctx, args) => {
    const update: Record<string, any> = {};
    if (args.title !== undefined) update.title = args.title;
    if (args.slug !== undefined) update.slug = args.slug;
    if (args.order !== undefined) update.order = args.order;
    if (args.previewUnlocked !== undefined) update.previewUnlocked = args.previewUnlocked;
    await ctx.db.patch(args.id, update);
  }),
});

export const deleteModule = mutation({
  args: { id: v.id("modules") },
  handler: withErrorLogging("modules.deleteModule", async (ctx, args) => {
    await ctx.db.delete(args.id);
  }),
});

export const seedPlaceholders = mutation({
  args: { count: v.number() },
  handler: withErrorLogging("modules.seedPlaceholders", async (ctx, args) => {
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
  }),
});


