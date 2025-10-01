import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { withErrorLogging } from "./logging";

function dateKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const list = query({
  args: {},
  handler: withErrorLogging("progress.list", async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const userId = identity.subject;
    return await ctx.db
      .query("user_module_progress")
      .withIndex("by_user", (q: any) => q.eq("userId", userId))
      .collect();
  }),
});

export const toggleComplete = mutation({
  args: { moduleId: v.id("modules") },
  handler: withErrorLogging("progress.toggleComplete", async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");
    const userId = identity.subject;

    // Check if module has any quiz (active or inactive)
    const quiz = await ctx.db
      .query("quizzes")
      .withIndex("by_module", (q: any) => q.eq("moduleId", args.moduleId))
      .first();

    if (!quiz) {
      throw new Error("This module requires a quiz to be completed. Please contact your instructor to add a quiz for this module.");
    }

    // Check if quiz is active
    if (!quiz.isActive) {
      throw new Error(`The quiz "${quiz.title}" for this module is currently disabled. Please contact your instructor.`);
    }

    // Check for passing quiz attempt
    const passingAttempt = await ctx.db
      .query("quiz_attempts")
      .withIndex("by_user_quiz", (q: any) =>
        q.eq("userId", userId).eq("quizId", quiz._id)
      )
      .filter((q: any) =>
        q.and(
          q.neq(q.field("completedAt"), null),
          q.eq(q.field("passed"), true)
        )
      )
      .first();

    if (!passingAttempt) {
      throw new Error(`Quiz "${quiz.title}" must be passed before completing this module. Please complete the quiz first.`);
    }

    const existing = await ctx.db
      .query("user_module_progress")
      .withIndex("by_user_module", (q: any) => q.eq("userId", userId).eq("moduleId", args.moduleId))
      .first();

    if (!existing) {
      const now = Date.now();
      await ctx.db.insert("user_module_progress", {
        userId,
        moduleId: args.moduleId as Id<"modules">,
        completed: true,
        percent: 100,
        startedAt: now,
        completedAt: now,
        updatedAt: now,
      });
      // Log completion event (+1)
      await ctx.db.insert("user_progress_events", {
        userId,
        moduleId: args.moduleId as Id<"modules">,
        kind: "complete",
        deltaCompleted: 1,
        createdAt: now,
        dayKey: dateKey(now),
      });
      return { completed: true };
    }

    const completed = !existing.completed;
    const nowTs = Date.now();
    await ctx.db.patch(existing._id, {
      completed,
      percent: completed ? 100 : 0,
      completedAt: completed ? nowTs : undefined,
      startedAt: existing.startedAt ?? nowTs,
      updatedAt: nowTs,
    });
    // Log event: +1 on complete, -1 on reopen
    await ctx.db.insert("user_progress_events", {
      userId,
      moduleId: args.moduleId as Id<"modules">,
      kind: completed ? "complete" : "reopen",
      deltaCompleted: completed ? 1 : -1,
      createdAt: nowTs,
      dayKey: dateKey(nowTs),
    });
    return { completed };
  }),
});

export const setPercent = mutation({
  args: { moduleId: v.id("modules"), percent: v.number() },
  handler: withErrorLogging("progress.setPercent", async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");
    const userId = identity.subject;

    const pct = Math.max(0, Math.min(100, Math.round(args.percent)));
    const existing = await ctx.db
      .query("user_module_progress")
      .withIndex("by_user_module", (q: any) => q.eq("userId", userId).eq("moduleId", args.moduleId))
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
      if (pct === 100) {
        await ctx.db.insert("user_progress_events", {
          userId,
          moduleId: args.moduleId as Id<"modules">,
          kind: "complete",
          deltaCompleted: 1,
          createdAt: now,
          dayKey: dateKey(now),
        });
      }
      return { percent: pct };
    }

    const wasComplete = !!(existing.completed || existing.percent === 100);
    const willBeComplete = pct === 100;

    await ctx.db.patch(existing._id, {
      percent: pct,
      completed: pct === 100 ? true : existing.completed && pct < 100 ? false : existing.completed,
      completedAt: pct === 100 ? (existing.completedAt ?? now) : undefined,
      startedAt: existing.startedAt ?? now,
      updatedAt: now,
    });

    // Emit completion/reopen events if crossing the 100% threshold
    if (willBeComplete && !wasComplete) {
      await ctx.db.insert("user_progress_events", {
        userId,
        moduleId: args.moduleId as Id<"modules">,
        kind: "complete",
        deltaCompleted: 1,
        createdAt: now,
        dayKey: dateKey(now),
      });
    } else if (!willBeComplete && wasComplete) {
      await ctx.db.insert("user_progress_events", {
        userId,
        moduleId: args.moduleId as Id<"modules">,
        kind: "reopen",
        deltaCompleted: -1,
        createdAt: now,
        dayKey: dateKey(now),
      });
    }
    return { percent: pct };
  }),
});

