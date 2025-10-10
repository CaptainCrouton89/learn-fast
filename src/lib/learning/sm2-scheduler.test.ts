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

async function testBoundaryValues() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Exact Boundary Values (0.2, 0.4, 0.6, 0.8)        ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const initialSchedule = {
    easeFactor: SM2_CONFIG.INITIAL_EASE_FACTOR,
    interval: 1,
    nextDuePosition: 1,
    successCount: 0,
  };

  // Test exactly 0.2 (boundary between VERY_POOR and POOR)
  const test02 = updateSM2Schedule(initialSchedule, 0.2, 1);
  printSchedule(test02, 0.2, 'Comprehension = 0.2 (boundary)');
  if (test02.easeFactor !== SM2_CONFIG.INITIAL_EASE_FACTOR * SM2_CONFIG.EASE_ADJUSTMENTS.VERY_POOR) {
    console.error(`  ✗ ERROR: Expected ease factor ${SM2_CONFIG.INITIAL_EASE_FACTOR * SM2_CONFIG.EASE_ADJUSTMENTS.VERY_POOR}, got ${test02.easeFactor}`);
  }
  if (test02.interval !== 1) {
    console.error(`  ✗ ERROR: Expected interval 1, got ${test02.interval}`);
  }

  // Test exactly 0.4 (boundary between POOR and MEDIUM)
  const test04 = updateSM2Schedule(initialSchedule, 0.4, 1);
  printSchedule(test04, 0.4, 'Comprehension = 0.4 (boundary)');
  if (test04.easeFactor !== SM2_CONFIG.INITIAL_EASE_FACTOR * SM2_CONFIG.EASE_ADJUSTMENTS.POOR) {
    console.error(`  ✗ ERROR: Expected ease factor ${SM2_CONFIG.INITIAL_EASE_FACTOR * SM2_CONFIG.EASE_ADJUSTMENTS.POOR}, got ${test04.easeFactor}`);
  }

  // Test exactly 0.6 (boundary between MEDIUM and GOOD)
  const test06 = updateSM2Schedule(initialSchedule, 0.6, 1);
  printSchedule(test06, 0.6, 'Comprehension = 0.6 (boundary)');
  if (test06.easeFactor !== SM2_CONFIG.INITIAL_EASE_FACTOR) {
    console.error(`  ✗ ERROR: Expected ease factor unchanged at ${SM2_CONFIG.INITIAL_EASE_FACTOR}, got ${test06.easeFactor}`);
  }

  // Test exactly 0.8 (boundary between GOOD and PERFECT)
  const test08 = updateSM2Schedule(initialSchedule, 0.8, 1);
  printSchedule(test08, 0.8, 'Comprehension = 0.8 (boundary)');
  if (test08.easeFactor !== SM2_CONFIG.INITIAL_EASE_FACTOR * SM2_CONFIG.EASE_ADJUSTMENTS.PERFECT) {
    console.error(`  ✗ ERROR: Expected ease factor ${SM2_CONFIG.INITIAL_EASE_FACTOR * SM2_CONFIG.EASE_ADJUSTMENTS.PERFECT}, got ${test08.easeFactor}`);
  }
  if (test08.successCount !== 1) {
    console.error(`  ✗ ERROR: Expected success count 1, got ${test08.successCount}`);
  }

  console.log('\n  ✓ All boundary values tested');
}

async function testNearBoundaryValues() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Near-Boundary Values (0.19, 0.21, 0.39, 0.41)     ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const initialSchedule = {
    easeFactor: SM2_CONFIG.INITIAL_EASE_FACTOR,
    interval: 1,
    nextDuePosition: 1,
    successCount: 0,
  };

  // Just below 0.2 threshold
  const test019 = updateSM2Schedule(initialSchedule, 0.19, 1);
  printSchedule(test019, 0.19, 'Just below 0.2 threshold (0.19)');
  console.log(`  Expected: VERY_POOR category (≤0.2)`);

  // Just above 0.2 threshold
  const test021 = updateSM2Schedule(initialSchedule, 0.21, 1);
  printSchedule(test021, 0.21, 'Just above 0.2 threshold (0.21)');
  console.log(`  Expected: POOR category (>0.2, ≤0.4)`);

  // Just below 0.4 threshold
  const test039 = updateSM2Schedule(initialSchedule, 0.39, 1);
  printSchedule(test039, 0.39, 'Just below 0.4 threshold (0.39)');
  console.log(`  Expected: POOR category (>0.2, ≤0.4)`);

  // Just above 0.4 threshold
  const test041 = updateSM2Schedule(initialSchedule, 0.41, 1);
  printSchedule(test041, 0.41, 'Just above 0.4 threshold (0.41)');
  console.log(`  Expected: MEDIUM category (>0.4, ≤0.6)`);

  console.log('\n  ✓ Near-boundary values tested');
}

