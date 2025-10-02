import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

// Get quiz for a module
export const getQuizByModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, args) => {
    const quiz = await ctx.db
      .query("quizzes")
      .withIndex("by_module", (q) => q.eq("moduleId", args.moduleId))
      .first();

    if (!quiz) return null;

    const questions = await ctx.db
      .query("quiz_questions")
      .withIndex("by_quiz", (q) => q.eq("quizId", quiz._id))
      .collect();

    const questionIds = questions.map(q => q._id);

    const answers = await ctx.db
      .query("quiz_answers")
      .filter((q) => q.or(...questionIds.map(id =>
        q.eq(q.field("questionId"), id)
      )))
      .collect();

    return {
      ...quiz,
      questions: questions.map(q => ({
        ...q,
        answers: answers
          .filter(a => a.questionId === q._id)
          .sort((a, b) => a.order - b.order)
      })).sort((a, b) => a.order - b.order)
    };
  },
});

// Create quiz for module
export const createQuiz = mutation({
  args: {
    moduleId: v.id("modules"),
    title: v.string(),
    description: v.optional(v.string()),
    passingScore: v.number(),
    timeLimitMinutes: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("quizzes", {
      ...args,
      isActive: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  },
});

// Update quiz
export const updateQuiz = mutation({
  args: {
    quizId: v.id("quizzes"),
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    passingScore: v.optional(v.number()),
    timeLimitMinutes: v.optional(v.number()),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { quizId, ...updates } = args;
    await ctx.db.patch(quizId, {
      ...updates,
      updatedAt: Date.now(),
    });
  },
});

// Add question to quiz
export const addQuestion = mutation({
  args: {
    quizId: v.id("quizzes"),
    question: v.string(),
    answers: v.array(v.object({
      answer: v.string(),
      isCorrect: v.boolean(),
    })),
  },
  handler: async (ctx, args) => {
    const quiz = await ctx.db.get(args.quizId);
    if (!quiz) throw new Error("Quiz not found");

    // Validate question answers
    if (args.answers.length < 2) {
      throw new Error("Each question must have at least 2 answer options");
    }

    const hasCorrectAnswer = args.answers.some(a => a.isCorrect);
    if (!hasCorrectAnswer) {
      throw new Error("At least one answer must be marked as correct");
    }

    const validAnswers = args.answers.filter(a => a.answer.trim());
    if (validAnswers.length !== args.answers.length) {
      throw new Error("All answer options must have text content");
    }

    // Get current question count for ordering
    const questionCount = await ctx.db
      .query("quiz_questions")
      .withIndex("by_quiz", (q) => q.eq("quizId", args.quizId))
      .collect();

    const questionId = await ctx.db.insert("quiz_questions", {
      quizId: args.quizId,
      question: args.question,
      order: questionCount.length,
      createdAt: Date.now(),
    });

    // Add answers
    for (let i = 0; i < args.answers.length; i++) {
      await ctx.db.insert("quiz_answers", {
        questionId,
        answer: args.answers[i].answer,
        isCorrect: args.answers[i].isCorrect,
        order: i,
        createdAt: Date.now(),
      });
    }

    return questionId;
  },
});

// Update question
export const updateQuestion = mutation({
  args: {
    questionId: v.id("quiz_questions"),
    question: v.optional(v.string()),
    answers: v.optional(v.array(v.object({
      answer: v.string(),
      isCorrect: v.boolean(),
    }))),
  },
  handler: async (ctx, args) => {
    const { questionId, ...updates } = args;

    if (updates.question) {
      await ctx.db.patch(questionId, {
        question: updates.question,
      });
    }

    if (updates.answers) {
      // Validate updated answers
      if (updates.answers.length < 2) {
        throw new Error("Each question must have at least 2 answer options");
      }

      const hasCorrectAnswer = updates.answers.some(a => a.isCorrect);
      if (!hasCorrectAnswer) {
        throw new Error("At least one answer must be marked as correct");
      }

      const validAnswers = updates.answers.filter(a => a.answer.trim());
      if (validAnswers.length !== updates.answers.length) {
        throw new Error("All answer options must have text content");
      }

      // Delete existing answers
      const existingAnswers = await ctx.db
        .query("quiz_answers")
        .withIndex("by_question", (q) => q.eq("questionId", questionId))
        .collect();

      for (const answer of existingAnswers) {
        await ctx.db.delete(answer._id);
      }

      // Add new answers
      for (let i = 0; i < updates.answers.length; i++) {
        await ctx.db.insert("quiz_answers", {
          questionId,
          answer: updates.answers[i].answer,
          isCorrect: updates.answers[i].isCorrect,
          order: i,
          createdAt: Date.now(),
        });
      }
    }
  },
});

// Delete question
export const deleteQuestion = mutation({
  args: { questionId: v.id("quiz_questions") },
  handler: async (ctx, args) => {
    // Delete answers first
    const answers = await ctx.db
      .query("quiz_answers")
      .withIndex("by_question", (q) => q.eq("questionId", args.questionId))
      .collect();

    for (const answer of answers) {
      await ctx.db.delete(answer._id);
    }

    await ctx.db.delete(args.questionId);
  },
});

// Start quiz attempt
export const startQuizAttempt = mutation({
  args: { quizId: v.id("quizzes") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    // Validate quiz exists and is active
    const quiz = await ctx.db.get(args.quizId);
    if (!quiz) throw new Error("Quiz not found");
    if (!quiz.isActive) throw new Error("This quiz is no longer available");

    // Allow retakes - remove the completed attempt check
    // Users can retake quizzes as many times as they want

    // Check for in-progress attempt
    const inProgress = await ctx.db
      .query("quiz_attempts")
      .withIndex("by_user_quiz", (q) =>
        q.eq("userId", identity.subject).eq("quizId", args.quizId)
      )
      .filter((q) => q.eq(q.field("completedAt"), null))
      .first();

    if (inProgress) {
      return inProgress._id; // Return existing attempt ID
    }

    // Create new attempt
    return await ctx.db.insert("quiz_attempts", {
      userId: identity.subject,
      quizId: args.quizId,
      startedAt: Date.now(),
      answers: [],
    });
  },
});

// Submit answer for a question
export const submitAnswer = mutation({
  args: {
    attemptId: v.id("quiz_attempts"),
    questionId: v.id("quiz_questions"),
    answerId: v.id("quiz_answers"),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const attempt = await ctx.db.get(args.attemptId);
    if (!attempt || attempt.userId !== identity.subject || attempt.completedAt) {
      throw new Error("Invalid attempt");
    }

    // Validate quiz exists (allow answer submission for existing attempts even if quiz becomes inactive)
    const quiz = await ctx.db.get(attempt.quizId);
    if (!quiz) throw new Error("Quiz not found");

    const answer = await ctx.db.get(args.answerId);
    if (!answer) throw new Error("Answer not found");

    const question = await ctx.db.get(args.questionId);
    if (!question) throw new Error("Question not found");

    // Check if answer belongs to question
    if (answer.questionId !== args.questionId) {
      throw new Error("Answer does not belong to question");
    }

    const existingAnswers = attempt.answers || [];
    const existingIndex = existingAnswers.findIndex(a => a.questionId === args.questionId);

    const answerData = {
      questionId: args.questionId,
      selectedAnswerId: args.answerId,
      isCorrect: answer.isCorrect,
    };

    if (existingIndex >= 0) {
      existingAnswers[existingIndex] = answerData;
    } else {
      existingAnswers.push(answerData);
    }

    await ctx.db.patch(args.attemptId, {
      answers: existingAnswers,
    });

    return { isCorrect: answer.isCorrect };
  },
});

// Complete quiz attempt
export const completeQuizAttempt = mutation({
  args: { attemptId: v.id("quiz_attempts") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const attempt = await ctx.db.get(args.attemptId);
    if (!attempt || attempt.userId !== identity.subject || attempt.completedAt) {
      throw new Error("Invalid attempt");
    }

    const quiz = await ctx.db.get(attempt.quizId);
    if (!quiz) throw new Error("Quiz not found");
    // Allow completion of existing attempts even if quiz becomes inactive

    const questions = await ctx.db
      .query("quiz_questions")
      .withIndex("by_quiz", (q) => q.eq("quizId", attempt.quizId))
      .collect();

    const answers = attempt.answers || [];
    const correctCount = answers.filter(a => a.isCorrect).length;
    const score = questions.length > 0 ? (correctCount / questions.length) * 100 : 0;
    const passed = score >= quiz.passingScore;

    const completedAt = Date.now();
    const timeSpentMinutes = (completedAt - attempt.startedAt) / (1000 * 60);

    await ctx.db.patch(args.attemptId, {
      completedAt,
      score,
      passed,
      timeSpentMinutes,
    });

    return { score, passed };
  },
});

// Get user's quiz attempts for a module
export const getUserQuizAttempts = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    // Get quiz for module
    const quiz = await ctx.db
      .query("quizzes")
      .withIndex("by_module", (q) => q.eq("moduleId", args.moduleId))
      .first();

    if (!quiz) return [];

    return await ctx.db
      .query("quiz_attempts")
      .withIndex("by_user_quiz", (q) =>
        q.eq("userId", identity.subject).eq("quizId", quiz._id)
      )
      .collect();
  },
});

