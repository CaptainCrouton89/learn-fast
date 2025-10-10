/**
 * Parallel Comprehension Evaluation Service
 * Uses separate AI calls for immediate feedback streaming and score calculation
 *
 * Based on: .docs/plans/learn-endpoint-refactor.md
 */

import { streamText, generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import { highLevelPrompts, conceptLearningPrompts, flashcardPrompts } from '@/ai/prompts';

// Schema for parallel score generation
const ScoreSchema = z.object({
  comprehension: z.number().min(0).max(1).describe('Comprehension score from 0 (no understanding) to 1 (complete mastery)'),
  targetTopic: z.string().optional().describe('Specific topic being evaluated (for concept-learning phase)'),
});

/**
 * Return type for parallel evaluation
 */
export interface ParallelEvaluation {
  textStream: AsyncIterable<string>;
  scorePromise: Promise<{ comprehension: number; targetTopic?: string }>;
}

/**
 * Evaluate user answer with parallel AI calls:
 * 1. streamText() for immediate feedback (starts ~200ms)
 * 2. generateObject() for score calculation (parallel, ~1-2s)
 *
 * Both calls use same conversation context and evaluation prompt.
 *
 * Scoring Scale:
 * - 0.0-0.2: No understanding (reset SM-2 interval to 1)
 * - 0.2-0.4: Minimal grasp (short interval, ease * 0.8)
 * - 0.4-0.6: Partial understanding (repeat at current interval)
 * - 0.6-0.8: Good understanding (increase interval, ease * 3)
 * - 0.8-1.0: Strong mastery (long interval, ease * 5)
 *
 * @returns Object with text stream and score promise
 */
export async function evaluateAnswerParallel(params: {
  question: string;
  userAnswer: string;
  phase: string;
  courseName: string;
  conceptName?: string;
  topics?: string[];
  fields?: string[]; // For flashcard evaluation
  conversationHistory?: Array<{ role: string; content: string }>; // Previous Q&A pairs
}): Promise<ParallelEvaluation> {
  const { question, userAnswer, phase, courseName, conceptName, topics, fields, conversationHistory } = params;

  // Select appropriate evaluation prompt
  const systemPrompt = getEvaluationPrompt(phase, courseName, conceptName, topics, fields);

  // Build messages array for AI SDK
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

  // 1. Stream feedback text for immediate UI updates (no score in text)
  const feedbackPrompt = `${systemPrompt}

<critical-instruction>
Provide ONLY the feedback text in your response. DO NOT include the comprehension score in your text - that will be calculated separately. Focus purely on educational feedback.
</critical-instruction>`;

  const textResult = await streamText({
    model: openai('gpt-4.1'),
    messages: [
      {
        role: "system",
        content: feedbackPrompt,
      },
      ...messages.slice(1), // Skip original system message, use modified one
    ],
  });

  // Create async iterable for text streaming
  const textStream = (async function* () {
    for await (const chunk of textResult.textStream) {
      yield chunk;
    }
  })();

  // 2. Generate comprehension score in parallel (structured output only)
  const scorePromise = (async () => {
    const { object } = await generateObject({
      model: openai('gpt-4.1'),
      schema: ScoreSchema,
      messages,
    });
    return {
      comprehension: object.comprehension,
      targetTopic: object.targetTopic,
    };
  })();

  return {
    textStream,
    scorePromise,
  };
}

/**
 * Get evaluation prompt based on current phase
 * Reuses logic from comprehension-evaluator.ts for consistency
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
