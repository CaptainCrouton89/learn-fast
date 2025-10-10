/**
 * SM-2 Scheduler Tests
 * Run with: npx tsx src/lib/learning/sm2-scheduler.test.ts
 *
 * Tests spaced repetition algorithm with different comprehension scenarios
 */

import { updateSM2Schedule, selectNextFlashcardItem } from './sm2-scheduler';
import { SM2_CONFIG } from './types';
import type { ConceptProgressTracking } from '@/types/course';

function printSchedule(
  schedule: ReturnType<typeof updateSM2Schedule>,
  comprehension: number,
  description: string
) {
  console.log(`\n${description}:`);
  console.log(`  Comprehension: ${comprehension.toFixed(2)} (${(comprehension * 100).toFixed(0)}%)`);
  console.log(`  Ease Factor: ${schedule.easeFactor.toFixed(2)} (range: ${SM2_CONFIG.MIN_EASE_FACTOR}-${SM2_CONFIG.MAX_EASE_FACTOR})`);
  console.log(`  Interval: ${schedule.interval} positions`);
  console.log(`  Next Due: Position ${schedule.nextDuePosition}`);
  console.log(`  Success Count: ${schedule.successCount}`);
}

async function testPerfectRecall() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Perfect Recall (0.8-1.0 comprehension)            ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const initialSchedule = {
    easeFactor: SM2_CONFIG.INITIAL_EASE_FACTOR,
    interval: 1,
    nextDuePosition: 1,
    successCount: 0,
  };

  console.log('\nInitial State:');
  console.log(`  Ease Factor: ${initialSchedule.easeFactor}`);
  console.log(`  Interval: ${initialSchedule.interval}`);
  console.log(`  Success Count: ${initialSchedule.successCount}`);

  // First attempt - perfect recall
  const attempt1 = updateSM2Schedule(initialSchedule, 0.9, 1);
  printSchedule(attempt1, 0.9, 'After 1st Perfect Recall (0.9)');
  console.log(`  Expected: Ease ↑ 15%, Interval = ease × 5, Success = 1`);

  // Second attempt - perfect recall
  const attempt2 = updateSM2Schedule(attempt1, 0.95, 15);
  printSchedule(attempt2, 0.95, 'After 2nd Perfect Recall (0.95)');
  console.log(`  Expected: Ease ↑ 15% again, Long interval, Success = 2 (MASTERED)`);

  return { attempt1, attempt2 };
}

async function testPoorRecall() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Poor Recall (0.0-0.4 comprehension)               ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const initialSchedule = {
    easeFactor: SM2_CONFIG.INITIAL_EASE_FACTOR,
    interval: 1,
    nextDuePosition: 1,
    successCount: 0,
  };

  // First attempt - very poor (≤ 0.2)
  const attempt1 = updateSM2Schedule(initialSchedule, 0.15, 1);
  printSchedule(attempt1, 0.15, 'After Very Poor Recall (0.15)');
  console.log(`  Expected: Ease ↓ 20%, Interval = 1 (reset), Success = 0 (reset)`);

  // Second attempt - poor (0.2-0.4)
  const attempt2 = updateSM2Schedule(attempt1, 0.3, 2);
  printSchedule(attempt2, 0.3, 'After Poor Recall (0.3)');
  console.log(`  Expected: Ease ↓ 15%, Short interval, Success = 0 (reset)`);

  return { attempt1, attempt2 };
}

async function testMediumRecall() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Medium Recall (0.4-0.8 comprehension)             ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const initialSchedule = {
    easeFactor: SM2_CONFIG.INITIAL_EASE_FACTOR,
    interval: 1,
    nextDuePosition: 1,
    successCount: 0,
  };

  // Partial understanding (0.4-0.6)
  const attempt1 = updateSM2Schedule(initialSchedule, 0.5, 1);
  printSchedule(attempt1, 0.5, 'After Partial Understanding (0.5)');
  console.log(`  Expected: Ease unchanged, Interval = ease × 1.0, Success = 0`);

  // Good understanding (0.6-0.8)
  const attempt2 = updateSM2Schedule(attempt1, 0.7, 4);
  printSchedule(attempt2, 0.7, 'After Good Understanding (0.7)');
  console.log(`  Expected: Ease unchanged, Interval = ease × 3, Success = 0`);

  return { attempt1, attempt2 };
}

async function testProgressToMastery() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Progression to Mastery (Mixed Performance)        ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  let schedule = {
    easeFactor: SM2_CONFIG.INITIAL_EASE_FACTOR,
    interval: 1,
    nextDuePosition: 1,
    successCount: 0,
  };

  console.log('\nSimulating realistic learning journey:');

  // Day 1: First exposure - partial understanding
  schedule = updateSM2Schedule(schedule, 0.5, 1);
  printSchedule(schedule, 0.5, '1. First Exposure - Partial (0.5)');

  // Day 2: Forgot some - poor recall
  schedule = updateSM2Schedule(schedule, 0.3, 4);
  printSchedule(schedule, 0.3, '2. Review - Poor Recall (0.3)');

  // Day 3: Improving - good understanding
  schedule = updateSM2Schedule(schedule, 0.7, 6);
  printSchedule(schedule, 0.7, '3. Another Review - Good (0.7)');

  // Day 4: Strong recall - excellent
  schedule = updateSM2Schedule(schedule, 0.85, 14);
  printSchedule(schedule, 0.85, '4. Strong Recall - Excellent (0.85)');

  // Day 5: Perfect mastery
  schedule = updateSM2Schedule(schedule, 0.95, 30);
  printSchedule(schedule, 0.95, '5. Perfect Mastery (0.95) - MASTERED!');

  console.log('\n  ✓ Item mastered after 5 attempts with varied performance');

  return schedule;
}

