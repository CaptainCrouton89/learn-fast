"use client";

import { useEffect, useRef, useState } from "react";
import { Popover, PopoverContent, PopoverAnchor } from "@/components/ui/popover";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { Trash2, Send } from "lucide-react";
import ReactMarkdown from "react-markdown";

// ============================================================================
// Type Definitions
// ============================================================================

export interface ThreadItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  isStreaming?: boolean;
}

export interface ContextMenuPosition {
  x: number;
  y: number;
}

export interface ContextMenuPopoverProps {
  isOpen: boolean;
  position: ContextMenuPosition;
  highlightedText: string;
  onClose: () => void;
  onSubmitQuestion: (question: string) => void;
  thread?: ThreadItem[];
  isStreaming?: boolean;
}

// ============================================================================
// Context Menu Popover Component
// ============================================================================

export function ContextMenuPopover({
  isOpen,
  position,
  highlightedText,
  onClose,
  onSubmitQuestion,
  thread = [],
  isStreaming = false,
}: ContextMenuPopoverProps) {
  const [inputValue, setInputValue] = useState("");
  const threadEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [adjustedPosition, setAdjustedPosition] = useState(position);

  // Auto-scroll to bottom when new thread items arrive or content updates
  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [thread]);

  // Adjust position to keep popover within viewport bounds
  useEffect(() => {
    if (!isOpen) return;

    const popoverWidth = 384; // w-96 = 384px
    const popoverHeight = 500; // Approximate max height
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const padding = 16; // Safe padding from edges

    let adjustedX = position.x;
    let adjustedY = position.y;

    // Adjust horizontal position
    if (position.x + popoverWidth + padding > viewportWidth) {
      adjustedX = viewportWidth - popoverWidth - padding;
    }
    if (adjustedX < padding) {
      adjustedX = padding;
    }

    // Adjust vertical position
    if (position.y + popoverHeight + padding > viewportHeight) {
      adjustedY = viewportHeight - popoverHeight - padding;
    }
    if (adjustedY < padding) {
      adjustedY = padding;
    }

    setAdjustedPosition({ x: adjustedX, y: adjustedY });
  }, [position, isOpen]);

  // Focus textarea when popover opens
  useEffect(() => {
    if (isOpen && textareaRef.current) {
      // Use requestAnimationFrame to ensure DOM is ready and popover is fully rendered
      requestAnimationFrame(() => {
        textareaRef.current?.focus();
      });
    }
  }, [isOpen]);

  const handleSubmit = () => {
    if (!inputValue.trim() || isStreaming) return;
    onSubmitQuestion(inputValue.trim());
    setInputValue("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <PopoverAnchor
        style={{
          position: "fixed",
          left: `${adjustedPosition.x}px`,
          top: `${adjustedPosition.y}px`,
          width: 0,
          height: 0,
        }}
      />
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={8}
        className="w-96 p-0 shadow-lg border-border"
        onOpenAutoFocus={(e) => {
          // Prevent default focus but manually focus textarea
          e.preventDefault();
          requestAnimationFrame(() => {
            textareaRef.current?.focus();
          });
        }}
      >
        <div className="flex flex-col max-h-[500px]">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <Badge variant="secondary" className="text-xs shrink-0">
                Context
              </Badge>
              <span className="text-xs text-muted-foreground truncate">
                &quot;{highlightedText.slice(0, 30)}
                {highlightedText.length > 30 ? "..." : ""}&quot;
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onClose}
              className="shrink-0"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>

          {/* Thread Container */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-0">
            {thread.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-sm text-muted-foreground">
                  Ask a question about the highlighted text
                </p>
              </div>
            ) : (
              <>
                {thread.map((item) => (
                  <ThreadItemDisplay key={item.id} item={item} />
                ))}
                <div ref={threadEndRef} />
              </>
            )}
          </div>

          {/* Input Area */}
          <div className="border-t border-border p-3">
            <Textarea
              ref={textareaRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={isStreaming ? "AI is responding..." : "Ask a follow-up question..."}
              disabled={isStreaming}
              className="min-h-[60px] resize-none"
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// ============================================================================
// Thread Item Display Component
// ============================================================================

function ThreadItemDisplay({ item }: { item: ThreadItem }) {
  const isUser = item.role === "user";
  const isStreaming = item.isStreaming ?? false;

  return (
    <div
      className={cn(
        "flex",
        isUser ? "justify-end" : "justify-start",
        "animate-fade-in"
      )}
    >
      <Card
        className={cn(
          "max-w-[85%] py-0",
          isUser
            ? "bg-primary text-primary-foreground border-primary/20"
            : "bg-card border-border"
        )}
      >
        <CardContent className="py-2.5 px-3">
          {/* Content */}
          <div
            className={cn(
              "text-sm leading-relaxed",
              isUser
                ? "whitespace-pre-wrap text-primary-foreground"
                : "text-foreground prose prose-sm max-w-none dark:prose-invert"
            )}
          >
            {isUser ? (
              item.content
            ) : (
              <ReactMarkdown>{item.content}</ReactMarkdown>
            )}
          </div>

          {/* Typing indicator for assistant messages */}
          {!isUser && isStreaming && <TypingIndicator />}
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
            animation: "typing-pulse 1.4s ease-in-out infinite",
            animationDelay: "0ms",
          }}
        />
        <span
          className="w-1.5 h-1.5 bg-accent rounded-full"
          style={{
            animation: "typing-pulse 1.4s ease-in-out infinite",
            animationDelay: "200ms",
          }}
        />
        <span
          className="w-1.5 h-1.5 bg-accent rounded-full"
          style={{
            animation: "typing-pulse 1.4s ease-in-out infinite",
            animationDelay: "400ms",
          }}
        />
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

  if (seconds < 60) return "just now";
  if (minutes < 60) return `${minutes}m ago`;

  return timestamp.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}