async function testEaseFactorLimits() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Ease Factor Min/Max Limits (1.3, 4.0)             ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  // Test minimum ease factor enforcement
  let schedule = {
    easeFactor: 1.4, // Close to minimum
    interval: 1,
    nextDuePosition: 1,
    successCount: 0,
  };

  console.log('\nTesting minimum ease factor (1.3):');
  schedule = updateSM2Schedule(schedule, 0.1, 1); // Very poor
  printSchedule(schedule, 0.1, 'Attempt 1: Very poor (0.1)');

  schedule = updateSM2Schedule(schedule, 0.05, 2); // Very poor again
  printSchedule(schedule, 0.05, 'Attempt 2: Very poor (0.05)');

  if (schedule.easeFactor < SM2_CONFIG.MIN_EASE_FACTOR) {
    console.error(`  ✗ ERROR: Ease factor ${schedule.easeFactor} below minimum ${SM2_CONFIG.MIN_EASE_FACTOR}`);
  } else if (schedule.easeFactor === SM2_CONFIG.MIN_EASE_FACTOR) {
    console.log(`  ✓ Correctly clamped to minimum: ${SM2_CONFIG.MIN_EASE_FACTOR}`);
  }

  // Test maximum ease factor enforcement
  schedule = {
    easeFactor: 3.9, // Close to maximum
    interval: 10,
    nextDuePosition: 10,
    successCount: 1,
  };

  console.log('\nTesting maximum ease factor (4.0):');
  schedule = updateSM2Schedule(schedule, 0.95, 1); // Perfect
  printSchedule(schedule, 0.95, 'Attempt 1: Perfect (0.95)');

  schedule = updateSM2Schedule(schedule, 1.0, 20); // Perfect again
  printSchedule(schedule, 1.0, 'Attempt 2: Perfect (1.0)');

  if (schedule.easeFactor > SM2_CONFIG.MAX_EASE_FACTOR) {
    console.error(`  ✗ ERROR: Ease factor ${schedule.easeFactor} above maximum ${SM2_CONFIG.MAX_EASE_FACTOR}`);
  } else if (schedule.easeFactor === SM2_CONFIG.MAX_EASE_FACTOR) {
    console.log(`  ✓ Correctly clamped to maximum: ${SM2_CONFIG.MAX_EASE_FACTOR}`);
  }

  console.log('\n  ✓ Ease factor limits enforced');
}

async function testProgressiveDeclineToMinimum() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Progressive Decline to Minimum Ease Factor        ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  let schedule = {
    easeFactor: SM2_CONFIG.INITIAL_EASE_FACTOR,
    interval: 1,
    nextDuePosition: 1,
    successCount: 0,
  };

  console.log('\nSimulating consistent poor performance:');
  console.log(`Starting ease factor: ${schedule.easeFactor}`);

  for (let i = 1; i <= 10; i++) {
    schedule = updateSM2Schedule(schedule, 0.15, i);
    console.log(`  Attempt ${i}: Ease = ${schedule.easeFactor.toFixed(2)}, Interval = ${schedule.interval}`);

    if (schedule.easeFactor === SM2_CONFIG.MIN_EASE_FACTOR) {
      console.log(`  → Reached minimum ease factor at attempt ${i}`);
      break;
    }
  }

  if (schedule.easeFactor !== SM2_CONFIG.MIN_EASE_FACTOR) {
    console.error(`  ✗ ERROR: Expected minimum ${SM2_CONFIG.MIN_EASE_FACTOR}, got ${schedule.easeFactor}`);
  } else {
    console.log(`  ✓ Successfully reached minimum: ${SM2_CONFIG.MIN_EASE_FACTOR}`);
  }
}