export const overview = query({
  args: {},
  handler: withErrorLogging("progress.overview", async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const userId = identity.subject;

    const totalModules = await ctx.db.query("modules").collect();
    const totalCount = totalModules.length;

    const progress = await ctx.db
      .query("user_module_progress")
      .withIndex("by_user", (q: any) => q.eq("userId", userId))
      .collect();

    const completedCount = (progress as any[]).filter((p: any) => p.completed || p.percent === 100).length;
    const overallPercent = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

    // Velocity using EWMA over daily completion deltas
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const lookbackDays = 60; // consider the last ~2 months of activity
    const halfLifeDays = 7; // recent week counts most
    const startWindow = now - lookbackDays * dayMs;
    const events = await ctx.db
      .query("user_progress_events")
      .withIndex("by_user", (q: any) => q.eq("userId", userId))
      .collect();
    const windowEvents = (events as any[]).filter((e: any) => e.createdAt >= startWindow && e.createdAt <= now);

    // Build per-day net delta map within the lookback
    const deltaByDay: Record<string, number> = {};
    for (const e of windowEvents) {
      const k = e.dayKey ?? dateKey(e.createdAt);
      deltaByDay[k] = (deltaByDay[k] || 0) + (e.deltaCompleted ?? 0);
    }

    // EWMA smoothing: alpha derived from half-life (per day sampling)
    const retention = Math.pow(0.5, 1 / halfLifeDays); // fraction retained per day
    const alpha = 1 - retention; // smoothing factor
    let ewma = 0;
    // iterate oldest -> newest so recent days influence final value most
    for (let i = lookbackDays - 1; i >= 0; i--) {
      const ts = now - i * dayMs;
      const k = dateKey(ts);
      const delta = deltaByDay[k] || 0; // modules completed that day (can be negative on reopen)
      ewma = alpha * delta + (1 - alpha) * ewma;
    }
    let modulesPerDay = Math.max(0, ewma);
    const velocityWindowDays = lookbackDays;

    const remaining = Math.max(0, totalCount - completedCount);
    // If nothing remains, ETA is today (0 days)
    const etaDays = remaining === 0 ? 0 : modulesPerDay > 0 ? Math.ceil(remaining / modulesPerDay) : null;
    const etaDate =
      etaDays !== null
        ? new Date(now + (etaDays || 0) * 24 * 60 * 60 * 1000).toISOString()
        : null;

    return {
      totalModules: totalCount,
      completedModules: completedCount,
      overallPercent,
      modulesPerDay,
      velocityWindowDays,
      velocityMethod: "ewma",
      velocityHalfLifeDays: halfLifeDays,
      velocityLookbackDays: lookbackDays,
      remaining,
      etaDays,
      etaDate,
    };
  }),
});

export const burndown = query({
  args: { days: v.optional(v.number()) },
  handler: withErrorLogging("progress.burndown", async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const userId = identity.subject;
    const days = args.days ?? 30;

    const totalModules = await ctx.db.query("modules").collect();
    const total = totalModules.length;

    const now = Date.now();
    const start = now - days * 24 * 60 * 60 * 1000;

    // Pull events for user
    const events = await ctx.db
      .query("user_progress_events")
      .withIndex("by_user", (q: any) => q.eq("userId", userId))
      .collect();

    // Baseline completed count before window = sum of deltas before start
    const baselineCompleted = (events as any[])
      .filter((e: any) => e.createdAt < start)
      .reduce((sum: number, e: any) => sum + (e.deltaCompleted ?? 0), 0);

    // Build per-day net delta within window
    const deltaByDay: Record<string, number> = {};
    for (const e of events as any[]) {
      if (e.createdAt >= start && e.createdAt <= now) {
        const k = e.dayKey ?? dateKey(e.createdAt);
        deltaByDay[k] = (deltaByDay[k] || 0) + (e.deltaCompleted ?? 0);
      }
    }

    // Build series from start..now applying net deltas (complete reduces remaining, reopen increases)
    const series: { date: string; remaining: number }[] = [];
    let remaining = Math.max(0, Math.min(total, total - baselineCompleted));
    for (let i = days; i >= 0; i--) {
      const ts = start + i * 24 * 60 * 60 * 1000;
      const k = dateKey(ts);
      const delta = deltaByDay[k] || 0; // positive: more completed, negative: reopened
      remaining = Math.max(0, Math.min(total, remaining - delta));
      series.push({ date: k, remaining });
    }
    return series;
  }),
});

