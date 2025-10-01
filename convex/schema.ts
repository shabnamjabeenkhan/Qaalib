import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    image: v.optional(v.string()),
    tokenIdentifier: v.string(),
  })
    .index("by_token", ["tokenIdentifier"]) 
    .index("by_email", ["email"]),
  subscriptions: defineTable({
    userId: v.optional(v.string()),
    polarId: v.optional(v.string()),
    polarPriceId: v.optional(v.string()),
    currency: v.optional(v.string()),
    interval: v.optional(v.string()),
    status: v.optional(v.string()),
    currentPeriodStart: v.optional(v.number()),
    currentPeriodEnd: v.optional(v.number()),
    cancelAtPeriodEnd: v.optional(v.boolean()),
    amount: v.optional(v.number()),
    startedAt: v.optional(v.number()),
    endsAt: v.optional(v.number()),
    endedAt: v.optional(v.number()),
    canceledAt: v.optional(v.number()),
    customerCancellationReason: v.optional(v.string()),
    customerCancellationComment: v.optional(v.string()),
    metadata: v.optional(v.any()),
    customFieldData: v.optional(v.any()),
    customerId: v.optional(v.string()),
  })
    .index("userId", ["userId"])
    .index("polarId", ["polarId"]),
  webhookEvents: defineTable({
    id: v.optional(v.string()),
    type: v.string(),
    polarEventId: v.string(),
    createdAt: v.string(),
    modifiedAt: v.string(),
    data: v.any(),
    processed: v.optional(v.boolean()),
    created_at: v.optional(v.number()),
    webhookId: v.optional(v.string()),
    processingStatus: v.optional(v.string()),
    processedAt: v.optional(v.number()),
    errorMessage: v.optional(v.string()),
  })
    .index("type", ["type"])
    .index("polarEventId", ["polarEventId"])
    .index("by_webhook_id", ["webhookId"]),

  // MVP additions
  profiles: defineTable({
    userId: v.string(),
    examBoard: v.optional(v.string()),
    tier: v.optional(v.string()),
    pathway: v.optional(v.string()),
    onboardingComplete: v.optional(v.boolean()),
    phone: v.optional(v.string()),
    smsOptIn: v.optional(v.boolean()),
    smsPrefs: v.optional(
      v.object({
        milestoneMode: v.optional(v.string()),
        quietHoursStart: v.optional(v.string()),
        quietHoursEnd: v.optional(v.string()),
        monthlyCap: v.optional(v.number()),
      })
    ),
    locale: v.optional(v.string()),
    createdAt: v.optional(v.number()),
    updatedAt: v.optional(v.number()),
  })
    .index("by_user", ["userId"]),

  chapters: defineTable({
    slug: v.string(),
    title: v.string(),
    description: v.optional(v.string()),
    order: v.optional(v.number()),
    subject: v.optional(v.string()),
    examBoard: v.optional(v.string()),
    tier: v.optional(v.string()),
    createdAt: v.optional(v.number()),
  })
    .index("by_slug", ["slug"]),

  modules: defineTable({
    slug: v.string(),
    title: v.string(),
    order: v.optional(v.number()),
    subject: v.optional(v.string()),
    examBoard: v.optional(v.string()),
    tier: v.optional(v.string()),
    previewUnlocked: v.optional(v.boolean()),
    chapterId: v.optional(v.id("chapters")),
    createdAt: v.optional(v.number()),
  })
    .index("by_slug", ["slug"])
    .index("by_chapter", ["chapterId"]),

  videos: defineTable({
    slug: v.string(),
    title: v.string(),
    description: v.optional(v.string()),
    notes: v.optional(v.string()),
    durationSec: v.optional(v.number()),
    createdBy: v.optional(v.string()),
    publishedAt: v.optional(v.number()),
    previewUnlocked: v.optional(v.boolean()),
    order: v.optional(v.number()),
    moduleId: v.optional(v.id("modules")),
    createdAt: v.optional(v.number()),
    updatedAt: v.optional(v.number()),
  })
    .index("by_slug", ["slug"]) 
    .index("by_module", ["moduleId"]),

  video_assets: defineTable({
    videoId: v.id("videos"),
    provider: v.literal("convex"),
    variant: v.optional(v.string()),
    storageId: v.id("_storage"),
    bytes: v.optional(v.number()),
    posterStorageId: v.optional(v.id("_storage")),
    createdAt: v.optional(v.number()),
  })
    .index("by_video", ["videoId"]),

  resources: defineTable({
    ownerType: v.string(), // "video" | "module"
    ownerId: v.union(v.id("videos"), v.id("modules")),
    kind: v.string(), // pdf|image|notes|other
    title: v.string(),
    storageId: v.id("_storage"),
    size: v.optional(v.number()),
    createdAt: v.optional(v.number()),
  })
    .index("by_owner", ["ownerType", "ownerId"]),

  entitlements: defineTable({
    userId: v.string(),
    ownerType: v.string(),
    ownerId: v.optional(v.string()),
    source: v.optional(v.string()),
    createdAt: v.optional(v.number()),
    expiresAt: v.optional(v.number()),
  })
    .index("by_user", ["userId"]),

  view_events: defineTable({
    userId: v.string(),
    videoId: v.id("videos"),
    positionSec: v.number(),
    kind: v.string(), // progress|complete
    createdAt: v.number(),
  })
    .index("by_user_video", ["userId", "videoId"]) 
    .index("by_video", ["videoId"]) 
    .index("by_user", ["userId"]),

  sms_notifications: defineTable({
    userId: v.string(),
    phone: v.string(),
    template: v.string(),
    moduleId: v.optional(v.string()),
    milestonePct: v.optional(v.number()),
    payload: v.optional(v.any()),
    sentAt: v.optional(v.number()),
    status: v.optional(v.string()),
    error: v.optional(v.string()),
    dayKey: v.optional(v.string()),
  })
    .index("by_user", ["userId"]) 
    .index("by_phone", ["phone"]) 
    .index("by_milestone", ["userId", "moduleId", "milestonePct"]),

  // Per-user per-module progress (MVP for student progress tracking)
  user_module_progress: defineTable({
    userId: v.string(), // Clerk subject / tokenIdentifier
    moduleId: v.id("modules"),
    // Simple state for MVP
    completed: v.optional(v.boolean()),
    percent: v.optional(v.number()), // 0..100, optional for future finer granularity
    startedAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
    updatedAt: v.optional(v.number()),
  })
    .index("by_user_module", ["userId", "moduleId"]) 
    .index("by_user", ["userId"]),

  // Event log for accurate burndown/velocity (completions & reopens)
  user_progress_events: defineTable({
    userId: v.string(),
    moduleId: v.id("modules"),
    kind: v.string(), // complete | reopen | percent (optional)
    deltaCompleted: v.optional(v.number()), // +1 for complete, -1 for reopen
    deltaPercent: v.optional(v.number()), // optional, not required for burndown
    value: v.optional(v.number()), // new percent value when kind == "percent"
    createdAt: v.number(),
    dayKey: v.optional(v.string()), // YYYY-MM-DD for grouping
  })
    .index("by_user", ["userId"]) 
    .index("by_user_module", ["userId", "moduleId"]),

  // Per-user private notes for a module (HTML string from TipTap)
  user_notes: defineTable({
    userId: v.string(),
    moduleId: v.id("modules"),
    content: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_user_module", ["userId", "moduleId"]) 
    .index("by_user", ["userId"]),

  // Forum functionality
  forum_posts: defineTable({
    title: v.string(),
    content: v.string(),
    authorId: v.string(), // Clerk user ID
    authorName: v.optional(v.string()),
    authorImage: v.optional(v.string()),
    authorEmail: v.optional(v.string()),
    upvotes: v.number(),
    downvotes: v.number(),
    replyCount: v.number(),
    isModerated: v.boolean(),
    isPinned: v.optional(v.boolean()),
    tags: v.optional(v.array(v.string())),
    attachments: v.optional(v.array(v.object({
      type: v.union(v.literal("image"), v.literal("link")),
      url: v.string(),
      title: v.optional(v.string()),
      storageId: v.optional(v.id("_storage"))
    }))),
    createdAt: v.number(),
    updatedAt: v.number(),
    lastActivityAt: v.number(),
  })
    .index("by_author", ["authorId"])
    .index("by_created", ["createdAt"])
    .index("by_activity", ["lastActivityAt"])
    .index("by_trending", ["upvotes", "createdAt"])
    .index("by_moderated", ["isModerated"]),

  forum_replies: defineTable({
    postId: v.id("forum_posts"),
    content: v.string(),
    authorId: v.string(), // Clerk user ID
    authorName: v.optional(v.string()),
    authorImage: v.optional(v.string()),
    authorEmail: v.optional(v.string()),
    upvotes: v.number(),
    downvotes: v.number(),
    parentReplyId: v.optional(v.id("forum_replies")), // For nested replies
    isModerated: v.boolean(),
    attachments: v.optional(v.array(v.object({
      type: v.union(v.literal("image"), v.literal("link")),
      url: v.string(),
      title: v.optional(v.string()),
      storageId: v.optional(v.id("_storage"))
    }))),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_post", ["postId", "createdAt"])
    .index("by_author", ["authorId"])
    .index("by_parent", ["parentReplyId"])
    .index("by_moderated", ["isModerated"]),

  forum_votes: defineTable({
    userId: v.string(), // Clerk user ID
    itemType: v.union(v.literal("post"), v.literal("reply")),
    itemId: v.string(), // post or reply ID
    voteType: v.union(v.literal("upvote"), v.literal("downvote")),
    createdAt: v.number(),
  })
    .index("by_user_item", ["userId", "itemType", "itemId"]) 
    .index("by_item", ["itemType", "itemId"]) 
    .index("by_user", ["userId"]),

  forum_moderation: defineTable({
    itemType: v.union(v.literal("post"), v.literal("reply")),
    itemId: v.string(),
    moderatorId: v.optional(v.string()),
    reason: v.string(),
    action: v.union(v.literal("approved"), v.literal("rejected"), v.literal("flagged")),
    originalContent: v.optional(v.string()),
    moderatedContent: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_item", ["itemType", "itemId"])
    .index("by_moderator", ["moderatorId"])
    .index("by_action", ["action"]),

  // Quiz tables for per-module quizzes
  quizzes: defineTable({
    moduleId: v.id("modules"),
    title: v.string(),
    description: v.optional(v.string()),
    passingScore: v.number(), // percentage required to pass (e.g., 70)
    timeLimitMinutes: v.optional(v.number()), // optional time limit
    isActive: v.optional(v.boolean()), // enable/disable quiz
    createdAt: v.optional(v.number()),
    updatedAt: v.optional(v.number()),
  })
  .index("by_module", ["moduleId"]),

  quiz_questions: defineTable({
    quizId: v.id("quizzes"),
    question: v.string(), // HTML content for rich text
    order: v.number(),
    createdAt: v.optional(v.number()),
  })
  .index("by_quiz", ["quizId"]),

  quiz_answers: defineTable({
    questionId: v.id("quiz_questions"),
    answer: v.string(), // HTML content
    isCorrect: v.boolean(),
    order: v.number(),
    createdAt: v.optional(v.number()),
  })
  .index("by_question", ["questionId"]),

  quiz_attempts: defineTable({
    userId: v.string(),
    quizId: v.id("quizzes"),
    startedAt: v.number(),
    completedAt: v.optional(v.number()),
    score: v.optional(v.number()), // percentage
    passed: v.optional(v.boolean()),
    timeSpentMinutes: v.optional(v.number()),
    answers: v.optional(v.array(v.object({
      questionId: v.id("quiz_questions"),
      selectedAnswerId: v.id("quiz_answers"),
      isCorrect: v.boolean(),
    }))),
  })
  .index("by_user_quiz", ["userId", "quizId"])
  .index("by_user", ["userId"])
  .index("by_quiz", ["quizId"]),
});
