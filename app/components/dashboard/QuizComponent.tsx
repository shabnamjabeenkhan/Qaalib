"use client";

import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Progress } from "~/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import { Label } from "~/components/ui/label";
import { CheckCircle, XCircle, Clock, Trophy, AlertCircle, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import type { Id } from "../../../convex/_generated/dataModel";
import { useAuth } from "@clerk/react-router";

interface QuizComponentProps {
  moduleId: Id<"modules">;
  onQuizPassed?: () => void;
}

export default function QuizComponent({ moduleId, onQuizPassed }: QuizComponentProps) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [showResults, setShowResults] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [attemptId, setAttemptId] = useState<Id<"quiz_attempts"> | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);

  const { isSignedIn, isLoaded } = useAuth();

  // Only make queries when auth is fully loaded
  const quiz = useQuery(
    api.quizzes.getQuizByModule,
    isLoaded ? { moduleId } : "skip"
  );
  const attempts = useQuery(
    api.quizzes.getUserQuizAttempts,
    isLoaded && isSignedIn ? { moduleId } : "skip"
  );

  // Debug logging (remove this in production)
  // console.log("QuizComponent debug:", {
  //   moduleId,
  //   quiz,
  //   attempts,
  //   isLoaded,
  //   isSignedIn,
  //   quizLoading: quiz === undefined,
  //   quizExists: quiz !== null,
  //   quizActive: quiz?.isActive
  // });

  // Show loading while auth is loading
  if (!isLoaded) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <p className="text-muted-foreground">Loading...</p>
        </CardContent>
      </Card>
    );
  }

  // Show sign-in prompt if not authenticated
  if (!isSignedIn) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <p className="text-muted-foreground">Please sign in to access the quiz.</p>
        </CardContent>
      </Card>
    );
  }
  const startAttempt = useMutation(api.quizzes.startQuizAttempt);
  const submitAnswer = useMutation(api.quizzes.submitAnswer);
  const completeAttempt = useMutation(api.quizzes.completeQuizAttempt);

  const currentAttempt = attempts?.find((a: any) => !a.completedAt);
  const latestCompletedAttempt = attempts
    ?.filter((a: any) => a.completedAt)
    .sort((a: any, b: any) => (b.completedAt || 0) - (a.completedAt || 0))[0];

  // Set attempt ID when we have an active attempt
  useEffect(() => {
    if (currentAttempt?._id) {
      setAttemptId(currentAttempt._id);
    }
  }, [currentAttempt?._id]);

  // Timer effect
  useEffect(() => {
    if (!currentAttempt || !quiz?.timeLimitMinutes || showResults) return;

    const startTime = currentAttempt.startedAt;
    const timeLimitMs = quiz.timeLimitMinutes * 60 * 1000;
    const endTime = startTime + timeLimitMs;

    // Calculate remaining time immediately (fixes refresh issue)
    const updateTimer = () => {
      const remaining = Math.max(0, endTime - Date.now());
      setTimeRemaining(remaining / 1000); // seconds

      if (remaining <= 0 && !isCompleting) {
        handleCompleteQuiz();
      }
    };

    // Set initial time immediately
    updateTimer();

    // Check if time has already expired (user was away too long)
    const elapsed = (Date.now() - startTime) / (1000 * 60); // minutes
    const timeLimit = quiz.timeLimitMinutes;

    if (elapsed > timeLimit) {
      // Time has already expired
      toast.error("Time limit exceeded while you were away. Auto-submitting quiz.");
      handleCompleteQuiz();
      return; // Don't start the interval
    } else if (elapsed > timeLimit * 0.9) {
      // Warn if 90% of time has passed
      const remainingMinutes = Math.ceil(timeLimit - elapsed);
      toast.warning(`Warning: Only ${remainingMinutes} minute${remainingMinutes !== 1 ? 's' : ''} remaining!`);
    }

    // Then update every second
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [currentAttempt, quiz, showResults, isCompleting]);

  // Load existing answers from current attempt
  useEffect(() => {
    if (currentAttempt?.answers) {
      const answersMap: Record<string, string> = {};
      currentAttempt.answers.forEach((answer: any) => {
        answersMap[answer.questionId] = answer.selectedAnswerId;
      });
      setSelectedAnswers(answersMap);
    }
  }, [currentAttempt?.answers]);

  // Keyboard navigation
  const handleKeyPress = useCallback((event: KeyboardEvent) => {
    if (!quiz?.questions || showResults || !currentAttempt) return;

    const totalQuestions = quiz.questions.length;

    switch (event.key) {
      case 'ArrowLeft':
        if (currentQuestionIndex > 0) {
          setCurrentQuestionIndex(prev => prev - 1);
          event.preventDefault();
        }
        break;
      case 'ArrowRight':
        if (currentQuestionIndex < totalQuestions - 1) {
          setCurrentQuestionIndex(prev => prev + 1);
          event.preventDefault();
        }
        break;
      case 'Enter':
        if (currentQuestionIndex === totalQuestions - 1) {
          handleCompleteQuiz();
        } else if (selectedAnswers[quiz.questions[currentQuestionIndex]._id]) {
          setCurrentQuestionIndex(prev => prev + 1);
        }
        event.preventDefault();
        break;
      case '1':
      case '2':
      case '3':
      case '4':
      case '5':
        const questionAnswers = quiz.questions[currentQuestionIndex]?.answers;
        const answerIndex = parseInt(event.key) - 1;
        if (questionAnswers && answerIndex < questionAnswers.length) {
          const answerId = questionAnswers[answerIndex]._id;
          handleAnswerSelect(quiz.questions[currentQuestionIndex]._id, answerId);
        }
        event.preventDefault();
        break;
    }
  }, [currentQuestionIndex, quiz, showResults, currentAttempt, selectedAnswers]);

  useEffect(() => {
    if (currentAttempt && !showResults) {
      document.addEventListener('keydown', handleKeyPress);
      return () => document.removeEventListener('keydown', handleKeyPress);
    }
  }, [handleKeyPress, currentAttempt, showResults]);

  const handleStartQuiz = async () => {
    if (!isSignedIn || !quiz) return;

    try {
      const newAttemptId = await startAttempt({ quizId: quiz._id });
      setAttemptId(newAttemptId);
      setShowResults(false);
      setCurrentQuestionIndex(0);
      setSelectedAnswers({});
      toast.success("Quiz started!");
    } catch (error: any) {
      toast.error(error.message || "Failed to start quiz");

      // If quiz is no longer available, refresh the component
      if (error.message?.includes("no longer available")) {
        window.location.reload();
      }
    }
  };

  const handleAnswerSelect = async (questionId: Id<"quiz_questions">, answerId: Id<"quiz_answers">) => {
    if (!attemptId || !isSignedIn) return;

    setSelectedAnswers(prev => ({ ...prev, [questionId]: answerId }));

    try {
      await submitAnswer({
        attemptId,
        questionId,
        answerId,
      });
    } catch (error) {
      console.error("Failed to submit answer:", error);
      toast.error("Failed to save answer");
    }
  };

  const handleCompleteQuiz = async () => {
    if (!attemptId || isCompleting || !isSignedIn) return;

    setIsCompleting(true);

    try {
      const result = await completeAttempt({ attemptId });

      if (result.passed) {
        toast.success(`Quiz passed! Score: ${result.score.toFixed(1)}%`);
        onQuizPassed?.();
      } else {
        toast.error(`Quiz failed. Score: ${result.score.toFixed(1)}%`);
      }

      setShowResults(true);
      setAttemptId(null);
    } catch (error) {
      toast.error("Failed to complete quiz");
    } finally {
      setIsCompleting(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Show loading state while quiz is being fetched
  if (quiz === undefined) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <p className="text-muted-foreground">Loading quiz...</p>
        </CardContent>
      </Card>
    );
  }

  // Show no quiz message only when quiz is explicitly null or inactive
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
  if (showResults || (latestCompletedAttempt && !currentAttempt)) {
    const result = latestCompletedAttempt;
    if (!result) return null;

    const score = result.score || 0;
    const passed = result.passed;
    const answers = result.answers || [];
    const correctCount = answers.filter((a: any) => a.isCorrect).length;
    const totalQuestions = quiz.questions?.length || 0;

    if (showReview) {
      return (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Quiz Review</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowReview(false)}
              >
                Back to Results
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {quiz.questions?.map((question: any, index: number) => {
                const userAnswer = answers.find((a: any) => a.questionId === question._id);
                const correctAnswer = question.answers?.find((a: any) => a.isCorrect);
                const selectedAnswer = question.answers?.find((a: any) => a._id === userAnswer?.selectedAnswerId);
                const isCorrect = userAnswer?.isCorrect || false;

                return (
                  <div key={question._id} className="border rounded p-4">
                    <div className="flex items-start gap-2 mb-3">
                      <span className="text-sm font-medium text-muted-foreground">Q{index + 1}</span>
                      {isCorrect ? (
                        <CheckCircle className="w-4 h-4 text-green-600 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-600 mt-0.5" />
                      )}
                      <div
                        className="prose prose-sm max-w-none flex-1"
                        dangerouslySetInnerHTML={{ __html: question.question }}
                      />
                    </div>

                    <div className="space-y-2 ml-6">
                      {selectedAnswer && (
                        <div className={`p-2 rounded ${isCorrect ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                          <div className="text-sm font-medium">Your answer:</div>
                          <div
                            className="text-sm"
                            dangerouslySetInnerHTML={{ __html: selectedAnswer.answer }}
                          />
                        </div>
                      )}

                      {!isCorrect && correctAnswer && (
                        <div className="p-2 rounded bg-green-50 border border-green-200">
                          <div className="text-sm font-medium text-green-800">Correct answer:</div>
                          <div
                            className="text-sm text-green-700"
                            dangerouslySetInnerHTML={{ __html: correctAnswer.answer }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      );
    }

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

            {/* Detailed Statistics */}
            <div className="grid grid-cols-3 gap-4 py-4 border-t border-b">
              <div className="text-center">
                <div className="text-lg font-semibold">{correctCount}</div>
                <div className="text-xs text-muted-foreground">Correct</div>
              </div>
              <div className="text-center">
                <div className="text-lg font-semibold">{totalQuestions - correctCount}</div>
                <div className="text-xs text-muted-foreground">Incorrect</div>
              </div>
              <div className="text-center">
                <div className="text-lg font-semibold">{totalQuestions}</div>
                <div className="text-xs text-muted-foreground">Total</div>
              </div>
            </div>

            {result.timeSpentMinutes && (
              <div className="text-sm text-muted-foreground">
                Time spent: {Math.round(result.timeSpentMinutes)} minutes
                {quiz.timeLimitMinutes && (
                  <span> of {quiz.timeLimitMinutes} minutes</span>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <Button
                variant="outline"
                onClick={() => setShowReview(true)}
                className="flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Review Answers
              </Button>

              {!passed && (
                <Button onClick={handleStartQuiz}>
                  Retake Quiz
                </Button>
              )}
            </div>

            {passed && (
              <div className="bg-green-50 border border-green-200 rounded p-3">
                <div className="flex items-center gap-2 text-green-800">
                  <Trophy className="w-4 h-4" />
                  <span className="font-medium">Congratulations!</span>
                </div>
                <p className="text-sm text-green-700 mt-1">
                  You can now mark this module as completed.
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Show start screen if no active attempt
  if (!currentAttempt) {
    const hasPassedBefore = attempts?.some((a: any) => a.passed);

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
  const totalQuestions = quiz.questions?.length || 0;
  const answeredCount = Object.keys(selectedAnswers).length;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Question {currentQuestionIndex + 1} of {totalQuestions}</CardTitle>
          <div className="flex items-center gap-4">
            {timeRemaining !== null && (
              <div className={`flex items-center gap-1 text-sm px-2 py-1 rounded ${
                timeRemaining < 300
                  ? 'bg-red-100 text-red-800 border border-red-200'
                  : timeRemaining < 600
                  ? 'bg-yellow-100 text-yellow-800 border border-yellow-200'
                  : 'text-muted-foreground'
              }`}>
                <Clock className={`w-4 h-4 ${timeRemaining < 300 ? 'animate-pulse' : ''}`} />
                <span className="font-mono font-medium">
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
            onValueChange={(value: string) => handleAnswerSelect(currentQuestion._id, value as any)}
          >
            <div className="space-y-3">
              {currentQuestion?.answers?.map((answer: any, index: number) => (
                <div
                  key={answer._id}
                  className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center space-x-2">
                    <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs font-medium text-gray-600">
                      {index + 1}
                    </div>
                    <RadioGroupItem value={answer._id} id={answer._id} />
                  </div>
                  <Label
                    htmlFor={answer._id}
                    className="flex-1 cursor-pointer leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: answer.answer }}
                  />
                </div>
              ))}
            </div>
          </RadioGroup>

          {/* Mobile-first navigation */}
          <div className="space-y-4">
            {/* Answer count and navigation hints */}
            <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                <span>{answeredCount} of {totalQuestions} answered</span>
              </div>
              <div className="hidden md:block text-xs">
                Use ← → arrow keys or 1-{currentQuestion?.answers?.length || 0} to navigate
              </div>
            </div>

            {/* Question indicators for mobile */}
            <div className="flex justify-center md:hidden">
              <div className="flex gap-1 overflow-x-auto pb-2 max-w-full">
                {quiz.questions?.map((_, index) => (
                  <button
                    key={index}
                    onClick={() => setCurrentQuestionIndex(index)}
                    className={`flex-shrink-0 w-8 h-8 rounded text-xs font-medium transition-colors ${
                      index === currentQuestionIndex
                        ? 'bg-primary text-primary-foreground'
                        : selectedAnswers[quiz.questions![index]._id]
                        ? 'bg-green-100 text-green-800 border border-green-300'
                        : 'bg-gray-100 text-gray-600 border border-gray-300'
                    }`}
                  >
                    {index + 1}
                  </button>
                ))}
              </div>
            </div>

            {/* Main navigation buttons */}
            <div className="flex justify-between items-center">
              <Button
                variant="outline"
                onClick={() => setCurrentQuestionIndex(prev => Math.max(0, prev - 1))}
                disabled={currentQuestionIndex === 0}
                className="flex items-center gap-2"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Previous</span>
              </Button>

              {currentQuestionIndex === totalQuestions - 1 ? (
                <Button
                  onClick={handleCompleteQuiz}
                  disabled={isCompleting}
                  className="flex items-center gap-2"
                  size="lg"
                >
                  {isCompleting ? "Completing..." : "Complete Quiz"}
                  <CheckCircle className="w-4 h-4" />
                </Button>
              ) : (
                <Button
                  onClick={() => setCurrentQuestionIndex(prev => prev + 1)}
                  disabled={!selectedAnswers[currentQuestion?._id]}
                  className="flex items-center gap-2"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>

          {timeRemaining !== null && timeRemaining < 300 && (
            <div className="bg-red-50 border border-red-200 rounded p-3">
              <div className="flex items-center gap-2 text-red-800">
                <AlertCircle className="w-4 h-4" />
                <span className="font-medium">Time Warning!</span>
              </div>
              <p className="text-sm text-red-700 mt-1">
                Less than 5 minutes remaining. The quiz will auto-submit when time runs out.
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}