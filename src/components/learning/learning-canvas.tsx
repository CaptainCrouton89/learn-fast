"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MessageStream, type Message } from "./message-stream";
import { Loader2, AlertCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { QuestionData, EvaluationData } from "@/lib/learning/types";

interface LearningCanvasProps {
  courseId: string;
  currentPhase: string;
  currentConcept?: string;
}

// ============================================================================
// Local Storage Keys
// ============================================================================

function getMessagesKey(courseId: string): string {
  return `messages-${courseId}`;
}

function getNextQuestionKey(courseId: string): string {
  return `nextQuestion-${courseId}`;
}

// ============================================================================
// Message Conversion Helpers
// ============================================================================

function convertSessionMemoryToMessages(
  sessionMemory: Array<{ role: "user" | "assistant"; content: string }>
): Message[] {
  const messages: Message[] = [];

  for (let i = 0; i < sessionMemory.length; i++) {
    const msg = sessionMemory[i];

    // Pattern: assistant messages are questions/feedback, user messages are answers
    if (msg.role === "assistant") {
      // Determine if it's a question or feedback based on context
      // Questions typically come before user answers
      const nextMsg = sessionMemory[i + 1];

      if (nextMsg && nextMsg.role === "user") {
        // This is a question with a user answer following
        messages.push({
          id: `q-${i}`,
          role: "assistant",
          type: "question",
          content: msg.content,
          // We don't have full questionData from history, create minimal version
          questionData: {
            question: msg.content,
            questionType: "concept", // Default assumption
          },
          timestamp: new Date(Date.now() - (sessionMemory.length - i) * 60000),
        });
      } else {
        // This is feedback (follows a user answer)
        messages.push({
          id: `f-${i}`,
          role: "assistant",
          type: "feedback",
          content: msg.content,
          score: 0.7, // Default score, we don't have historical scores
          timestamp: new Date(Date.now() - (sessionMemory.length - i) * 60000),
        });
      }
    } else {
      // User message - this is an answer
      messages.push({
        id: `a-${i}`,
        role: "user",
        type: "answer",
        content: msg.content,
        timestamp: new Date(Date.now() - (sessionMemory.length - i) * 60000),
      });
    }
  }

  return messages;
}

// ============================================================================
// Learning Canvas Component
// ============================================================================

export function LearningCanvas({
  courseId,
  currentPhase,
  currentConcept,
}: LearningCanvasProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [answer, setAnswer] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<QuestionData | null>(null);

  // ============================================================================
  // Initialize: Load conversation history
  // ============================================================================

  useEffect(() => {
    initializeConversation();
  }, [courseId, currentConcept]);

  async function initializeConversation() {
    setIsInitializing(true);
    setError(null);

    try {
      // 1. Try to load messages from localStorage first
      const cachedMessagesStr = localStorage.getItem(getMessagesKey(courseId));
      if (cachedMessagesStr) {
        try {
          const cachedMessages: Message[] = JSON.parse(cachedMessagesStr);
          // Convert timestamp strings back to Date objects
          const hydratedMessages = cachedMessages.map(msg => ({
            ...msg,
            timestamp: new Date(msg.timestamp),
          }));
          setMessages(hydratedMessages);
        } catch (e) {
          console.error("Failed to parse cached messages:", e);
          localStorage.removeItem(getMessagesKey(courseId));
        }
      }

      // 2. Check for cached next question from previous submit-answer
      const cachedQuestionStr = sessionStorage.getItem(getNextQuestionKey(courseId));
      if (cachedQuestionStr) {
        sessionStorage.removeItem(getNextQuestionKey(courseId));
        const questionData: QuestionData = JSON.parse(cachedQuestionStr);
        addQuestionMessage(questionData);
        setCurrentQuestion(questionData);
        setIsInitializing(false);
        return;
      }

      // 3. Fetch progress data to get session memory
      const progressResponse = await fetch(`/api/courses/${courseId}/progress`);
      if (progressResponse.ok) {
        const result = await progressResponse.json();
        const progressData = result.data;

        // Convert session_memory to messages if we don't have cached ones
        if (!cachedMessagesStr && progressData.session_memory?.messages) {
          const historyMessages = convertSessionMemoryToMessages(
            progressData.session_memory.messages
          );
          setMessages(historyMessages);
          persistMessages(historyMessages);
        }
      }

      // 4. If no pending question in history, fetch the first question
      await loadNextQuestion();
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Failed to initialize conversation"));
    } finally {
      setIsInitializing(false);
    }
  }

  // ============================================================================
  // Load Next Question
  // ============================================================================

  async function loadNextQuestion() {
    try {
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
      addQuestionMessage(questionData);
      setCurrentQuestion(questionData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Failed to load question"));
    }
  }

  // ============================================================================
  // Submit Answer
  // ============================================================================

  async function handleSubmitAnswer() {
    if (!answer.trim() || !currentQuestion) return;

    const userAnswer = answer.trim();
    setAnswer(""); // Clear input immediately for better UX
    setIsSubmitting(true);

    // Add user message immediately
    addUserMessage(userAnswer);

    // Create streaming feedback message with initial empty content
    const streamingMessageId = `f-${Date.now()}`;
    const streamingMessage: Message = {
      id: streamingMessageId,
      role: "assistant",
      type: "feedback",
      content: "",
      isStreaming: true,
      timestamp: new Date(),
    };

    setMessages((prev) => {
      const updated = [...prev, streamingMessage];
      persistMessages(updated);
      return updated;
    });

    try {
      const response = await fetch(`/api/courses/${courseId}/learn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit-answer",
          phase: currentPhase,
          concept: currentConcept,
          userAnswer,
          questionData: currentQuestion,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to evaluate answer");
      }

      if (!response.body) {
        throw new Error("No response body");
      }

      // Read the stream progressively
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let accumulatedContent = "";
      let finalData: {
        score?: number;
        nextQuestion?: QuestionData | null;
        transitioned?: boolean;
        newPhase?: string;
        transitionReason?: string;
      } = {};

      try {
        while (true) {
          const { done, value } = await reader.read();

          if (done) {
            break;
          }

          // Decode the chunk
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (!line.trim() || !line.startsWith("data: ")) {
              continue;
            }

            const data = line.slice(6); // Remove "data: " prefix

            if (data === "[DONE]") {
              continue;
            }

            try {
              const parsed = JSON.parse(data);

              // Handle text delta
              if (parsed.type === "text-delta" && parsed.content) {
                accumulatedContent += parsed.content;

                // Update streaming message with accumulated content
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === streamingMessageId
                      ? { ...msg, content: accumulatedContent }
                      : msg
                  )
                );
              }

              // Handle metadata (score, nextQuestion, etc.)
              if (parsed.type === "metadata") {
                finalData = {
                  score: parsed.score,
                  nextQuestion: parsed.nextQuestion,
                  transitioned: parsed.transitioned,
                  newPhase: parsed.newPhase,
                  transitionReason: parsed.transitionReason,
                };
              }
            } catch (parseError) {
              console.error("Failed to parse stream chunk:", parseError);
            }
          }
        }

        // Finalize the streaming message with complete data
        setMessages((prev) => {
          const updated = prev.map((msg) =>
            msg.id === streamingMessageId
              ? {
                  ...msg,
                  content: accumulatedContent,
                  score: finalData.score,
                  isStreaming: false,
                }
              : msg
          );
          persistMessages(updated);
          return updated;
        });

        // Handle phase transition
        if (finalData.transitioned && finalData.newPhase) {
          addPhaseTransitionMessage(
            currentPhase,
            finalData.newPhase,
            finalData.transitionReason || "Mastery threshold reached"
          );
        }

        // Add next question if available
        if (finalData.nextQuestion) {
          sessionStorage.setItem(
            getNextQuestionKey(courseId),
            JSON.stringify(finalData.nextQuestion)
          );
          addQuestionMessage(finalData.nextQuestion);
          setCurrentQuestion(finalData.nextQuestion);
        } else {
          // Load next question separately if not included
          await loadNextQuestion();
        }
      } catch (streamError) {
        // Handle stream errors - show partial content with error
        setMessages((prev) => {
          const updated = prev.map((msg) =>
            msg.id === streamingMessageId
              ? {
                  ...msg,
                  content:
                    accumulatedContent ||
                    "Error: Failed to receive complete feedback",
                  isStreaming: false,
                }
              : msg
          );
          persistMessages(updated);
          return updated;
        });

        throw streamError;
      }
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Failed to submit answer"));
      // Re-add the answer back to input on error
      setAnswer(userAnswer);
    } finally {
      setIsSubmitting(false);
    }
  }

  // ============================================================================
  // Skip Question
  // ============================================================================

  async function handleSkip() {
    // TODO: Implement skip logic with backend
    // For now, just load next question
    setIsSubmitting(true);
    try {
      await loadNextQuestion();
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Failed to skip question"));
    } finally {
      setIsSubmitting(false);
    }
  }

  // ============================================================================
  // I Don't Know
  // ============================================================================

  async function handleIDontKnow() {
    if (!currentQuestion) return;

    // Add user message indicating they don't know
    addUserMessage("I don't know");
    setIsSubmitting(true);

    // Create streaming feedback message with initial empty content
    const streamingMessageId = `f-${Date.now()}`;
    const streamingMessage: Message = {
      id: streamingMessageId,
      role: "assistant",
      type: "feedback",
      content: "",
      isStreaming: true,
      timestamp: new Date(),
    };

    setMessages((prev) => {
      const updated = [...prev, streamingMessage];
      persistMessages(updated);
      return updated;
    });

    try {
      // Submit with special flag or just as a regular answer
      const response = await fetch(`/api/courses/${courseId}/learn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit-answer",
          phase: currentPhase,
          concept: currentConcept,
          userAnswer: "I don't know",
          questionData: currentQuestion,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to get explanation");
      }

      if (!response.body) {
        throw new Error("No response body");
      }

      // Read the stream progressively
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let accumulatedContent = "";
      let finalData: {
        score?: number;
        nextQuestion?: QuestionData | null;
      } = {};

      try {
        while (true) {
          const { done, value } = await reader.read();

          if (done) {
            break;
          }

          // Decode the chunk
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (!line.trim() || !line.startsWith("data: ")) {
              continue;
            }

            const data = line.slice(6); // Remove "data: " prefix

            if (data === "[DONE]") {
              continue;
            }

            try {
              const parsed = JSON.parse(data);

              // Handle text delta
              if (parsed.type === "text-delta" && parsed.content) {
                accumulatedContent += parsed.content;

                // Update streaming message with accumulated content
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === streamingMessageId
                      ? { ...msg, content: accumulatedContent }
                      : msg
                  )
                );
              }

              // Handle metadata (score, nextQuestion, etc.)
              if (parsed.type === "metadata") {
                finalData = {
                  score: parsed.score,
                  nextQuestion: parsed.nextQuestion,
                };
              }
            } catch (parseError) {
              console.error("Failed to parse stream chunk:", parseError);
            }
          }
        }

        // Finalize the streaming message with complete data
        setMessages((prev) => {
          const updated = prev.map((msg) =>
            msg.id === streamingMessageId
              ? {
                  ...msg,
                  content: accumulatedContent,
                  score: finalData.score,
                  isStreaming: false,
                }
              : msg
          );
          persistMessages(updated);
          return updated;
        });

        // Load next question
        if (finalData.nextQuestion) {
          sessionStorage.setItem(
            getNextQuestionKey(courseId),
            JSON.stringify(finalData.nextQuestion)
          );
          addQuestionMessage(finalData.nextQuestion);
          setCurrentQuestion(finalData.nextQuestion);
        } else {
          await loadNextQuestion();
        }
      } catch (streamError) {
        // Handle stream errors - show partial content with error
        setMessages((prev) => {
          const updated = prev.map((msg) =>
            msg.id === streamingMessageId
              ? {
                  ...msg,
                  content:
                    accumulatedContent ||
                    "Error: Failed to receive complete explanation",
                  isStreaming: false,
                }
              : msg
          );
          persistMessages(updated);
          return updated;
        });

        throw streamError;
      }
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Failed to process request"));
    } finally {
      setIsSubmitting(false);
    }
  }

  // ============================================================================
  // Message Helpers
  // ============================================================================

  function addQuestionMessage(questionData: QuestionData) {
    const newMessage: Message = {
      id: `q-${Date.now()}`,
      role: "assistant",
      type: "question",
      content: questionData.question,
      questionData,
      timestamp: new Date(),
    };

    setMessages((prev) => {
      const updated = [...prev, newMessage];
      persistMessages(updated);
      return updated;
    });
  }

  function addUserMessage(content: string) {
    const newMessage: Message = {
      id: `a-${Date.now()}`,
      role: "user",
      type: "answer",
      content,
      timestamp: new Date(),
    };

    setMessages((prev) => {
      const updated = [...prev, newMessage];
      persistMessages(updated);
      return updated;
    });
  }


  function addPhaseTransitionMessage(from: string, to: string, reason: string) {
    const newMessage: Message = {
      id: `t-${Date.now()}`,
      role: "system",
      type: "phase-transition",
      from,
      to,
      reason,
      timestamp: new Date(),
    };

    setMessages((prev) => {
      const updated = [...prev, newMessage];
      persistMessages(updated);
      return updated;
    });
  }

  function persistMessages(msgs: Message[]) {
    // Keep only last 50 messages to prevent bloat
    const trimmed = msgs.slice(-50);
    localStorage.setItem(getMessagesKey(courseId), JSON.stringify(trimmed));
  }

  // ============================================================================
  // Render
  // ============================================================================

  // Initial loading state
  if (isInitializing) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Initializing learning session...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <Card className="p-6 max-w-md">
          <div className="flex items-start gap-4">
            <AlertCircle className="h-6 w-6 text-destructive mt-0.5 flex-shrink-0" />
            <div className="space-y-2">
              <h3 className="font-semibold text-destructive">Something went wrong</h3>
              <p className="text-sm text-muted-foreground">{error.message}</p>
              <Button
                onClick={() => {
                  setError(null);
                  initializeConversation();
                }}
                variant="outline"
              >
                Try Again
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  // Main conversational UI
  return (
    <div className="h-full flex flex-col">
      {/* Message stream - grows to fill space */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <MessageStream messages={messages} isLoading={isSubmitting} />
      </div>

      {/* Answer input - fixed at bottom */}
      <div className="border-t p-4 bg-background">
        <Textarea
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="Type your answer here..."
          className="min-h-[120px] resize-none mb-3"
          disabled={isSubmitting || !currentQuestion}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              handleSubmitAnswer();
            }
          }}
        />

        <div className="flex items-center gap-2">
          <Button
            onClick={handleSubmitAnswer}
            disabled={!answer.trim() || isSubmitting || !currentQuestion}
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
            disabled={isSubmitting || !currentQuestion}
          >
            Skip
          </Button>

          <Button
            variant="outline"
            onClick={handleIDontKnow}
            disabled={isSubmitting || !currentQuestion}
          >
            I Don&apos;t Know
          </Button>
        </div>

        <p className="text-xs text-muted-foreground text-center mt-2">
          Press Ctrl+Enter (or Cmd+Enter) to submit
        </p>
      </div>
    </div>
  );
}
