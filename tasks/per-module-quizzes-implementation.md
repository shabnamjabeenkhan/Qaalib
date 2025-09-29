# Per-Module Quizzes Implementation Guide

## Overview

This guide details the implementation of **per-module quizzes (admin-authored MCQs) with completion gating** for the Qaalib platform. The feature will allow admins to create multiple-choice quizzes for each module, require students to pass these quizzes to complete modules, and track quiz performance.

## Tech Stack Context
- **Frontend**: React Router v7, TypeScript, Tailwind CSS
- **Backend**: Convex (real-time database)
- **Auth**: Clerk
- **Admin Interface**: Existing admin panel with RichTextEditor

## Database Schema Changes

### 1. Quiz Tables

Add these new tables to `convex/schema.ts`:

```typescript
// Quiz for each module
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

// Individual questions in a quiz
quiz_questions: defineTable({
  quizId: v.id("quizzes"),
  question: v.string(), // HTML content for rich text
  order: v.number(),
  createdAt: v.optional(v.number()),
})
.index("by_quiz", ["quizId"]),

// Answer options for each question
quiz_answers: defineTable({
  questionId: v.id("quiz_questions"),
  answer: v.string(), // HTML content
  isCorrect: v.boolean(),
  order: v.number(),
  createdAt: v.optional(v.number()),
})
.index("by_question", ["questionId"]),

// Student quiz attempts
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
```

## Backend Functions (Convex)

### 1. Quiz Management Functions
Create `convex/quizzes.ts`:

```typescript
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
        updatedAt: Date.now(),
      });
    }

    if (updates.answers) {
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
```

### 2. Quiz Taking Functions
Add to `convex/quizzes.ts`:

```typescript
// Start quiz attempt
export const startQuizAttempt = mutation({
  args: { quizId: v.id("quizzes") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    // Check if user already has a completed attempt
    const existingCompleted = await ctx.db
      .query("quiz_attempts")
      .withIndex("by_user_quiz", (q) =>
        q.eq("userId", identity.subject).eq("quizId", args.quizId)
      )
      .filter((q) => q.neq(q.field("completedAt"), null))
      .first();

    if (existingCompleted) {
      throw new Error("Quiz already completed");
    }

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
```

### 3. Update Progress Logic
Modify `convex/progress.ts` to include quiz completion gating:

```typescript
// Update toggleComplete to check quiz requirement
export const toggleComplete = mutation({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");
    const userId = identity.subject;

    // Check if module has an active quiz that must be passed
    const quiz = await ctx.db
      .query("quizzes")
      .withIndex("by_module", (q) => q.eq("moduleId", args.moduleId))
      .filter((q) => q.eq(q.field("isActive"), true))
      .first();

    if (quiz) {
      // Check for passing quiz attempt
      const passingAttempt = await ctx.db
        .query("quiz_attempts")
        .withIndex("by_user_quiz", (q) =>
          q.eq("userId", userId).eq("quizId", quiz._id)
        )
        .filter((q) =>
          q.and(
            q.neq(q.field("completedAt"), null),
            q.eq(q.field("passed"), true)
          )
        )
        .first();

      if (!passingAttempt) {
        throw new Error("Quiz must be passed before completing module");
      }
    }

    // ... rest of existing toggleComplete logic
  },
});
```

## Admin Interface Components

### 1. Quiz Management Component
Create `app/components/admin/QuizManager.tsx`:

