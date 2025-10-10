/**
 * Phase Manager Tests
 * Run with: npx tsx src/lib/learning/phase-manager.test.ts
 *
 * Tests phase transition logic with various progress scenarios
 */

import { checkPhaseTransition } from './phase-manager';
import type { CourseJSON } from '@/types/course';
import { createMockCourseProgress } from './test-fixtures';

// Sample course for testing
const sampleCourse: CourseJSON = {
  name: 'Introduction to Wine Tasting',
  concepts: [
    {
      name: 'Wine Varieties',
      'high-level': [
        'Red vs White wine characteristics',
        'Common grape varieties',
        'Regional classifications',
      ],
      memorize: {
        fields: ['Varietal', 'Region', 'Flavor Profile'],
        items: ['Cabernet Sauvignon', 'Chardonnay', 'Pinot Noir'],
      },
    },
    {
      name: 'Tasting Techniques',
      'high-level': [
        'Visual inspection',
        'Aroma identification',
      ],
      memorize: {
        fields: ['Technique', 'Purpose'],
        items: ['Swirl and sniff', 'Color assessment'],
      },
    },
  ],
  'drawing-connections': [
    'How does terroir affect flavor profiles?',
  ],
  metadata: {
    version: '1.0',
    generatedBy: 'test',
    totalEstimatedHours: 2,
  },
};

