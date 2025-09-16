import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { withErrorLogging } from "./logging";

export const createChapter = mutation({
  args: {
    slug: v.string(),
    title: v.string(),
    description: v.optional(v.string()),
    order: v.optional(v.number()),
    subject: v.optional(v.string()),
    examBoard: v.optional(v.string()),
    tier: v.optional(v.string()),
  },
  handler: withErrorLogging("chapters.createChapter", async (ctx, args) => {
    const id = await ctx.db.insert(
      "chapters",
      ({
        ...args,
        createdAt: Date.now(),
      } as any)
    );
    return id;
  }),
});

export const listChapters = query({
  args: {},
  handler: withErrorLogging("chapters.listChapters", async (ctx) => {
    const chapters = await ctx.db.query("chapters").collect();
    // Sort by explicit `order` first (ascending), then by createdAt as a stable fallback
    return chapters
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

export const listChaptersWithModules = query({
  args: {},
  handler: withErrorLogging("chapters.listChaptersWithModules", async (ctx) => {
    // Get all chapters
    const chapters = await ctx.db.query("chapters").collect();

    // Get all modules
    const modules = await ctx.db.query("modules").collect();

    // Sort chapters by order
    const sortedChapters = chapters
      .slice()
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.POSITIVE_INFINITY;
        const bo = typeof b.order === "number" ? b.order : Number.POSITIVE_INFINITY;
        if (ao !== bo) return ao - bo;
        const ac = typeof a.createdAt === "number" ? a.createdAt : 0;
        const bc = typeof b.createdAt === "number" ? b.createdAt : 0;
        return ac - bc;
      });

    // Group modules by chapter and sort them
    const chaptersWithModules = sortedChapters.map((chapter: any) => {
      const chapterModules = modules
        .filter((module: any) => module.chapterId === chapter._id)
        .sort((a: any, b: any) => {
          const ao = typeof a.order === "number" ? a.order : Number.POSITIVE_INFINITY;
          const bo = typeof b.order === "number" ? b.order : Number.POSITIVE_INFINITY;
          if (ao !== bo) return ao - bo;
          const ac = typeof a.createdAt === "number" ? a.createdAt : 0;
          const bc = typeof b.createdAt === "number" ? b.createdAt : 0;
          return ac - bc;
        });

      return {
        ...chapter,
        modules: chapterModules,
      };
    });

    // Also get orphaned modules (modules without a chapter)
    const orphanedModules = modules
      .filter((module: any) => !module.chapterId)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.POSITIVE_INFINITY;
        const bo = typeof b.order === "number" ? b.order : Number.POSITIVE_INFINITY;
        if (ao !== bo) return ao - bo;
        const ac = typeof a.createdAt === "number" ? a.createdAt : 0;
        const bc = typeof b.createdAt === "number" ? b.createdAt : 0;
        return ac - bc;
      });

    return {
      chapters: chaptersWithModules,
      orphanedModules,
    };
  }),
});

export const updateChapter = mutation({
  args: {
    id: v.id("chapters"),
    title: v.optional(v.string()),
    slug: v.optional(v.string()),
    description: v.optional(v.string()),
    order: v.optional(v.number()),
  },
  handler: withErrorLogging("chapters.updateChapter", async (ctx, args) => {
    const update: Record<string, any> = {};
    if (args.title !== undefined) update.title = args.title;
    if (args.slug !== undefined) update.slug = args.slug;
    if (args.description !== undefined) update.description = args.description;
    if (args.order !== undefined) update.order = args.order;
    await ctx.db.patch(args.id, update);
  }),
});

export const deleteChapter = mutation({
  args: { id: v.id("chapters") },
  handler: withErrorLogging("chapters.deleteChapter", async (ctx, args) => {
    // First, move all modules in this chapter to orphaned (no chapter)
    const modulesInChapter = await ctx.db
      .query("modules")
      .withIndex("by_chapter", (q: any) => q.eq("chapterId", args.id))
      .collect();

    // Remove chapterId from all modules in this chapter
    for (const module of modulesInChapter) {
      await ctx.db.patch(module._id, { chapterId: undefined });
    }

    // Then delete the chapter
    await ctx.db.delete(args.id);
  }),
});

export const seedPlaceholderChapters = mutation({
  args: { count: v.number() },
  handler: withErrorLogging("chapters.seedPlaceholderChapters", async (ctx, args) => {
    const existing = await ctx.db.query("chapters").collect();
    if (existing.length >= args.count) return existing.length;
    const toCreate = args.count - existing.length;
    const ops = Array.from({ length: toCreate }).map((_, i) =>
      ctx.db.insert("chapters", {
        slug: `chapter-${existing.length + i + 1}`,
        title: `Chapter ${existing.length + i + 1}`,
        description: `This is chapter ${existing.length + i + 1}`,
        order: existing.length + i + 1,
        createdAt: Date.now(),
      })
    );
    await Promise.all(ops);
    return args.count;
  }),
});