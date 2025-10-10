/**
 * Streaming Comprehension Evaluation Service
 * Parallel AI evaluation with streaming feedback and comprehension scoring
 *
 * Returns streaming feedback text + parallel score calculation for immediate UI feedback
 * Based on: .docs/requirements/interactive-learning-requirements.md FR-LF-3
 */

import { streamText, generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import { highLevelPrompts, conceptLearningPrompts, flashcardPrompts } from '@/ai/prompts';

// Schema for parallel score generation
const ScoreSchema = z.object({
  comprehension: z.number().min(0).max(1).describe('Comprehension score from 0 (no understanding) to 1 (complete mastery)'),
});

/**
 * Return type for streaming evaluation
 */
export interface StreamingEvaluation {
  stream: ReadableStream<string>;
  scorePromise: Promise<number>;
}

/**
 * Evaluate user answer with streaming feedback and parallel score calculation
 *
 * This function starts TWO parallel AI calls:
 * 1. streamText() - Streams feedback text token-by-token for immediate UI updates
 * 2. generateObject() - Calculates comprehension score (0-1) in parallel
 *
 * Both calls use the same conversation context and evaluation prompt.
 *
 * Scoring Scale:
 * - 0.0-0.2: No understanding (reset SM-2 interval to 1)
 * - 0.2-0.4: Minimal grasp (short interval, ease * 0.8)
 * - 0.4-0.6: Partial understanding (repeat at current interval)
 * - 0.6-0.8: Good understanding (increase interval, ease * 3)
 * - 0.8-1.0: Strong mastery (long interval, ease * 5)
 *
 * @returns Object with streaming feedback and score promise
 */
export function evaluateAnswerStream(params: {
  question: string;
  userAnswer: string;
  phase: string;
  courseName: string;
  conceptName?: string;
  topics?: string[];
  fields?: string[]; // For flashcard evaluation
  conversationHistory?: Array<{ role: string; content: string }>; // Previous Q&A pairs
}): StreamingEvaluation {
  const { question, userAnswer, phase, courseName, conceptName, topics, fields, conversationHistory } = params;

  // Select appropriate evaluation prompt
  const systemPrompt = getEvaluationPrompt(phase, courseName, conceptName, topics, fields);

  // Build messages array for AI SDK (matches reference implementation pattern)
  const messages: Array<{
    role: "system" | "user" | "assistant";
    content: string;
  }> = [
    {
      role: "system",
      content: systemPrompt,
    },
  ];

  // Add conversation history (last 10 messages for context)
  if (conversationHistory && conversationHistory.length > 0) {
    conversationHistory.slice(-10).forEach((entry) => {
      messages.push({
        role: entry.role === "user" ? "user" : "assistant",
        content: entry.content,
      });
    });
  }

  // Add current question and answer
  messages.push({
    role: "assistant",
    content: question,
  });
  messages.push({
    role: "user",
    content: userAnswer,
  });

  // Start parallel AI calls

  // 1. Stream feedback text for immediate UI updates
  const { textStream } = streamText({
    model: openai('gpt-4.1-mini'), // Faster model for streaming
    messages,
  });

  // Convert async iterator to ReadableStream
  const stream = new ReadableStream<string>({
    async start(controller) {
      try {
        for await (const chunk of textStream) {
          controller.enqueue(chunk);
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });

  // 2. Generate comprehension score in parallel
  const scorePromise = (async (): Promise<number> => {
    try {
      const { object } = await generateObject({
        model: openai('gpt-4.1-mini'), // Same model for consistency
        schema: ScoreSchema,
        messages,
      });
      return object.comprehension;
    } catch (error) {
      // If score generation fails, throw error (no fallbacks per CLAUDE.md)
      console.error('Score generation failed:', error);
      throw new Error('Failed to generate comprehension score');
    }
  })();

  return {
    stream,
    scorePromise,
  };
}

/**
 * Get evaluation prompt based on current phase
 * Reuses same logic as comprehension-evaluator.ts for consistency
 */
function getEvaluationPrompt(
  phase: string,
  courseName: string,
  conceptName?: string,
  topics?: string[],
  fields?: string[]
): string {
  const userLevel = 'Some - I know the basics'; // TODO: Get from user profile

  switch (phase) {
    case 'initialization':
      // Initialization phase uses high-level evaluation (first questions)
      return highLevelPrompts.evaluationSystem(
        courseName,
        topics || [],
        userLevel
      );

    case 'high-level':
      return highLevelPrompts.evaluationSystem(
        courseName,
        topics || [],
        userLevel
      );

    case 'concept-learning':
      return conceptLearningPrompts.evaluationSystem(
        conceptName || 'Unknown Concept',
        topics || [],
        undefined, // unmasteredTopics - will be calculated if needed
        userLevel
      );

    case 'memorization':
      return flashcardPrompts.evaluationSystem(
        conceptName || 'Unknown Concept',
        fields || [],
        userLevel
      );

    case 'drawing-connections':
      // TODO: Import and use connectionPrompts when available
      return `You are an AI tutor evaluating a student's ability to draw connections between concepts.

      Score comprehension 0-1:
      - 0.0-0.2: No connections made
      - 0.2-0.4: Weak connections
      - 0.4-0.6: Some valid connections
      - 0.6-0.8: Strong connections
      - 0.8-1.0: Excellent synthesis`;

    default:
      throw new Error(`Unknown phase: ${phase}`);
  }
}
