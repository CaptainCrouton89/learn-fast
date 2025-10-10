/**
 * Comprehension Evaluation Service
 * AI-based answer evaluation with 0-1 scoring
 *
 * Based on: .docs/requirements/interactive-learning-requirements.md FR-LF-3
 */

import { generateObject, streamObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import { highLevelPrompts, conceptLearningPrompts, flashcardPrompts } from '@/ai/prompts';

// Evaluation schema for structured AI response
export const EvaluationSchema = z.object({
  comprehension: z.number().min(0).max(1).describe('Comprehension score from 0 (no understanding) to 1 (complete mastery)'),
  response: z.string().describe('Detailed feedback for the student explaining their answer quality'),
  targetTopic: z.string().optional().describe('Specific topic being evaluated (for concept-learning phase)'),
});

/**
 * Evaluate user answer using AI with structured output
 *
 * Scoring Scale:
 * - 0.0-0.2: No understanding (reset SM-2 interval to 1)
 * - 0.2-0.4: Minimal grasp (short interval, ease * 0.8)
 * - 0.4-0.6: Partial understanding (repeat at current interval)
 * - 0.6-0.8: Good understanding (increase interval, ease * 3)
 * - 0.8-1.0: Strong mastery (long interval, ease * 5)
 *
 * @returns Evaluation object with comprehension score and feedback
 */
export async function evaluateAnswer(params: {
  question: string;
  userAnswer: string;
  phase: string;
  courseName: string;
  conceptName?: string;
  topics?: string[];
  fields?: string[]; // For flashcard evaluation
  conversationHistory?: Array<{ role: string; content: string }>; // Previous Q&A pairs
}) {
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

  const { object } = await generateObject({
    model: openai('gpt-4.1'),
    schema: EvaluationSchema,
    messages,
  });

  return { object };
}

/**
 * Evaluate answer with streaming response
 *
 * Returns a stream of text chunks and a Promise for the final score.
 * Use this for immediate UI feedback while score calculation happens in parallel.
 *
 * @returns Object with textStream (AsyncIterable) and scorePromise (Promise<number>)
 */
export async function evaluateAnswerStream(params: {
  question: string;
  userAnswer: string;
  phase: string;
  courseName: string;
  conceptName?: string;
  topics?: string[];
  fields?: string[]; // For flashcard evaluation
  conversationHistory?: Array<{ role: string; content: string }>; // Previous Q&A pairs
}) {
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

  // Start streaming object generation
  const result = await streamObject({
    model: openai('gpt-4.1'),
    schema: EvaluationSchema,
    messages,
  });

  // Create async iterable for text streaming
  const textStream = (async function* () {
    for await (const chunk of result.textStream) {
      yield chunk;
    }
  })();

  // Create promise for final score
  const scorePromise = (async () => {
    const finalObject = await result.object;
    return finalObject.comprehension;
  })();

  // Also create promise for full response (for DB storage)
  const fullResponsePromise = (async () => {
    const finalObject = await result.object;
    return {
      comprehension: finalObject.comprehension,
      response: finalObject.response,
      targetTopic: finalObject.targetTopic,
    };
  })();

  return {
    textStream,
    scorePromise,
    fullResponsePromise,
  };
}

/**
 * Get evaluation prompt based on current phase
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
