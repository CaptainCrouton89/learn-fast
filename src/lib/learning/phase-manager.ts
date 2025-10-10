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
  course: CourseJSON,
  currentConceptName?: string
): Promise<PhaseTransitionCheck> {
  const { current_phase, current_concept, concepts_progress } = progress;

  switch (current_phase) {
    case 'initialization': {
      // Automatically transition from initialization to high-level phase
      // This happens after the first question is asked
      return {
        shouldTransition: true,
        nextPhase: 'high-level',
        reason: 'Starting high-level overview',
      };
    }

    case 'high-level': {
      // Calculate average comprehension across all high-level topics
      const topics = course.concepts.flatMap((c) => c['high-level']);
      const avgComprehension = calculateAverageComprehension(
        concepts_progress || {},
        topics
      );

      if (avgComprehension >= 0.7) {
        return {
          shouldTransition: true,
          nextPhase: 'concept-learning',
          reason: `High-level mastery: ${(avgComprehension * 100).toFixed(0)}%`,
        };
      }
      break;
    }

    case 'concept-learning': {
      // Check if ALL topics in current concept are mastered (1.0)
      const concept = course.concepts.find((c) => c.name === current_concept);
      if (!concept) {
        break;
      }

      const unmasteredTopics = getUnmasteredTopics(
        concepts_progress?.[current_concept!],
        concept['high-level']
      );

      if (unmasteredTopics.length === 0) {
        return {
          shouldTransition: true,
          nextPhase: 'memorization',
          reason: `All topics mastered in ${current_concept}`,
        };
      }
      break;
    }

    case 'memorization': {
      // Check if ALL items have ≥ 2 successful recalls
      const unmasteredItems = getUnmasteredItems(
        concepts_progress?.[current_concept!]
      );

      if (unmasteredItems.length === 0) {
        const currentIndex = course.concepts.findIndex(
          (c) => c.name === current_concept
        );
        const hasMoreConcepts = currentIndex < course.concepts.length - 1;

        return {
          shouldTransition: true,
          nextPhase: hasMoreConcepts ? 'concept-learning' : 'drawing-connections',
          reason: hasMoreConcepts
            ? `Concept complete, moving to next`
            : `All concepts complete, synthesizing`,
        };
      }
      break;
    }

    case 'drawing-connections': {
      // Check if all connection scenarios answered
      const scenariosComplete = checkConnectionsComplete(progress, course);

      if (scenariosComplete) {
        return {
          shouldTransition: true,
          nextPhase: 'complete',
          reason: 'Course complete! 🎉',
        };
      }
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
  if (topics.length === 0) return 0;

  const scores: number[] = [];

  // Collect comprehension scores from all concepts' topic progress
  Object.values(conceptsProgress).forEach((conceptProg) => {
    topics.forEach((topic) => {
      const topicProg = conceptProg.topicProgress[topic];
      if (topicProg) {
        scores.push(topicProg.currentComprehension);
      }
    });
  });

  if (scores.length === 0) return 0;
  return scores.reduce((sum, score) => sum + score, 0) / scores.length;
}

/**
 * Get topics that haven't reached 1.0 (100%) mastery
 */
function getUnmasteredTopics(
  conceptProgress: ConceptProgressTracking | undefined,
  allTopics: string[]
): string[] {
  if (!conceptProgress) return allTopics;

  return allTopics.filter((topic) => {
    const topicProg = conceptProgress.topicProgress[topic];
    return !topicProg || topicProg.currentComprehension < 1.0;
  });
}

/**
 * Get items that haven't reached 2 successful recalls
 */
function getUnmasteredItems(
  conceptProgress: ConceptProgressTracking | undefined
): string[] {
  if (!conceptProgress) return [];

  return Object.entries(conceptProgress.itemsProgress)
    .filter(([, itemProg]) => itemProg.successCount < 2)
    .map(([itemName]) => itemName);
}

/**
 * Check if all connection scenarios are complete
 */
function checkConnectionsComplete(
  progress: CourseProgress,
  course: CourseJSON
): boolean {
  // For now, consider it complete if there are no connection scenarios
  // or if the session has progressed through them
  const connectionScenarios = course['drawing-connections'] || [];
  if (connectionScenarios.length === 0) return true;

  // TODO: Track which connection scenarios have been answered
  // For MVP, we'll just return false to prevent auto-completion
  return false;
}
