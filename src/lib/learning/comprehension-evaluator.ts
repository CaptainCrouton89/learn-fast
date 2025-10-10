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
  conceptName?: string;
  topics?: string[];
}): Promise<EvaluationData> {
  const { question, userAnswer, phase, conceptName, topics } = params;

  // Select appropriate evaluation prompt
  const systemPrompt = getEvaluationPrompt(phase, conceptName, topics);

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
  conceptName?: string,
  topics?: string[]
): string {
  // TODO: Import and use actual prompts
  // switch (phase) {
  //   case 'high-level':
  //     return highLevelPrompts.evaluationSystem(courseName, topics, userLevel);
  //   case 'concept-learning':
  //     return conceptLearningPrompts.evaluationSystem(conceptName, topics, [], userLevel);
  //   case 'memorization':
  //     return flashcardPrompts.evaluationSystem(conceptName, fields, userLevel);
  //   case 'drawing-connections':
  //     return connectionPrompts.evaluationSystem(courseName, userLevel);
  //   default:
  //     throw new Error(`Unknown phase: ${phase}`);
  // }

  // Temporary placeholder
  return `You are an AI tutor evaluating a student's answer.

  Return a comprehension score from 0-1 where:
  - 0.0-0.2: No understanding
  - 0.2-0.4: Minimal grasp
  - 0.4-0.6: Partial understanding
  - 0.6-0.8: Good understanding
  - 0.8-1.0: Strong mastery

  Also provide constructive feedback in the response field.`;
}
