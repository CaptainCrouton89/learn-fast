/**
 * Progress Tracker Tests
 * Run with: npx tsx src/lib/learning/progress-tracker.test.ts
 *
 * Tests progress calculation functions (no database calls)
 */

import {
  calculateConceptMastery,
  countDueFlashcards,
  calculateOverallProgress,
} from './progress-tracker';
import type { ConceptProgressTracking } from '@/types/course';

function testConceptMastery() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Concept Mastery Calculation                       ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  // Scenario 1: Mixed progress
  const concept1: ConceptProgressTracking = {
    conceptName: 'Wine Varieties',
    topicProgress: {
      'Topic A': {
        topicName: 'Topic A',
        currentComprehension: 0.8,
        attempts: [],
      },
      'Topic B': {
        topicName: 'Topic B',
        currentComprehension: 1.0,
        attempts: [],
      },
      'Topic C': {
        topicName: 'Topic C',
        currentComprehension: 0.6,
        attempts: [],
      },
    },
    itemsProgress: {
      'Item 1': {
        itemName: 'Item 1',
        attempts: [],
        successCount: 2, // Mastered = 1.0
        easeFactor: 2.8,
        interval: 10,
        lastReviewPosition: 20,
        nextDuePosition: 30,
      },
      'Item 2': {
        itemName: 'Item 2',
        attempts: [],
        successCount: 1, // 1/2 = 0.5
        easeFactor: 2.5,
        interval: 5,
        lastReviewPosition: 10,
        nextDuePosition: 15,
      },
      'Item 3': {
        itemName: 'Item 3',
        attempts: [],
        successCount: 0, // 0/2 = 0.0
        easeFactor: 2.5,
        interval: 1,
        lastReviewPosition: 5,
        nextDuePosition: 6,
      },
    },
    specialQuestionsAsked: [],
    globalPositionCounter: 25,
  };

  const mastery1 = calculateConceptMastery(concept1);

  console.log('\nScenario 1: Mixed Progress');
  console.log('Topics:');
  console.log('  Topic A: 0.8');
  console.log('  Topic B: 1.0');
  console.log('  Topic C: 0.6');
  console.log('  Average: 0.8');
  console.log('Items:');
  console.log('  Item 1: 2 successes = 1.0');
  console.log('  Item 2: 1 success = 0.5');
  console.log('  Item 3: 0 successes = 0.0');
  console.log('  Average: 0.5');
  console.log('Overall Average: (0.8 + 1.0 + 0.6 + 1.0 + 0.5 + 0.0) / 6 = 0.65');
  console.log(`\nCalculated Mastery: ${mastery1}%`);
  console.log(`Expected: ~65%`);

  // Scenario 2: All mastered
  const concept2: ConceptProgressTracking = {
    conceptName: 'Tasting Techniques',
    topicProgress: {
      'Topic A': {
        topicName: 'Topic A',
        currentComprehension: 1.0,
        attempts: [],
      },
      'Topic B': {
        topicName: 'Topic B',
        currentComprehension: 1.0,
        attempts: [],
      },
    },
    itemsProgress: {
      'Item 1': {
        itemName: 'Item 1',
        attempts: [],
        successCount: 2,
        easeFactor: 2.8,
        interval: 10,
        lastReviewPosition: 20,
        nextDuePosition: 30,
      },
      'Item 2': {
        itemName: 'Item 2',
        attempts: [],
        successCount: 3,
        easeFactor: 3.0,
        interval: 15,
        lastReviewPosition: 25,
        nextDuePosition: 40,
      },
    },
    specialQuestionsAsked: [],
    globalPositionCounter: 30,
  };

  const mastery2 = calculateConceptMastery(concept2);

  console.log('\n\nScenario 2: All Mastered');
  console.log('Topics: All 1.0');
  console.log('Items: All 2+ successes = 1.0');
  console.log(`\nCalculated Mastery: ${mastery2}%`);
  console.log(`Expected: 100%`);

  // Scenario 3: Just started
  const concept3: ConceptProgressTracking = {
    conceptName: 'Just Started',
    topicProgress: {
      'Topic A': {
        topicName: 'Topic A',
        currentComprehension: 0.3,
        attempts: [],
      },
    },
    itemsProgress: {
      'Item 1': {
        itemName: 'Item 1',
        attempts: [],
        successCount: 0,
        easeFactor: 2.5,
        interval: 1,
        lastReviewPosition: 0,
        nextDuePosition: 1,
      },
    },
    specialQuestionsAsked: [],
    globalPositionCounter: 2,
  };

  const mastery3 = calculateConceptMastery(concept3);

  console.log('\n\nScenario 3: Just Started');
  console.log('Topics: 0.3');
  console.log('Items: 0 successes = 0.0');
  console.log('Average: (0.3 + 0.0) / 2 = 0.15');
  console.log(`\nCalculated Mastery: ${mastery3}%`);
  console.log(`Expected: ~15%`);

  return { mastery1, mastery2, mastery3 };
}