async function testHighLevelNoTransition() {
  console.log('\n=== TEST: High-Level Phase - Low Comprehension (No Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'high-level',
    current_concept: null,
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {
          'Red vs White wine characteristics': {
            topicName: 'Red vs White wine characteristics',
            currentComprehension: 0.5,
            attempts: [],
          },
          'Common grape varieties': {
            topicName: 'Common grape varieties',
            currentComprehension: 0.6,
            attempts: [],
          },
        },
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 0,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: NO transition (avg comprehension = 0.55, need 0.7)');
  console.log('Actual avg comprehension: 0.55');

  return result;
}

async function testHighLevelTransition() {
  console.log('\n=== TEST: High-Level Phase - High Comprehension (Should Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'high-level',
    current_concept: null,
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {
          'Red vs White wine characteristics': {
            topicName: 'Red vs White wine characteristics',
            currentComprehension: 0.75,
            attempts: [],
          },
          'Common grape varieties': {
            topicName: 'Common grape varieties',
            currentComprehension: 0.8,
            attempts: [],
          },
          'Regional classifications': {
            topicName: 'Regional classifications',
            currentComprehension: 0.7,
            attempts: [],
          },
        },
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 0,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: TRANSITION to concept-learning (avg comprehension = 0.75, >= 0.7)');
  console.log('Actual avg comprehension: 0.75');

  return result;
}

async function testConceptLearningNoTransition() {
  console.log('\n=== TEST: Concept-Learning Phase - Incomplete Topics (No Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'concept-learning',
    current_concept: 'Wine Varieties',
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {
          'Red vs White wine characteristics': {
            topicName: 'Red vs White wine characteristics',
            currentComprehension: 1.0,
            attempts: [],
          },
          'Common grape varieties': {
            topicName: 'Common grape varieties',
            currentComprehension: 0.95,
            attempts: [],
          },
          'Regional classifications': {
            topicName: 'Regional classifications',
            currentComprehension: 1.0,
            attempts: [],
          },
        },
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 0,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: NO transition (one topic at 0.95, need all at 1.0)');

  return result;
}

async function testConceptLearningTransition() {
  console.log('\n=== TEST: Concept-Learning Phase - All Topics Mastered (Should Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'concept-learning',
    current_concept: 'Wine Varieties',
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {
          'Red vs White wine characteristics': {
            topicName: 'Red vs White wine characteristics',
            currentComprehension: 1.0,
            attempts: [],
          },
          'Common grape varieties': {
            topicName: 'Common grape varieties',
            currentComprehension: 1.0,
            attempts: [],
          },
          'Regional classifications': {
            topicName: 'Regional classifications',
            currentComprehension: 1.0,
            attempts: [],
          },
        },
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 0,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: TRANSITION to memorization (all topics at 1.0)');

  return result;
}

async function testMemorizationNoTransition() {
  console.log('\n=== TEST: Memorization Phase - Items Not Mastered (No Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'memorization',
    current_concept: 'Wine Varieties',
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {},
        itemsProgress: {
          'Cabernet Sauvignon': {
            itemName: 'Cabernet Sauvignon',
            attempts: [],
            successCount: 2,
            easeFactor: 2.8,
            interval: 10,
            lastReviewPosition: 20,
            nextDuePosition: 30,
          },
          'Chardonnay': {
            itemName: 'Chardonnay',
            attempts: [],
            successCount: 1,
            easeFactor: 2.5,
            interval: 5,
            lastReviewPosition: 15,
            nextDuePosition: 20,
          },
          'Pinot Noir': {
            itemName: 'Pinot Noir',
            attempts: [],
            successCount: 0,
            easeFactor: 2.5,
            interval: 1,
            lastReviewPosition: 5,
            nextDuePosition: 6,
          },
        },
        specialQuestionsAsked: [],
        globalPositionCounter: 25,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: NO transition (Chardonnay has 1 success, Pinot Noir has 0, need 2)');

  return result;
}

async function testMemorizationTransitionToNextConcept() {
  console.log('\n=== TEST: Memorization Phase - All Items Mastered, More Concepts (Should Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'memorization',
    current_concept: 'Wine Varieties',
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {},
        itemsProgress: {
          'Cabernet Sauvignon': {
            itemName: 'Cabernet Sauvignon',
            attempts: [],
            successCount: 2,
            easeFactor: 2.8,
            interval: 10,
            lastReviewPosition: 20,
            nextDuePosition: 30,
          },
          'Chardonnay': {
            itemName: 'Chardonnay',
            attempts: [],
            successCount: 2,
            easeFactor: 2.6,
            interval: 8,
            lastReviewPosition: 18,
            nextDuePosition: 26,
          },
          'Pinot Noir': {
            itemName: 'Pinot Noir',
            attempts: [],
            successCount: 2,
            easeFactor: 2.5,
            interval: 7,
            lastReviewPosition: 15,
            nextDuePosition: 22,
          },
        },
        specialQuestionsAsked: [],
        globalPositionCounter: 25,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: TRANSITION to concept-learning for "Tasting Techniques" (all items have 2+ successes)');

  return result;
}

async function testMemorizationTransitionToConnections() {
  console.log('\n=== TEST: Memorization Phase - Last Concept Complete (Should Transition to Connections) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'memorization',
    current_concept: 'Tasting Techniques',
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {},
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 50,
      },
      'Tasting Techniques': {
        conceptName: 'Tasting Techniques',
        topicProgress: {},
        itemsProgress: {
          'Swirl and sniff': {
            itemName: 'Swirl and sniff',
            attempts: [],
            successCount: 2,
            easeFactor: 2.7,
            interval: 9,
            lastReviewPosition: 40,
            nextDuePosition: 49,
          },
          'Color assessment': {
            itemName: 'Color assessment',
            attempts: [],
            successCount: 2,
            easeFactor: 2.6,
            interval: 8,
            lastReviewPosition: 42,
            nextDuePosition: 50,
          },
        },
        specialQuestionsAsked: [],
        globalPositionCounter: 45,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: TRANSITION to drawing-connections (last concept, all items mastered)');

  return result;
}

async function testHighLevelExactThreshold() {
  console.log('\n=== TEST: High-Level - Exact 0.7 Threshold (Should Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'high-level',
    current_concept: null,
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {
          'Red vs White wine characteristics': {
            topicName: 'Red vs White wine characteristics',
            currentComprehension: 0.7,
            attempts: [],
          },
          'Common grape varieties': {
            topicName: 'Common grape varieties',
            currentComprehension: 0.7,
            attempts: [],
          },
        },
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 0,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: TRANSITION (avg = 0.7, exactly at threshold)');

  return result;
}

async function testHighLevelJustBelowThreshold() {
  console.log('\n=== TEST: High-Level - Just Below 0.7 Threshold (No Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'high-level',
    current_concept: null,
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {
          'Red vs White wine characteristics': {
            topicName: 'Red vs White wine characteristics',
            currentComprehension: 0.699,
            attempts: [],
          },
          'Common grape varieties': {
            topicName: 'Common grape varieties',
            currentComprehension: 0.699,
            attempts: [],
          },
        },
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 0,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: NO transition (avg = 0.699, just below threshold)');

  return result;
}

async function testHighLevelEmptyTopicProgress() {
  console.log('\n=== TEST: High-Level - Empty Topic Progress (No Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'high-level',
    current_concept: null,
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {},
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 0,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: NO transition (no topic progress recorded)');

  return result;
}

async function testHighLevelNullConceptsProgress() {
  console.log('\n=== TEST: High-Level - Null Concepts Progress (No Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'high-level',
    current_concept: null,
    concepts_progress: null,
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: NO transition (concepts_progress is null)');

  return result;
}

async function testConceptLearningMissingCurrentConcept() {
  console.log('\n=== TEST: Concept-Learning - Missing Current Concept (No Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'concept-learning',
    current_concept: null,
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {
          'Red vs White wine characteristics': {
            topicName: 'Red vs White wine characteristics',
            currentComprehension: 1.0,
            attempts: [],
          },
        },
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 0,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: NO transition (current_concept is null)');

  return result;
}

async function testConceptLearningConceptNotFound() {
  console.log('\n=== TEST: Concept-Learning - Concept Not Found in Course (No Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'concept-learning',
    current_concept: 'Non-existent Concept',
    concepts_progress: {
      'Non-existent Concept': {
        conceptName: 'Non-existent Concept',
        topicProgress: {
          'Some topic': {
            topicName: 'Some topic',
            currentComprehension: 1.0,
            attempts: [],
          },
        },
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 0,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: NO transition (concept not found in course)');

  return result;
}

async function testConceptLearningOneTopicJustBelow() {
  console.log('\n=== TEST: Concept-Learning - One Topic at 0.99 (No Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'concept-learning',
    current_concept: 'Wine Varieties',
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {
          'Red vs White wine characteristics': {
            topicName: 'Red vs White wine characteristics',
            currentComprehension: 1.0,
            attempts: [],
          },
          'Common grape varieties': {
            topicName: 'Common grape varieties',
            currentComprehension: 0.99,
            attempts: [],
          },
          'Regional classifications': {
            topicName: 'Regional classifications',
            currentComprehension: 1.0,
            attempts: [],
          },
        },
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 0,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: NO transition (one topic at 0.99, need all at 1.0)');

  return result;
}

async function testMemorizationGlobalPositionZero() {
  console.log('\n=== TEST: Memorization - Global Position Counter at 0 (No Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'memorization',
    current_concept: 'Wine Varieties',
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {},
        itemsProgress: {
          'Cabernet Sauvignon': {
            itemName: 'Cabernet Sauvignon',
            attempts: [],
            successCount: 2,
            easeFactor: 2.8,
            interval: 10,
            lastReviewPosition: 0,
            nextDuePosition: 10,
          },
          'Chardonnay': {
            itemName: 'Chardonnay',
            attempts: [],
            successCount: 2,
            easeFactor: 2.6,
            interval: 8,
            lastReviewPosition: 0,
            nextDuePosition: 8,
          },
          'Pinot Noir': {
            itemName: 'Pinot Noir',
            attempts: [],
            successCount: 2,
            easeFactor: 2.5,
            interval: 7,
            lastReviewPosition: 0,
            nextDuePosition: 7,
          },
        },
        specialQuestionsAsked: [],
        globalPositionCounter: 0,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: TRANSITION (all items have 2+ successes, globalPositionCounter = 0 is valid)');

  return result;
}

async function testMemorizationTransitionToSecondConcept() {
  console.log('\n=== TEST: Memorization - Transition to Second Concept (Not First) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'memorization',
    current_concept: 'Wine Varieties',
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {},
        itemsProgress: {
          'Cabernet Sauvignon': {
            itemName: 'Cabernet Sauvignon',
            attempts: [],
            successCount: 2,
            easeFactor: 2.8,
            interval: 10,
            lastReviewPosition: 20,
            nextDuePosition: 30,
          },
          'Chardonnay': {
            itemName: 'Chardonnay',
            attempts: [],
            successCount: 2,
            easeFactor: 2.6,
            interval: 8,
            lastReviewPosition: 18,
            nextDuePosition: 26,
          },
          'Pinot Noir': {
            itemName: 'Pinot Noir',
            attempts: [],
            successCount: 2,
            easeFactor: 2.5,
            interval: 7,
            lastReviewPosition: 15,
            nextDuePosition: 22,
          },
        },
        specialQuestionsAsked: [],
        globalPositionCounter: 25,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: TRANSITION to concept-learning for second concept "Tasting Techniques"');

  return result;
}

async function testDrawingConnectionsNotComplete() {
  console.log('\n=== TEST: Drawing-Connections - Not Complete (No Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'drawing-connections',
    current_concept: null,
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {},
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 100,
      },
      'Tasting Techniques': {
        conceptName: 'Tasting Techniques',
        topicProgress: {},
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 100,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: NO transition (drawing-connections not complete - TODO in implementation)');

  return result;
}

async function testDrawingConnectionsNoScenarios() {
  console.log('\n=== TEST: Drawing-Connections - No Scenarios (Should Transition) ===\n');

  const courseWithoutConnections: CourseJSON = {
    ...sampleCourse,
    'drawing-connections': [],
  };

  const progress = createMockCourseProgress({
    current_phase: 'drawing-connections',
    current_concept: null,
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {},
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 100,
      },
    },
  });

  const result = await checkPhaseTransition(progress, courseWithoutConnections);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: TRANSITION to complete (no connection scenarios)');

  return result;
}

async function testInitializationPhase() {
  console.log('\n=== TEST: Initialization Phase (No Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'initialization',
    current_concept: null,
    concepts_progress: null,
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: NO transition (initialization phase not handled in switch)');

  return result;
}

async function testCompletePhase() {
  console.log('\n=== TEST: Complete Phase (No Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'complete',
    current_concept: null,
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {},
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 200,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: NO transition (course already complete)');

  return result;
}

async function testCourseWithNoConcepts() {
  console.log('\n=== TEST: Course with No Concepts (No Transition) ===\n');

  const emptyCourse: CourseJSON = {
    name: 'Empty Course',
    concepts: [],
    'drawing-connections': [],
    metadata: {
      version: '1.0',
      generatedBy: 'test',
      totalEstimatedHours: 0,
    },
  };

  const progress = createMockCourseProgress({
    current_phase: 'high-level',
    current_concept: null,
    concepts_progress: null,
  });

  const result = await checkPhaseTransition(progress, emptyCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: NO transition (no concepts, avg comprehension = 0)');

  return result;
}

async function testCourseWithSingleConcept() {
  console.log('\n=== TEST: Course with Single Concept - Transition to Connections ===\n');

  const singleConceptCourse: CourseJSON = {
    name: 'Single Concept Course',
    concepts: [
      {
        name: 'Only Concept',
        'high-level': ['Topic 1', 'Topic 2'],
        memorize: {
          fields: ['Field 1'],
          items: ['Item 1', 'Item 2'],
        },
      },
    ],
    'drawing-connections': ['Connection question 1'],
    metadata: {
      version: '1.0',
      generatedBy: 'test',
      totalEstimatedHours: 1,
    },
  };

  const progress = createMockCourseProgress({
    current_phase: 'memorization',
    current_concept: 'Only Concept',
    concepts_progress: {
      'Only Concept': {
        conceptName: 'Only Concept',
        topicProgress: {},
        itemsProgress: {
          'Item 1': {
            itemName: 'Item 1',
            attempts: [],
            successCount: 2,
            easeFactor: 2.5,
            interval: 10,
            lastReviewPosition: 10,
            nextDuePosition: 20,
          },
          'Item 2': {
            itemName: 'Item 2',
            attempts: [],
            successCount: 2,
            easeFactor: 2.5,
            interval: 10,
            lastReviewPosition: 10,
            nextDuePosition: 20,
          },
        },
        specialQuestionsAsked: [],
        globalPositionCounter: 15,
      },
    },
  });

  const result = await checkPhaseTransition(progress, singleConceptCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: TRANSITION to drawing-connections (single concept complete)');

  return result;
}

async function testMemorizationNullConceptsProgress() {
  console.log('\n=== TEST: Memorization - Null Concepts Progress (No Transition) ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'memorization',
    current_concept: 'Wine Varieties',
    concepts_progress: null,
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: NO transition (concepts_progress is null, no items to check)');

  return result;
}

async function testConceptLearningMultipleConcepts() {
  console.log('\n=== TEST: Concept-Learning - Multiple Concepts Different Progress ===\n');

  const progress = createMockCourseProgress({
    current_phase: 'concept-learning',
    current_concept: 'Tasting Techniques',
    concepts_progress: {
      'Wine Varieties': {
        conceptName: 'Wine Varieties',
        topicProgress: {
          'Red vs White wine characteristics': {
            topicName: 'Red vs White wine characteristics',
            currentComprehension: 1.0,
            attempts: [],
          },
          'Common grape varieties': {
            topicName: 'Common grape varieties',
            currentComprehension: 1.0,
            attempts: [],
          },
        },
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 50,
      },
      'Tasting Techniques': {
        conceptName: 'Tasting Techniques',
        topicProgress: {
          'Visual inspection': {
            topicName: 'Visual inspection',
            currentComprehension: 0.8,
            attempts: [],
          },
          'Aroma identification': {
            topicName: 'Aroma identification',
            currentComprehension: 0.9,
            attempts: [],
          },
        },
        itemsProgress: {},
        specialQuestionsAsked: [],
        globalPositionCounter: 10,
      },
    },
  });

  const result = await checkPhaseTransition(progress, sampleCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: NO transition (current concept topics not all at 1.0)');

  return result;
}

async function testMemorizationTransitionToLastConcept() {
  console.log('\n=== TEST: Memorization - Transition from First to Last Concept ===\n');

  const twoConceptCourse: CourseJSON = {
    name: 'Two Concept Course',
    concepts: [
      {
        name: 'First Concept',
        'high-level': ['Topic 1'],
        memorize: {
          fields: ['Field 1'],
          items: ['Item 1'],
        },
      },
      {
        name: 'Last Concept',
        'high-level': ['Topic 2'],
        memorize: {
          fields: ['Field 2'],
          items: ['Item 2'],
        },
      },
    ],
    'drawing-connections': ['Connection 1'],
    metadata: {
      version: '1.0',
      generatedBy: 'test',
      totalEstimatedHours: 1,
    },
  };

  const progress = createMockCourseProgress({
    current_phase: 'memorization',
    current_concept: 'First Concept',
    concepts_progress: {
      'First Concept': {
        conceptName: 'First Concept',
        topicProgress: {},
        itemsProgress: {
          'Item 1': {
            itemName: 'Item 1',
            attempts: [],
            successCount: 2,
            easeFactor: 2.5,
            interval: 10,
            lastReviewPosition: 10,
            nextDuePosition: 20,
          },
        },
        specialQuestionsAsked: [],
        globalPositionCounter: 15,
      },
    },
  });

  const result = await checkPhaseTransition(progress, twoConceptCourse);

  console.log('Result:');
  console.log('  Should Transition:', result.shouldTransition);
  console.log('  Next Phase:', result.nextPhase || 'N/A');
  console.log('  Reason:', result.reason || 'N/A');
  console.log('\nExpected: TRANSITION to concept-learning for "Last Concept" (not last index yet)');

  return result;
}

async function runAllTests() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║  Phase Manager Test Suite                                ║');
  console.log('║  Testing phase transition logic across all scenarios     ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  try {
    // High-level phase tests
    await testHighLevelNoTransition();
    await testHighLevelTransition();
    await testHighLevelExactThreshold();
    await testHighLevelJustBelowThreshold();
    await testHighLevelEmptyTopicProgress();
    await testHighLevelNullConceptsProgress();
    console.log('\n✓ High-level phase tests completed\n');

    // Concept-learning phase tests
    await testConceptLearningNoTransition();
    await testConceptLearningTransition();
    await testConceptLearningMissingCurrentConcept();
    await testConceptLearningConceptNotFound();
    await testConceptLearningOneTopicJustBelow();
    await testConceptLearningMultipleConcepts();
    console.log('\n✓ Concept-learning phase tests completed\n');

    // Memorization phase tests
    await testMemorizationNoTransition();
    await testMemorizationTransitionToNextConcept();
    await testMemorizationTransitionToConnections();
    await testMemorizationGlobalPositionZero();
    await testMemorizationTransitionToSecondConcept();
    await testMemorizationNullConceptsProgress();
    await testMemorizationTransitionToLastConcept();
    console.log('\n✓ Memorization phase tests completed\n');

    // Drawing-connections phase tests
    await testDrawingConnectionsNotComplete();
    await testDrawingConnectionsNoScenarios();
    console.log('\n✓ Drawing-connections phase tests completed\n');

    // Edge case tests
    await testInitializationPhase();
    await testCompletePhase();
    await testCourseWithNoConcepts();
    await testCourseWithSingleConcept();
    console.log('\n✓ Edge case tests completed\n');

    console.log('═══════════════════════════════════════════════════════════');
    console.log('All phase transition tests completed!');
    console.log('═══════════════════════════════════════════════════════════\n');
  } catch (error) {
    console.error('\n✗ Tests failed:', error);
    process.exit(1);
  }
}

// Run tests if executed directly
if (require.main === module) {
  runAllTests().catch(console.error);
}

export {
  // Original tests
  testHighLevelNoTransition,
  testHighLevelTransition,
  testConceptLearningNoTransition,
  testConceptLearningTransition,
  testMemorizationNoTransition,
  testMemorizationTransitionToNextConcept,
  testMemorizationTransitionToConnections,
  // High-level phase tests
  testHighLevelExactThreshold,
  testHighLevelJustBelowThreshold,
  testHighLevelEmptyTopicProgress,
  testHighLevelNullConceptsProgress,
  // Concept-learning phase tests
  testConceptLearningMissingCurrentConcept,
  testConceptLearningConceptNotFound,
  testConceptLearningOneTopicJustBelow,
  testConceptLearningMultipleConcepts,
  // Memorization phase tests
  testMemorizationGlobalPositionZero,
  testMemorizationTransitionToSecondConcept,
  testMemorizationNullConceptsProgress,
  testMemorizationTransitionToLastConcept,
  // Drawing-connections phase tests
  testDrawingConnectionsNotComplete,
  testDrawingConnectionsNoScenarios,
  // Edge case tests
  testInitializationPhase,
  testCompletePhase,
  testCourseWithNoConcepts,
  testCourseWithSingleConcept,
};