```tsx
"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "~/convex/_generated/api";
import RichTextEditor from "./RichTextEditor";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "~/components/ui/dialog";
import { Plus, Edit, Trash2, CheckCircle, XCircle } from "lucide-react";
import { toast } from "sonner";

interface QuizManagerProps {
  moduleId: string;
  moduleTitle: string;
}

export default function QuizManager({ moduleId, moduleTitle }: QuizManagerProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<string | null>(null);

  const quiz = useQuery(api.quizzes.getQuizByModule, { moduleId });
  const createQuiz = useMutation(api.quizzes.createQuiz);
  const updateQuiz = useMutation(api.quizzes.updateQuiz);
  const addQuestion = useMutation(api.quizzes.addQuestion);
  const updateQuestion = useMutation(api.quizzes.updateQuestion);
  const deleteQuestion = useMutation(api.quizzes.deleteQuestion);

  const handleCreateQuiz = async (formData: FormData) => {
    try {
      await createQuiz({
        moduleId,
        title: formData.get("title") as string,
        description: formData.get("description") as string,
        passingScore: parseInt(formData.get("passingScore") as string),
        timeLimitMinutes: formData.get("timeLimitMinutes")
          ? parseInt(formData.get("timeLimitMinutes") as string)
          : undefined,
      });
      toast.success("Quiz created");
      setIsCreating(false);
    } catch (error) {
      toast.error("Failed to create quiz");
    }
  };

  const handleAddQuestion = async (formData: FormData) => {
    if (!quiz) return;

    const question = formData.get("question") as string;
    const answers = [];
    let index = 0;

    while (formData.has(`answer-${index}`)) {
      const answer = formData.get(`answer-${index}`) as string;
      const isCorrect = formData.has(`correct-${index}`);

      if (answer.trim()) {
        answers.push({ answer, isCorrect });
      }
      index++;
    }

    try {
      await addQuestion({
        quizId: quiz._id,
        question,
        answers,
      });
      toast.success("Question added");
    } catch (error) {
      toast.error("Failed to add question");
    }
  };

  if (!quiz) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Quiz for {moduleTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          {!isCreating ? (
            <Button onClick={() => setIsCreating(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create Quiz
            </Button>
          ) : (
            <QuizForm onSubmit={handleCreateQuiz} onCancel={() => setIsCreating(false)} />
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          Quiz: {quiz.title}
          <div className="flex items-center gap-2">
            <Label htmlFor="active">Active</Label>
            <Switch
              id="active"
              checked={quiz.isActive ?? true}
              onCheckedChange={(checked) =>
                updateQuiz({ quizId: quiz._id, isActive: checked })
              }
            />
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label>Description</Label>
          <p className="text-sm text-muted-foreground">{quiz.description}</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>Passing Score</Label>
            <p className="text-sm">{quiz.passingScore}%</p>
          </div>
          {quiz.timeLimitMinutes && (
            <div>
              <Label>Time Limit</Label>
              <p className="text-sm">{quiz.timeLimitMinutes} minutes</p>
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <Label>Questions ({quiz.questions?.length || 0})</Label>
            <Dialog>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Question
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Add Question</DialogTitle>
                </DialogHeader>
                <QuestionForm onSubmit={handleAddQuestion} />
              </DialogContent>
            </Dialog>
          </div>

          <div className="space-y-2">
            {quiz.questions?.map((question, index) => (
              <QuestionCard
                key={question._id}
                question={question}
                index={index}
                onEdit={() => setEditingQuestion(question._id)}
                onDelete={() => deleteQuestion({ questionId: question._id })}
              />
            ))}
          </div>
        </div>
      </CardContent>

      {editingQuestion && (
        <QuestionEditDialog
          questionId={editingQuestion}
          onClose={() => setEditingQuestion(null)}
        />
      )}
    </Card>
  );
}

function QuizForm({ onSubmit, onCancel }: {
  onSubmit: (data: FormData) => void;
  onCancel: () => void;
}) {
  return (
    <form action={onSubmit} className="space-y-4">
      <div>
        <Label htmlFor="title">Quiz Title</Label>
        <Input id="title" name="title" required />
      </div>

      <div>
        <Label htmlFor="description">Description</Label>
        <Input id="description" name="description" />
      </div>

      <div>
        <Label htmlFor="passingScore">Passing Score (%)</Label>
        <Input
          id="passingScore"
          name="passingScore"
          type="number"
          min="0"
          max="100"
          defaultValue="70"
          required
        />
      </div>

      <div>
        <Label htmlFor="timeLimitMinutes">Time Limit (minutes, optional)</Label>
        <Input
          id="timeLimitMinutes"
          name="timeLimitMinutes"
          type="number"
          min="1"
        />
      </div>

      <div className="flex gap-2">
        <Button type="submit">Create Quiz</Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function QuestionForm({ onSubmit }: { onSubmit: (data: FormData) => void }) {
  const [answerCount, setAnswerCount] = useState(4);

  return (
    <form action={onSubmit} className="space-y-4">
      <div>
        <Label>Question</Label>
        <RichTextEditor
          value=""
          onChange={() => {}} // Will be handled by form
          placeholder="Enter your question..."
          heightClass="min-h-20"
        />
        <input type="hidden" name="question" />
      </div>

      <div>
        <div className="flex items-center justify-between">
          <Label>Answers</Label>
          <Button
            type="button"
            size="sm"
            onClick={() => setAnswerCount(prev => prev + 1)}
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Answer
          </Button>
        </div>

        <div className="space-y-2 mt-2">
          {Array.from({ length: answerCount }, (_, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="checkbox"
                name={`correct-${i}`}
                className="w-4 h-4"
              />
              <RichTextEditor
                value=""
                onChange={() => {}}
                placeholder={`Answer ${i + 1}`}
                heightClass="min-h-16"
              />
              <input type="hidden" name={`answer-${i}`} />
            </div>
          ))}
        </div>
      </div>

      <Button type="submit">Add Question</Button>
    </form>
  );
}

function QuestionCard({ question, index, onEdit, onDelete }: {
  question: any;
  index: number;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const correctAnswer = question.answers?.find((a: any) => a.isCorrect);

  return (
    <Card className="p-3">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-sm font-medium">Q{index + 1}</span>
            <div
              className="text-sm prose prose-sm max-w-none flex-1"
              dangerouslySetInnerHTML={{ __html: question.question }}
            />
          </div>
          <div className="text-sm text-muted-foreground">
            Correct: {correctAnswer ? (
              <span className="inline-flex items-center gap-1">
                <CheckCircle className="w-3 h-3 text-green-600" />
                <span dangerouslySetInnerHTML={{ __html: correctAnswer.answer }} />
              </span>
            ) : "None set"}
          </div>
        </div>
        <div className="flex gap-1">
          <Button size="sm" variant="outline" onClick={onEdit}>
            <Edit className="w-4 h-4" />
          </Button>
          <Button size="sm" variant="outline" onClick={onDelete}>
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </Card>
  );
}

function QuestionEditDialog({ questionId, onClose }: {
  questionId: string;
  onClose: () => void;
}) {
  // Implementation for editing questions
  return null; // Simplified for brevity
}
```

