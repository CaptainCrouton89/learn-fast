/**
 * SM-2 Spaced Repetition Scheduler
 * Implements SM-2 algorithm for optimal flashcard scheduling
 *
 * Based on: .docs/requirements/interactive-learning-requirements.md FR-SR-1, FR-SR-2, FR-SR-3
 */

import { ConceptProgressTracking, ItemProgress, FlashcardAttempt } from '@/types/course';
import { SM2_CONFIG, SM2Update } from './types';

/**
 * Update SM-2 schedule after flashcard attempt
 */
export function updateSM2Schedule(
  currentSchedule: {
    easeFactor: number;
    interval: number;
    nextDuePosition: number;
    successCount: number;
  },
  comprehension: number,
  globalPosition: number
): SM2Update {
  // 1. Update ease factor based on comprehension
  const newEaseFactor = calculateNewEaseFactor(
    currentSchedule.easeFactor,
    comprehension
  );

  // 2. Calculate new interval
  const newInterval = calculateInterval(comprehension, newEaseFactor);

  // 3. Calculate next due position
  const nextDuePosition = globalPosition + newInterval;

  // 4. Update success count (reset on failure)
  const successCount = comprehension >= 0.8
    ? currentSchedule.successCount + 1
    : 0;

  return {
    easeFactor: newEaseFactor,
    interval: newInterval,
    nextDuePosition,
    successCount,
  };
}

/**
 * Calculate new ease factor based on comprehension score
 */
function calculateNewEaseFactor(
  currentEase: number,
  comprehension: number
): number {
  let newEase = currentEase;

  if (comprehension <= 0.2) {
    newEase *= SM2_CONFIG.EASE_ADJUSTMENTS.VERY_POOR;
  } else if (comprehension <= 0.4) {
    newEase *= SM2_CONFIG.EASE_ADJUSTMENTS.POOR;
  } else if (comprehension >= 0.8) {
    newEase *= SM2_CONFIG.EASE_ADJUSTMENTS.PERFECT;
  }
  // No change for 0.4-0.8 (medium)

  return Math.max(
    SM2_CONFIG.MIN_EASE_FACTOR,
    Math.min(SM2_CONFIG.MAX_EASE_FACTOR, newEase)
  );
}

/**
 * Calculate interval based on comprehension and ease factor
 */
function calculateInterval(
  comprehension: number,
  easeFactor: number
): number {
  if (comprehension <= 0.2) {
    return SM2_CONFIG.INTERVAL_MULTIPLIERS.VERY_POOR; // 1 position
  } else if (comprehension <= 0.4) {
    return Math.max(2, Math.floor(easeFactor * SM2_CONFIG.INTERVAL_MULTIPLIERS.POOR));
  } else if (comprehension <= 0.6) {
    return Math.ceil(easeFactor * SM2_CONFIG.INTERVAL_MULTIPLIERS.MEDIUM);
  } else if (comprehension <= 0.8) {
    return Math.ceil(easeFactor * SM2_CONFIG.INTERVAL_MULTIPLIERS.GOOD);
  } else {
    return Math.ceil(easeFactor * SM2_CONFIG.INTERVAL_MULTIPLIERS.PERFECT);
  }
}

/**
 * Select next flashcard item based on due position
 *
 * Selection Priority:
 * 1. Overdue items first (nextDuePosition ≤ currentGlobalPosition)
 * 2. Sort by nextDuePosition ascending (most overdue first)
 * 3. If no overdue, select item with earliest nextDuePosition
 * 4. Never select items with successCount ≥ 2 (already mastered)
 */
export function selectNextFlashcardItem(
  conceptProgress: ConceptProgressTracking,
  conceptName: string
): { item: string; question: string } | null {
  const currentPosition = conceptProgress.globalPositionCounter;

  // Get all unmastered items
  const activeItems = Object.entries(conceptProgress.itemsProgress)
    .filter(([_, progress]) => progress.successCount < 2)
    .map(([item, progress]) => ({ item, ...progress }));

  if (activeItems.length === 0) {
    return null; // All items mastered
  }

  // Separate overdue and upcoming
  const overdueItems = activeItems.filter(
    item => item.nextDuePosition <= currentPosition
  );

  if (overdueItems.length > 0) {
    // Sort by nextDuePosition ascending (most overdue first)
    overdueItems.sort((a, b) => a.nextDuePosition - b.nextDuePosition);
    return {
      item: overdueItems[0].itemName,
      question: `What do you know about ${overdueItems[0].itemName}?`,
    };
  }

  // No overdue items, select next due
  activeItems.sort((a, b) => a.nextDuePosition - b.nextDuePosition);
  return {
    item: activeItems[0].itemName,
    question: `What do you know about ${activeItems[0].itemName}?`,
  };
}

/**
 * Record flashcard attempt and update SM-2 schedule
 */
export async function recordFlashcardAttempt(params: {
  courseId: string;
  conceptName: string;
  item: string;
  userAnswer: string;
  comprehension: number;
}): Promise<void> {
  // TODO: Implement
  // 1. Get current progress from database
  // 2. Increment global position counter
  // 3. Update item's SM-2 schedule using updateSM2Schedule
  // 4. Record attempt in itemProgress.attempts
  // 5. Save to database
  throw new Error('Not implemented');
}
