"use client";

import { useEffect, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { QuestionData, EvaluationData } from "@/lib/learning/types";
import {
  MessageCircle,
  User,
  Sparkles,
  ArrowRight,
  Trophy,
} from "lucide-react";
import ReactMarkdown from "react-markdown";

// ============================================================================
// Message Type Definitions
// ============================================================================

export type Message =
  | {
      id: string;
      role: "assistant";
      type: "question";
      content: string;
      questionData: QuestionData;
      timestamp: Date;
      isStreaming?: boolean;
    }
  | {
      id: string;
      role: "user";
      type: "answer";
      content: string;
      timestamp: Date;
    }
  | {
      id: string;
      role: "assistant";
      type: "feedback";
      content: string;
      score?: number;
      timestamp: Date;
      isStreaming?: boolean;
    }
  | {
      id: string;
      role: "system";
      type: "phase-transition";
      from: string;
      to: string;
      reason: string;
      timestamp: Date;
    };

// ============================================================================
// Message Stream Component
// ============================================================================

interface MessageStreamProps {
  messages: Message[];
  isLoading?: boolean;
}

export function MessageStream({ messages, isLoading = false }: MessageStreamProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive or content updates (streaming)
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-y-auto px-4 py-6 space-y-4"
    >
      {messages.length === 0 && !isLoading && (
        <div className="flex items-center justify-center h-full">
          <div className="text-center space-y-2">
            <MessageCircle className="h-12 w-12 mx-auto text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Your conversation will appear here
            </p>
          </div>
        </div>
      )}

      {messages.map((message) => {
        switch (message.type) {
          case "question":
            return <QuestionMessage key={message.id} message={message} />;
          case "answer":
            return <AnswerMessage key={message.id} message={message} />;
          case "feedback":
            return <FeedbackMessage key={message.id} message={message} />;
          case "phase-transition":
            return <PhaseTransitionMessage key={message.id} message={message} />;
          default:
            throw new Error(`Unknown message type`);
        }
      })}

      {/* Only show loading indicator if nothing is currently streaming */}
      {isLoading && !messages.some(msg =>
        (msg.type === "feedback" || msg.type === "question") && msg.isStreaming
      ) && <LoadingIndicator />}

      <div ref={messagesEndRef} />
    </div>
  );
}

// ============================================================================
// Question Message Component
// ============================================================================