### 2. Integrate Quiz Manager into Admin Panel
Update `app/routes/admin.tsx` to include quiz management:

```tsx
// Add to imports
import QuizManager from "~/components/admin/QuizManager";

// Add to AdminSplitView component, in the left column after the Summary card
<Card>
  <CardHeader className="pb-2">
    <CardTitle className="text-base">Quiz</CardTitle>
  </CardHeader>
  <CardContent>
    {selectedModuleId && (
      <QuizManager
        moduleId={selectedModuleId}
        moduleTitle={selectedModule?.title || "Unknown Module"}
      />
    )}
  </CardContent>
</Card>
```

## Student Quiz Interface

### 1. Quiz Component
Create `app/components/dashboard/QuizComponent.tsx`:

```tsx
"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "~/convex/_generated/api";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Progress } from "~/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import { Label } from "~/components/ui/label";
import { CheckCircle, XCircle, Clock, Trophy } from "lucide-react";
import { toast } from "sonner";

interface QuizComponentProps {
  moduleId: string;
  onQuizPassed: () => void;
}

export default function QuizComponent({ moduleId, onQuizPassed }: QuizComponentProps) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [showResults, setShowResults] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);

  const quiz = useQuery(api.quizzes.getQuizByModule, { moduleId });
  const attempts = useQuery(api.quizzes.getUserQuizAttempts, { moduleId });
  const startAttempt = useMutation(api.quizzes.startQuizAttempt);
  const submitAnswer = useMutation(api.quizzes.submitAnswer);
  const completeAttempt = useMutation(api.quizzes.completeQuizAttempt);

  const currentAttempt = attempts?.find(a => !a.completedAt);
  const latestCompletedAttempt = attempts
    ?.filter(a => a.completedAt)
    .sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0))[0];

  // Timer effect
  useEffect(() => {
    if (!currentAttempt || !quiz?.timeLimitMinutes || showResults) return;

    const startTime = currentAttempt.startedAt;
    const timeLimitMs = quiz.timeLimitMinutes * 60 * 1000;
    const endTime = startTime + timeLimitMs;

    const interval = setInterval(() => {
      const remaining = Math.max(0, endTime - Date.now());
      setTimeRemaining(remaining / 1000); // seconds

      if (remaining <= 0) {
        handleCompleteQuiz();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [currentAttempt, quiz, showResults]);

  const handleStartQuiz = async () => {
    try {
      await startAttempt({ quizId: quiz!._id });
      toast.success("Quiz started!");
    } catch (error: any) {
      toast.error(error.message || "Failed to start quiz");
    }
  };

  const handleAnswerSelect = async (questionId: string, answerId: string) => {
    if (!currentAttempt) return;

    setSelectedAnswers(prev => ({ ...prev, [questionId]: answerId }));

    try {
      await submitAnswer({
        attemptId: currentAttempt._id,
        questionId,
        answerId,
      });
    } catch (error) {
      console.error("Failed to submit answer:", error);
    }
  };

  const handleCompleteQuiz = async () => {
    if (!currentAttempt) return;

    try {
      const result = await completeAttempt({ attemptId: currentAttempt._id });

      if (result.passed) {
        toast.success(`Quiz passed! Score: ${result.score.toFixed(1)}%`);
        onQuizPassed();
      } else {
        toast.error(`Quiz failed. Score: ${result.score.toFixed(1)}%`);
      }

      setShowResults(true);
    } catch (error) {
      toast.error("Failed to complete quiz");
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!quiz || !quiz.isActive) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <p className="text-muted-foreground">No quiz available for this module.</p>
        </CardContent>
      </Card>
    );
  }

  // Show results if quiz is completed
  if (showResults && latestCompletedAttempt) {
    const score = latestCompletedAttempt.score || 0;
    const passed = latestCompletedAttempt.passed;

    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {passed ? (
              <CheckCircle className="w-5 h-5 text-green-600" />
            ) : (
              <XCircle className="w-5 h-5 text-red-600" />
            )}
            Quiz Results
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center space-y-4">
            <div>
              <div className="text-3xl font-bold">{score.toFixed(1)}%</div>
              <div className="text-sm text-muted-foreground">
                Passing score: {quiz.passingScore}%
              </div>
            </div>

            <div className={`text-lg font-semibold ${passed ? 'text-green-600' : 'text-red-600'}`}>
              {passed ? 'PASSED' : 'FAILED'}
            </div>

            {latestCompletedAttempt.timeSpentMinutes && (
              <div className="text-sm text-muted-foreground">
                Time spent: {Math.round(latestCompletedAttempt.timeSpentMinutes)} minutes
              </div>
            )}

            {!passed && (
              <Button onClick={handleStartQuiz}>
                Retake Quiz
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Show start screen if no active attempt
  if (!currentAttempt) {
    const hasPassedBefore = attempts?.some(a => a.passed);

    return (
      <Card>
        <CardHeader>
          <CardTitle>{quiz.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {quiz.description && (
              <p className="text-muted-foreground">{quiz.description}</p>
            )}

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="font-medium">Questions:</span> {quiz.questions?.length || 0}
              </div>
              <div>
                <span className="font-medium">Passing Score:</span> {quiz.passingScore}%
              </div>
              {quiz.timeLimitMinutes && (
                <>
                  <div>
                    <span className="font-medium">Time Limit:</span> {quiz.timeLimitMinutes} minutes
                  </div>
                  <div></div>
                </>
              )}
            </div>

            {hasPassedBefore && (
              <div className="bg-green-50 border border-green-200 rounded p-3">
                <div className="flex items-center gap-2 text-green-800">
                  <Trophy className="w-4 h-4" />
                  <span className="font-medium">You have already passed this quiz!</span>
                </div>
                <p className="text-sm text-green-700 mt-1">
                  You can retake it if you'd like to improve your score.
                </p>
              </div>
            )}

            <Button onClick={handleStartQuiz} className="w-full">
              {hasPassedBefore ? 'Retake Quiz' : 'Start Quiz'}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Show quiz in progress
  const currentQuestion = quiz.questions?.[currentQuestionIndex];
  const progress = ((currentQuestionIndex + 1) / (quiz.questions?.length || 1)) * 100;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Question {currentQuestionIndex + 1} of {quiz.questions?.length}</CardTitle>
          <div className="flex items-center gap-4">
            {timeRemaining !== null && (
              <div className="flex items-center gap-1 text-sm">
                <Clock className="w-4 h-4" />
                <span className={`font-mono ${timeRemaining < 300 ? 'text-red-600' : ''}`}>
                  {formatTime(timeRemaining)}
                </span>
              </div>
            )}
            <div className="text-sm text-muted-foreground">
              {Math.round(progress)}% complete
            </div>
          </div>
        </div>
        <Progress value={progress} className="mt-2" />
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          <div
            className="prose prose-sm max-w-none"
            dangerouslySetInnerHTML={{ __html: currentQuestion?.question || '' }}
          />

          <RadioGroup
            value={selectedAnswers[currentQuestion?._id] || ''}
            onValueChange={(value) => handleAnswerSelect(currentQuestion._id, value)}
          >
            <div className="space-y-3">
              {currentQuestion?.answers?.map((answer: any) => (
                <div key={answer._id} className="flex items-center space-x-2">
                  <RadioGroupItem value={answer._id} id={answer._id} />
                  <Label
                    htmlFor={answer._id}
                    className="flex-1 cursor-pointer"
                    dangerouslySetInnerHTML={{ __html: answer.answer }}
                  />
                </div>
              ))}
            </div>
          </RadioGroup>

          <div className="flex justify-between">
            <Button
              variant="outline"
              onClick={() => setCurrentQuestionIndex(prev => Math.max(0, prev - 1))}
              disabled={currentQuestionIndex === 0}
            >
              Previous
            </Button>

            {currentQuestionIndex === (quiz.questions?.length || 0) - 1 ? (
              <Button onClick={handleCompleteQuiz}>
                Complete Quiz
              </Button>
            ) : (
              <Button
                onClick={() => setCurrentQuestionIndex(prev => prev + 1)}
                disabled={!selectedAnswers[currentQuestion?._id]}
              >
                Next
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
```

