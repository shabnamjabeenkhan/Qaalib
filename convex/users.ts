import { internalMutation, mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { withErrorLogging } from "./logging";

export const findUserByToken = query({
  args: { tokenIdentifier: v.string() },
  handler: withErrorLogging("users.findUserByToken", async (ctx, args) => {
    // Get the user's identity from the auth context
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      return null;
    }

    // Check if we've already stored this identity before
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q: any) => q.eq("tokenIdentifier", identity.subject))
      .unique();

    if (user !== null) {
      return user;
    }

    return null;
  }),
});

export const upsertUser = mutation({
  handler: withErrorLogging("users.upsertUser", async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      return null;
    }

    // Check if user exists
    const existingUser = await ctx.db
      .query("users")
      .withIndex("by_token", (q: any) => q.eq("tokenIdentifier", identity.subject))
      .unique();

    if (existingUser) {
      // Update if needed
      if (
        existingUser.name !== identity.name ||
        existingUser.email !== identity.email
      ) {
        await ctx.db.patch(existingUser._id, {
          name: identity.name,
          email: identity.email,
        });
      }
      return existingUser;
    }

    // Create new user
    const userId = await ctx.db.insert("users", {
      name: identity.name,
      email: identity.email,
      tokenIdentifier: identity.subject,
    });

    await ctx.scheduler.runAfter(0, internal.sendEmails.sendWelcomeEmail, {
      email: identity.email!,
      name: identity.name!,
    });

    return await ctx.db.get(userId);
  }),
});

