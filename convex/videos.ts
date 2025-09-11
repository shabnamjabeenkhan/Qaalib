import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

// Create a short‑lived upload URL for video files
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    const url = await ctx.storage.generateUploadUrl();
    return url;
  },
});

// Create a video metadata row
export const createVideo = mutation({
  args: {
    slug: v.string(),
    title: v.string(),
    description: v.optional(v.string()),
    durationSec: v.optional(v.number()),
    moduleId: v.optional(v.id("modules")),
    previewUnlocked: v.optional(v.boolean()),
    order: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    // Enforce single video per module: upsert by moduleId when provided
    if (args.moduleId) {
      const existing = await ctx.db
        .query("videos")
        .withIndex("by_module", (q) => q.eq("moduleId", args.moduleId!))
        .first();
      if (existing) {
        await ctx.db.patch(existing._id, {
          slug: args.slug,
          title: args.title,
          description: args.description,
          durationSec: args.durationSec,
          previewUnlocked: args.previewUnlocked ?? existing.previewUnlocked,
          order: args.order ?? existing.order,
          updatedAt: now,
        });
        return existing._id;
      }
    }

    const videoId = await ctx.db.insert("videos", {
      slug: args.slug,
      title: args.title,
      description: args.description,
      durationSec: args.durationSec,
      previewUnlocked: args.previewUnlocked ?? false,
      order: args.order,
      moduleId: args.moduleId,
      createdAt: now,
      updatedAt: now,
    });
    return videoId;
  },
});

// Attach an uploaded asset (Convex storage) to a video
export const attachAsset = mutation({
  args: {
    videoId: v.id("videos"),
    storageId: v.id("_storage"),
    variant: v.optional(v.string()),
    posterStorageId: v.optional(v.id("_storage")),
    bytes: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    // Replace any existing assets for this video (single-master policy)
    const existingAssets = await ctx.db
      .query("video_assets")
      .withIndex("by_video", (q) => q.eq("videoId", args.videoId))
      .collect();
    for (const asset of existingAssets) {
      // Best-effort cleanup of old storage blobs
      try {
        if (asset.provider === "convex" && asset.storageId) {
          await ctx.storage.delete(asset.storageId);
        }
      } catch (e) {
        // ignore cleanup failures
      }
      await ctx.db.delete(asset._id);
    }

    const id = await ctx.db.insert("video_assets", {
      videoId: args.videoId,
      provider: "convex",
      variant: args.variant ?? "master",
      storageId: args.storageId,
      posterStorageId: args.posterStorageId,
      bytes: args.bytes,
      createdAt: Date.now(),
    });
    return id;
  },
});

// List videos (optionally by module)
export const listVideos = query({
  args: { moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, args) => {
    if (args.moduleId) {
      return await ctx.db
        .query("videos")
        .withIndex("by_module", (q) => q.eq("moduleId", args.moduleId as Id<"modules">))
        .order("asc")
        .collect();
    }
    // Fallback to all videos ordered by createdAt
    return await ctx.db.query("videos").order("asc").collect();
  },
});

// Get a video by slug and resolve a temporary URL to the stored file
export const getVideoBySlug = query({
  args: { slug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    // Allow empty string slugs to support older data; only treat undefined as "not provided"
    if (args.slug === undefined) return null;
    const slug = args.slug as string;
    const video = await ctx.db
      .query("videos")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .first();
    if (!video) return null;

    const asset = await ctx.db
      .query("video_assets")
      .withIndex("by_video", (q) => q.eq("videoId", video._id))
      .first();

    const url = asset ? await ctx.storage.getUrl(asset.storageId) : null;
    const posterUrl = asset?.posterStorageId
      ? await ctx.storage.getUrl(asset.posterStorageId)
      : null;

    return { video, url, posterUrl };
  },
});

export const updateVideo = mutation({
  args: {
    id: v.id("videos"),
    title: v.optional(v.string()),
    slug: v.optional(v.string()),
    description: v.optional(v.string()),
    previewUnlocked: v.optional(v.boolean()),
    order: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      title: args.title,
      slug: args.slug,
      description: args.description,
      previewUnlocked: args.previewUnlocked,
      order: args.order,
      updatedAt: Date.now(),
    });
  },
});

export const deleteVideo = mutation({
  args: { id: v.id("videos") },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});


