/**
 * Comprehension Evaluation Service
 * AI-based answer evaluation with 0-1 scoring
 *
 * Based on: .docs/requirements/interactive-learning-requirements.md FR-LF-3
 */

import { generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import { EvaluationData } from './types';
import { highLevelPrompts, conceptLearningPrompts, flashcardPrompts } from '@/ai/prompts';

// Evaluation schema for structured AI response
const EvaluationSchema = z.object({
  comprehension: z.number().min(0).max(1),
  response: z.string(),
  targetTopic: z.string().optional(), // For concept-learning phase
});

/**
 * Evaluate user answer using AI and return comprehension score
 *
 * Scoring Scale:
 * - 0.0-0.2: No understanding (reset SM-2 interval to 1)
 * - 0.2-0.4: Minimal grasp (short interval, ease * 0.8)
 * - 0.4-0.6: Partial understanding (repeat at current interval)
 * - 0.6-0.8: Good understanding (increase interval, ease * 3)
 * - 0.8-1.0: Strong mastery (long interval, ease * 5)
 */
export async function evaluateAnswer(params: {
  question: string;
  userAnswer: string;
  phase: string;
  courseName: string;
  conceptName?: string;
  topics?: string[];
  fields?: string[]; // For flashcard evaluation
}): Promise<EvaluationData> {
  const { question, userAnswer, phase, courseName, conceptName, topics, fields } = params;

  // Select appropriate evaluation prompt
  const systemPrompt = getEvaluationPrompt(phase, courseName, conceptName, topics, fields);

  const { object } = await generateObject({
    model: openai('gpt-4.1'),
    schema: EvaluationSchema,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'assistant', content: question },
      { role: 'user', content: userAnswer },
    ],
  });

  return {
    score: object.comprehension,
    response: object.response,
    targetTopic: object.targetTopic,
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