// Admin-only cascade delete by email. Removes the user record and all rows tied to
// the user's tokenIdentifier across related tables. External providers (e.g. Polar)
// are not affected; this only cleans Convex data.
export const adminDeleteUserByEmail = mutation({
  args: {
    email: v.string(),
    dryRun: v.optional(v.boolean()),
  },
  returns: v.object({
    userFound: v.boolean(),
    userId: v.optional(v.string()),
    tokenIdentifier: v.optional(v.string()),
    deleted: v.object({
      profiles: v.number(),
      subscriptions: v.number(),
      entitlements: v.number(),
      sms_notifications: v.number(),
      user_module_progress: v.number(),
      user_progress_events: v.number(),
      user_notes: v.number(),
      view_events: v.number(),
      forum_posts: v.number(),
      forum_replies: v.number(),
      forum_votes: v.number(),
      forum_moderation: v.number(),
      users: v.number(),
    }),
  }),
  handler: withErrorLogging("users.adminDeleteUserByEmail", async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Not authenticated");
    }

    // Basic admin allow-list like elsewhere in the codebase
    const emailsRaw =
      (process.env.VITE_ADMIN_EMAILS as string) ||
      (process.env.VITE_ADMIN_EMAIL as string) ||
      (process.env.ADMIN_EMAILS as string) ||
      (process.env.ADMIN_EMAIL as string) ||
      "admin@codeandcreed.tech";
    const admins = String(emailsRaw)
      .split(/[;,\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (!identity.email || !admins.includes(identity.email.toLowerCase())) {
      throw new Error("Forbidden");
    }

    const email = args.email.trim();
    // Find user by email using the index (exact match)
    const user = await ctx.db
      .query("users")
      .withIndex("by_email", (q: any) => q.eq("email", email))
      .unique();

    if (!user) {
      return {
        userFound: false,
        deleted: {
          profiles: 0,
          subscriptions: 0,
          entitlements: 0,
          sms_notifications: 0,
          user_module_progress: 0,
          user_progress_events: 0,
          user_notes: 0,
          view_events: 0,
          forum_posts: 0,
          forum_replies: 0,
          forum_votes: 0,
          forum_moderation: 0,
          users: 0,
        },
      } as const;
    }

    const token = user.tokenIdentifier;

    async function deleteAll<T extends { _id: any }>(rows: Array<T>): Promise<number> {
      if (args.dryRun) return rows.length;
      for (const row of rows) {
        await ctx.db.delete(row._id);
      }
      return rows.length;
    }

    // Collect rows per table using indexes
    const [
      profiles,
      subscriptions,
      entitlements,
      smsNotifications,
      ump,
      upe,
      notes,
      views,
      posts,
      replies,
      votes,
      moderations,
    ] = await Promise.all([
      ctx.db.query("profiles").withIndex("by_user", (q: any) => q.eq("userId", token)).collect(),
      ctx.db.query("subscriptions").withIndex("userId", (q: any) => q.eq("userId", token)).collect(),
      ctx.db.query("entitlements").withIndex("by_user", (q: any) => q.eq("userId", token)).collect(),
      ctx.db.query("sms_notifications").withIndex("by_user", (q: any) => q.eq("userId", token)).collect(),
      ctx.db.query("user_module_progress").withIndex("by_user", (q: any) => q.eq("userId", token)).collect(),
      ctx.db.query("user_progress_events").withIndex("by_user", (q: any) => q.eq("userId", token)).collect(),
      // requires index by_user on user_notes
      ctx.db.query("user_notes").withIndex("by_user", (q: any) => q.eq("userId", token)).collect(),
      // requires index by_user on view_events
      ctx.db.query("view_events").withIndex("by_user", (q: any) => q.eq("userId", token)).collect(),
      ctx.db.query("forum_posts").withIndex("by_author", (q: any) => q.eq("authorId", token)).collect(),
      ctx.db.query("forum_replies").withIndex("by_author", (q: any) => q.eq("authorId", token)).collect(),
      // requires index by_user on forum_votes
      ctx.db.query("forum_votes").withIndex("by_user", (q: any) => q.eq("userId", token)).collect(),
      ctx.db.query("forum_moderation").withIndex("by_moderator", (q: any) => q.eq("moderatorId", token)).collect(),
    ]);

    // Delete rows (order shouldn't matter; posts before replies not necessary since we only delete authored content)
    const [
      nProfiles,
      nSubs,
      nEnt,
      nSms,
      nUmp,
      nUpe,
      nNotes,
      nViews,
      nPosts,
      nReplies,
      nVotes,
      nMods,
    ] = await Promise.all([
      deleteAll(profiles),
      deleteAll(subscriptions),
      deleteAll(entitlements),
      deleteAll(smsNotifications),
      deleteAll(ump),
      deleteAll(upe),
      deleteAll(notes),
      deleteAll(views),
      deleteAll(posts),
      deleteAll(replies),
      deleteAll(votes),
      deleteAll(moderations),
    ]);

    let nUsers = 0;
    if (!args.dryRun) {
      await ctx.db.delete(user._id);
      nUsers = 1;
    }

    return {
      userFound: true,
      userId: user._id as any,
      tokenIdentifier: token,
      deleted: {
        profiles: nProfiles,
        subscriptions: nSubs,
        entitlements: nEnt,
        sms_notifications: nSms,
        user_module_progress: nUmp,
        user_progress_events: nUpe,
        user_notes: nNotes,
        view_events: nViews,
        forum_posts: nPosts,
        forum_replies: nReplies,
        forum_votes: nVotes,
        forum_moderation: nMods,
        users: nUsers,
      },
    } as const;
  }),
});

