"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import RichTextEditor from "./RichTextEditor";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "~/components/ui/dialog";
import { Plus, Edit, Trash2, CheckCircle, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { Id } from "../../../convex/_generated/dataModel";

interface QuizManagerProps {
  moduleId: Id<"modules">;
  moduleTitle: string;
}

export default function QuizManager({ moduleId, moduleTitle }: QuizManagerProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<string | null>(null);
  const [editingQuiz, setEditingQuiz] = useState(false);
  const [deletingQuestion, setDeletingQuestion] = useState<string | null>(null);

  const quiz = useQuery(api.quizzes.getQuizByModule, { moduleId });
  const createQuiz = useMutation(api.quizzes.createQuiz);
  const updateQuiz = useMutation(api.quizzes.updateQuiz);
  const addQuestion = useMutation(api.quizzes.addQuestion);
  const updateQuestion = useMutation(api.quizzes.updateQuestion);
  const deleteQuestion = useMutation(api.quizzes.deleteQuestion);

  const handleCreateQuiz = async (formData: FormData) => {
    try {
      await createQuiz({
        moduleId: moduleId as Id<"modules">,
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
    if (!quiz) throw new Error("No quiz available");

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

    if (answers.length === 0) {
      throw new Error("No valid answers provided");
    }

    await addQuestion({
      quizId: quiz._id,
      question,
      answers,
    });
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
              onCheckedChange={(checked: boolean) =>
                updateQuiz({ quizId: quiz._id, isActive: checked })
              }
            />
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <Label>Description</Label>
            <p className="text-sm text-muted-foreground">{quiz.description || "No description"}</p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setEditingQuiz(true)}
          >
            <Edit className="w-4 h-4 mr-2" />
            Edit Quiz Settings
          </Button>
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
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-auto">
                <DialogHeader>
                  <DialogTitle>Add Question</DialogTitle>
                </DialogHeader>
                <QuestionForm onSubmit={handleAddQuestion} />
              </DialogContent>
            </Dialog>
          </div>

          <div className="space-y-2">
            {quiz.questions?.map((question: any, index: number) => (
              <QuestionCard
                key={question._id}
                question={question}
                index={index}
                onEdit={() => setEditingQuestion(question._id)}
                onDelete={() => setDeletingQuestion(question._id)}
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

      {editingQuiz && (
        <QuizEditDialog
          quiz={quiz}
          onClose={() => setEditingQuiz(false)}
          updateQuiz={updateQuiz}
        />
      )}

      <Dialog open={!!deletingQuestion} onOpenChange={(open) => !open && setDeletingQuestion(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Question</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete this question? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setDeletingQuestion(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (deletingQuestion) {
                  try {
                    await deleteQuestion({ questionId: deletingQuestion as any });
                    toast.success("Question deleted");
                    setDeletingQuestion(null);
                  } catch (error) {
                    toast.error("Failed to delete question");
                  }
                }
              }}
            >
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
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
  const [questionContent, setQuestionContent] = useState("");
  const [answers, setAnswers] = useState<{ content: string; isCorrect: boolean }[]>([
    { content: "", isCorrect: false },
    { content: "", isCorrect: false },
    { content: "", isCorrect: false },
    { content: "", isCorrect: false },
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const hasCorrectAnswer = answers.some(a => a.isCorrect);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      if (!questionContent.trim()) {
        toast.error("Please enter a question");
        return;
      }

      const validAnswers = answers.filter(a => a.content.trim());
      if (validAnswers.length < 2) {
        toast.error("Please provide at least 2 answers");
        return;
      }

      if (!validAnswers.some(a => a.isCorrect)) {
        toast.error("Please mark at least one answer as correct");
        return;
      }

      const formData = new FormData();
      formData.set("question", questionContent);

      validAnswers.forEach((answer, i) => {
        formData.set(`answer-${i}`, answer.content);
        if (answer.isCorrect) {
          formData.set(`correct-${i}`, "true");
        }
      });

      await onSubmit(formData);

      // Reset form only on successful submission
      setQuestionContent("");
      setAnswers([
        { content: "", isCorrect: false },
        { content: "", isCorrect: false },
        { content: "", isCorrect: false },
        { content: "", isCorrect: false },
      ]);

      toast.success("Question added successfully");
    } catch (error) {
      toast.error("Failed to add question");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label>Question</Label>
        <RichTextEditor
          value={questionContent}
          onChange={setQuestionContent}
          placeholder="Enter your question..."
          heightClass="min-h-20"
        />
      </div>

      <div>
        <div className="flex items-center justify-between">
          <div>
            <Label>Answers</Label>
            <p className={`text-xs mt-1 ${hasCorrectAnswer ? 'text-green-600' : 'text-amber-600'}`}>
              {hasCorrectAnswer ? '✓ At least one correct answer selected' : '⚠ Mark at least one answer as correct'}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setAnswers([...answers, { content: "", isCorrect: false }]);
            }}
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Answer
          </Button>
        </div>

        <div className="space-y-2 mt-2">
          {answers.map((answer, i) => (
            <div key={i} className="flex items-start gap-2 p-2 border rounded">
              <div className="flex items-center mt-2">
                <input
                  type="checkbox"
                  checked={answer.isCorrect}
                  onChange={(e) => {
                    const newAnswers = [...answers];
                    newAnswers[i].isCorrect = e.target.checked;
                    setAnswers(newAnswers);
                  }}
                  className="w-4 h-4"
                />
                <Label className="ml-2 text-xs text-muted-foreground">
                  {answer.isCorrect ? "Correct" : "Incorrect"}
                </Label>
              </div>
              <div className="flex-1">
                <RichTextEditor
                  value={answer.content}
                  onChange={(content) => {
                    const newAnswers = [...answers];
                    newAnswers[i].content = content;
                    setAnswers(newAnswers);
                  }}
                  placeholder={`Answer ${i + 1}`}
                  heightClass="min-h-16"
                />
              </div>
              {answers.length > 2 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setAnswers(answers.filter((_, index) => index !== i));
                  }}
                  title="Remove answer"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Adding Question..." : "Add Question"}
      </Button>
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
  const [questionContent, setQuestionContent] = useState("");
  const [answers, setAnswers] = useState<{ content: string; isCorrect: boolean }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const question = useQuery(api.quizzes.getQuestion, { questionId: questionId as any });
  const updateQuestion = useMutation(api.quizzes.updateQuestion);

  // Load existing question data
  useEffect(() => {
    if (question) {
      setQuestionContent(question.question);
      setAnswers(question.answers.map((a: any) => ({
        content: a.answer,
        isCorrect: a.isCorrect
      })));
      setIsLoading(false);
    }
  }, [question]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      if (!questionContent.trim()) {
        toast.error("Please enter a question");
        return;
      }

      const validAnswers = answers.filter(a => a.content.trim());
      if (validAnswers.length < 2) {
        toast.error("Please provide at least 2 answers");
        return;
      }

      if (!validAnswers.some(a => a.isCorrect)) {
        toast.error("Please mark at least one answer as correct");
        return;
      }

      await updateQuestion({
        questionId: questionId as any,
        question: questionContent,
        answers: validAnswers.map(a => ({
          answer: a.content,
          isCorrect: a.isCorrect
        }))
      });

      toast.success("Question updated");
      onClose();
    } catch (error) {
      toast.error("Failed to update question");
    } finally {
      setIsSubmitting(false);
    }
  };

  const addAnswer = () => {
    setAnswers([...answers, { content: "", isCorrect: false }]);
  };

  const removeAnswer = (index: number) => {
    if (answers.length > 2) {
      setAnswers(answers.filter((_, i) => i !== index));
    }
  };

  const updateAnswer = (index: number, field: 'content' | 'isCorrect', value: string | boolean) => {
    const newAnswers = [...answers];
    newAnswers[index] = { ...newAnswers[index], [field]: value };
    setAnswers(newAnswers);
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
        <DialogHeader>
          <DialogTitle>Edit Question</DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="p-4">
            <p className="text-sm text-muted-foreground">Loading question...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 p-4">
            <div>
              <Label>Question</Label>
              <RichTextEditor
                value={questionContent}
                onChange={setQuestionContent}
                placeholder="Enter your question..."
                heightClass="min-h-20"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <div>
                  <Label>Answers</Label>
                  <p className="text-xs text-muted-foreground mt-1">
                    Mark at least one answer as correct
                  </p>
                </div>
                <Button type="button" size="sm" onClick={addAnswer}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Answer
                </Button>
              </div>

              <div className="space-y-2 mt-2">
                {answers.map((answer, i) => (
                  <div key={i} className="flex items-start gap-2 p-2 border rounded">
                    <div className="flex items-center mt-2">
                      <input
                        type="checkbox"
                        checked={answer.isCorrect}
                        onChange={(e) => updateAnswer(i, 'isCorrect', e.target.checked)}
                        className="w-4 h-4"
                      />
                      <Label className="ml-2 text-xs text-muted-foreground">
                        {answer.isCorrect ? "Correct" : "Incorrect"}
                      </Label>
                    </div>
                    <div className="flex-1">
                      <RichTextEditor
                        value={answer.content}
                        onChange={(content) => updateAnswer(i, 'content', content)}
                        placeholder={`Answer ${i + 1}`}
                        heightClass="min-h-16"
                      />
                    </div>
                    {answers.length > 2 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => removeAnswer(i)}
                        title="Remove answer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Updating Question..." : "Update Question"}
              </Button>
              <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
                Cancel
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function QuizEditDialog({ quiz, onClose, updateQuiz }: {
  quiz: any;
  onClose: () => void;
  updateQuiz: any;
}) {
  const [title, setTitle] = useState(quiz?.title || "");
  const [description, setDescription] = useState(quiz?.description || "");
  const [passingScore, setPassingScore] = useState(quiz?.passingScore || 70);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(quiz?.timeLimitMinutes || "");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      await updateQuiz({
        quizId: quiz._id,
        title: title.trim(),
        description: description.trim() || undefined,
        passingScore: Math.max(1, Math.min(100, passingScore)),
        timeLimitMinutes: timeLimitMinutes ? parseInt(timeLimitMinutes.toString()) : undefined,
      });

      toast.success("Quiz settings updated");
      onClose();
    } catch (error) {
      toast.error("Failed to update quiz settings");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Quiz Settings</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="edit-title">Quiz Title</Label>
            <Input
              id="edit-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div>
            <Label htmlFor="edit-description">Description</Label>
            <Input
              id="edit-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description"
            />
          </div>

          <div>
            <Label htmlFor="edit-passing-score">Passing Score (%)</Label>
            <Input
              id="edit-passing-score"
              type="number"
              min="1"
              max="100"
              value={passingScore}
              onChange={(e) => setPassingScore(parseInt(e.target.value) || 70)}
              required
            />
          </div>

          <div>
            <Label htmlFor="edit-time-limit">Time Limit (minutes, optional)</Label>
            <Input
              id="edit-time-limit"
              type="number"
              min="1"
              value={timeLimitMinutes}
              onChange={(e) => setTimeLimitMinutes(e.target.value)}
              placeholder="No time limit"
            />
          </div>

          <div className="flex gap-2">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Updating..." : "Update Quiz"}
            </Button>
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}