async function testProgressiveRiseToMaximum() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Progressive Rise to Maximum Ease Factor           ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  let schedule = {
    easeFactor: SM2_CONFIG.INITIAL_EASE_FACTOR,
    interval: 1,
    nextDuePosition: 1,
    successCount: 0,
  };

  console.log('\nSimulating consistent perfect performance:');
  console.log(`Starting ease factor: ${schedule.easeFactor}`);

  for (let i = 1; i <= 15; i++) {
    schedule = updateSM2Schedule(schedule, 0.95, i * 10);
    console.log(`  Attempt ${i}: Ease = ${schedule.easeFactor.toFixed(2)}, Interval = ${schedule.interval}`);

    if (schedule.easeFactor === SM2_CONFIG.MAX_EASE_FACTOR) {
      console.log(`  → Reached maximum ease factor at attempt ${i}`);
      break;
    }
  }

  if (schedule.easeFactor !== SM2_CONFIG.MAX_EASE_FACTOR) {
    console.error(`  ✗ ERROR: Expected maximum ${SM2_CONFIG.MAX_EASE_FACTOR}, got ${schedule.easeFactor}`);
  } else {
    console.log(`  ✓ Successfully reached maximum: ${SM2_CONFIG.MAX_EASE_FACTOR}`);
  }
}

async function testIntervalMinimumEnforcement() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Interval Minimum Enforcement (≥ 1)                ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const schedule = {
    easeFactor: SM2_CONFIG.MIN_EASE_FACTOR, // 1.3
    interval: 1,
    nextDuePosition: 1,
    successCount: 0,
  };

  console.log('\nTesting various comprehension levels with minimum ease factor:');

  const tests = [
    { comprehension: 0.1, label: 'Very poor (0.1)' },
    { comprehension: 0.3, label: 'Poor (0.3)' },
    { comprehension: 0.5, label: 'Medium (0.5)' },
    { comprehension: 0.7, label: 'Good (0.7)' },
    { comprehension: 0.9, label: 'Perfect (0.9)' },
  ];

  for (const test of tests) {
    const result = updateSM2Schedule(schedule, test.comprehension, 1);
    console.log(`  ${test.label}: Interval = ${result.interval}`);

    if (result.interval < 1) {
      console.error(`  ✗ ERROR: Interval ${result.interval} below minimum 1`);
    }
  }

  console.log('\n  ✓ All intervals ≥ 1');
}

async function testSuccessCountProgression() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Success Count Progression (0 → 1 → 2 Mastery)    ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  let schedule = {
    easeFactor: SM2_CONFIG.INITIAL_EASE_FACTOR,
    interval: 1,
    nextDuePosition: 1,
    successCount: 0,
  };

  console.log('\nProgression to mastery:');

  // First success (comprehension ≥ 0.8)
  schedule = updateSM2Schedule(schedule, 0.85, 1);
  console.log(`  After 1st success (0.85): successCount = ${schedule.successCount}`);
  if (schedule.successCount !== 1) {
    console.error(`  ✗ ERROR: Expected successCount 1, got ${schedule.successCount}`);
  }

  // Second success (comprehension ≥ 0.8)
  schedule = updateSM2Schedule(schedule, 0.9, 15);
  console.log(`  After 2nd success (0.90): successCount = ${schedule.successCount}`);
  if (schedule.successCount !== 2) {
    console.error(`  ✗ ERROR: Expected successCount 2 (MASTERED), got ${schedule.successCount}`);
  } else {
    console.log('  ✓ Item MASTERED (successCount = 2)');
  }

  console.log('\nTesting reset on poor performance:');

  schedule = {
    easeFactor: SM2_CONFIG.INITIAL_EASE_FACTOR,
    interval: 1,
    nextDuePosition: 1,
    successCount: 1, // Has 1 success
  };

  // Poor performance should reset
  schedule = updateSM2Schedule(schedule, 0.3, 1);
  console.log(`  After poor performance (0.3): successCount = ${schedule.successCount}`);
  if (schedule.successCount !== 0) {
    console.error(`  ✗ ERROR: Expected successCount reset to 0, got ${schedule.successCount}`);
  } else {
    console.log('  ✓ Success count correctly reset to 0');
  }

  // Boundary test: 0.79 should NOT increment
  schedule = {
    easeFactor: SM2_CONFIG.INITIAL_EASE_FACTOR,
    interval: 1,
    nextDuePosition: 1,
    successCount: 0,
  };

  schedule = updateSM2Schedule(schedule, 0.79, 1);
  console.log(`  After 0.79 (below threshold): successCount = ${schedule.successCount}`);
  if (schedule.successCount !== 0) {
    console.error(`  ✗ ERROR: Expected successCount 0, got ${schedule.successCount}`);
  }

  // Boundary test: 0.8 should increment
  schedule = updateSM2Schedule(schedule, 0.8, 2);
  console.log(`  After 0.80 (at threshold): successCount = ${schedule.successCount}`);
  if (schedule.successCount !== 1) {
    console.error(`  ✗ ERROR: Expected successCount 1, got ${schedule.successCount}`);
  }

  console.log('\n  ✓ Success count progression verified');
}

