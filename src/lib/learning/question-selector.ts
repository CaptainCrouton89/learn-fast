/**
 * Question Selection Logic
 * Selects appropriate questions based on phase and SM-2 scheduling
 *
 * Based on: .docs/requirements/interactive-learning-requirements.md FR-LF-2, FR-LF-4
 */

import { CourseJSON, CourseProgress, ConceptProgressTracking } from '@/types/course';
import { QuestionData, SpecialQuestionTrigger } from './types';

/**
 * Select the next question based on current phase and progress
 */
export async function selectNextQuestion(
  progress: CourseProgress,
  course: CourseJSON
): Promise<QuestionData> {
  const { current_phase, current_concept, concepts_progress } = progress;

  switch (current_phase) {
    case 'high-level':
      return generateHighLevelQuestion(course, progress);

    case 'concept-learning':
      return generateConceptQuestion(current_concept!, course, progress);

    case 'memorization': {
      // Check if special question should be asked
      const shouldAskSpecial = determineSpecialQuestion(
        progress,
        current_concept!
      );

      if (shouldAskSpecial.type) {
        return generateSpecialQuestion(shouldAskSpecial, course, progress);
      }

      // Otherwise, use SM-2 scheduling
      return selectFlashcardItem(
        concepts_progress![current_concept!],
        current_concept!
      );
    }

    case 'drawing-connections':
      return generateConnectionScenario(course, progress);

    default:
      throw new Error(`Unknown phase: ${current_phase}`);
  }
}

/**
 * Generate high-level overview question
 */
async function generateHighLevelQuestion(
  course: CourseJSON,
  progress: CourseProgress
): Promise<QuestionData> {
  // TODO: Implement using highLevelPrompts
  throw new Error('Not implemented');
}

/**
 * Generate concept-specific deep understanding question
 */
async function generateConceptQuestion(
  conceptName: string,
  course: CourseJSON,
  progress: CourseProgress
): Promise<QuestionData> {
  // TODO: Implement using conceptLearningPrompts
  throw new Error('Not implemented');
}

/**
 * Generate connection/synthesis scenario
 */
async function generateConnectionScenario(
  course: CourseJSON,
  progress: CourseProgress
): Promise<QuestionData> {
  // TODO: Implement using connectionPrompts
  throw new Error('Not implemented');
}

/**
 * Determine if a special question should be asked
 *
 * Trigger Rules (from learning-ai):
 * - Comprehension ≤ 0.4: Elaboration (40%) or High-Level (20%)
 * - Comprehension ≥ 0.8: Connection (30%, if struggling items exist) or High-Level (20%)
 * - Comprehension 0.4-0.8: High-Level (20%)
 */
export function determineSpecialQuestion(
  progress: CourseProgress,
  conceptName: string
): SpecialQuestionTrigger {
  // TODO: Implement special question logic
  // Get last comprehension score
  // Apply probability-based triggers
  // Check for struggling items (for connection questions)

  return { type: null };
}

/**
 * Generate special question (elaboration, connection, or high-level)
 */
async function generateSpecialQuestion(
  trigger: SpecialQuestionTrigger,
  course: CourseJSON,
  progress: CourseProgress
): Promise<QuestionData> {
  // TODO: Implement based on trigger.type
  // - elaboration: Use elaborationPrompts
  // - connection: Use connectionQuestionPrompts
  // - high-level: Use conceptAwareHighLevelPrompts
  throw new Error('Not implemented');
}

/**
 * Select next flashcard item based on SM-2 scheduling
 */
function selectFlashcardItem(
  conceptProgress: ConceptProgressTracking,
  conceptName: string
): QuestionData {
  // TODO: Implement SM-2 item selection
  // 1. Get current global position
  // 2. Find items with nextDuePosition ≤ currentPosition
  // 3. Sort by nextDuePosition (most overdue first)
  // 4. Return first item (or next due if none overdue)
  throw new Error('Not implemented');
}

/**
 * Get items that are struggling (avg comprehension ≤ 0.4)
 */
function getStrugglingItems(
  conceptProgress: ConceptProgressTracking
): Array<{ item: string; avgComprehension: number }> {
  // TODO: Implement
  throw new Error('Not implemented');
}
