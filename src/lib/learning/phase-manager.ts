/**
 * Phase Transition Logic
 * Manages progression through the 5-phase learning system
 *
 * Based on: .docs/requirements/interactive-learning-requirements.md FR-PT-1, FR-PT-2
 */

import { CourseJSON, CourseProgress, ConceptProgressTracking, BackgroundKnowledgeProgress } from '@/types/course';
import { PhaseTransitionCheck, LearningPhase } from './types';
import { getUnmasteredBackgroundKnowledge } from './question-selector';

/**
 * Check if current phase should transition to next phase
 *
 * Thresholds:
 * - Initialization → Background-Knowledge: Automatic (first question)
 * - Background-Knowledge → Concept-Learning: All background items ≥ 0.6 comprehension
 * - Concept-Learning → Memorization: ALL topics ≥ 0.8 (80% mastery threshold)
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
      // Automatically transition from initialization to background-knowledge phase
      // This happens after the first question is asked
      return {
        shouldTransition: true,
        nextPhase: 'background-knowledge',
        reason: 'Starting background knowledge phase',
      };
    }

    case 'background-knowledge': {
      const backgroundProgress = progress.background_knowledge_progress || {};

      // Don't transition if no progress data exists yet
      // Empty progress means we haven't started answering questions
      if (Object.keys(backgroundProgress).length === 0) {
        break;
      }

      // Check if all background knowledge items have reached 0.6 comprehension threshold
      const unmasteredBackground = getUnmasteredBackgroundKnowledge(backgroundProgress, 0.6);

      if (unmasteredBackground.length === 0) {
        // Get the first concept to start with
        const firstConcept = course.concepts[0];

        if (!firstConcept) {
          throw new Error('No concepts found in course data. Cannot transition to concept-learning phase.');
        }

        return {
          shouldTransition: true,
          nextPhase: 'concept-learning',
          reason: 'All background knowledge mastered',
          nextConcept: firstConcept.name,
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

        if (hasMoreConcepts) {
          const nextConcept = course.concepts[currentIndex + 1];

          if (!nextConcept) {
            throw new Error(`Expected to find concept at index ${currentIndex + 1}, but none exists.`);
          }

          return {
            shouldTransition: true,
            nextPhase: 'concept-learning',
            reason: `Concept complete, moving to next`,
            nextConcept: nextConcept.name,
          };
        } else {
          return {
            shouldTransition: true,
            nextPhase: 'drawing-connections',
            reason: `All concepts complete, synthesizing`,
          };
        }
      }
      break;
    }

    case 'drawing-connections': {
      const connectionsProgress = concepts_progress?.connections_progress || {};
      const totalScenarios = course['drawing-connections']?.length || 0;

      // If no scenarios, auto-complete
      if (totalScenarios === 0) {
        return {
          shouldTransition: true,
          nextPhase: 'complete',
          reason: 'No drawing connections scenarios'
        };
      }

      // Check if all scenarios completed with decent score
      const completedScenarios = Object.values(connectionsProgress).filter(
        (sp: any) => sp.timesAsked >= 1 && sp.lastScore >= 0.7
      ).length;

      if (completedScenarios >= totalScenarios) {
        return {
          shouldTransition: true,
          nextPhase: 'complete',
          reason: 'All connection scenarios completed'
        };
      }

      return {
        shouldTransition: false,
        reason: `${completedScenarios}/${totalScenarios} scenarios completed`
      };
    }
  }

  return { shouldTransition: false };
}

/**
 * Get topics that haven't reached 0.8 (80%) mastery threshold
 */
function getUnmasteredTopics(
  conceptProgress: ConceptProgressTracking | undefined,
  allTopics: string[]
): string[] {
  if (!conceptProgress) return allTopics;

  return allTopics.filter((topic) => {
    const topicProg = conceptProgress.topicProgress[topic];
    return !topicProg || topicProg.currentComprehension < 0.8;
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


