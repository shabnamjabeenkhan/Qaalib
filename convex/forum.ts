import { v, ConvexError } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { getId } from "./utils";

// Built-in profanity filter - works in Convex environment
const profanityWords = [
  'fuck', 'shit', 'damn', 'bitch', 'ass', 'hell', 'crap', 'piss', 'bastard', 'whore',
  'slut', 'retard', 'faggot', 'nigger', 'cunt', 'cock', 'dick', 'pussy', 'tits', 'boobs',
  'spam', 'scam', 'inappropriate', 'hate', 'kill', 'die', 'stupid', 'idiot'
];

// Content moderation helper
const isContentAppropriate = (content: string): boolean => {
  const lowerContent = content.toLowerCase();

  // Check for profanity
  const containsProfanity = profanityWords.some(word =>
    lowerContent.includes(word)
  );

  // Additional checks for explicit content and spam
  const inappropriatePatterns = [
    // Explicit content
    /\b(xxx|porn|sex|nude|naked|explicit|adult)\b/gi,
    // Spam patterns
    /\b(buy now|click here|limited time|act now|free money|guaranteed)\b/gi,
    // Links to potentially harmful sites
    /\b(bit\.ly|tinyurl|goo\.gl)\/\w+/gi,
  ];

  const containsInappropriateContent = inappropriatePatterns.some(pattern =>
    pattern.test(content)
  );

  // Check for excessive caps (potential spam/shouting)
  const capsRatio = (content.match(/[A-Z]/g) || []).length / content.length;
  const excessiveCaps = capsRatio > 0.6 && content.length > 10;

  // Check for excessive repetition (potential spam)
  const words = content.toLowerCase().split(/\s+/);
  const wordCounts = words.reduce((counts: Record<string, number>, word) => {
    counts[word] = (counts[word] || 0) + 1;
    return counts;
  }, {});
  const maxRepetition = Math.max(...Object.values(wordCounts));
  const excessiveRepetition = maxRepetition > 5;

  return !containsProfanity && !containsInappropriateContent && !excessiveCaps && !excessiveRepetition;
};

// Clean content by replacing inappropriate words
const cleanContent = (content: string): string => {
  let cleanedContent = content;
  profanityWords.forEach(word => {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    cleanedContent = cleanedContent.replace(regex, '*'.repeat(word.length));
  });
  return cleanedContent;
};

// Get moderation reason for rejected content
const getModerationReason = (content: string): string => {
  const lowerContent = content.toLowerCase();

  // Check for profanity
  if (profanityWords.some(word => lowerContent.includes(word))) {
    return "Content contains profanity or inappropriate language";
  }

  const inappropriatePatterns = [
    { pattern: /\b(xxx|porn|sex|nude|naked|explicit|adult)\b/gi, reason: "Content contains explicit material" },
    { pattern: /\b(buy now|click here|limited time|act now|free money|guaranteed)\b/gi, reason: "Content appears to be spam" },
    { pattern: /\b(bit\.ly|tinyurl|goo\.gl)\/\w+/gi, reason: "Content contains potentially harmful links" },
  ];

  for (const { pattern, reason } of inappropriatePatterns) {
    if (pattern.test(content)) {
      return reason;
    }
  }

  const capsRatio = (content.match(/[A-Z]/g) || []).length / content.length;
  if (capsRatio > 0.6 && content.length > 10) {
    return "Content contains excessive uppercase text";
  }

  const words = content.toLowerCase().split(/\s+/);
  const wordCounts = words.reduce((counts: Record<string, number>, word) => {
    counts[word] = (counts[word] || 0) + 1;
    return counts;
  }, {});
  const maxRepetition = Math.max(...Object.values(wordCounts));
  if (maxRepetition > 5) {
    return "Content contains excessive repetition";
  }

  return "Content violates community guidelines";
};