function QuestionMessage({
  message,
}: {
  message: Extract<Message, { type: "question" }>;
}) {
  const isStreaming = message.isStreaming ?? false;

  return (
    <div className="flex items-start gap-3 animate-fade-in">
      <div className="flex-shrink-0 mt-1">
        <div className={cn(
          "h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center",
          isStreaming && "animate-pulse"
        )}>
          <MessageCircle className="h-4 w-4 text-primary" />
        </div>
      </div>

      <div className="flex-1 max-w-3xl">
        <Card className="bg-card border-border">
          <CardContent className="space-y-3">
            {/* Question type badge */}
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="secondary" className="text-xs">
                {message.questionData.questionType}
              </Badge>
              {message.questionData.targetTopic && (
                <span className="text-xs text-muted-foreground">
                  {message.questionData.targetTopic}
                </span>
              )}
            </div>

            {/* Question text */}
            <div className="text-sm leading-relaxed text-foreground prose prose-sm max-w-none dark:prose-invert">
              <ReactMarkdown>{message.content}</ReactMarkdown>
            </div>

            {/* Typing indicator - only shown during streaming */}
            {isStreaming && <TypingIndicator />}

            {/* Hint (if present) */}
            {!isStreaming && message.questionData.hint && (
              <div className="mt-2 p-3 rounded-lg bg-muted/50 border border-border">
                <p className="text-xs font-medium text-muted-foreground mb-1">
                  Hint
                </p>
                <p className="text-xs text-muted-foreground">
                  {message.questionData.hint}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="mt-1.5 ml-2">
          <time className="text-xs text-muted-foreground">
            {formatTimestamp(message.timestamp)}
          </time>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Answer Message Component
// ============================================================================

function AnswerMessage({
  message,
}: {
  message: Extract<Message, { type: "answer" }>;
}) {
  return (
    <div className="flex items-start gap-3 justify-end animate-fade-in">
      <div className="flex-1 max-w-3xl flex flex-col items-end">
        <Card className="bg-primary text-primary-foreground border-primary/20 shadow-sm">
          <CardContent>
            <div className="text-sm leading-relaxed whitespace-pre-wrap">
              {message.content}
            </div>
          </CardContent>
        </Card>

        <div className="mt-1.5 mr-2">
          <time className="text-xs text-muted-foreground">
            {formatTimestamp(message.timestamp)}
          </time>
        </div>
      </div>

      <div className="flex-shrink-0 mt-1">
        <div className="h-8 w-8 rounded-full bg-accent/10 flex items-center justify-center">
          <User className="h-4 w-4 text-accent" />
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Feedback Message Component
// ============================================================================

function FeedbackMessage({
  message,
}: {
  message: Extract<Message, { type: "feedback" }>;
}) {
  const isStreaming = message.isStreaming ?? false;
  const scorePercentage = message.score !== undefined ? Math.round(message.score * 100) : null;
  const scoreColor = scorePercentage !== null ? getScoreColor(scorePercentage) : null;

  return (
    <div className="flex items-start gap-3 animate-fade-in">
      <div className="flex-shrink-0 mt-1">
        <div className={cn(
          "h-8 w-8 rounded-full flex items-center justify-center",
          isStreaming ? "bg-accent/10 animate-pulse" : "bg-accent/10"
        )}>
          <Sparkles className="h-4 w-4 text-accent" />
        </div>
      </div>

      <div className="flex-1 max-w-3xl">
        <Card className="bg-card border-border">
          <CardContent className="space-y-4">
            {/* Comprehension score badge */}
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <span className="text-sm font-medium text-foreground">
                Comprehension Score
              </span>
              {isStreaming ? (
                <Skeleton className="h-7 w-16 rounded-md" />
              ) : scorePercentage !== null && scoreColor ? (
                <Badge
                  className={cn(
                    "text-sm font-semibold px-3 py-1",
                    scoreColor.badge
                  )}
                >
                  {scorePercentage}%
                </Badge>
              ) : null}
            </div>

            {/* Progress bar - only show when streaming is complete */}
            {!isStreaming && scorePercentage !== null && scoreColor && (
              <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
                <div
                  className={cn(
                    "h-full transition-all duration-500 ease-out rounded-full",
                    scoreColor.progress
                  )}
                  style={{ width: `${scorePercentage}%` }}
                />
              </div>
            )}

            {/* AI feedback text */}
            <div className="text-sm leading-relaxed text-foreground prose prose-sm max-w-none dark:prose-invert">
              <ReactMarkdown>{message.content}</ReactMarkdown>
            </div>

            {/* Typing indicator - only shown during streaming */}
            {isStreaming && <TypingIndicator />}
          </CardContent>
        </Card>

        <div className="mt-1.5 ml-2">
          <time className="text-xs text-muted-foreground">
            {formatTimestamp(message.timestamp)}
          </time>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Phase Transition Message Component
// ============================================================================

function PhaseTransitionMessage({
  message,
}: {
  message: Extract<Message, { type: "phase-transition" }>;
}) {
  return (
    <div className="flex justify-center my-8 animate-fade-in">
      <Card className="bg-gradient-mixed text-primary-foreground border-0 shadow-coral max-w-md">
        <CardContent className="text-center space-y-4">
          {/* Trophy icon */}
          <div className="flex justify-center">
            <div className="h-16 w-16 rounded-full bg-primary-foreground/20 flex items-center justify-center">
              <Trophy className="h-8 w-8 text-primary-foreground" />
            </div>
          </div>

          {/* Title */}
          <h3 className="text-xl font-bold">Phase Complete!</h3>

          {/* Transition info */}
          <div className="flex items-center justify-center gap-2 text-sm">
            <span className="font-semibold capitalize">{message.from}</span>
            <ArrowRight className="h-4 w-4" />
            <span className="font-semibold capitalize">{message.to}</span>
          </div>

          {/* Reason */}
          <p className="text-sm text-primary-foreground/90">
            {message.reason}
          </p>

          {/* Timestamp */}
          <div className="pt-2 border-t border-primary-foreground/20">
            <time className="text-xs text-primary-foreground/70">
              {formatTimestamp(message.timestamp)}
            </time>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================================
// Typing Indicator Component
// ============================================================================

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 pt-1">
      <span className="text-xs text-muted-foreground">AI is typing</span>
      <div className="flex gap-1 ml-1">
        <span
          className="w-1.5 h-1.5 bg-accent rounded-full"
          style={{
            animation: 'typing-pulse 1.4s ease-in-out infinite',
            animationDelay: '0ms'
          }}
        />
        <span
          className="w-1.5 h-1.5 bg-accent rounded-full"
          style={{
            animation: 'typing-pulse 1.4s ease-in-out infinite',
            animationDelay: '200ms'
          }}
        />
        <span
          className="w-1.5 h-1.5 bg-accent rounded-full"
          style={{
            animation: 'typing-pulse 1.4s ease-in-out infinite',
            animationDelay: '400ms'
          }}
        />
      </div>
    </div>
  );
}

// ============================================================================
// Loading Indicator Component
// ============================================================================

function LoadingIndicator() {
  return (
    <div className="flex items-start gap-3 animate-fade-in">
      <div className="flex-shrink-0 mt-1">
        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
          <MessageCircle className="h-4 w-4 text-primary" />
        </div>
      </div>

      <div className="flex-1 max-w-3xl">
        <Card className="bg-card border-border">
          <CardContent className="space-y-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ============================================================================
// Utility Functions
// ============================================================================

function formatTimestamp(timestamp: Date): string {
  const now = new Date();
  const diff = now.getTime() - timestamp.getTime();
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (seconds < 60) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;

  return timestamp.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getScoreColor(score: number): {
  badge: string;
  progress: string;
} {
  // Blue (low) to Green (high) gradient in 10% intervals
  // 0-10%: Deep Blue
  if (score < 10) {
    return {
      badge: "bg-blue-600 text-white border-blue-600/20",
      progress: "bg-blue-600",
    };
  }
  // 10-20%: Blue
  if (score < 20) {
    return {
      badge: "bg-blue-500 text-white border-blue-500/20",
      progress: "bg-blue-500",
    };
  }
  // 20-30%: Light Blue
  if (score < 30) {
    return {
      badge: "bg-blue-400 text-white border-blue-400/20",
      progress: "bg-blue-400",
    };
  }
  // 30-40%: Cyan
  if (score < 40) {
    return {
      badge: "bg-cyan-500 text-white border-cyan-500/20",
      progress: "bg-cyan-500",
    };
  }
  // 40-50%: Teal
  if (score < 50) {
    return {
      badge: "bg-teal-500 text-white border-teal-500/20",
      progress: "bg-teal-500",
    };
  }
  // 50-60%: Light Teal
  if (score < 60) {
    return {
      badge: "bg-teal-400 text-white border-teal-400/20",
      progress: "bg-teal-400",
    };
  }
  // 60-70%: Emerald
  if (score < 70) {
    return {
      badge: "bg-emerald-500 text-white border-emerald-500/20",
      progress: "bg-emerald-500",
    };
  }
  // 70-80%: Green
  if (score < 80) {
    return {
      badge: "bg-green-500 text-white border-green-500/20",
      progress: "bg-green-500",
    };
  }
  // 80-90%: Light Green
  if (score < 90) {
    return {
      badge: "bg-green-400 text-white border-green-400/20",
      progress: "bg-green-400",
    };
  }
  // 90-100%: Bright Green
  return {
    badge: "bg-green-300 text-green-900 border-green-300/20",
    progress: "bg-green-300",
  };
}
