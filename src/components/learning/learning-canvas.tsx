"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MessageStream, type Message } from "./message-stream";
import { Loader2, AlertCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { QuestionData, EvaluationData } from "@/lib/learning/types";
import type { ConceptProgressTracking } from "@/types/course";
import { useCourseMetadata, useCourseProgress, useNextQuestion } from "@/lib/swr/hooks";
import { useSpeechToText } from "@/hooks/useSpeechToText";
import { VoiceRecordingButton } from "./voice-recording-button";

interface LearningCanvasProps {
  courseId: string;
  currentPhase: string;
  currentConcept?: string;
  onProgressUpdate?: (progressData: {
    concepts_progress: Record<string, ConceptProgressTracking> | null;
    current_concept: string | null;
    current_phase: string | null;
    background_knowledge_progress: Record<string, import("@/types/course").BackgroundKnowledgeProgress> | null;
  }) => void;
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
      const nextMsg = sessionMemory[i + 1];
      const prevMsg = sessionMemory[i - 1];

      // A message is a QUESTION if:
      // 1. It's followed by a user answer, OR
      // 2. It's the last message (unanswered question), OR
      // 3. It's the first assistant message (no previous user answer)
      const isQuestion =
        (nextMsg && nextMsg.role === "user") || // Followed by answer
        (!nextMsg) || // Last message (unanswered)
        (!prevMsg || prevMsg.role === "assistant"); // First message or follows another assistant msg

      if (isQuestion) {
        // Determine question type from message metadata
        // Background knowledge questions have targetBackgroundTerm, concept questions have targetTopic
        const targetBackgroundTerm = (msg as { targetBackgroundTerm?: string }).targetBackgroundTerm;
        const targetTopic = (msg as { targetTopic?: string }).targetTopic;
        const isBackgroundKnowledge = !!targetBackgroundTerm;

        // Strict validation: Legacy session_memory without metadata is not supported
        if (!targetBackgroundTerm && !targetTopic) {
          throw new Error(
            'Invalid session_memory: Question messages must have either targetBackgroundTerm or targetTopic. ' +
            'Your session data is from an older version. Please delete this course progress and restart the learning session.'
          );
        }

        // This is a question
        messages.push({
          id: `q-${i}`,
          role: "assistant",
          type: "question",
          content: msg.content,
          // Reconstruct questionData from message metadata
          questionData: isBackgroundKnowledge
            ? {
                question: msg.content,
                questionType: "background-knowledge" as const,
                targetBackgroundTerm: targetBackgroundTerm!,
                backgroundType: "vocabulary" as const, // Default, actual type not stored in history
              }
            : {
                question: msg.content,
                questionType: "concept" as const,
                concept: undefined, // Will fall back to currentConcept prop during validation
                targetTopic: targetTopic!, // Now guaranteed to exist
              },
          timestamp: new Date(Date.now() - (sessionMemory.length - i) * 60000),
        });
      } else {
        // This is feedback (assistant message that follows a user answer)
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
  // SWR hooks for data fetching
  const { metadata: courseMetadata, isLoading: metadataLoading, isError: metadataError } = useCourseMetadata(courseId);
  const { progress, isLoading: progressLoading, isError: progressError } = useCourseProgress(courseId);

  // Local component state
  const [messages, setMessages] = useState<Message[]>([]);
  const [answer, setAnswer] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<QuestionData | null>(null);
  const [shouldFetchQuestion, setShouldFetchQuestion] = useState(false);
  const recordingStartPosRef = useRef<number | null>(null);

  // SWR hook for question fetching (prevents React Strict Mode double-firing)
  const { question: nextQuestion, isLoading: isLoadingQuestion, isError: questionError, mutate: mutateQuestion } = useNextQuestion(courseId, shouldFetchQuestion);

  // Speech-to-text hook for voice input
  const {
    state: speechState,
    startRecording,
    stopRecording
  } = useSpeechToText((transcribedText) => {
    setAnswer(prev => {
      // If not in a recording session, just append (shouldn't happen)
      if (recordingStartPosRef.current === null) {
        return prev + (prev ? " " : "") + transcribedText;
      }

      // Replace text from recording start position with new cumulative transcript
      const beforeRecording = prev.slice(0, recordingStartPosRef.current);
      const separator = beforeRecording && transcribedText ? " " : "";
      return beforeRecording + separator + transcribedText;
    });
  });

  // Wrapper functions to manage recording session state
  const handleStartRecording = () => {
    recordingStartPosRef.current = answer.length;
    startRecording();
  };

  const handleStopRecording = async () => {
    // Wait for stopRecording to complete (includes finalization period)
    await stopRecording();
    // Only clear recording position after all transcripts are received
    recordingStartPosRef.current = null;
  };

  // ============================================================================
  // Initialize: Load conversation history
  // ============================================================================

  useEffect(() => {
    // Wait for both SWR hooks to finish loading
    if (metadataLoading || progressLoading) {
      return;
    }

    // Check for SWR errors
    if (metadataError || progressError) {
      setError(new Error("Failed to load course data"));
      return;
    }

    // Only initialize once
    if (isInitialized) {
      return;
    }

    initializeConversation();
  }, [courseId, metadataLoading, progressLoading, metadataError, progressError, isInitialized]);

  async function initializeConversation() {
    setError(null);

    try {
      // Progress data is already loaded via SWR
      if (!progress) {
        throw new Error("No progress data available");
      }

      console.log('[LearningCanvas] Session memory:', progress.session_memory?.messages);

      // Convert session_memory to messages
      if (progress.session_memory?.messages) {
        const historyMessages = convertSessionMemoryToMessages(
          progress.session_memory.messages
        );

        console.log('[LearningCanvas] Converted messages:', historyMessages);
        setMessages(historyMessages);

        // Check if we already have an unanswered question
        if (historyMessages.length > 0) {
          const lastMessage = historyMessages[historyMessages.length - 1];
          console.log('[LearningCanvas] Last message:', lastMessage);

          // If last message is a question (not followed by an answer), restore it
          if (lastMessage.type === "question" && lastMessage.questionData) {
            console.log('[LearningCanvas] Restoring unanswered question from history');
            setCurrentQuestion(lastMessage.questionData);
            setIsInitialized(true);
            return;
          }

          // Also check if second-to-last is a question followed by system message
          // (e.g., phase transition) rather than user answer
          if (historyMessages.length >= 2) {
            const secondToLast = historyMessages[historyMessages.length - 2];
            if (
              secondToLast.type === "question" &&
              secondToLast.questionData &&
              lastMessage.role === "system"
            ) {
              console.log('[LearningCanvas] Restoring question before system message');
              setCurrentQuestion(secondToLast.questionData);
              setIsInitialized(true);
              return;
            }
          }
        }
      }

      // If no pending question in history, trigger SWR fetch
      console.log('[LearningCanvas] No pending question found, triggering SWR fetch');
      setShouldFetchQuestion(true);
      setIsInitialized(true);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Failed to initialize conversation"));
      setIsInitialized(true); // Mark as initialized even on error to prevent infinite loop
    }
  }

  // ============================================================================
  // Handle SWR Question Response
  // ============================================================================

  useEffect(() => {
    if (nextQuestion && !isLoadingQuestion) {
      console.log('[LearningCanvas] Received question from SWR:', nextQuestion);
      const questionData: QuestionData = nextQuestion as QuestionData;
      addQuestionMessage(questionData);
      setCurrentQuestion(questionData);
      setShouldFetchQuestion(false); // Reset fetch trigger
    }
  }, [nextQuestion, isLoadingQuestion]);

  useEffect(() => {
    if (questionError) {
      setError(new Error("Failed to load question"));
      setShouldFetchQuestion(false);
    }
  }, [questionError]);

  // ============================================================================
  // Submit Answer
  // ============================================================================

  async function handleSubmitAnswer() {
    if (!answer.trim() || !currentQuestion) return;

    // Validate concept is present for non-background-knowledge questions FIRST
    if (currentQuestion.questionType !== 'background-knowledge') {
      const conceptToUse = currentQuestion.concept || currentConcept;
      if (!conceptToUse) {
        throw new Error("Missing concept in question data - cannot submit answer without concept context");
      }
    }

    // Use concept from currentQuestion as source of truth, fall back to prop
    const conceptToUse = currentQuestion.concept || currentConcept;

    const userAnswer = answer.trim();
    setAnswer(""); // Clear input immediately for better UX
    recordingStartPosRef.current = null; // Reset recording state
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
      return updated;
    });

    try {
      const response = await fetch(`/api/courses/${courseId}/learn/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phase: currentPhase,
          concept: conceptToUse || null,  // Send null instead of undefined for background-knowledge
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
        questionData?: QuestionData;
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
                  questionData: parsed.questionData,
                };

                // Update question message with correct questionData from backend
                if (parsed.questionData && questionMessageId) {
                  setMessages((prev) =>
                    prev.map((msg) =>
                      msg.id === questionMessageId
                        ? { ...msg, questionData: parsed.questionData }
                        : msg
                    )
                  );
                }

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
                questionData: finalData.questionData || {
                  question: accumulatedQuestion,
                  questionType: "concept" as const,
                  concept: conceptToUse,
                },
                isStreaming: false,
              };
            }
            return msg;
          });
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

        // Set current question from metadata (contains complete QuestionData)
        if (finalData.questionData) {
          setCurrentQuestion(finalData.questionData);
        } else if (questionMessageId && accumulatedQuestion) {
          // Fallback to constructed question (backwards compatibility)
          setCurrentQuestion({
            question: accumulatedQuestion,
            questionType: "concept" as const,
            concept: conceptToUse,
          });
        } else {
          // Fallback: trigger question fetch if streaming failed
          setShouldFetchQuestion(true);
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
    // For now, just trigger next question fetch
    setIsSubmitting(true);
    try {
      setShouldFetchQuestion(true);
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

    // Validate concept is present for non-background-knowledge questions FIRST
    if (currentQuestion.questionType !== 'background-knowledge') {
      const conceptToUse = currentQuestion.concept || currentConcept;
      if (!conceptToUse) {
        throw new Error("Missing concept in question data - cannot submit answer without concept context");
      }
    }

    // Use concept from currentQuestion as source of truth, fall back to prop
    const conceptToUse = currentQuestion.concept || currentConcept;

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
      return updated;
    });

    try {
      // Submit with special flag or just as a regular answer
      const response = await fetch(`/api/courses/${courseId}/learn/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phase: currentPhase,
          concept: conceptToUse || null,  // Send null instead of undefined for background-knowledge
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
        questionData?: QuestionData;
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

              // Handle metadata (phase transitions and progress updates)
              if (parsed.type === "metadata") {
                finalData = {
                  ...finalData, // Keep score if already set
                  questionData: parsed.questionData,
                };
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
              return updated;
        });

        // Set current question from metadata (contains complete QuestionData)
        if (finalData.questionData) {
          setCurrentQuestion(finalData.questionData);
        } else if (questionMessageId && accumulatedQuestion) {
          // Fallback to constructed question (backwards compatibility)
          setCurrentQuestion({
            question: accumulatedQuestion,
            questionType: "concept" as const,
            concept: conceptToUse,
          });
        } else {
          setShouldFetchQuestion(true);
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
      return updated;
    });
  }

  // ============================================================================
  // Render
  // ============================================================================

  // Initial loading state (SWR is fetching data)
  const isLoading = metadataLoading || progressLoading || !isInitialized;

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Initializing learning session...</p>
        </div>
      </div>
    );
  }

  // Error state (either SWR error or initialization error)
  if (error || metadataError || progressError) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <Card className="p-6 max-w-md">
          <div className="flex items-start gap-4">
            <AlertCircle className="h-6 w-6 text-destructive mt-0.5 flex-shrink-0" />
            <div className="space-y-2">
              <h3 className="font-semibold text-destructive">Something went wrong</h3>
              <p className="text-sm text-muted-foreground">
                {error?.message || "Failed to load course data"}
              </p>
              <Button
                onClick={() => {
                  setError(null);
                  setIsInitialized(false);
                  // SWR will automatically refetch on retry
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
            isLoading={isSubmitting || ((shouldFetchQuestion || isLoadingQuestion) && messages.length === 0)}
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
          placeholder={currentQuestion ? "Type your answer here..." : "Loading question..."}
          className="min-h-[120px] resize-none mb-3"
          disabled={isSubmitting || !currentQuestion}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && answer.trim() && !isSubmitting && currentQuestion) {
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

          <VoiceRecordingButton
            isRecording={speechState.isRecording}
            isConnecting={speechState.isConnecting}
            isFinalizing={speechState.isFinalizing}
            onStartRecording={handleStartRecording}
            onStopRecording={handleStopRecording}
            disabled={isSubmitting || !currentQuestion || !speechState.isSupported}
          />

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
          Press Enter to submit · Shift+Enter for new line
        </p>
      </div>
    </div>
  );
}