function testDueFlashcards() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Due Flashcards Count                              ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const concept: ConceptProgressTracking = {
    conceptName: 'Wine Varieties',
    topicProgress: {},
    specialQuestionsAsked: [],
    globalPositionCounter: 20,

    itemsProgress: {
      'Item A': {
        itemName: 'Item A',
        attempts: [],
        successCount: 0,
        easeFactor: 2.5,
        interval: 5,
        lastReviewPosition: 5,
        nextDuePosition: 10, // DUE (10 ≤ 20)
      },
      'Item B': {
        itemName: 'Item B',
        attempts: [],
        successCount: 1,
        easeFactor: 2.6,
        interval: 8,
        lastReviewPosition: 10,
        nextDuePosition: 18, // DUE (18 ≤ 20)
      },
      'Item C': {
        itemName: 'Item C',
        attempts: [],
        successCount: 0,
        easeFactor: 2.5,
        interval: 1,
        lastReviewPosition: 18,
        nextDuePosition: 25, // NOT DUE (25 > 20)
      },
      'Item D (Mastered)': {
        itemName: 'Item D (Mastered)',
        attempts: [],
        successCount: 2, // MASTERED - should not count
        easeFactor: 2.8,
        interval: 10,
        lastReviewPosition: 15,
        nextDuePosition: 25,
      },
      'Item E': {
        itemName: 'Item E',
        attempts: [],
        successCount: 0,
        easeFactor: 2.5,
        interval: 3,
        lastReviewPosition: 15,
        nextDuePosition: 19, // DUE (19 ≤ 20)
      },
    },
  };

  const dueCount = countDueFlashcards(concept);

  console.log('\nCurrent Position: 20');
  console.log('\nItem Status:');
  console.log('  Item A: Due at 10, Success 0 → DUE ✓');
  console.log('  Item B: Due at 18, Success 1 → DUE ✓');
  console.log('  Item C: Due at 25, Success 0 → NOT DUE');
  console.log('  Item D: Due at 25, Success 2 → MASTERED (skip)');
  console.log('  Item E: Due at 19, Success 0 → DUE ✓');
  console.log(`\nDue Flashcards Count: ${dueCount}`);
  console.log(`Expected: 3 (Items A, B, E)`);

  if (dueCount !== 3) {
    console.error(`  ✗ ERROR: Expected 3, got ${dueCount}`);
  } else {
    console.log('  ✓ Correct count');
  }

  return dueCount;
}