// Get all posts with pagination and sorting
export const getPosts = query({
  args: {
    sortBy: v.optional(v.union(v.literal("newest"), v.literal("trending"), v.literal("activity"))),
    limit: v.optional(v.number()),
    cursor: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { sortBy = "newest", limit = 20 } = args;

    let postsQuery;

    switch (sortBy) {
      case "trending":
        postsQuery = ctx.db
          .query("forum_posts")
          .withIndex("by_trending")
          .order("desc")
          .filter((q) => q.eq(q.field("isModerated"), true));
        break;
      case "activity":
        postsQuery = ctx.db
          .query("forum_posts")
          .withIndex("by_activity")
          .order("desc")
          .filter((q) => q.eq(q.field("isModerated"), true));
        break;
      default:
        postsQuery = ctx.db
          .query("forum_posts")
          .withIndex("by_created")
          .order("desc")
          .filter((q) => q.eq(q.field("isModerated"), true));
    }

    const posts = await postsQuery.take(limit);

    // Get vote counts for each post
    const postsWithVotes = await Promise.all(
      posts.map(async (post) => {
        const votes = await ctx.db
          .query("forum_votes")
          .withIndex("by_item")
          .filter((q) =>
            q.and(
              q.eq(q.field("itemType"), "post"),
              q.eq(q.field("itemId"), post._id.toString())
            )
          )
          .collect();

        const upvotes = votes.filter(v => v.voteType === "upvote").length;
        const downvotes = votes.filter(v => v.voteType === "downvote").length;

        return {
          ...post,
          upvotes,
          downvotes,
          score: upvotes - downvotes
        };
      })
    );

    return postsWithVotes;
  },
});

// Delete a post and all its replies
export const deletePost = mutation({
  args: {
    postId: getId("forum_posts"),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Must be authenticated to delete a post");
    }

    // Get the post to verify ownership
    const post = await ctx.db.get(args.postId);
    if (!post) {
      throw new Error("Post not found");
    }

    // Check if the user is the author
    if (post.authorId !== identity.subject) {
      throw new Error("You can only delete your own posts");
    }

    // Delete all replies to this post
    const replies = await ctx.db
      .query("forum_replies")
      .withIndex("by_post")
      .filter((q) => q.eq(q.field("postId"), args.postId))
      .collect();

    // Delete all votes for replies
    for (const reply of replies) {
      const replyVotes = await ctx.db
        .query("forum_votes")
        .withIndex("by_item")
        .filter((q) =>
          q.and(
            q.eq(q.field("itemType"), "reply"),
            q.eq(q.field("itemId"), reply._id.toString())
          )
        )
        .collect();

      for (const vote of replyVotes) {
        await ctx.db.delete(vote._id);
      }

      await ctx.db.delete(reply._id);
    }

    // Delete all votes for the post
    const postVotes = await ctx.db
      .query("forum_votes")
      .withIndex("by_item")
      .filter((q) =>
        q.and(
          q.eq(q.field("itemType"), "post"),
          q.eq(q.field("itemId"), args.postId.toString())
        )
      )
      .collect();

    for (const vote of postVotes) {
      await ctx.db.delete(vote._id);
    }

    // Delete moderation records
    const moderationRecords = await ctx.db
      .query("forum_moderation")
      .withIndex("by_item")
      .filter((q) =>
        q.and(
          q.eq(q.field("itemType"), "post"),
          q.eq(q.field("itemId"), args.postId.toString())
        )
      )
      .collect();

    for (const record of moderationRecords) {
      await ctx.db.delete(record._id);
    }

    // Finally, delete the post itself
    await ctx.db.delete(args.postId);

    return { success: true };
  },
});