### 2. Integrate Quiz into Dashboard
Update dashboard routes to include quiz component. Add to the module view:

```tsx
// In the dashboard module view, add quiz component before completion
{selectedModule && (
  <Card>
    <CardHeader>
      <CardTitle>Module Quiz</CardTitle>
    </CardHeader>
    <CardContent>
      <QuizComponent
        moduleId={selectedModule._id}
        onQuizPassed={() => {
          // Trigger module completion or refresh progress
          refetchProgress();
        }}
      />
    </CardContent>
  </Card>
)}
```

## Migration and Setup

### 1. Run Migration
```bash
npm run typecheck  # Generate new types
npx convex deploy  # Deploy schema changes
```

### 2. Update Progress Logic
The existing `toggleComplete` function now checks for quiz completion before allowing module completion.

### 3. Component Integration
Add the new components to the appropriate routes and ensure proper imports.

### 4. Testing Checklist
- [ ] Create quiz for a module as admin
- [ ] Add questions with multiple choice answers
- [ ] Take quiz as student on desktop and mobile
- [ ] Verify quiz passing requirement for module completion
- [ ] Test quiz retakes and result persistence
- [ ] Verify admin can edit/disable quizzes
- [ ] Test responsive layouts on different screen sizes
- [ ] Verify accessibility features (keyboard navigation, screen readers)
- [ ] Test timer functionality and auto-submission

