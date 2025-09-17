import { internalMutation, mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { withErrorLogging } from "./logging";

export const findUserByToken = query({
  args: { tokenIdentifier: v.string() },
  handler: withErrorLogging("users.findUserByToken", async (ctx, args) => {
    // Look up by the provided tokenIdentifier (subject)
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q: any) => q.eq("tokenIdentifier", args.tokenIdentifier))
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

    // 1) Try by tokenIdentifier (subject)
    const existingByToken = await ctx.db
      .query("users")
      .withIndex("by_token", (q: any) => q.eq("tokenIdentifier", identity.subject))
      .unique();

    if (existingByToken) {
      if (existingByToken.name !== identity.name || existingByToken.email !== identity.email) {
        await ctx.db.patch(existingByToken._id, { name: identity.name, email: identity.email });
      }
      return existingByToken;
    }

    // 2) Merge by email if a user exists with same email but different subject
    const email = identity.email?.trim().toLowerCase();
    let mergedUser = null as any;
    if (email) {
      const existingByEmail = await ctx.db
        .query("users")
        .withIndex("by_email", (q: any) => q.eq("email", email))
        .unique();

      if (existingByEmail) {
        const oldSubject = existingByEmail.tokenIdentifier as string;
        const newSubject = identity.subject as string;

        // Patch the user row to the new subject + latest profile fields
        await ctx.db.patch(existingByEmail._id, {
          tokenIdentifier: newSubject,
          name: identity.name,
          email: identity.email,
        });

        // Cascade update related tables from oldSubject -> newSubject
        async function relinkAll() {
          // subscriptions
          for await (const row of ctx.db
            .query("subscriptions")
            .withIndex("userId", (q: any) => q.eq("userId", oldSubject))) {
            await ctx.db.patch(row._id, { userId: newSubject });
          }
          // profiles
          for await (const row of ctx.db
            .query("profiles")
            .withIndex("by_user", (q: any) => q.eq("userId", oldSubject))) {
            await ctx.db.patch(row._id, { userId: newSubject });
          }
          // entitlements
          for await (const row of ctx.db
            .query("entitlements")
            .withIndex("by_user", (q: any) => q.eq("userId", oldSubject))) {
            await ctx.db.patch(row._id, { userId: newSubject });
          }
          // sms_notifications
          for await (const row of ctx.db
            .query("sms_notifications")
            .withIndex("by_user", (q: any) => q.eq("userId", oldSubject))) {
            await ctx.db.patch(row._id, { userId: newSubject });
          }
          // user_module_progress
          for await (const row of ctx.db
            .query("user_module_progress")
            .withIndex("by_user", (q: any) => q.eq("userId", oldSubject))) {
            await ctx.db.patch(row._id, { userId: newSubject });
          }
          // user_progress_events
          for await (const row of ctx.db
            .query("user_progress_events")
            .withIndex("by_user", (q: any) => q.eq("userId", oldSubject))) {
            await ctx.db.patch(row._id, { userId: newSubject });
          }
          // user_notes
          for await (const row of ctx.db
            .query("user_notes")
            .withIndex("by_user", (q: any) => q.eq("userId", oldSubject))) {
            await ctx.db.patch(row._id, { userId: newSubject });
          }
          // view_events
          for await (const row of ctx.db
            .query("view_events")
            .withIndex("by_user", (q: any) => q.eq("userId", oldSubject))) {
            await ctx.db.patch(row._id, { userId: newSubject });
          }
          // forum_posts (authorId)
          for await (const row of ctx.db
            .query("forum_posts")
            .withIndex("by_author", (q: any) => q.eq("authorId", oldSubject))) {
            await ctx.db.patch(row._id, { authorId: newSubject });
          }
          // forum_replies (authorId)
          for await (const row of ctx.db
            .query("forum_replies")
            .withIndex("by_author", (q: any) => q.eq("authorId", oldSubject))) {
            await ctx.db.patch(row._id, { authorId: newSubject });
          }
          // forum_votes (userId)
          for await (const row of ctx.db
            .query("forum_votes")
            .withIndex("by_user", (q: any) => q.eq("userId", oldSubject))) {
            await ctx.db.patch(row._id, { userId: newSubject });
          }
          // forum_moderation (moderatorId)
          for await (const row of ctx.db
            .query("forum_moderation")
            .withIndex("by_moderator", (q: any) => q.eq("moderatorId", oldSubject))) {
            await ctx.db.patch(row._id, { moderatorId: newSubject });
          }
        }

        await relinkAll();
        mergedUser = await ctx.db.get(existingByEmail._id);
        return mergedUser;
      }
    }

    // 3) Create a new user
    const userId = await ctx.db.insert("users", {
      name: identity.name,
      email: identity.email,
      tokenIdentifier: identity.subject,
    });

    // Only schedule welcome email if emailing is enabled and configured
    const emailEnabled =
      (process.env.EMAIL_ENABLED ?? "") !== "false" &&
      (process.env.RESEND_ENABLED ?? "") !== "false" &&
      !!process.env.RESEND_API_KEY;
    if (emailEnabled) {
      await ctx.scheduler.runAfter(0, internal.sendEmails.sendWelcomeEmail, {
        email: identity.email!,
        name: identity.name!,
      });
    }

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

// Admin tool to relink all rows from an old subject to a new subject
export const adminRelinkUserSubject = mutation({
  args: {
    oldSubject: v.string(),
    newSubject: v.string(),
  },
  returns: v.object({
    updated: v.object({
      subscriptions: v.number(),
      profiles: v.number(),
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
      userRow: v.number(),
    }),
  }),
  handler: withErrorLogging("users.adminRelinkUserSubject", async (ctx, args) => {
    const { oldSubject, newSubject } = args;

    let nSubs = 0, nProfiles = 0, nEnt = 0, nSms = 0, nUmp = 0, nUpe = 0, nNotes = 0, nViews = 0, nPosts = 0, nReplies = 0, nVotes = 0, nMods = 0, nUserRow = 0;

    // Update main user row if present
    const existingByToken = await ctx.db
      .query("users")
      .withIndex("by_token", (q: any) => q.eq("tokenIdentifier", oldSubject))
      .unique();
    if (existingByToken) {
      await ctx.db.patch(existingByToken._id, { tokenIdentifier: newSubject });
      nUserRow = 1;
    }

    async function forEachPatch<T>(iter: AsyncIterable<T>, patch: (row: any) => Promise<void>): Promise<number> {
      let n = 0;
      for await (const row of iter as any) {
        await patch(row);
        n++;
      }
      return n;
    }

    nSubs = await forEachPatch(
      ctx.db.query("subscriptions").withIndex("userId", (q: any) => q.eq("userId", oldSubject)),
      (row) => ctx.db.patch(row._id, { userId: newSubject }),
    );
    nProfiles = await forEachPatch(
      ctx.db.query("profiles").withIndex("by_user", (q: any) => q.eq("userId", oldSubject)),
      (row) => ctx.db.patch(row._id, { userId: newSubject }),
    );
    nEnt = await forEachPatch(
      ctx.db.query("entitlements").withIndex("by_user", (q: any) => q.eq("userId", oldSubject)),
      (row) => ctx.db.patch(row._id, { userId: newSubject }),
    );
    nSms = await forEachPatch(
      ctx.db.query("sms_notifications").withIndex("by_user", (q: any) => q.eq("userId", oldSubject)),
      (row) => ctx.db.patch(row._id, { userId: newSubject }),
    );
    nUmp = await forEachPatch(
      ctx.db.query("user_module_progress").withIndex("by_user", (q: any) => q.eq("userId", oldSubject)),
      (row) => ctx.db.patch(row._id, { userId: newSubject }),
    );
    nUpe = await forEachPatch(
      ctx.db.query("user_progress_events").withIndex("by_user", (q: any) => q.eq("userId", oldSubject)),
      (row) => ctx.db.patch(row._id, { userId: newSubject }),
    );
    nNotes = await forEachPatch(
      ctx.db.query("user_notes").withIndex("by_user", (q: any) => q.eq("userId", oldSubject)),
      (row) => ctx.db.patch(row._id, { userId: newSubject }),
    );
    nViews = await forEachPatch(
      ctx.db.query("view_events").withIndex("by_user", (q: any) => q.eq("userId", oldSubject)),
      (row) => ctx.db.patch(row._id, { userId: newSubject }),
    );
    nPosts = await forEachPatch(
      ctx.db.query("forum_posts").withIndex("by_author", (q: any) => q.eq("authorId", oldSubject)),
      (row) => ctx.db.patch(row._id, { authorId: newSubject }),
    );
    nReplies = await forEachPatch(
      ctx.db.query("forum_replies").withIndex("by_author", (q: any) => q.eq("authorId", oldSubject)),
      (row) => ctx.db.patch(row._id, { authorId: newSubject }),
    );
    nVotes = await forEachPatch(
      ctx.db.query("forum_votes").withIndex("by_user", (q: any) => q.eq("userId", oldSubject)),
      (row) => ctx.db.patch(row._id, { userId: newSubject }),
    );
    nMods = await forEachPatch(
      ctx.db.query("forum_moderation").withIndex("by_moderator", (q: any) => q.eq("moderatorId", oldSubject)),
      (row) => ctx.db.patch(row._id, { moderatorId: newSubject }),
    );

    return {
      updated: {
        subscriptions: nSubs,
        profiles: nProfiles,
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
        userRow: nUserRow,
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