// Get a single post with its replies
export const getPost = query({
  args: { id: getId("forum_posts") },
  handler: async (ctx, args) => {
    const post = await ctx.db.get(args.id);

    if (!post || !post.isModerated) {
      return null;
    }

    // Get replies for this post
    const replies = await ctx.db
      .query("forum_replies")
      .withIndex("by_post")
      .filter((q) =>
        q.and(
          q.eq(q.field("postId"), args.id),
          q.eq(q.field("isModerated"), true)
        )
      )
      .order("asc")
      .collect();

    // Get votes for the post
    const postVotes = await ctx.db
      .query("forum_votes")
      .withIndex("by_item")
      .filter((q) =>
        q.and(
          q.eq(q.field("itemType"), "post"),
          q.eq(q.field("itemId"), args.id.toString())
        )
      )
      .collect();

    const postUpvotes = postVotes.filter(v => v.voteType === "upvote").length;
    const postDownvotes = postVotes.filter(v => v.voteType === "downvote").length;

    // Get votes for each reply
    const repliesWithVotes = await Promise.all(
      replies.map(async (reply) => {
        const replyVotes = await ctx.db
          .query("forum_votes")
          .withIndex("by_item")
          .filter((q) =>
            q.and(
              q.eq(q.field("itemType"), "reply"),
              q.eq(q.field("itemId"), reply._id.toString())
            )
          )
          .collect();

        const upvotes = replyVotes.filter(v => v.voteType === "upvote").length;
        const downvotes = replyVotes.filter(v => v.voteType === "downvote").length;

        return {
          ...reply,
          upvotes,
          downvotes,
          score: upvotes - downvotes
        };
      })
    );

    return {
      ...post,
      upvotes: postUpvotes,
      downvotes: postDownvotes,
      score: postUpvotes - postDownvotes,
      replies: repliesWithVotes
    };
  },
});

// Create a new post
export const createPost = mutation({
  args: {
    title: v.string(),
    content: v.string(),
    tags: v.optional(v.array(v.string())),
    attachments: v.optional(v.array(v.object({
      type: v.union(v.literal("image"), v.literal("link")),
      url: v.string(),
      title: v.optional(v.string()),
      storageId: v.optional(getId("_storage"))
    }))),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new ConvexError({ code: "AUTH_REQUIRED", message: "Please sign in to create a post." });
    }

    // Check content moderation
    const titleIsAppropriate = isContentAppropriate(args.title);
    const contentIsAppropriate = isContentAppropriate(args.content);

    if (!titleIsAppropriate) {
      const reason = getModerationReason(args.title);
      throw new ConvexError({
        code: "MODERATION_REJECTED",
        field: "title",
        message: `Your title violates our content guidelines: ${reason}. Please edit and try again.`,
      });
    }

    if (!contentIsAppropriate) {
      const reason = getModerationReason(args.content);
      throw new ConvexError({
        code: "MODERATION_REJECTED",
        field: "content",
        message: `Your post violates our content guidelines: ${reason}. Please edit and try again.`,
      });
    }

    const now = Date.now();

    const postId = await ctx.db.insert("forum_posts", {
      title: args.title,
      content: args.content,
      authorId: identity.subject,
      authorName: identity.name || "Anonymous",
      authorImage: identity.pictureUrl,
      authorEmail: identity.email,
      upvotes: 0,
      downvotes: 0,
      replyCount: 0,
      isModerated: true, // Auto-approve if passes moderation
      tags: args.tags,
      attachments: args.attachments,
      createdAt: now,
      updatedAt: now,
      lastActivityAt: now,
    });

    // Log moderation action
    await ctx.db.insert("forum_moderation", {
      itemType: "post",
      itemId: postId.toString(),
      reason: "Auto-moderated: Clean content",
      action: "approved",
      createdAt: now,
    });

    return postId;
  },
});