### 5. Performance Considerations
- **Lazy Loading**: Load quiz data only when needed
- **Pagination**: For long question lists in admin
- **Caching**: Cache quiz results to reduce database queries
- **Optimistic Updates**: Immediate UI feedback for quiz actions

## User Flows and UI Integration

### Admin User Flow

#### 1. Accessing Quiz Management
- Navigate to `/admin` (admin panel)
- Quiz management is integrated into the existing module editor
- Select a module from the left sidebar to view its quiz

#### 2. Creating a Quiz
1. In the admin panel, select a module
2. Look for the "Quiz" section in the left column (below the Summary editor)
3. Click "Create Quiz" button if no quiz exists
4. Fill in quiz details:
   - **Title**: e.g., "Module 1 Assessment"
   - **Description**: Optional context for students
   - **Passing Score**: Percentage required (default 70%)
   - **Time Limit**: Optional time constraint in minutes

#### 3. Adding Questions
1. Click "Add Question" in the quiz section
2. Use the rich text editor to write the question (supports formatting)
3. Add multiple choice answers (minimum 2, recommended 4)
4. Mark the correct answer(s) by checking the box
5. Use rich text formatting for answers too (math symbols, etc.)
6. Save the question

#### 4. Managing Quizzes
- **Enable/Disable**: Toggle the "Active" switch to show/hide quiz from students
- **Edit Questions**: Click edit icon on any question to modify
- **Delete Questions**: Remove questions that are no longer needed
- **Quiz Settings**: Update passing score, time limits, title, description