function testOverallProgress() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Overall Course Progress                           ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const conceptsProgress: Record<string, ConceptProgressTracking> = {
    'Concept 1': {
      conceptName: 'Concept 1',
      topicProgress: {
        'Topic A': { topicName: 'Topic A', currentComprehension: 1.0, attempts: [] },
        'Topic B': { topicName: 'Topic B', currentComprehension: 1.0, attempts: [] },
      },
      itemsProgress: {
        'Item 1': {
          itemName: 'Item 1',
          attempts: [],
          successCount: 2,
          easeFactor: 2.8,
          interval: 10,
          lastReviewPosition: 20,
          nextDuePosition: 30,
        },
        'Item 2': {
          itemName: 'Item 2',
          attempts: [],
          successCount: 2,
          easeFactor: 2.8,
          interval: 10,
          lastReviewPosition: 20,
          nextDuePosition: 30,
        },
      },
      specialQuestionsAsked: [],
      globalPositionCounter: 25,
    },

    'Concept 2': {
      conceptName: 'Concept 2',
      topicProgress: {
        'Topic A': { topicName: 'Topic A', currentComprehension: 0.9, attempts: [] },
        'Topic B': { topicName: 'Topic B', currentComprehension: 0.8, attempts: [] },
      },
      itemsProgress: {
        'Item 1': {
          itemName: 'Item 1',
          attempts: [],
          successCount: 2,
          easeFactor: 2.8,
          interval: 10,
          lastReviewPosition: 20,
          nextDuePosition: 30,
        },
      },
      specialQuestionsAsked: [],
      globalPositionCounter: 20,
    },

    'Concept 3': {
      conceptName: 'Concept 3',
      topicProgress: {
        'Topic A': { topicName: 'Topic A', currentComprehension: 0.5, attempts: [] },
      },
      itemsProgress: {
        'Item 1': {
          itemName: 'Item 1',
          attempts: [],
          successCount: 0,
          easeFactor: 2.5,
          interval: 1,
          lastReviewPosition: 5,
          nextDuePosition: 6,
        },
      },
      specialQuestionsAsked: [],
      globalPositionCounter: 10,
    },

    'Concept 4': {
      conceptName: 'Concept 4',
      topicProgress: {
        'Topic A': { topicName: 'Topic A', currentComprehension: 0.3, attempts: [] },
      },
      itemsProgress: {},
      specialQuestionsAsked: [],
      globalPositionCounter: 5,
    },
  };

  const totalConcepts = 4;
  const overallProgress = calculateOverallProgress(conceptsProgress, totalConcepts);

  console.log('\nConcept Mastery Levels:');
  console.log('  Concept 1: 100% (all topics + items at 1.0) → COMPLETE ✓');
  console.log('  Concept 2: ~90% (topics 0.9/0.8, items mastered) → COMPLETE ✓');
  console.log('  Concept 3: ~25% (topic 0.5, item 0.0) → IN PROGRESS');
  console.log('  Concept 4: ~15% (topic 0.3, no items) → IN PROGRESS');
  console.log('\nCompleted Concepts (≥80% mastery): 2 / 4');
  console.log(`\nOverall Progress: ${overallProgress}%`);
  console.log(`Expected: 50% (2/4 concepts complete)`);

  if (overallProgress !== 50) {
    console.error(`  ✗ ERROR: Expected 50%, got ${overallProgress}%`);
  } else {
    console.log('  ✓ Correct percentage');
  }

  return overallProgress;
}

function runAllTests() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║  Progress Tracker Test Suite                             ║');
  console.log('║  Testing progress calculation functions                  ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  try {
    testConceptMastery();
    console.log('\n✓ Concept mastery tests completed\n');

    testDueFlashcards();
    console.log('\n✓ Due flashcards tests completed\n');

    testOverallProgress();
    console.log('\n✓ Overall progress tests completed\n');

    console.log('═══════════════════════════════════════════════════════════');
    console.log('All progress tracker tests completed!');
    console.log('═══════════════════════════════════════════════════════════\n');
  } catch (error) {
    console.error('\n✗ Tests failed:', error);
    process.exit(1);
  }
}

// Run tests if executed directly
if (require.main === module) {
  runAllTests();
}

export { testConceptMastery, testDueFlashcards, testOverallProgress };