// Create a reply to a post
export const createReply = mutation({
  args: {
    postId: getId("forum_posts"),
    content: v.string(),
    parentReplyId: v.optional(getId("forum_replies")),
    attachments: v.optional(v.array(v.object({
      type: v.union(v.literal("image"), v.literal("link")),
      url: v.string(),
      title: v.optional(v.string()),
      storageId: v.optional(getId("_storage"))
    }))),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new ConvexError({ code: "AUTH_REQUIRED", message: "Please sign in to reply." });
    }

    // Verify the post exists
    const post = await ctx.db.get(args.postId);
    if (!post) {
      throw new ConvexError({ code: "NOT_FOUND", message: "The post you’re replying to was not found." });
    }

    // Check content moderation
    const contentIsAppropriate = isContentAppropriate(args.content);

    if (!contentIsAppropriate) {
      const reason = getModerationReason(args.content);
      throw new ConvexError({
        code: "MODERATION_REJECTED",
        field: "content",
        message: `Your reply violates our content guidelines: ${reason}. Please edit and try again.`,
      });
    }

    const now = Date.now();

    const replyId = await ctx.db.insert("forum_replies", {
      postId: args.postId,
      content: args.content,
      authorId: identity.subject,
      authorName: identity.name || "Anonymous",
      authorImage: identity.pictureUrl,
      authorEmail: identity.email,
      upvotes: 0,
      downvotes: 0,
      parentReplyId: args.parentReplyId,
      isModerated: true, // Auto-approve if passes moderation
      attachments: args.attachments,
      createdAt: now,
      updatedAt: now,
    });

    // Update post reply count and last activity
    await ctx.db.patch(args.postId, {
      replyCount: post.replyCount + 1,
      lastActivityAt: now,
    });

    // Log moderation action
    await ctx.db.insert("forum_moderation", {
      itemType: "reply",
      itemId: replyId.toString(),
      reason: "Auto-moderated: Clean content",
      action: "approved",
      createdAt: now,
    });

    return replyId;
  },
});

// Vote on a post or reply
export const vote = mutation({
  args: {
    itemType: v.union(v.literal("post"), v.literal("reply")),
    itemId: v.string(),
    voteType: v.union(v.literal("upvote"), v.literal("downvote")),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Must be authenticated to vote");
    }

    // Disallow voting on your own post
    if (args.itemType === "post") {
      const post = await ctx.db.get(args.itemId as unknown as Id<"forum_posts">);
      if (post && post.authorId === identity.subject) {
        throw new Error("You cannot vote on your own post");
      }
    }

    // Check if user has already voted on this item
    const existingVote = await ctx.db
      .query("forum_votes")
      .withIndex("by_user_item")
      .filter((q) =>
        q.and(
          q.eq(q.field("userId"), identity.subject),
          q.eq(q.field("itemType"), args.itemType),
          q.eq(q.field("itemId"), args.itemId)
        )
      )
      .first();

    if (existingVote) {
      if (existingVote.voteType === args.voteType) {
        // Remove the vote if clicking the same vote type
        await ctx.db.delete(existingVote._id);
        return { action: "removed" };
      } else {
        // Change vote type
        await ctx.db.patch(existingVote._id, {
          voteType: args.voteType,
        });
        return { action: "changed" };
      }
    } else {
      // Create new vote
      await ctx.db.insert("forum_votes", {
        userId: identity.subject,
        itemType: args.itemType,
        itemId: args.itemId,
        voteType: args.voteType,
        createdAt: Date.now(),
      });
      return { action: "created" };
    }
  },
});