// Internal version without auth checks; run this from the Convex dashboard.
export const internalDeleteUserByEmail = internalMutation({
  args: {
    email: v.string(),
    dryRun: v.optional(v.boolean()),
  },
  returns: v.object({
    userFound: v.boolean(),
    userId: v.optional(v.string()),
    tokenIdentifier: v.optional(v.string()),
    deleted: v.object({
      profiles: v.number(),
      subscriptions: v.number(),
      entitlements: v.number(),
      sms_notifications: v.number(),
      user_module_progress: v.number(),
      user_progress_events: v.number(),
      user_notes: v.number(),
      view_events: v.number(),
      forum_posts: v.number(),
      forum_replies: v.number(),
      forum_votes: v.number(),
      forum_moderation: v.number(),
      users: v.number(),
    }),
  }),
  handler: withErrorLogging("users.internalDeleteUserByEmail", async (ctx, args) => {
    const email = args.email.trim();
    const user = await ctx.db
      .query("users")
      .withIndex("by_email", (q: any) => q.eq("email", email))
      .unique();

    if (!user) {
      return {
        userFound: false,
        deleted: {
          profiles: 0,
          subscriptions: 0,
          entitlements: 0,
          sms_notifications: 0,
          user_module_progress: 0,
          user_progress_events: 0,
          user_notes: 0,
          view_events: 0,
          forum_posts: 0,
          forum_replies: 0,
          forum_votes: 0,
          forum_moderation: 0,
          users: 0,
        },
      } as const;
    }

    const token = user.tokenIdentifier;

    async function deleteAll<T extends { _id: any }>(rows: Array<T>): Promise<number> {
      if (args.dryRun) return rows.length;
      for (const row of rows) {
        await ctx.db.delete(row._id);
      }
      return rows.length;
    }

    const [
      profiles,
      subscriptions,
      entitlements,
      smsNotifications,
      ump,
      upe,
      notes,
      views,
      posts,
      replies,
      votes,
      moderations,
    ] = await Promise.all([
      ctx.db.query("profiles").withIndex("by_user", (q: any) => q.eq("userId", token)).collect(),
      ctx.db.query("subscriptions").withIndex("userId", (q: any) => q.eq("userId", token)).collect(),
      ctx.db.query("entitlements").withIndex("by_user", (q: any) => q.eq("userId", token)).collect(),
      ctx.db.query("sms_notifications").withIndex("by_user", (q: any) => q.eq("userId", token)).collect(),
      ctx.db.query("user_module_progress").withIndex("by_user", (q: any) => q.eq("userId", token)).collect(),
      ctx.db.query("user_progress_events").withIndex("by_user", (q: any) => q.eq("userId", token)).collect(),
      ctx.db.query("user_notes").withIndex("by_user", (q: any) => q.eq("userId", token)).collect(),
      ctx.db.query("view_events").withIndex("by_user", (q: any) => q.eq("userId", token)).collect(),
      ctx.db.query("forum_posts").withIndex("by_author", (q: any) => q.eq("authorId", token)).collect(),
      ctx.db.query("forum_replies").withIndex("by_author", (q: any) => q.eq("authorId", token)).collect(),
      ctx.db.query("forum_votes").withIndex("by_user", (q: any) => q.eq("userId", token)).collect(),
      ctx.db.query("forum_moderation").withIndex("by_moderator", (q: any) => q.eq("moderatorId", token)).collect(),
    ]);

    const [
      nProfiles,
      nSubs,
      nEnt,
      nSms,
      nUmp,
      nUpe,
      nNotes,
      nViews,
      nPosts,
      nReplies,
      nVotes,
      nMods,
    ] = await Promise.all([
      deleteAll(profiles),
      deleteAll(subscriptions),
      deleteAll(entitlements),
      deleteAll(smsNotifications),
      deleteAll(ump),
      deleteAll(upe),
      deleteAll(notes),
      deleteAll(views),
      deleteAll(posts),
      deleteAll(replies),
      deleteAll(votes),
      deleteAll(moderations),
    ]);

    let nUsers = 0;
    if (!args.dryRun) {
      await ctx.db.delete(user._id);
      nUsers = 1;
    }

    return {
      userFound: true,
      userId: user._id as any,
      tokenIdentifier: token,
      deleted: {
        profiles: nProfiles,
        subscriptions: nSubs,
        entitlements: nEnt,
        sms_notifications: nSms,
        user_module_progress: nUmp,
        user_progress_events: nUpe,
        user_notes: nNotes,
        view_events: nViews,
        forum_posts: nPosts,
        forum_replies: nReplies,
        forum_votes: nVotes,
        forum_moderation: nMods,
        users: nUsers,
      },
    } as const;
  }),
});