// Per-day completions (positive-only), for progress charts
export const dailyCompletions = query({
  args: { days: v.optional(v.number()) },
  handler: withErrorLogging("progress.dailyCompletions", async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [] as { date: string; completed: number }[];
    const userId = identity.subject;
    const days = args.days ?? 30;

    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const start = now - days * dayMs;

    const events = await ctx.db
      .query("user_progress_events")
      .withIndex("by_user", (q: any) => q.eq("userId", userId))
      .collect();

    // Baseline completed count before the window
    const baselineCompleted = (events as any[])
      .filter((e: any) => e.createdAt < start)
      .reduce((sum: number, e: any) => sum + (e.deltaCompleted ?? 0), 0);

    // Net deltas within the window (include negatives so net increases are correct)
    const deltaByDay: Record<string, number> = {};
    for (const e of events) {
      if (e.createdAt >= start && e.createdAt <= now) {
        const k = e.dayKey ?? dateKey(e.createdAt);
        deltaByDay[k] = (deltaByDay[k] || 0) + (e.deltaCompleted ?? 0);
      }
    }

    const series: { date: string; completed: number }[] = [];
    let prevCompleted = baselineCompleted;
    for (let i = 0; i <= days; i++) {
      const ts = start + i * dayMs;
      const k = dateKey(ts);
      const delta = deltaByDay[k] || 0;
      const todayCompleted = prevCompleted + delta;
      // Daily new completions are increases vs. previous day; negatives are clamped to 0
      const dailyIncrease = Math.max(0, todayCompleted - prevCompleted);
      series.push({ date: k, completed: dailyIncrease });
      prevCompleted = todayCompleted;
    }
    return series;
  }),
});


