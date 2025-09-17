import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { withErrorLogging } from "./logging";

export const get = query({
  args: {},
  handler: withErrorLogging("profiles.get", async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q: any) => q.eq("userId", identity.subject))
      .unique();

    return profile;
  }),
});

export const upsertOnboarding = mutation({
  args: {
    examBoard: v.optional(v.string()),
    pathway: v.optional(v.string()),
    onboardingComplete: v.optional(v.boolean()),
    phone: v.optional(v.string()),
    smsOptIn: v.optional(v.boolean()),
  },
  handler: withErrorLogging("profiles.upsertOnboarding", async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const existing = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q: any) => q.eq("userId", identity.subject))
      .unique();

    const computedComplete =
      args.onboardingComplete === true ||
      !!((args.examBoard ?? existing?.examBoard) && (args.pathway ?? existing?.pathway));

    const payload = {
      userId: identity.subject,
      examBoard: args.examBoard ?? existing?.examBoard,
      pathway: args.pathway ?? existing?.pathway,
      onboardingComplete: computedComplete || existing?.onboardingComplete === true,
      phone: args.phone,
      smsOptIn: !!args.phone && args.smsOptIn === true,
      updatedAt: Date.now(),
      createdAt: existing?.createdAt ?? Date.now(),
    } as const;

    if (existing) {
      await ctx.db.patch(existing._id, payload as any);
      return await ctx.db.get(existing._id);
    }

    const id = await ctx.db.insert("profiles", payload as any);
    return await ctx.db.get(id);
  }),
});