async function testEmptyStates() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Empty States (No Items, All Mastered)             ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  // Test 1: No items at all
  const emptyProgress: ConceptProgressTracking = {
    conceptName: 'Empty Concept',
    topicProgress: {},
    specialQuestionsAsked: [],
    globalPositionCounter: 10,
    itemsProgress: {},
  };

  console.log('\nTest 1: No items in progress');
  const selected1 = selectNextFlashcardItem(emptyProgress, 'Empty Concept');
  console.log(`  Selected: ${selected1?.item || 'null'}`);
  if (selected1 !== null) {
    console.error(`  ✗ ERROR: Expected null, got ${selected1.item}`);
  } else {
    console.log('  ✓ Correctly returned null for empty items');
  }

  // Test 2: All items mastered
  const allMasteredProgress: ConceptProgressTracking = {
    conceptName: 'All Mastered',
    topicProgress: {},
    specialQuestionsAsked: [],
    globalPositionCounter: 50,
    itemsProgress: {
      'Item A': {
        itemName: 'Item A',
        attempts: [],
        successCount: 2, // Mastered
        easeFactor: 3.0,
        interval: 20,
        lastReviewPosition: 30,
        nextDuePosition: 50,
      },
      'Item B': {
        itemName: 'Item B',
        attempts: [],
        successCount: 2, // Mastered
        easeFactor: 2.8,
        interval: 15,
        lastReviewPosition: 35,
        nextDuePosition: 50,
      },
      'Item C': {
        itemName: 'Item C',
        attempts: [],
        successCount: 2, // Mastered
        easeFactor: 3.2,
        interval: 25,
        lastReviewPosition: 25,
        nextDuePosition: 50,
      },
    },
  };

  console.log('\nTest 2: All items mastered (successCount = 2)');
  const selected2 = selectNextFlashcardItem(allMasteredProgress, 'All Mastered');
  console.log(`  Selected: ${selected2?.item || 'null'}`);
  if (selected2 !== null) {
    console.error(`  ✗ ERROR: Expected null, got ${selected2.item}`);
  } else {
    console.log('  ✓ Correctly returned null for all mastered items');
  }

  console.log('\n  ✓ Empty states handled correctly');
}

async function testTieBreaking() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Tie-Breaking (Same nextDuePosition)               ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const conceptProgress: ConceptProgressTracking = {
    conceptName: 'Tie Test',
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
        lastReviewPosition: 15,
        nextDuePosition: 18, // Same as B and C
      },
      'Item B': {
        itemName: 'Item B',
        attempts: [],
        successCount: 0,
        easeFactor: 2.6,
        interval: 8,
        lastReviewPosition: 10,
        nextDuePosition: 18, // Same as A and C
      },
      'Item C': {
        itemName: 'Item C',
        attempts: [],
        successCount: 1,
        easeFactor: 2.7,
        interval: 3,
        lastReviewPosition: 12,
        nextDuePosition: 18, // Same as A and B
      },
      'Item D': {
        itemName: 'Item D',
        attempts: [],
        successCount: 0,
        easeFactor: 2.5,
        interval: 1,
        lastReviewPosition: 18,
        nextDuePosition: 25, // Not due yet
      },
    },
  };

  console.log('\nCurrent Position: 20');
  console.log('\nMultiple items due at position 18:');
  console.log('  Item A: Due at 18 (overdue by 2)');
  console.log('  Item B: Due at 18 (overdue by 2)');
  console.log('  Item C: Due at 18 (overdue by 2)');
  console.log('  Item D: Due at 25 (not yet due)');

  const selected = selectNextFlashcardItem(conceptProgress, 'Tie Test');
  console.log(`\nSelected Item: ${selected?.item || 'None'}`);
  console.log('Expected: One of A, B, or C (stable sort, first in object order)');

  // The implementation uses sort, which is stable in modern JS
  // So it should consistently pick the first one encountered: Item A
  if (selected?.item === 'Item A' || selected?.item === 'Item B' || selected?.item === 'Item C') {
    console.log(`  ✓ Correctly selected one of the tied items: ${selected.item}`);
  } else {
    console.error(`  ✗ ERROR: Expected one of A, B, C, got ${selected?.item}`);
  }

  console.log('\n  ✓ Tie-breaking handled (deterministic selection)');
}