// Admin: aggregate progress for all students
export const adminStudents = query({
  args: {},
  handler: withErrorLogging("progress.adminStudents", async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [] as any[];

    // Basic admin gate (MVP): allow only configured admin email
    const emailsRaw = (process.env.VITE_ADMIN_EMAILS as string) || (process.env.VITE_ADMIN_EMAIL as string) || (process.env.ADMIN_EMAILS as string) || (process.env.ADMIN_EMAIL as string) || "admin@codeandcreed.tech";
    const admins = String(emailsRaw)
      .split(/[;,\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    // identity.email may be undefined depending on provider; fail closed
    if (!identity.email || !admins.includes(identity.email.toLowerCase())) {
      return [] as any[];
    }

    const [users, allModules] = await Promise.all([
      ctx.db.query("users").collect(),
      ctx.db.query("modules").collect(),
    ]);
    const totalModules = allModules.length;

    // Helper to compute overview for a single user (re-uses logic from overview)
    async function computeForUser(userId: string) {
      const [progress, profile, events] = await Promise.all([
        ctx.db.query("user_module_progress").withIndex("by_user", (q: any) => q.eq("userId", userId)).collect(),
        ctx.db.query("profiles").withIndex("by_user", (q: any) => q.eq("userId", userId)).unique(),
        ctx.db.query("user_progress_events").withIndex("by_user", (q: any) => q.eq("userId", userId)).collect(),
      ]);

      const completedCount = (progress as any[]).filter((p: any) => p.completed || p.percent === 100).length;
      const overallPercent = totalModules === 0 ? 0 : Math.round((completedCount / totalModules) * 100);

      // Velocity/ETA (EWMA as in overview)
      const now = Date.now();
      const dayMs = 24 * 60 * 60 * 1000;
      const lookbackDays = 60;
      const startWindow = now - lookbackDays * dayMs;
      const windowEvents = (events as any[]).filter((e: any) => e.createdAt >= startWindow && e.createdAt <= now);
      const deltaByDay: Record<string, number> = {};
      for (const e of windowEvents) {
        const k = e.dayKey ?? dateKey(e.createdAt);
        deltaByDay[k] = (deltaByDay[k] || 0) + (e.deltaCompleted ?? 0);
      }
      const retention = Math.pow(0.5, 1 / 7); // half-life 7 days
      const alpha = 1 - retention;
      let ewma = 0;
      for (let i = lookbackDays - 1; i >= 0; i--) {
        const ts = now - i * dayMs;
        const k = dateKey(ts);
        const delta = deltaByDay[k] || 0;
        ewma = alpha * delta + (1 - alpha) * ewma;
      }
      const modulesPerDay = Math.max(0, ewma);
      const remaining = Math.max(0, totalModules - completedCount);
      const etaDays = remaining === 0 ? 0 : modulesPerDay > 0 ? Math.ceil(remaining / modulesPerDay) : null;
      const etaDate =
        etaDays !== null ? new Date(now + (etaDays || 0) * 24 * 60 * 60 * 1000).toISOString() : null;

      return {
        userId,
        profile,
        completedModules: completedCount,
        totalModules,
        overallPercent,
        modulesPerDay,
        remaining,
        etaDays,
        etaDate,
      };
    }

    const results: any[] = [];
    for (const u of users) {
      const row = await computeForUser(u.tokenIdentifier);
      // Avoid duplicate userId field from row
      const { userId: _ignored, ...rest } = row as any;
      results.push({
        userId: u.tokenIdentifier,
        name: u.name ?? "Untitled",
        email: u.email ?? "",
        ...rest,
      });
    }

    return results;
  }),
});

// Admin: detail for a specific student
export const adminStudentDetail = query({
  args: { userId: v.string() },
  handler: withErrorLogging("progress.adminStudentDetail", async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const emailsRaw = (process.env.VITE_ADMIN_EMAILS as string) || (process.env.VITE_ADMIN_EMAIL as string) || (process.env.ADMIN_EMAILS as string) || (process.env.ADMIN_EMAIL as string) || "admin@codeandcreed.tech";
    const admins = String(emailsRaw)
      .split(/[;,\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (!identity.email || !admins.includes(identity.email.toLowerCase())) return null;

    const [allModules, profile, events, progress] = await Promise.all([
      ctx.db.query("modules").collect(),
      ctx.db.query("profiles").withIndex("by_user", (q: any) => q.eq("userId", args.userId)).unique(),
      ctx.db.query("user_progress_events").withIndex("by_user", (q: any) => q.eq("userId", args.userId)).collect(),
      ctx.db.query("user_module_progress").withIndex("by_user", (q: any) => q.eq("userId", args.userId)).collect(),
    ]);
    const totalModules = allModules.length;
    const completedCount = (progress as any[]).filter((p: any) => p.completed || p.percent === 100).length;
    const overallPercent = totalModules === 0 ? 0 : Math.round((completedCount / totalModules) * 100);

    // Velocity/ETA
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const lookbackDays = 60;
    const startWindow = now - lookbackDays * dayMs;
    const windowEvents = (events as any[]).filter((e: any) => e.createdAt >= startWindow && e.createdAt <= now);
    const deltaByDay: Record<string, number> = {};
    for (const e of windowEvents) {
      const k = e.dayKey ?? dateKey(e.createdAt);
      deltaByDay[k] = (deltaByDay[k] || 0) + (e.deltaCompleted ?? 0);
    }
    const retention = Math.pow(0.5, 1 / 7);
    const alpha = 1 - retention;
    let ewma = 0;
    for (let i = lookbackDays - 1; i >= 0; i--) {
      const ts = now - i * dayMs;
      const k = dateKey(ts);
      const delta = deltaByDay[k] || 0;
      ewma = alpha * delta + (1 - alpha) * ewma;
    }
    const modulesPerDay = Math.max(0, ewma);
    const remaining = Math.max(0, totalModules - completedCount);
    const etaDays = remaining === 0 ? 0 : modulesPerDay > 0 ? Math.ceil(remaining / modulesPerDay) : null;
    const etaDate = etaDays !== null ? new Date(now + (etaDays || 0) * dayMs).toISOString() : null;

    // Per-module breakdown
    const byModule: Record<string, any> = {};
    for (const p of progress) byModule[p.moduleId] = p;
    const modules = (allModules as any[])
      .sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0))
      .map((m: any) => {
        const p = byModule[m._id as any];
        const completed = !!(p?.completed || p?.percent === 100);
        const percent = p?.percent ?? (completed ? 100 : 0);
        return { moduleId: m._id, title: m.title, subject: m.subject, order: m.order, completed, percent };
      });

    return {
      userId: args.userId,
      profile,
      totalModules,
      completedModules: completedCount,
      overallPercent,
      modulesPerDay,
      remaining,
      etaDays,
      etaDate,
      modules,
    };
  }),
});

