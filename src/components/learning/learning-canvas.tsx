"use client";

import { useReducer, useEffect, useState } from "react";
import {
  learningReducer,
  initialLearningState,
} from "@/lib/learning/learning-reducer";
import type { LearningState, QuestionData, EvaluationData } from "@/lib/learning/types";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Loader2, AlertCircle } from "lucide-react";

interface LearningCanvasProps {
  courseId: string;
  currentPhase: string;
  currentConcept?: string;
}

export function LearningCanvas({
  courseId,
  currentPhase,
  currentConcept,
}: LearningCanvasProps) {
  const [state, dispatch] = useReducer(learningReducer, initialLearningState);
  const [answer, setAnswer] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load initial question on mount or when concept changes
  useEffect(() => {
    loadNextQuestion();
  }, [courseId, currentConcept]);

  async function loadNextQuestion() {
    try {
      // Check if we have a cached next question from submit-answer response
      const cachedQuestionStr = sessionStorage.getItem(`nextQuestion-${courseId}`);
      if (cachedQuestionStr) {
        sessionStorage.removeItem(`nextQuestion-${courseId}`);
        const questionData: QuestionData = JSON.parse(cachedQuestionStr);
        dispatch({ type: "LOAD_QUESTION", question: questionData });
        return;
      }

      // Fall back to separate get-question API call
      const response = await fetch(`/api/courses/${courseId}/learn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "get-question",
          phase: currentPhase,
          concept: currentConcept,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to load question");
      }

      const questionData: QuestionData = await response.json();
      dispatch({ type: "LOAD_QUESTION", question: questionData });
    } catch (error) {
      dispatch({
        type: "ERROR",
        error: error instanceof Error ? error : new Error("Unknown error"),
      });
    }
  }

  async function handleSubmitAnswer() {
    if (!answer.trim() || state.status !== "question") return;

    setIsSubmitting(true);
    dispatch({ type: "SUBMIT_ANSWER", answer: answer.trim() });

    try {
      const response = await fetch(`/api/courses/${courseId}/learn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit-answer",
          phase: currentPhase,
          concept: currentConcept,
          userAnswer: answer.trim(),
          questionData: state.status === "question" ? state.data : undefined,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to evaluate answer");
      }

      const evaluationData: EvaluationData & {
        transitioned?: boolean;
        newPhase?: string;
        transitionReason?: string;
        nextQuestion?: QuestionData | null;
      } = await response.json();

      // Store next question for later use
      if (evaluationData.nextQuestion) {
        // Cache the next question to avoid double API call
        sessionStorage.setItem(
          `nextQuestion-${courseId}`,
          JSON.stringify(evaluationData.nextQuestion)
        );
      }

      // Check for phase transition
      if (evaluationData.transitioned && evaluationData.newPhase) {
        dispatch({
          type: "PHASE_TRANSITION",
          from: currentPhase,
          to: evaluationData.newPhase,
          reason: evaluationData.transitionReason || "Mastery threshold reached",
        });
      } else {
        dispatch({
          type: "SHOW_FEEDBACK",
          evaluation: {
            score: evaluationData.score,
            response: evaluationData.response,
            targetTopic: evaluationData.targetTopic,
            keyInsights: evaluationData.keyInsights,
            relatedConcepts: evaluationData.relatedConcepts,
          },
        });
      }

      setAnswer("");
    } catch (error) {
      dispatch({
        type: "ERROR",
        error: error instanceof Error ? error : new Error("Unknown error"),
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleContinue() {
    dispatch({ type: "CONTINUE" });
    loadNextQuestion();
  }

  function handleSkip() {
    dispatch({ type: "SKIP_QUESTION" });
    loadNextQuestion();
  }

  function handleIDontKnow() {
    dispatch({ type: "I_DONT_KNOW" });
    // TODO: Show explanation immediately with comprehension = 0
  }

  // Render based on state
  return (
    <div className="h-full flex flex-col p-6 gap-6">
      {/* Loading state */}
      {state.status === "loading" && (
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Loading next question...
            </p>
          </div>
        </div>
      )}

      {/* Question state */}
      {state.status === "question" && (
        <>
          <Card className="p-6">
            <div className="space-y-4">
              {/* Question type badge */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium px-2 py-1 rounded-md bg-primary/10 text-primary">
                  {state.data.questionType}
                </span>
                {state.data.targetTopic && (
                  <span className="text-xs text-muted-foreground">
                    Topic: {state.data.targetTopic}
                  </span>
                )}
              </div>

              {/* Question text */}
              <div className="text-lg leading-relaxed">
                {state.data.question}
              </div>

              {/* Hint (if shown) */}
              {state.hint && (
                <div className="p-4 rounded-md bg-muted border">
                  <p className="text-sm font-medium mb-2">💡 Hint:</p>
                  <p className="text-sm text-muted-foreground">{state.hint}</p>
                </div>
              )}
            </div>
          </Card>

          {/* Answer input */}
          <div className="space-y-4">
            <Textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Type your answer here..."
              className="min-h-[150px] resize-none"
              disabled={isSubmitting}
              onKeyDown={(e) => {
                if (e.key === "Enter" && e.ctrlKey) {
                  handleSubmitAnswer();
                }
              }}
            />

            <div className="flex items-center gap-2">
              <Button
                onClick={handleSubmitAnswer}
                disabled={!answer.trim() || isSubmitting}
                className="flex-1"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Evaluating...
                  </>
                ) : (
                  "Submit Answer"
                )}
              </Button>

              <Button
                variant="outline"
                onClick={handleSkip}
                disabled={isSubmitting}
              >
                Skip
              </Button>

              <Button
                variant="outline"
                onClick={handleIDontKnow}
                disabled={isSubmitting}
              >
                I Don't Know
              </Button>
            </div>

            <p className="text-xs text-muted-foreground text-center">
              Press Ctrl+Enter to submit
            </p>
          </div>
        </>
      )}

      {/* Evaluating state */}
      {state.status === "evaluating" && (
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">
              Evaluating your answer...
            </p>
          </div>
        </div>
      )}

      {/* Feedback state */}
      {state.status === "feedback" && (
        <>
          <Card className="p-6 space-y-4">
            {/* Comprehension score */}
            <div className="flex items-center justify-between pb-4 border-b">
              <span className="text-sm font-medium">Comprehension Score</span>
              <div className="flex items-center gap-2">
                <div className="w-48 h-2 bg-secondary rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{
                      width: `${state.evaluation.score * 100}%`,
                    }}
                  />
                </div>
                <span className="text-sm font-semibold">
                  {Math.round(state.evaluation.score * 100)}%
                </span>
              </div>
            </div>

            {/* AI feedback */}
            <div className="prose prose-sm max-w-none">
              <p className="leading-relaxed">{state.evaluation.response}</p>
            </div>

            {/* Key insights */}
            {state.evaluation.keyInsights &&
              state.evaluation.keyInsights.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Key Takeaways:</p>
                  <ul className="space-y-1">
                    {state.evaluation.keyInsights.map((insight, i) => (
                      <li key={i} className="text-sm text-muted-foreground">
                        • {insight}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
          </Card>

          <Button onClick={handleContinue} size="lg" className="w-full">
            Continue
          </Button>
        </>
      )}

      {/* Phase transition state */}
      {state.status === "phase-transition" && (
        <div className="flex-1 flex items-center justify-center">
          <Card className="p-8 max-w-md text-center space-y-4">
            <div className="text-4xl">🎉</div>
            <h2 className="text-2xl font-bold">Phase Complete!</h2>
            <p className="text-muted-foreground">
              Transitioning from{" "}
              <span className="font-semibold">{state.from}</span> to{" "}
              <span className="font-semibold">{state.to}</span>
            </p>
            <p className="text-sm text-muted-foreground">{state.reason}</p>
            <Button onClick={handleContinue} size="lg">
              Continue to Next Phase
            </Button>
          </Card>
        </div>
      )}

      {/* Error state */}
      {state.status === "error" && (
        <div className="flex-1 flex items-center justify-center">
          <Card className="p-6 max-w-md">
            <div className="flex items-start gap-4">
              <AlertCircle className="h-6 w-6 text-destructive mt-0.5" />
              <div className="space-y-2">
                <h3 className="font-semibold text-destructive">
                  Something went wrong
                </h3>
                <p className="text-sm text-muted-foreground">
                  {state.error.message}
                </p>
                <Button onClick={loadNextQuestion} variant="outline">
                  Try Again
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