// Get quiz attempt with full details
export const getQuizAttempt = query({
  args: { attemptId: v.id("quiz_attempts") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const attempt = await ctx.db.get(args.attemptId);
    if (!attempt || attempt.userId !== identity.subject) return null;

    const quiz = await ctx.db.get(attempt.quizId);
    if (!quiz) return null;

    return {
      ...attempt,
      quiz: {
        title: quiz.title,
        passingScore: quiz.passingScore,
      },
    };
  },
});

// Get question with answers for editing
export const getQuestion = query({
  args: { questionId: v.id("quiz_questions") },
  handler: async (ctx, args) => {
    const question = await ctx.db.get(args.questionId);
    if (!question) return null;

    const answers = await ctx.db
      .query("quiz_answers")
      .withIndex("by_question", (q) => q.eq("questionId", args.questionId))
      .collect();

    return {
      ...question,
      answers: answers.sort((a, b) => a.order - b.order)
    };
  },
});

// Delete quiz and all associated data
export const deleteQuiz = mutation({
  args: { quizId: v.id("quizzes") },
  handler: async (ctx, args) => {
    const quiz = await ctx.db.get(args.quizId);
    if (!quiz) throw new Error("Quiz not found");

    // Get all questions for this quiz
    const questions = await ctx.db
      .query("quiz_questions")
      .withIndex("by_quiz", (q) => q.eq("quizId", args.quizId))
      .collect();

    // Delete all answers for all questions
    for (const question of questions) {
      const answers = await ctx.db
        .query("quiz_answers")
        .withIndex("by_question", (q) => q.eq("questionId", question._id))
        .collect();

      for (const answer of answers) {
        await ctx.db.delete(answer._id);
      }
    }

    // Delete all questions
    for (const question of questions) {
      await ctx.db.delete(question._id);
    }

    // Delete all quiz attempts
    const attempts = await ctx.db
      .query("quiz_attempts")
      .withIndex("by_quiz", (q) => q.eq("quizId", args.quizId))
      .collect();

    for (const attempt of attempts) {
      await ctx.db.delete(attempt._id);
    }

    // Finally delete the quiz
    await ctx.db.delete(args.quizId);
  },
});