// Admin: daily completions for a specific student
export const adminDailyCompletions = query({
  args: { userId: v.string(), days: v.optional(v.number()) },
  handler: withErrorLogging("progress.adminDailyCompletions", async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [] as { date: string; completed: number }[];
    const emailsRaw = (process.env.VITE_ADMIN_EMAILS as string) || (process.env.VITE_ADMIN_EMAIL as string) || (process.env.ADMIN_EMAILS as string) || (process.env.ADMIN_EMAIL as string) || "admin@codeandcreed.tech";
    const admins = String(emailsRaw)
      .split(/[;,\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (!identity.email || !admins.includes(identity.email.toLowerCase())) return [] as { date: string; completed: number }[];

    const days = args.days ?? 30;
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const start = now - days * dayMs;
    const events = await ctx.db
      .query("user_progress_events")
      .withIndex("by_user", (q: any) => q.eq("userId", args.userId))
      .collect();

    const baselineCompleted = (events as any[])
      .filter((e: any) => e.createdAt < start)
      .reduce((sum: number, e: any) => sum + (e.deltaCompleted ?? 0), 0);

    const deltaByDay: Record<string, number> = {};
    for (const e of events as any[]) {
      if (e.createdAt >= start && e.createdAt <= now) {
        const k = e.dayKey ?? dateKey(e.createdAt);
        deltaByDay[k] = (deltaByDay[k] || 0) + (e.deltaCompleted ?? 0);
      }
    }

    const series: { date: string; completed: number }[] = [];
    let prevCompleted = baselineCompleted;
    for (let i = 0; i <= days; i++) {
      const ts = start + i * dayMs;
      const k = dateKey(ts);
      const delta = deltaByDay[k] || 0;
      const todayCompleted = prevCompleted + delta;
      const dailyIncrease = Math.max(0, todayCompleted - prevCompleted);
      series.push({ date: k, completed: dailyIncrease });
      prevCompleted = todayCompleted;
    }
    return series;
  }),
});

// Check if a user can complete a module (quiz validation)
export const canCompleteModule = query({
  args: { moduleId: v.id("modules") },
  handler: withErrorLogging("progress.canCompleteModule", async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return { canComplete: false, reason: "Not authenticated" };
    const userId = identity.subject;

    // Check if module has any quiz (active or inactive)
    const quiz = await ctx.db
      .query("quizzes")
      .withIndex("by_module", (q: any) => q.eq("moduleId", args.moduleId))
      .first();

    if (!quiz) {
      return {
        canComplete: false,
        reason: "This module requires a quiz to be completed. Please contact your instructor to add a quiz for this module."
      };
    }

    // Check if quiz is active
    if (!quiz.isActive) {
      return {
        canComplete: false,
        reason: `The quiz "${quiz.title}" for this module is currently disabled. Please contact your instructor.`
      };
    }

    // Check for passing quiz attempt
    const passingAttempt = await ctx.db
      .query("quiz_attempts")
      .withIndex("by_user_quiz", (q: any) =>
        q.eq("userId", userId).eq("quizId", quiz._id)
      )
      .filter((q: any) =>
        q.and(
          q.neq(q.field("completedAt"), null),
          q.eq(q.field("passed"), true)
        )
      )
      .first();

    if (!passingAttempt) {
      return {
        canComplete: false,
        reason: `Quiz "${quiz.title}" must be passed before completing this module`,
        quiz: {
          _id: quiz._id,
          title: quiz.title,
          description: quiz.description,
          passingScore: quiz.passingScore,
        }
      };
    }

    return { canComplete: true, reason: null };
  }),
});