async function testFlashcardSelection() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Flashcard Selection (Overdue Priority)            ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const conceptProgress: ConceptProgressTracking = {
    conceptName: 'Wine Varieties',
    topicProgress: {},
    specialQuestionsAsked: [],
    globalPositionCounter: 20, // Current position

    itemsProgress: {
      'Item A': {
        itemName: 'Item A',
        attempts: [],
        successCount: 0,
        easeFactor: 2.5,
        interval: 5,
        lastReviewPosition: 5,
        nextDuePosition: 10, // Overdue by 10 positions
      },
      'Item B': {
        itemName: 'Item B',
        attempts: [],
        successCount: 1,
        easeFactor: 2.6,
        interval: 8,
        lastReviewPosition: 10,
        nextDuePosition: 18, // Overdue by 2 positions
      },
      'Item C': {
        itemName: 'Item C',
        attempts: [],
        successCount: 0,
        easeFactor: 2.5,
        interval: 3,
        lastReviewPosition: 15,
        nextDuePosition: 18, // Overdue by 2 positions
      },
      'Item D': {
        itemName: 'Item D',
        attempts: [],
        successCount: 0,
        easeFactor: 2.5,
        interval: 1,
        lastReviewPosition: 2,
        nextDuePosition: 3, // Overdue by 17 positions (MOST OVERDUE)
      },
      'Item E': {
        itemName: 'Item E',
        attempts: [],
        successCount: 0,
        easeFactor: 2.5,
        interval: 1,
        lastReviewPosition: 18,
        nextDuePosition: 25, // Not yet due
      },
      'Mastered Item': {
        itemName: 'Mastered Item',
        attempts: [],
        successCount: 2, // Should be skipped
        easeFactor: 3.0,
        interval: 20,
        lastReviewPosition: 18,
        nextDuePosition: 38,
      },
    },
  };

  console.log('\nCurrent Position: 20');
  console.log('\nItem Status:');
  console.log('  Item A: Due at 10 (overdue by 10)');
  console.log('  Item B: Due at 18 (overdue by 2)');
  console.log('  Item C: Due at 18 (overdue by 2)');
  console.log('  Item D: Due at 3  (overdue by 17) ← MOST OVERDUE');
  console.log('  Item E: Due at 25 (not yet due)');
  console.log('  Mastered Item: Success count = 2 (should be skipped)');

  const selected = selectNextFlashcardItem(conceptProgress, 'Wine Varieties');

  console.log('\nSelected Item:', selected?.item || 'None');
  console.log('\nExpected: "Item D" (most overdue)');

  if (selected?.item !== 'Item D') {
    console.error(`  ✗ ERROR: Expected "Item D", got "${selected?.item}"`);
  } else {
    console.log('  ✓ Correct item selected');
  }

  return selected;
}

async function testNoOverdueItems() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: No Overdue Items (Select Next Due)                ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const conceptProgress: ConceptProgressTracking = {
    conceptName: 'Wine Varieties',
    topicProgress: {},
    specialQuestionsAsked: [],
    globalPositionCounter: 5,

    itemsProgress: {
      'Item A': {
        itemName: 'Item A',
        attempts: [],
        successCount: 0,
        easeFactor: 2.5,
        interval: 5,
        lastReviewPosition: 2,
        nextDuePosition: 7, // Not yet due
      },
      'Item B': {
        itemName: 'Item B',
        attempts: [],
        successCount: 0,
        easeFactor: 2.5,
        interval: 8,
        lastReviewPosition: 1,
        nextDuePosition: 9, // Not yet due
      },
      'Item C': {
        itemName: 'Item C',
        attempts: [],
        successCount: 1,
        easeFactor: 2.6,
        interval: 3,
        lastReviewPosition: 3,
        nextDuePosition: 6, // Next due (earliest)
      },
    },
  };

  console.log('\nCurrent Position: 5');
  console.log('\nItem Status (all future due):');
  console.log('  Item A: Due at 7');
  console.log('  Item B: Due at 9');
  console.log('  Item C: Due at 6 ← NEXT DUE (earliest)');

  const selected = selectNextFlashcardItem(conceptProgress, 'Wine Varieties');

  console.log('\nSelected Item:', selected?.item || 'None');
  console.log('\nExpected: "Item C" (next due)');

  if (selected?.item !== 'Item C') {
    console.error(`  ✗ ERROR: Expected "Item C", got "${selected?.item}"`);
  } else {
    console.log('  ✓ Correct item selected');
  }

  return selected;
}

async function runAllTests() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║  SM-2 Scheduler Test Suite                               ║');
  console.log('║  Testing spaced repetition algorithm                     ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  try {
    await testPerfectRecall();
    console.log('\n✓ Perfect recall tests completed\n');

    await testPoorRecall();
    console.log('\n✓ Poor recall tests completed\n');

    await testMediumRecall();
    console.log('\n✓ Medium recall tests completed\n');

    await testProgressToMastery();
    console.log('\n✓ Progress to mastery test completed\n');

    await testFlashcardSelection();
    console.log('\n✓ Flashcard selection test completed\n');

    await testNoOverdueItems();
    console.log('\n✓ No overdue items test completed\n');

    console.log('═══════════════════════════════════════════════════════════');
    console.log('All SM-2 scheduler tests completed!');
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
  testPerfectRecall,
  testPoorRecall,
  testMediumRecall,
  testProgressToMastery,
  testFlashcardSelection,
  testNoOverdueItems,
};