// Get quiz statistics for admin
export const getQuizStats = query({
  args: { quizId: v.id("quizzes") },
  handler: async (ctx, args) => {
    const quiz = await ctx.db.get(args.quizId);
    if (!quiz) return null;

    const attempts = await ctx.db
      .query("quiz_attempts")
      .withIndex("by_quiz", (q) => q.eq("quizId", args.quizId))
      .filter((q) => q.neq(q.field("completedAt"), null))
      .collect();

    const totalAttempts = attempts.length;
    const passedAttempts = attempts.filter(a => a.passed).length;
    const passRate = totalAttempts > 0 ? (passedAttempts / totalAttempts) * 100 : 0;

    const scores = attempts.map(a => a.score || 0);
    const averageScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;

    const times = attempts
      .filter(a => a.timeSpentMinutes)
      .map(a => a.timeSpentMinutes!);
    const averageTime = times.length > 0 ? times.reduce((a, b) => a + b, 0) / times.length : 0;

    // Get question count
    const questions = await ctx.db
      .query("quiz_questions")
      .withIndex("by_quiz", (q) => q.eq("quizId", args.quizId))
      .collect();

    return {
      quizId: args.quizId,
      title: quiz.title,
      totalAttempts,
      passedAttempts,
      failedAttempts: totalAttempts - passedAttempts,
      passRate: Math.round(passRate * 10) / 10,
      averageScore: Math.round(averageScore * 10) / 10,
      averageTimeMinutes: Math.round(averageTime * 10) / 10,
      questionCount: questions.length,
    };
  },
});

// Get all quiz attempts for admin review
export const getAllQuizAttempts = query({
  args: {
    quizId: v.optional(v.id("quizzes")),
    limit: v.optional(v.number())
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    // Check admin permissions
    const emailsRaw = (process.env.VITE_ADMIN_EMAILS as string) ||
                     (process.env.VITE_ADMIN_EMAIL as string) ||
                     "admin@codeandcreed.tech";
    const admins = String(emailsRaw)
      .split(/[;,\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    if (!identity.email || !admins.includes(identity.email.toLowerCase())) {
      return [];
    }

    let attempts;

    if (args.quizId) {
      attempts = await ctx.db
        .query("quiz_attempts")
        .withIndex("by_quiz", (q) => q.eq("quizId", args.quizId!))
        .collect();
    } else {
      attempts = await ctx.db.query("quiz_attempts").collect();
    }

    // Filter to completed attempts only
    attempts = attempts.filter(a => a.completedAt);

    // Sort by completion time (newest first)
    attempts.sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));

    // Apply limit if specified
    if (args.limit) {
      attempts = attempts.slice(0, args.limit);
    }

    // Get user information for each attempt
    const userIds = [...new Set(attempts.map(a => a.userId))];
    const users = await Promise.all(
      userIds.map(async (userId) => {
        const user = await ctx.db
          .query("users")
          .filter((q) => q.eq(q.field("tokenIdentifier"), userId))
          .first();
        return { userId, user };
      })
    );

    const userMap = new Map(users.map(u => [u.userId, u.user]));

    return attempts.map(attempt => ({
      ...attempt,
      user: userMap.get(attempt.userId),
    }));
  },
});