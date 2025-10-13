/**
 * Parallel Comprehension Evaluation Service
 * Uses separate AI calls for immediate feedback streaming and score calculation
 *
 * Based on: .docs/plans/learn-endpoint-refactor.md
 */

import { backgroundKnowledgePrompts, conceptLearningPrompts, flashcardPrompts } from '@/ai/prompts';
import { openai } from '@ai-sdk/openai';
import { generateObject, streamText } from 'ai';
import { z } from 'zod';

// Schema for parallel score generation
const ScoreSchema = z.object({
  comprehension: z.number().min(0).max(1).describe('Comprehension score from 0 (no understanding) to 1 (complete mastery)'),
});

/**
 * Return type for parallel evaluation
 */
export interface ParallelEvaluation {
  textStream: AsyncIterable<string>;
  scorePromise: Promise<{ comprehension: number }>;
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
  targetBackgroundTerm?: string; // For background-knowledge questions
  backgroundType?: 'vocabulary' | 'concept'; // For background-knowledge questions
  conversationHistory?: Array<{ role: string; content: string }>; // Previous Q&A pairs
}): Promise<ParallelEvaluation> {
  const { question, userAnswer, phase, courseName, conceptName, topics, fields, targetBackgroundTerm, backgroundType, conversationHistory } = params;

  // Select appropriate prompts - separate for feedback and scoring
  const feedbackPrompt = getFeedbackPrompt(phase, courseName, conceptName, topics, fields, targetBackgroundTerm, backgroundType);
  const scoringPrompt = getScoringPrompt(phase, courseName, conceptName, topics, fields, targetBackgroundTerm, backgroundType);

  // Build messages array for feedback streaming
  const feedbackMessages: Array<{
    role: "system" | "user" | "assistant";
    content: string;
  }> = [
    {
      role: "system",
      content: feedbackPrompt,
    },
  ];

  // Build messages array for score generation
  const scoreMessages: Array<{
    role: "system" | "user" | "assistant";
    content: string;
  }> = [
    {
      role: "system",
      content: scoringPrompt,
    },
  ];

  // Add conversation history to both (last 10 messages for context)
  if (conversationHistory && conversationHistory.length > 0) {
    conversationHistory.slice(-10).forEach((entry) => {
      const msg = {
        role: entry.role === "user" ? ("user" as const) : ("assistant" as const),
        content: entry.content,
      };
      feedbackMessages.push(msg);
      scoreMessages.push(msg);
    });
  }

  // Add current question and answer to both
  feedbackMessages.push({
    role: "assistant",
    content: question,
  });
  feedbackMessages.push({
    role: "user",
    content: userAnswer,
  });

  scoreMessages.push({
    role: "assistant",
    content: question,
  });
  scoreMessages.push({
    role: "user",
    content: userAnswer,
  });

  // Start parallel AI calls

  // 1. Stream feedback text for immediate UI updates (no score, no metadata in text)
  const textResult = await streamText({
    model: openai('gpt-4.1-mini'),
    messages: feedbackMessages,
  });

  // Create async iterable for text streaming
  const textStream = (async function* () {
    for await (const chunk of textResult.textStream) {
      yield chunk;
    }
  })();

  // 2. Generate comprehension score in parallel (structured output only)
  const scorePromise = (async () => {
    try {
      const { object } = await generateObject({
        model: openai('gpt-4.1-mini'),
        schema: ScoreSchema,
        messages: scoreMessages,
        mode: 'json',
      });
      return {
        comprehension: object.comprehension,
      };
    } catch (error) {
      console.error('Score generation failed, extracting from error:', error);
      if (error instanceof Error && 'text' in error) {
        const text = (error as unknown as { text: string }).text;
        const firstJsonMatch = text.match(/\{[^}]+\}/);
        if (firstJsonMatch) {
          const parsed = JSON.parse(firstJsonMatch[0]);
          return {
            comprehension: parsed.comprehension ?? 0.5,
          };
        }
      }
      return { comprehension: 0.5 };
    }
  })();

  return {
    textStream,
    scorePromise,
  };
}

/**
 * Get feedback prompt based on current phase (for text streaming)
 */
function getFeedbackPrompt(
  phase: string,
  courseName: string,
  conceptName?: string,
  topics?: string[],
  fields?: string[],
  targetBackgroundTerm?: string,
  backgroundType?: 'vocabulary' | 'concept'
): string {
  const userLevel = 'Some - I know the basics'; // TODO: Get from user profile

  switch (phase) {
    case 'initialization':
    case 'background-knowledge':
      if (!targetBackgroundTerm || !backgroundType) {
        throw new Error('targetBackgroundTerm and backgroundType required for background-knowledge/initialization phase');
      }
      return backgroundKnowledgePrompts.evaluationSystem(
        targetBackgroundTerm,
        backgroundType,
        courseName,
        userLevel
      );

    case 'high-level':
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
      return `You are an AI tutor providing feedback on drawing connections between concepts.

      Provide clear, substantive feedback that acknowledges their insights and teaches any gaps.`;

    default:
      throw new Error(`Unknown phase: ${phase}`);
  }
}

/**
 * Get scoring prompt based on current phase (for score generation)
 */
function getScoringPrompt(
  phase: string,
  courseName: string,
  conceptName?: string,
  topics?: string[],
  fields?: string[],
  targetBackgroundTerm?: string,
  backgroundType?: 'vocabulary' | 'concept'
): string {
  const userLevel = 'Some - I know the basics'; // TODO: Get from user profile

  switch (phase) {
    case 'initialization':
    case 'background-knowledge':
      if (!targetBackgroundTerm || !backgroundType) {
        throw new Error('targetBackgroundTerm and backgroundType required for background-knowledge/initialization phase');
      }
      return backgroundKnowledgePrompts.scoringSystem(
        targetBackgroundTerm,
        backgroundType,
        userLevel
      );

    case 'high-level':
    case 'concept-learning':
      return conceptLearningPrompts.scoringSystem(
        conceptName || 'Unknown Concept',
        topics || [],
        undefined, // unmasteredTopics - will be calculated if needed
        userLevel
      );

    case 'memorization':
      return flashcardPrompts.scoringSystem(
        conceptName || 'Unknown Concept',
        fields || [],
        userLevel
      );

    case 'drawing-connections':
      // TODO: Import and use connectionPrompts when available
      return `You are evaluating a student's ability to draw connections between concepts.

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
