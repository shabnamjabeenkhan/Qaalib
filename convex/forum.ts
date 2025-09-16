import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getId } from "./utils";

// Content moderation helper
const isContentAppropriate = (content: string): boolean => {
  const Filter = require("bad-words");
  const filter = new Filter();

  // Add custom words to the filter
  filter.addWords('spam', 'scam', 'inappropriate', 'hate');

  // Check if content contains profanity
  const containsProfanity = filter.isProfane(content);

  // Additional checks for explicit content and spam
  const inappropriatePatterns = [
    // Explicit content
    /\b(xxx|porn|sex|nude|naked|explicit|adult)\b/gi,
    // Spam patterns
    /\b(buy now|click here|limited time|act now|free money|guaranteed)\b/gi,
    // Offensive language (additional to bad-words library)
    /\b(hate|kill|die|stupid|idiot)\b/gi,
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

// Clean content by removing/replacing inappropriate words
const cleanContent = (content: string): string => {
  const Filter = require("bad-words");
  const filter = new Filter();
  filter.addWords('spam', 'scam', 'inappropriate', 'hate');
  return filter.clean(content);
};

// Get moderation reason for rejected content
const getModerationReason = (content: string): string => {
  const Filter = require("bad-words");
  const filter = new Filter();
  filter.addWords('spam', 'scam', 'inappropriate', 'hate');

  if (filter.isProfane(content)) {
    return "Content contains profanity or inappropriate language";
  }

  const inappropriatePatterns = [
    { pattern: /\b(xxx|porn|sex|nude|naked|explicit|adult)\b/gi, reason: "Content contains explicit material" },
    { pattern: /\b(buy now|click here|limited time|act now|free money|guaranteed)\b/gi, reason: "Content appears to be spam" },
    { pattern: /\b(hate|kill|die|stupid|idiot)\b/gi, reason: "Content contains offensive language" },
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
      throw new Error("Must be authenticated to create a post");
    }

    // Check content moderation
    const titleIsAppropriate = isContentAppropriate(args.title);
    const contentIsAppropriate = isContentAppropriate(args.content);

    if (!titleIsAppropriate) {
      const reason = getModerationReason(args.title);
      throw new Error(`Post title rejected: ${reason}`);
    }

    if (!contentIsAppropriate) {
      const reason = getModerationReason(args.content);
      throw new Error(`Post content rejected: ${reason}`);
    }

    const now = Date.now();

    const postId = await ctx.db.insert("forum_posts", {
      title: args.title,
      content: args.content,
      authorId: identity.subject,
      authorName: identity.name || "Anonymous",
      authorImage: identity.pictureUrl,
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
      throw new Error("Must be authenticated to reply");
    }

    // Verify the post exists
    const post = await ctx.db.get(args.postId);
    if (!post) {
      throw new Error("Post not found");
    }

    // Check content moderation
    const contentIsAppropriate = isContentAppropriate(args.content);

    if (!contentIsAppropriate) {
      const reason = getModerationReason(args.content);
      throw new Error(`Reply rejected: ${reason}`);
    }

    const now = Date.now();

    const replyId = await ctx.db.insert("forum_replies", {
      postId: args.postId,
      content: args.content,
      authorId: identity.subject,
      authorName: identity.name || "Anonymous",
      authorImage: identity.pictureUrl,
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