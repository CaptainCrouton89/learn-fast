"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MessageStream, type Message } from "./message-stream";
import { Loader2, AlertCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { QuestionData, EvaluationData } from "@/lib/learning/types";
import type { ConceptProgressTracking } from "@/types/course";

interface LearningCanvasProps {
  courseId: string;
  currentPhase: string;
  currentConcept?: string;
  onProgressUpdate?: (progressData: {
    concepts_progress: Record<string, ConceptProgressTracking> | null;
    current_concept: string | null;
    current_phase: string | null;
  }) => void;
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
          // Note: concept field is unknown from history, will be refreshed from backend if needed
          questionData: {
            question: msg.content,
            questionType: "concept" as const,
            concept: "Unknown", // Placeholder - real value comes from backend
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
  onProgressUpdate,
}: LearningCanvasProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [answer, setAnswer] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<QuestionData | null>(null);
  const [courseMetadata, setCourseMetadata] = useState<{
    depth: "overview" | "standard" | "comprehensive";
    timeAvailable: string;
    topic: string;
  } | null>(null);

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
      // 1. Fetch course metadata
      const courseResponse = await fetch(`/api/courses/${courseId}`);
      if (courseResponse.ok) {
        const courseResult = await courseResponse.json();
        const course = courseResult.data;

        if (course?.course_data && course?.metadata) {
          setCourseMetadata({
            depth: course.metadata.depth,
            timeAvailable: course.metadata.estimated_hours ? `${course.metadata.estimated_hours}hour` : "1hour",
            topic: course.course_data.name || course.name || "the course material",
          });
        }
      }

      // 2. Try to load messages from localStorage first
      let loadedMessages: Message[] = [];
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
          loadedMessages = hydratedMessages;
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
          loadedMessages = historyMessages;
        }
      }

      // 4. Check if we already have an unanswered question
      if (loadedMessages.length > 0) {
        const lastMessage = loadedMessages[loadedMessages.length - 1];

        // If last message is a question (not followed by an answer), restore it
        if (lastMessage.type === "question" && lastMessage.questionData) {
          setCurrentQuestion(lastMessage.questionData);
          setIsInitializing(false);
          return;
        }

        // Also check if second-to-last is a question followed by system message
        // (e.g., phase transition) rather than user answer
        if (loadedMessages.length >= 2) {
          const secondToLast = loadedMessages[loadedMessages.length - 2];
          if (
            secondToLast.type === "question" &&
            secondToLast.questionData &&
            lastMessage.role === "system"
          ) {
            setCurrentQuestion(secondToLast.questionData);
            setIsInitializing(false);
            return;
          }
        }
      }

      // 5. If no pending question in history, fetch a new question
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
      const response = await fetch(`/api/courses/${courseId}/learn/question`, {
        method: "GET",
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

    // Use concept from currentQuestion as source of truth, fall back to prop
    const conceptToUse = currentQuestion.concept || currentConcept;

    if (!conceptToUse) {
      throw new Error("Missing concept in question data - cannot submit answer without concept context");
    }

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
      const response = await fetch(`/api/courses/${courseId}/learn/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phase: currentPhase,
          concept: conceptToUse,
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
      let accumulatedQuestion = "";
      let textStreamComplete = false;
      let finalData: {
        score?: number;
        transitioned?: boolean;
        newPhase?: string;
        transitionReason?: string;
      } = {};

      // Create placeholder for streaming question
      let questionMessageId: string | null = null;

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

              // Handle feedback text delta
              if (parsed.type === "text-delta" && parsed.content) {
                accumulatedContent += parsed.content;

                // Update streaming feedback message with accumulated content
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === streamingMessageId
                      ? { ...msg, content: accumulatedContent }
                      : msg
                  )
                );
              }

              // Handle score (arrives independently, may be during or after stream)
              if (parsed.type === "score" && parsed.score !== undefined) {
                finalData.score = parsed.score;

                // Update message with score immediately when it arrives
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === streamingMessageId
                      ? { ...msg, score: parsed.score }
                      : msg
                  )
                );
              }

              // Handle follow-up question delta (new streaming question)
              if (parsed.type === "question-delta" && parsed.content) {
                accumulatedQuestion += parsed.content;

                // Mark text streaming as complete on first question chunk (backend streams sequentially)
                if (!textStreamComplete) {
                  textStreamComplete = true;
                  // Finalize feedback message immediately
                  setMessages((prev) =>
                    prev.map((msg) =>
                      msg.id === streamingMessageId
                        ? { ...msg, isStreaming: false }
                        : msg
                    )
                  );
                }

                // Create streaming question message on first chunk
                if (!questionMessageId) {
                  questionMessageId = `q-${Date.now()}`;
                  const questionMessage: Message = {
                    id: questionMessageId,
                    role: "assistant",
                    type: "question",
                    content: accumulatedQuestion,
                    questionData: {
                      question: accumulatedQuestion,
                      questionType: "concept" as const, // Will be updated with full data
                      concept: conceptToUse,
                    },
                    isStreaming: true,
                    timestamp: new Date(),
                  };

                  setMessages((prev) => {
                    const updated = [...prev, questionMessage];
                    persistMessages(updated);
                    return updated;
                  });
                } else {
                  // Update streaming question with accumulated content
                  setMessages((prev) =>
                    prev.map((msg) =>
                      msg.id === questionMessageId
                        ? { ...msg, content: accumulatedQuestion, questionData: { question: accumulatedQuestion, questionType: "concept" as const, concept: conceptToUse } }
                        : msg
                    )
                  );
                }
              }

              // Handle metadata (phase transitions and progress updates)
              if (parsed.type === "metadata") {
                finalData = {
                  ...finalData, // Keep score if already set
                  transitioned: parsed.transitioned,
                  newPhase: parsed.newPhase,
                  transitionReason: parsed.transitionReason,
                };

                // Notify parent of progress update if available
                if (parsed.updatedProgress && onProgressUpdate) {
                  onProgressUpdate(parsed.updatedProgress);
                }
              }
            } catch (parseError) {
              console.error("Failed to parse stream chunk:", parseError);
            }
          }
        }

        // Finalize the streaming feedback message
        setMessages((prev) => {
          const updated = prev.map((msg) => {
            if (msg.id === streamingMessageId) {
              return {
                ...msg,
                content: accumulatedContent,
                score: finalData.score,
                isStreaming: false,
              };
            }
            // Finalize streaming question if exists
            if (msg.id === questionMessageId) {
              return {
                ...msg,
                content: accumulatedQuestion,
                questionData: {
                  question: accumulatedQuestion,
                  questionType: "concept" as const,
                  concept: conceptToUse,
                },
                isStreaming: false,
              };
            }
            return msg;
          });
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

        // Set current question from streamed question
        if (questionMessageId && accumulatedQuestion) {
          setCurrentQuestion({
            question: accumulatedQuestion,
            questionType: "concept" as const,
            concept: conceptToUse,
          });
        } else {
          // Fallback: load next question if streaming failed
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

    // Use concept from currentQuestion as source of truth, fall back to prop
    const conceptToUse = currentQuestion.concept || currentConcept;

    if (!conceptToUse) {
      throw new Error("Missing concept in question data - cannot submit answer without concept context");
    }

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
      const response = await fetch(`/api/courses/${courseId}/learn/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phase: currentPhase,
          concept: conceptToUse,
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

      // Read the stream progressively (same as handleSubmitAnswer)
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let accumulatedContent = "";
      let accumulatedQuestion = "";
      let textStreamComplete = false;
      let finalData: {
        score?: number;
      } = {};
      let questionMessageId: string | null = null;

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

              // Handle feedback text delta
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

              // Handle score
              if (parsed.type === "score" && parsed.score !== undefined) {
                finalData.score = parsed.score;

                // Update message with score immediately when it arrives
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === streamingMessageId
                      ? { ...msg, score: parsed.score }
                      : msg
                  )
                );
              }

              // Handle follow-up question delta
              if (parsed.type === "question-delta" && parsed.content) {
                accumulatedQuestion += parsed.content;

                // Mark text streaming as complete on first question chunk
                if (!textStreamComplete) {
                  textStreamComplete = true;
                  // Finalize feedback message immediately
                  setMessages((prev) =>
                    prev.map((msg) =>
                      msg.id === streamingMessageId
                        ? { ...msg, isStreaming: false }
                        : msg
                    )
                  );
                }

                if (!questionMessageId) {
                  questionMessageId = `q-${Date.now()}`;
                  const questionMessage: Message = {
                    id: questionMessageId,
                    role: "assistant",
                    type: "question",
                    content: accumulatedQuestion,
                    questionData: {
                      question: accumulatedQuestion,
                      questionType: "concept" as const,
                      concept: conceptToUse,
                    },
                    isStreaming: true,
                    timestamp: new Date(),
                  };

                  setMessages((prev) => {
                    const updated = [...prev, questionMessage];
                    persistMessages(updated);
                    return updated;
                  });
                } else {
                  setMessages((prev) =>
                    prev.map((msg) => {
                      if (msg.id === questionMessageId) {
                        return {
                          ...msg,
                          content: accumulatedQuestion,
                          questionData: {
                            question: accumulatedQuestion,
                            questionType: "concept" as const,
                            concept: conceptToUse,
                          },
                          isStreaming: false,
                        };
                      }
                      return msg;
                    })
                  );
                }
              }
            } catch (parseError) {
              console.error("Failed to parse stream chunk:", parseError);
            }
          }
        }

        // Finalize the streaming messages
        setMessages((prev) => {
          const updated = prev.map((msg) => {
            if (msg.id === streamingMessageId) {
              return {
                ...msg,
                content: accumulatedContent,
                score: finalData.score,
                isStreaming: false,
              };
            }
            if (msg.id === questionMessageId) {
              return {
                ...msg,
                content: accumulatedQuestion,
                questionData: {
                  question: accumulatedQuestion,
                  questionType: "concept" as const,
                  concept: conceptToUse,
                },
                isStreaming: false,
              };
            }
            return msg;
          });
          persistMessages(updated);
          return updated;
        });

        // Set current question from streamed question
        if (questionMessageId && accumulatedQuestion) {
          setCurrentQuestion({
            question: accumulatedQuestion,
            questionType: "concept" as const,
            concept: conceptToUse,
          });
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
        {courseMetadata ? (
          <MessageStream
            messages={messages}
            isLoading={isSubmitting}
            courseId={courseId}
            courseMetadata={courseMetadata}
          />
        ) : (
          <div className="flex items-center justify-center h-full">
            <p className="text-sm text-muted-foreground">Loading course data...</p>
          </div>
        )}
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
          Press {typeof navigator !== 'undefined' && navigator.platform.toLowerCase().includes('mac') ? '⌘' : 'Ctrl'}+Enter to submit
        </p>
      </div>
    </div>
  );
}
