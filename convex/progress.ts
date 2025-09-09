import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

function dateKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const userId = identity.subject;
    return await ctx.db
      .query("user_module_progress")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
  },
});

export const toggleComplete = mutation({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");
    const userId = identity.subject;

    const existing = await ctx.db
      .query("user_module_progress")
      .withIndex("by_user_module", (q) => q.eq("userId", userId).eq("moduleId", args.moduleId))
      .first();

    const now = Date.now();
    if (!existing) {
      await ctx.db.insert("user_module_progress", {
        userId,
        moduleId: args.moduleId as Id<"modules">,
        completed: true,
        percent: 100,
        startedAt: now,
        completedAt: now,
        updatedAt: now,
      });
      return { completed: true };
    }

    const completed = !existing.completed;
    await ctx.db.patch(existing._id, {
      completed,
      percent: completed ? 100 : (existing.percent && existing.percent > 100 ? 0 : (existing.percent ?? 0)),
      completedAt: completed ? now : undefined,
      startedAt: existing.startedAt ?? now,
      updatedAt: now,
    });
    return { completed };
  },
});

export const setPercent = mutation({
  args: { moduleId: v.id("modules"), percent: v.number() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");
    const userId = identity.subject;

    const pct = Math.max(0, Math.min(100, Math.round(args.percent)));
    const existing = await ctx.db
      .query("user_module_progress")
      .withIndex("by_user_module", (q) => q.eq("userId", userId).eq("moduleId", args.moduleId))
      .first();
    const now = Date.now();

    if (!existing) {
      await ctx.db.insert("user_module_progress", {
        userId,
        moduleId: args.moduleId as Id<"modules">,
        completed: pct === 100,
        percent: pct,
        startedAt: now,
        completedAt: pct === 100 ? now : undefined,
        updatedAt: now,
      });
      return { percent: pct };
    }

    await ctx.db.patch(existing._id, {
      percent: pct,
      completed: pct === 100 ? true : existing.completed && pct < 100 ? false : existing.completed,
      completedAt: pct === 100 ? (existing.completedAt ?? now) : undefined,
      startedAt: existing.startedAt ?? now,
      updatedAt: now,
    });
    return { percent: pct };
  },
});

export const overview = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const userId = identity.subject;

    const totalModules = await ctx.db.query("modules").collect();
    const totalCount = totalModules.length;

    const progress = await ctx.db
      .query("user_module_progress")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const completedCount = progress.filter((p) => p.completed || p.percent === 100).length;
    const overallPercent = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

    // Velocity: completions per day over the last 14 days
    const now = Date.now();
    const startWindow = now - 14 * 24 * 60 * 60 * 1000;
    const recent = progress
      .filter((p) => (p.completedAt ?? 0) >= startWindow)
      .map((p) => dateKey(p.completedAt!));

    const perDay: Record<string, number> = {};
    for (const key of recent) perDay[key] = (perDay[key] || 0) + 1;
    const days = Object.keys(perDay).length || 1;
    const modulesPerDay = Object.values(perDay).reduce((a, b) => a + b, 0) / days;

    const remaining = Math.max(0, totalCount - completedCount);
    const etaDays = modulesPerDay > 0 ? Math.ceil(remaining / modulesPerDay) : null;
    const etaDate = etaDays ? new Date(now + etaDays * 24 * 60 * 60 * 1000).toISOString() : null;

    return {
      totalModules: totalCount,
      completedModules: completedCount,
      overallPercent,
      modulesPerDay,
      remaining,
      etaDays,
      etaDate,
    };
  },
});

export const burndown = query({
  args: { days: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const userId = identity.subject;
    const days = args.days ?? 30;

    const totalModules = await ctx.db.query("modules").collect();
    const total = totalModules.length;

    const progress = await ctx.db
      .query("user_module_progress")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const now = Date.now();
    const start = now - days * 24 * 60 * 60 * 1000;

    // Count completions by day within window
    const counts: Record<string, number> = {};
    for (const p of progress) {
      if (p.completedAt && p.completedAt >= start && p.completedAt <= now) {
        const k = dateKey(p.completedAt);
        counts[k] = (counts[k] || 0) + 1;
      }
    }

    // Build series from start..now
    const series: { date: string; remaining: number }[] = [];
    let remaining = total;
    // Initialize remaining at start by subtracting any completions before start
    const completedBeforeStart = progress.filter((p) => (p.completedAt ?? 0) < start && (p.completed || p.percent === 100)).length;
    remaining = Math.max(0, total - completedBeforeStart);

    for (let i = days; i >= 0; i--) {
      const ts = start + i * 24 * 60 * 60 * 1000;
      const k = dateKey(ts);
      const completedToday = counts[k] || 0;
      remaining = Math.max(0, remaining - completedToday);
      series.push({ date: k, remaining });
    }
    return series;
  },
});