// Delete a reply (and its nested children) if the current user's email matches the reply author's email
export const deleteReply = mutation({
  args: {
    replyId: getId("forum_replies"),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Must be authenticated to delete a reply");
    }

    const rootReply = await ctx.db.get(args.replyId);
    if (!rootReply) {
      throw new Error("Reply not found");
    }

    // Fetch author user record to compare emails
    const authorUser = await ctx.db
      .query("users")
      .withIndex("by_token", (q: any) => q.eq("tokenIdentifier", rootReply.authorId))
      .unique();

    const currentEmail = identity.email?.toLowerCase();
    const authorEmail = authorUser?.email?.toLowerCase();

    const isOwnerBySubject = identity.subject === rootReply.authorId;
    const isOwnerByEmail = !!currentEmail && !!authorEmail && currentEmail === authorEmail;

    if (!isOwnerBySubject && !isOwnerByEmail) {
      throw new Error("You can only delete your own replies");
    }

    // Collect all descendant replies (BFS) starting from the target
    const toDelete: Array<typeof rootReply> = [] as any;
    const queue: Array<typeof rootReply> = [rootReply] as any;
    while (queue.length) {
      const r: any = queue.shift();
      toDelete.push(r);
      const children = await ctx.db
        .query("forum_replies")
        .withIndex("by_parent")
        .filter((q) => q.eq(q.field("parentReplyId"), r._id))
        .collect();
      for (const child of children) queue.push(child as any);
    }

    // Delete votes and moderation records for each reply, then delete the reply
    for (const reply of toDelete) {
      const replyVotes = await ctx.db
        .query("forum_votes")
        .withIndex("by_item")
        .filter((q) =>
          q.and(q.eq(q.field("itemType"), "reply"), q.eq(q.field("itemId"), reply._id.toString())),
        )
        .collect();
      for (const vote of replyVotes) {
        await ctx.db.delete(vote._id);
      }

      const moderationRecords = await ctx.db
        .query("forum_moderation")
        .withIndex("by_item")
        .filter((q) =>
          q.and(q.eq(q.field("itemType"), "reply"), q.eq(q.field("itemId"), reply._id.toString())),
        )
        .collect();
      for (const record of moderationRecords) {
        await ctx.db.delete(record._id);
      }

      await ctx.db.delete(reply._id);
    }

    // Decrement the parent post's replyCount by number of deleted replies
    const post = await ctx.db.get(rootReply.postId);
    if (post && (post as any).replyCount !== undefined) {
      await ctx.db.patch(post._id, { replyCount: Math.max(0, (post as any).replyCount - toDelete.length) });
    }

    return { success: true, deleted: toDelete.length };
  },
});

// Get user's vote for an item
export const getUserVote = query({
  args: {
    itemType: v.union(v.literal("post"), v.literal("reply")),
    itemId: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      return null;
    }

    const vote = await ctx.db
      .query("forum_votes")
      .withIndex("by_user_item")
      .filter((q) =>
        q.and(
          q.eq(q.field("userId"), identity.subject),
          q.eq(q.field("itemType"), args.itemType),
          q.eq(q.field("itemId"), args.itemId)
        )
      )
      .first();

    return vote?.voteType || null;
  },
});

// Search posts
export const searchPosts = query({
  args: {
    query: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { query, limit = 20 } = args;

    // Simple text-based search implementation
    const allPosts = await ctx.db
      .query("forum_posts")
      .filter((q) => q.eq(q.field("isModerated"), true))
      .order("desc")
      .collect();

    // Filter posts that contain the search query in title or content
    const searchQuery = query.toLowerCase();
    const matchingPosts = allPosts.filter(post =>
      post.title.toLowerCase().includes(searchQuery) ||
      post.content.toLowerCase().includes(searchQuery) ||
      (post.tags && post.tags.some(tag => tag.toLowerCase().includes(searchQuery)))
    );

    // Get vote counts for each matching post
    const postsWithVotes = await Promise.all(
      matchingPosts.slice(0, limit).map(async (post) => {
        const votes = await ctx.db
          .query("forum_votes")
          .withIndex("by_item")
          .filter((q) =>
            q.and(
              q.eq(q.field("itemType"), "post"),
              q.eq(q.field("itemId"), post._id.toString())
            )
          )
          .collect();

        const upvotes = votes.filter(v => v.voteType === "upvote").length;
        const downvotes = votes.filter(v => v.voteType === "downvote").length;

        return {
          ...post,
          upvotes,
          downvotes,
          score: upvotes - downvotes
        };
      })
    );

    return postsWithVotes;
  },
});