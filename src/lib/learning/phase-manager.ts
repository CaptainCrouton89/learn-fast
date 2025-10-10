/**
 * Phase Transition Logic
 * Manages progression through the 5-phase learning system
 *
 * Based on: .docs/requirements/interactive-learning-requirements.md FR-PT-1, FR-PT-2
 */

import { CourseJSON, CourseProgress, ConceptProgressTracking } from '@/types/course';
import { PhaseTransitionCheck, LearningPhase } from './types';

/**
 * Check if current phase should transition to next phase
 *
 * Thresholds (from learning-ai):
 * - High-Level → Concept-Learning: Average comprehension ≥ 0.7 (70%)
 * - Concept-Learning → Memorization: ALL topics = 1.0 (100%)
 * - Memorization → Next Concept: ALL items ≥ 2 successful recalls
 * - All Concepts → Drawing-Connections: Manual
 * - Drawing-Connections → Complete: Manual
 */
export async function checkPhaseTransition(
  progress: CourseProgress,
  course: CourseJSON
): Promise<PhaseTransitionCheck> {
  const { current_phase, current_concept, concepts_progress } = progress;

  switch (current_phase) {
    case 'high-level': {
      // TODO: Calculate average comprehension across all high-level topics
      // const topics = course.backgroundKnowledge || course.concepts.flatMap(c => c['high-level']);
      // const avgComprehension = calculateAverageComprehension(concepts_progress, topics);

      // if (avgComprehension >= 0.7) {
      //   return {
      //     shouldTransition: true,
      //     nextPhase: 'concept-learning',
      //     reason: `High-level mastery: ${(avgComprehension * 100).toFixed(0)}%`,
      //   };
      // }
      break;
    }

    case 'concept-learning': {
      // TODO: Check if ALL topics in current concept are mastered (1.0)
      // const concept = course.concepts.find(c => c.name === current_concept);
      // const unmasteredTopics = getUnmasteredTopics(
      //   concepts_progress[current_concept],
      //   concept['high-level']
      // );

      // if (unmasteredTopics.length === 0) {
      //   return {
      //     shouldTransition: true,
      //     nextPhase: 'memorization',
      //     reason: `All topics mastered in ${current_concept}`,
      //   };
      // }
      break;
    }

    case 'memorization': {
      // TODO: Check if ALL items have ≥ 2 successful recalls
      // const unmasteredItems = getUnmasteredItems(
      //   concepts_progress[current_concept]
      // );

      // if (unmasteredItems.length === 0) {
      //   const currentIndex = course.concepts.findIndex(c => c.name === current_concept);
      //   const hasMoreConcepts = currentIndex < course.concepts.length - 1;

      //   return {
      //     shouldTransition: true,
      //     nextPhase: hasMoreConcepts ? 'concept-learning' : 'drawing-connections',
      //     reason: hasMoreConcepts
      //       ? `Concept complete, moving to next`
      //       : `All concepts complete, synthesizing`,
      //   };
      // }
      break;
    }

    case 'drawing-connections': {
      // TODO: Check if all connection scenarios answered
      // const scenariosComplete = checkConnectionsComplete(progress);

      // if (scenariosComplete) {
      //   return {
      //     shouldTransition: true,
      //     nextPhase: 'complete',
      //     reason: 'Course complete! 🎉',
      //   };
      // }
      break;
    }
  }

  return { shouldTransition: false };
}

/**
 * Calculate average comprehension across topics
 */
function calculateAverageComprehension(
  conceptsProgress: Record<string, ConceptProgressTracking>,
  topics: string[]
): number {
  // TODO: Implement
  throw new Error('Not implemented');
}

/**
 * Get topics that haven't reached 1.0 (100%) mastery
 */
function getUnmasteredTopics(
  conceptProgress: ConceptProgressTracking,
  allTopics: string[]
): string[] {
  // TODO: Implement
  throw new Error('Not implemented');
}

/**
 * Get items that haven't reached 2 successful recalls
 */
function getUnmasteredItems(
  conceptProgress: ConceptProgressTracking
): string[] {
  // TODO: Implement
  throw new Error('Not implemented');
}

/**
 * Check if all connection scenarios are complete
 */
function checkConnectionsComplete(progress: CourseProgress): boolean {
  // TODO: Implement
  throw new Error('Not implemented');
}

/**
 * Record comprehension and check for phase transition
 */
export async function recordComprehensionAndCheckTransition(params: {
  courseId: string;
  comprehension: number;
  targetTopic?: string;
  targetItem?: string;
}): Promise<{ transitioned: boolean; newPhase?: string; reason?: string }> {
  // TODO: Implement
  // 1. Record comprehension in concepts_progress
  // 2. Check if phase transition should occur
  // 3. If should transition, update current_phase
  throw new Error('Not implemented');
}