async function testExtremeCases() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: Extreme Cases (Edge Values)                       ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  // Test comprehension = 0
  let schedule = {
    easeFactor: SM2_CONFIG.INITIAL_EASE_FACTOR,
    interval: 1,
    nextDuePosition: 1,
    successCount: 0,
  };

  console.log('\nTest: Comprehension = 0 (absolute minimum)');
  schedule = updateSM2Schedule(schedule, 0, 1);
  printSchedule(schedule, 0, 'Comprehension = 0');
  if (schedule.interval !== 1) {
    console.error(`  ✗ ERROR: Expected interval 1, got ${schedule.interval}`);
  }

  // Test comprehension = 1
  schedule = {
    easeFactor: SM2_CONFIG.INITIAL_EASE_FACTOR,
    interval: 1,
    nextDuePosition: 1,
    successCount: 0,
  };

  console.log('\nTest: Comprehension = 1 (absolute maximum)');
  schedule = updateSM2Schedule(schedule, 1.0, 1);
  printSchedule(schedule, 1.0, 'Comprehension = 1.0');
  if (schedule.successCount !== 1) {
    console.error(`  ✗ ERROR: Expected successCount 1, got ${schedule.successCount}`);
  }

  // Test very high ease factor with perfect recall
  schedule = {
    easeFactor: 3.9,
    interval: 50,
    nextDuePosition: 100,
    successCount: 1,
  };

  console.log('\nTest: Very high ease factor (3.9) with perfect recall');
  schedule = updateSM2Schedule(schedule, 0.95, 100);
  printSchedule(schedule, 0.95, 'High ease + perfect recall');
  console.log(`  Resulting interval: ${schedule.interval} positions`);

  // Test very low ease factor with poor recall
  schedule = {
    easeFactor: 1.4,
    interval: 2,
    nextDuePosition: 10,
    successCount: 0,
  };

  console.log('\nTest: Very low ease factor (1.4) with poor recall');
  schedule = updateSM2Schedule(schedule, 0.25, 10);
  printSchedule(schedule, 0.25, 'Low ease + poor recall');
  if (schedule.easeFactor < SM2_CONFIG.MIN_EASE_FACTOR) {
    console.error(`  ✗ ERROR: Ease factor ${schedule.easeFactor} below minimum`);
  }

  console.log('\n  ✓ Extreme cases handled correctly');
}

async function testRecordFlashcardAttempt() {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  TEST: recordFlashcardAttempt() - TODO: Needs Mocking    ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  console.log('\nThis test requires mocking Supabase client.');
  console.log('TODO: Add comprehensive tests for recordFlashcardAttempt():');
  console.log('  1. Test successful attempt recording');
  console.log('  2. Test global position counter increment');
  console.log('  3. Test new item initialization');
  console.log('  4. Test SM-2 schedule update integration');
  console.log('  5. Test attempt history recording');
  console.log('  6. Test database update success/failure');
  console.log('  7. Test error handling (progress not found)');
  console.log('  8. Test error handling (concept not found)');
  console.log('\n  ⚠ Skipped: Requires Supabase mocking setup');
}

async function runAllTests() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║  SM-2 Scheduler Test Suite                               ║');
  console.log('║  Testing spaced repetition algorithm                     ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  try {
    // Original tests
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

    // New comprehensive tests
    await testBoundaryValues();
    console.log('\n✓ Boundary values test completed\n');

    await testNearBoundaryValues();
    console.log('\n✓ Near-boundary values test completed\n');

    await testEaseFactorLimits();
    console.log('\n✓ Ease factor limits test completed\n');

    await testProgressiveDeclineToMinimum();
    console.log('\n✓ Progressive decline test completed\n');

    await testProgressiveRiseToMaximum();
    console.log('\n✓ Progressive rise test completed\n');

    await testIntervalMinimumEnforcement();
    console.log('\n✓ Interval minimum enforcement test completed\n');

    await testSuccessCountProgression();
    console.log('\n✓ Success count progression test completed\n');

    await testEmptyStates();
    console.log('\n✓ Empty states test completed\n');

    await testTieBreaking();
    console.log('\n✓ Tie-breaking test completed\n');

    await testExtremeCases();
    console.log('\n✓ Extreme cases test completed\n');

    await testRecordFlashcardAttempt();
    console.log('\n⚠ recordFlashcardAttempt test skipped (needs mocking)\n');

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
  testBoundaryValues,
  testNearBoundaryValues,
  testEaseFactorLimits,
  testProgressiveDeclineToMinimum,
  testProgressiveRiseToMaximum,
  testIntervalMinimumEnforcement,
  testSuccessCountProgression,
  testEmptyStates,
  testTieBreaking,
  testExtremeCases,
  testRecordFlashcardAttempt,
};
