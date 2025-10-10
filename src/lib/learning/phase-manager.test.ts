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

async function runAllTests() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║  Phase Manager Test Suite                                ║');
  console.log('║  Testing phase transition logic across all scenarios     ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  try {
    await testHighLevelNoTransition();
    await testHighLevelTransition();
    console.log('\n✓ High-level phase tests completed\n');

    await testConceptLearningNoTransition();
    await testConceptLearningTransition();
    console.log('\n✓ Concept-learning phase tests completed\n');

    await testMemorizationNoTransition();
    await testMemorizationTransitionToNextConcept();
    await testMemorizationTransitionToConnections();
    console.log('\n✓ Memorization phase tests completed\n');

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
  testHighLevelNoTransition,
  testHighLevelTransition,
  testConceptLearningNoTransition,
  testConceptLearningTransition,
  testMemorizationNoTransition,
  testMemorizationTransitionToNextConcept,
  testMemorizationTransitionToConnections,
};
