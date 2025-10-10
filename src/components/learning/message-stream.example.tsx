/**
 * MessageStream Component Usage Example
 *
 * This file demonstrates how to integrate the MessageStream component
 * into your learning interface.
 */

"use client";

import { useState } from "react";
import { MessageStream, type Message } from "./message-stream";
import type { QuestionData } from "@/lib/learning/types";

export function MessageStreamExample() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      role: "assistant",
      type: "question",
      content: "What is the primary purpose of React's useEffect hook?",
      questionData: {
        question: "What is the primary purpose of React's useEffect hook?",
        questionType: "concept",
        concept: "React Hooks",
        targetTopic: "React Hooks",
        hint: "Think about side effects and lifecycle methods",
      },
      timestamp: new Date(Date.now() - 1000 * 60 * 5), // 5 minutes ago
    },
    {
      id: "2",
      role: "user",
      type: "answer",
      content: "useEffect is used to handle side effects in functional components, like fetching data or subscribing to events.",
      timestamp: new Date(Date.now() - 1000 * 60 * 4), // 4 minutes ago
    },
    {
      id: "3",
      role: "assistant",
      type: "feedback",
      content: "Great answer! You correctly identified the core purpose of useEffect. It manages side effects in functional components, replacing lifecycle methods like componentDidMount and componentDidUpdate from class components.",
      score: 0.85,
      timestamp: new Date(Date.now() - 1000 * 60 * 3), // 3 minutes ago
    },
    {
      id: "4",
      role: "system",
      type: "phase-transition",
      from: "concept-learning",
      to: "memorization",
      reason: "You've demonstrated strong understanding of core React concepts. Time to reinforce key facts!",
      timestamp: new Date(Date.now() - 1000 * 60 * 2), // 2 minutes ago
    },
  ]);

  const [isLoading, setIsLoading] = useState(false);

  // Example: Adding a new question
  const addQuestion = () => {
    const newMessage: Message = {
      id: Date.now().toString(),
      role: "assistant",
      type: "question",
      content: "Name three built-in React hooks and their purposes.",
      questionData: {
        question: "Name three built-in React hooks and their purposes.",
        questionType: "flashcard",
        concept: "React Hooks",
        fields: ["Hook Name", "Purpose"],
      },
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, newMessage]);
  };

  // Example: Adding a user answer
  const addAnswer = (content: string) => {
    const newMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      type: "answer",
      content,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, newMessage]);
  };

  // Example: Adding feedback
  const addFeedback = (content: string, score: number) => {
    const newMessage: Message = {
      id: Date.now().toString(),
      role: "assistant",
      type: "feedback",
      content,
      score,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, newMessage]);
  };

  return (
    <div className="h-screen flex flex-col">
      <div className="flex-1 overflow-hidden">
        <MessageStream
          messages={messages}
          isLoading={isLoading}
          courseId="example-course-id"
          courseMetadata={{
            depth: "standard",
            timeAvailable: "1hour",
            topic: "React Hooks"
          }}
        />
      </div>

      {/* Example controls (remove in production) */}
      <div className="p-4 border-t space-x-2">
        <button
          onClick={addQuestion}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-lg"
        >
          Add Question
        </button>
        <button
          onClick={() => addAnswer("This is a test answer")}
          className="px-4 py-2 bg-accent text-accent-foreground rounded-lg"
        >
          Add Answer
        </button>
        <button
          onClick={() => addFeedback("Good work!", 0.75)}
          className="px-4 py-2 bg-chart-1 text-primary-foreground rounded-lg"
        >
          Add Feedback
        </button>
        <button
          onClick={() => setIsLoading(!isLoading)}
          className="px-4 py-2 bg-secondary text-secondary-foreground rounded-lg"
        >
          Toggle Loading
        </button>
      </div>
    </div>
  );
}

/**
 * Integration Guide:
 *
 * 1. Import the component and types:
 *    import { MessageStream, type Message } from "@/components/learning/message-stream";
 *
 * 2. Maintain a messages array in your state:
 *    const [messages, setMessages] = useState<Message[]>([]);
 *
 * 3. Add messages as the conversation progresses:
 *    - When a question is generated: Add a "question" message
 *    - When user submits an answer: Add an "answer" message
 *    - When AI provides feedback: Add a "feedback" message
 *    - When a phase transition occurs: Add a "phase-transition" message
 *
 * 4. Render the component:
 *    <MessageStream messages={messages} isLoading={isEvaluating} />
 *
 * 5. Each message needs a unique ID (use nanoid, uuid, or Date.now().toString())
 */