### Student User Flow

#### 1. Discovering Quizzes
- Quizzes appear automatically in the module view when available
- Quiz section shows below the video but above notes/resources
- Only active quizzes are visible to students

#### 2. Taking a Quiz
1. Click "Start Quiz" button
2. Read quiz instructions (title, description, passing score, time limit)
3. Answer questions one by one:
   - Questions display with rich formatting (math, etc.)
   - Select one answer per question (radio buttons)
   - Navigate with Previous/Next buttons
   - Progress bar shows completion status
   - Timer counts down if time limit is set

#### 3. Completing a Quiz
- Click "Complete Quiz" on the final question
- System automatically grades and shows results:
  - Score percentage
  - Pass/Fail status
  - Time taken (if applicable)
- **Passing**: Module completion is now allowed
- **Failing**: Can retake the quiz (no limits on attempts)

#### 4. Quiz Results and Retakes
- Results show detailed feedback
- Students can retake failed quizzes immediately
- Previous passing attempts prevent retakes (but allow viewing results)
- Quiz history is tracked (best score, attempts, etc.)

## UI Integration Points

### 1. Admin Panel Updates (`app/routes/admin.tsx`)

#### Quiz Manager Integration
Add the QuizManager component to the left column after the Summary editor:

```tsx
{/* Add after the Summary Card */}
<Card>
  <CardHeader className="pb-2">
    <CardTitle className="text-base">Quiz</CardTitle>
  </CardHeader>
  <CardContent>
    {selectedModuleId && (
      <QuizManager
        moduleId={selectedModuleId}
        moduleTitle={selectedModule?.title || "Unknown Module"}
      />
    )}
  </CardContent>
</Card>
```

#### Responsive Layout Considerations
- **Desktop**: Quiz editor takes full width in left column
- **Tablet**: Stack quiz editor below summary editor
- **Mobile**: Collapse quiz editor into expandable section

### 2. Student Dashboard Updates (`app/routes/dashboard/index.tsx`)

#### Quiz Component Integration
Add quiz component to `MainLearningPanel` after the video card but before the summary:

```tsx
{/* Add after the video Card, before the summary grid */}
{selectedModule && (
  <QuizComponent
    moduleId={selectedModule._id}
    onQuizPassed={() => {
      // Trigger module completion check
      refetchProgress();
    }}
  />
)}
```

#### Module Completion Logic Update
The existing completion checkbox needs quiz validation. Update the completion handler:

```tsx
// In the completion checkbox onChange handler
onChange={async () => {
  if (!selectedModule) return;
  const next = !isCompleted;
  setOptimisticCompleted((prev) => ({ ...prev, [selectedModule._id]: next }));
  setPendingIds((prev) => ({ ...prev, [selectedModule._id]: true }));
  try {
    await toggleProgress({ moduleId: selectedModule._id });
    // Quiz validation happens server-side in toggleComplete
  } catch (e) {
    // Handle quiz requirement error
    if (e.message?.includes("Quiz must be passed")) {
      toast.error("Complete the quiz first to mark this module as done!");
    }
    setOptimisticCompleted((prev) => ({ ...prev, [selectedModule._id]: !next }));
  } finally {
    setPendingIds((prev) => ({ ...prev, [selectedModule._id]: false }));
  }
}}
```

### 3. Sidebar Progress Indicators (`app/components/dashboard/app-sidebar.tsx`)

#### Quiz Status Visualization
Update module display to show quiz status:

```tsx
// Add quiz status to module rendering
const quiz = useQuery(api.quizzes.getQuizByModule, { moduleId: m._id });
const hasQuiz = quiz && quiz.isActive;
const quizPassed = /* check if student passed the quiz */;

// Update the module styling
className={`flex-1 justify-start transition-colors border focus:outline-none focus-visible:outline-none ring-0
  ${isSelected
    ? "bg-primary/10 text-primary border-primary/20"
    : isCompleted
      ? "bg-green-50 text-green-800 border-green-200"
      : hasQuiz && !quizPassed
        ? "bg-yellow-50 text-yellow-800 border-yellow-200"
        : isLocked
          ? "border-muted-foreground/30 border-dashed text-muted-foreground/90"
          : "hover:bg-sidebar-accent border-muted-foreground/30 border-dashed"}
`}
```

#### Quiz Icons and Badges
Add visual indicators for quiz status:
- 🧠 Quiz available but not taken
- ✅ Quiz passed
- ❌ Quiz failed (needs retake)
- ⏱️ Quiz in progress

## Responsive Design Considerations

### Mobile-First Approach
- **Quiz List (Admin)**: Stack vertically, use accordion for question details
- **Quiz Taking (Student)**: Single question per screen, swipe navigation
- **Results Screen**: Stack metrics vertically, use progress rings instead of bars

### Tablet Optimizations
- **Admin Panel**: Two-column layout with collapsible quiz editor
- **Student Quiz**: Side-by-side question/answers layout
- **Progress Tracking**: Compact cards with expandable details

### Desktop Enhancements
- **Admin**: Full rich text editing with preview pane
- **Student**: Multi-pane quiz interface with question list sidebar
- **Analytics**: Detailed progress charts and heatmaps

### Component-Level Responsive Patterns

#### QuizManager Component
```tsx
// Responsive grid layout
<div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
  {/* Quiz settings - full width on mobile, half on desktop */}
  <div className="lg:col-span-1">
    <QuizSettingsForm />
  </div>

  {/* Questions list - full width on mobile, half on desktop */}
  <div className="lg:col-span-1">
    <QuestionsList />
  </div>
</div>

// Question editor modal - full screen on mobile
<Dialog className="max-w-4xl w-full max-h-[90vh] overflow-auto">
```

#### QuizComponent
```tsx
// Responsive question layout
<div className="space-y-6">
  {/* Progress bar - full width */}
  <Progress value={progress} className="w-full" />

  {/* Question content - responsive text */}
  <div className="prose prose-sm sm:prose-base max-w-none">
    <div dangerouslySetInnerHTML={{ __html: currentQuestion?.question }} />
  </div>

  {/* Answers - stack on mobile, grid on larger screens */}
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
    {answers.map((answer) => (
      <AnswerOption key={answer._id} answer={answer} />
    ))}
  </div>

  {/* Navigation - full width, responsive button layout */}
  <div className="flex flex-col sm:flex-row gap-2 justify-between">
    <Button variant="outline" disabled={currentIndex === 0}>
      Previous
    </Button>
    <Button onClick={handleNext}>
      {isLastQuestion ? 'Complete Quiz' : 'Next'}
    </Button>
  </div>
</div>
```

### Accessibility Considerations
- **Keyboard Navigation**: Full keyboard support for quiz taking
- **Screen Reader**: Proper ARIA labels and semantic HTML
- **Focus Management**: Clear focus indicators and logical tab order
- **Color Contrast**: High contrast for quiz status indicators
- **Time Warnings**: Audio/visual alerts for time limits

## Component Architecture Updates

### New Components to Create

1. **QuizManager** (`app/components/admin/QuizManager.tsx`)
   - Main quiz administration interface
   - Integrates with existing RichTextEditor

2. **QuizComponent** (`app/components/dashboard/QuizComponent.tsx`)
   - Student quiz taking interface
   - Real-time progress and timer

3. **QuestionForm** (`app/components/admin/QuestionForm.tsx`)
   - Reusable question creation/editing form
   - Rich text support for questions and answers

4. **QuizResults** (`app/components/dashboard/QuizResults.tsx`)
   - Results display with pass/fail feedback
   - Retake options

5. **QuizTimer** (`app/components/ui/quiz-timer.tsx`)
   - Countdown timer component
   - Visual and audio alerts

### Updated Components

1. **Progress Tracking**: Add quiz validation to completion logic
2. **Module Sidebar**: Show quiz status indicators
3. **Admin Panel Layout**: Add quiz management section
4. **Student Dashboard**: Integrate quiz flow into module view

## Additional Features to Consider

1. **Quiz Analytics**: Track question difficulty, common wrong answers
2. **Quiz Templates**: Pre-built quiz templates for common question types
3. **Randomized Questions**: Show questions in random order
4. **Quiz Reviews**: Allow students to review their answers after completion
5. **Time Limits**: Enforce time limits per question or entire quiz
6. **Quiz Attempts Limit**: Limit number of retakes
7. **Question Types**: Support for different question types (true/false, multiple choice, etc.)

This implementation provides a complete, responsive quiz system that seamlessly integrates with your existing admin and student interfaces while maintaining the design consistency of your Qaalib platform.
