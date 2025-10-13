/**
 * Progress Tracking Service
 * Auto-save and update learning progress
 *
 * Based on: .docs/requirements/interactive-learning-requirements.md FR-PR-1, FR-PR-2
 */

import { createClient } from '@/utils/supabase/server';
import {
  CourseProgress,
  ConceptAttempt,
  FlashcardAttempt,
  ConceptProgressTracking,
  BackgroundKnowledgeProgress,
  BackgroundKnowledgeAttempt,
} from '@/types/course';
import type { Json } from '@/types/database.types';

/**
 * Auto-save progress after each interaction
 *
 * Saves:
 * - Phase tracking (current_phase, current_concept)
 * - Detailed progress per concept (concepts_progress)
 * - Performance metrics (comprehension_scores, flashcard_accuracy, time_spent)
 * - Session memory (messages, context)
 * - Timestamps (last_accessed_at)
 */
export async function autoSaveProgress(params: {
  userId: string;
  courseId: string;
  phase: string;
  conceptName?: string | null;  // Optional - required for all types except background-knowledge
  comprehension: number;
  targetTopic?: string;
  targetItem?: string;
  targetBackgroundTerm?: string;  // For background-knowledge questions
  backgroundType?: 'vocabulary' | 'concept';  // For background-knowledge questions
  question: string; // The question that was asked
  userAnswer: string;
  aiResponse: string;
  questionType: string;
}): Promise<void> {
  const supabase = await createClient();

  const {
    userId,
    courseId,
    phase,
    conceptName,
    comprehension,
    targetTopic,
    targetItem,
    targetBackgroundTerm,
    backgroundType,
    question,
    userAnswer,
    aiResponse,
    questionType,
  } = params;

  // 1. Load current progress from database
  const { data: progress, error: progressError } = await supabase
    .from('course_progress')
    .select('*')
    .eq('course_id', courseId)
    .eq('user_id', userId)
    .single();

  if (progressError || !progress) {
    throw new Error('Progress not found');
  }

  // Cast to typed progress
  const typedProgress = progress as unknown as CourseProgress;

  // Validate based on question type
  if (questionType === 'background-knowledge') {
    if (!targetBackgroundTerm || !backgroundType) {
      throw new Error('targetBackgroundTerm and backgroundType required for background-knowledge questions');
    }

    // Handle background knowledge progress (course-level)
    const backgroundKnowledgeProgress = typedProgress.background_knowledge_progress || {};

    if (!backgroundKnowledgeProgress[targetBackgroundTerm]) {
      // Initialize background knowledge item if it doesn't exist
      backgroundKnowledgeProgress[targetBackgroundTerm] = {
        term: targetBackgroundTerm,
        type: backgroundType,
        currentComprehension: 0,
        attempts: [],
      };
    }

    // Update background knowledge progress
    const bgProgress = backgroundKnowledgeProgress[targetBackgroundTerm];
    bgProgress.attempts.push({
      question,
      userAnswer,
      aiResponse: {
        comprehension,
        response: aiResponse,
      },
      timestamp: new Date(),
    });

    // Update current comprehension
    // For first attempt, use the score directly. Otherwise use exponential moving average.
    if (bgProgress.attempts.length === 1) {
      // First attempt - set directly to allow immediate testing out
      bgProgress.currentComprehension = comprehension;
    } else {
      // Subsequent attempts - use exponential moving average
      const alpha = 0.6;
      bgProgress.currentComprehension =
        alpha * comprehension + (1 - alpha) * bgProgress.currentComprehension;
    }

    // Update performance metrics
    const performanceMetrics = typedProgress.performance;
    if (!performanceMetrics) {
      throw new Error('Performance metrics missing. Delete and recreate progress.');
    }
    if (!performanceMetrics.comprehension_scores) {
      throw new Error('comprehension_scores missing from performance metrics. Delete and recreate progress.');
    }
    performanceMetrics.comprehension_scores.push(comprehension);
    performanceMetrics.flashcard_accuracy = calculateAccuracy(
      performanceMetrics.comprehension_scores
    );

    // Update session_memory
    const sessionMemory = typedProgress.session_memory;
    if (!sessionMemory || Array.isArray(sessionMemory)) {
      throw new Error('Invalid session_memory format - expected object with messages array. Delete and recreate progress.');
    }
    if (!sessionMemory.messages || !Array.isArray(sessionMemory.messages)) {
      throw new Error('Invalid session_memory.messages format - expected array. Delete and recreate progress.');
    }

    sessionMemory.messages.push(
      { role: 'assistant', content: question, targetBackgroundTerm, backgroundType, messageType: 'question' },
      { role: 'user', content: userAnswer, targetBackgroundTerm, backgroundType, messageType: 'answer' }
    );

    // Keep only last 20 messages
    if (sessionMemory.messages.length > 20) {
      sessionMemory.messages = sessionMemory.messages.slice(-20);
    }

    // Save to database
    const { error: updateError } = await supabase
      .from('course_progress')
      .update({
        background_knowledge_progress: backgroundKnowledgeProgress as unknown as Json,
        performance: performanceMetrics as unknown as Json,
        session_memory: sessionMemory as unknown as Json,
        last_accessed_at: new Date().toISOString(),
      })
      .eq('course_id', courseId)
      .eq('user_id', userId);

    if (updateError) {
      throw new Error(`Failed to save progress: ${updateError.message}`);
    }

    return; // Early return for background knowledge
  }

  // For all other question types, conceptName is required
  if (!conceptName) {
    throw new Error('conceptName is required for all question types except background-knowledge');
  }

  // 2. Update concepts_progress based on phase
  const conceptsProgress = typedProgress.concepts_progress || {};

  if (!conceptsProgress[conceptName]) {
    // Initialize concept progress if it doesn't exist
    conceptsProgress[conceptName] = {
      conceptName: conceptName,
      itemsProgress: {},
      topicProgress: {},
      specialQuestionsAsked: [],
      globalPositionCounter: 0,
    };
  }

  const conceptProgress = conceptsProgress[conceptName];

  // Update based on question type
  if ((questionType === 'concept' || questionType === 'high-level') && targetTopic) {
    // Update topic progress for both concept-learning and high-level phases
    updateTopicProgress(conceptProgress, targetTopic, {
      question: userAnswer,
      userAnswer,
      aiResponse: {
        comprehension,
        response: aiResponse,
        targetTopic,
      },
      timestamp: new Date(),
    });
  } else if (questionType === 'synthesis') {
    // Track progress in connections_progress
    if (!targetItem) {
      throw new Error('targetItem is required for synthesis questions');
    }

    if (!typedProgress.concepts_progress) {
      typedProgress.concepts_progress = {};
    }

    if (!(typedProgress.concepts_progress as any).connections_progress) {
      (typedProgress.concepts_progress as any).connections_progress = {};
    }

    const connectionsProgress = (typedProgress.concepts_progress as any).connections_progress;
    const scenarioKey = targetItem; // e.g., "scenario_0"

    if (!connectionsProgress[scenarioKey]) {
      connectionsProgress[scenarioKey] = { timesAsked: 0, lastScore: 0 };
    }

    connectionsProgress[scenarioKey].timesAsked += 1;
    connectionsProgress[scenarioKey].lastScore = comprehension;
    connectionsProgress[scenarioKey].lastAsked = new Date().toISOString();
  }

  // 3. Update performance metrics
  const performanceMetrics = typedProgress.performance;

  if (!performanceMetrics) {
    throw new Error('Performance metrics missing. Delete and recreate progress.');
  }

  if (!performanceMetrics.comprehension_scores) {
    throw new Error('comprehension_scores missing from performance metrics. Delete and recreate progress.');
  }

  performanceMetrics.comprehension_scores.push(comprehension);
  performanceMetrics.flashcard_accuracy = calculateAccuracy(
    performanceMetrics.comprehension_scores
  );

  // 4. Update session_memory (keep last 20 messages)
  // Store conversation in correct order: assistant asks question, user provides answer

  // Session memory MUST be a valid object with messages array
  const sessionMemory = typedProgress.session_memory;
  if (!sessionMemory || Array.isArray(sessionMemory)) {
    throw new Error('Invalid session_memory format - expected object with messages array. Delete and recreate progress.');
  }

  if (!sessionMemory.messages || !Array.isArray(sessionMemory.messages)) {
    throw new Error('Invalid session_memory.messages format - expected array. Delete and recreate progress.');
  }

  // Each question type requires different metadata fields
  // - background-knowledge: targetBackgroundTerm + backgroundType
  // - flashcard: targetItem
  // - concept/high-level: targetTopic
  if (questionType === 'background-knowledge') {
    if (!targetBackgroundTerm) {
      throw new Error('targetBackgroundTerm is required for background-knowledge questions');
    }
    sessionMemory.messages.push(
      { role: 'assistant', content: question, targetBackgroundTerm, backgroundType, messageType: 'question' },
      { role: 'user', content: userAnswer, targetBackgroundTerm, backgroundType, messageType: 'answer' }
    );
  } else if (questionType === 'flashcard') {
    if (!targetItem) {
      throw new Error('targetItem is required for flashcard questions');
    }
    sessionMemory.messages.push(
      { role: 'assistant', content: question, targetItem, concept: conceptName, messageType: 'question' },
      { role: 'user', content: userAnswer, targetItem, concept: conceptName, messageType: 'answer' }
    );
  } else if (questionType === 'synthesis') {
    if (!targetItem) {
      throw new Error('targetItem is required for synthesis questions');
    }
    sessionMemory.messages.push(
      { role: 'assistant', content: question, targetItem, messageType: 'question' },
      { role: 'user', content: userAnswer, targetItem, messageType: 'answer' }
    );
  } else {
    if (!targetTopic) {
      throw new Error('targetTopic is required for concept/high-level questions');
    }
    sessionMemory.messages.push(
      { role: 'assistant', content: question, targetTopic, concept: conceptName, messageType: 'question' },
      { role: 'user', content: userAnswer, targetTopic, concept: conceptName, messageType: 'answer' }
    );
  }

  // Keep only last 20 messages
  if (sessionMemory.messages.length > 20) {
    sessionMemory.messages = sessionMemory.messages.slice(-20);
  }

  // 5. Save to database
  const { error: updateError } = await supabase
    .from('course_progress')
    .update({
      concepts_progress: conceptsProgress as unknown as Json,
      performance: performanceMetrics as unknown as Json,
      session_memory: sessionMemory as unknown as Json,
      last_accessed_at: new Date().toISOString(),
    })
    .eq('course_id', courseId)
    .eq('user_id', userId);

  if (updateError) {
    throw new Error(`Failed to save progress: ${updateError.message}`);
  }
}

/**
 * Update topic progress for concept-learning phase
 */
function updateTopicProgress(
  conceptProgress: ConceptProgressTracking,
  targetTopic: string,
  attempt: ConceptAttempt
): void {
  if (!conceptProgress.topicProgress[targetTopic]) {
    conceptProgress.topicProgress[targetTopic] = {
      topicName: targetTopic,
      currentComprehension: 0,
      attempts: [],
    };
  }

  const topicProgress = conceptProgress.topicProgress[targetTopic];
  topicProgress.attempts.push(attempt);

  // Update current comprehension
  // For first attempt, use the score directly. Otherwise use exponential moving average.
  if (topicProgress.attempts.length === 1) {
    // First attempt - set directly to allow immediate testing out
    topicProgress.currentComprehension = attempt.aiResponse.comprehension;
  } else {
    // Subsequent attempts - use exponential moving average
    // New score has 60% weight, previous has 40% - more responsive to recent performance
    const alpha = 0.6;
    topicProgress.currentComprehension =
      alpha * attempt.aiResponse.comprehension +
      (1 - alpha) * topicProgress.currentComprehension;
  }
}

/**
 * Calculate accuracy from comprehension scores
 */
function calculateAccuracy(scores: number[]): number {
  if (scores.length === 0) return 0;
  const successCount = scores.filter((s) => s >= 0.8).length;
  return (successCount / scores.length) * 100;
}

/**
 * Initialize all topics for a concept when first starting concept-learning phase
 * This ensures ALL topics are tracked from the start, not just those that have been answered
 */
export async function initializeConceptTopics(params: {
  userId: string;
  courseId: string;
  conceptName: string;
  topicNames: string[];
}): Promise<void> {
  const supabase = await createClient();
  const { userId, courseId, conceptName, topicNames } = params;

  // Load current progress
  const { data: progress, error: progressError } = await supabase
    .from('course_progress')
    .select('*')
    .eq('course_id', courseId)
    .eq('user_id', userId)
    .single();

  if (progressError || !progress) {
    throw new Error('Progress not found');
  }

  const typedProgress = progress as unknown as CourseProgress;
  const conceptsProgress = typedProgress.concepts_progress || {};

  // Initialize concept if it doesn't exist
  if (!conceptsProgress[conceptName]) {
    conceptsProgress[conceptName] = {
      conceptName,
      itemsProgress: {},
      topicProgress: {},
      specialQuestionsAsked: [],
      globalPositionCounter: 0,
    };
  }

  const conceptProgress = conceptsProgress[conceptName];

  // Initialize all topics with 0.0 comprehension and empty attempts
  topicNames.forEach(topicName => {
    if (!conceptProgress.topicProgress[topicName]) {
      conceptProgress.topicProgress[topicName] = {
        topicName,
        currentComprehension: 0,
        attempts: [],
      };
    }
  });

  // Save to database
  const { error: updateError } = await supabase
    .from('course_progress')
    .update({
      concepts_progress: conceptsProgress as unknown as Json,
    })
    .eq('course_id', courseId)
    .eq('user_id', userId);

  if (updateError) {
    throw new Error(`Failed to initialize concept topics: ${updateError.message}`);
  }
}

/**
 * Initialize all flashcard items for a concept when entering memorization phase
 * This ensures ALL items are tracked from the start with SM-2 scheduling
 */
export async function initializeConceptItems(params: {
  userId: string;
  courseId: string;
  conceptName: string;
  itemNames: string[];
}): Promise<void> {
  const supabase = await createClient();
  const { userId, courseId, conceptName, itemNames } = params;

  // Load current progress
  const { data: progress, error: progressError } = await supabase
    .from('course_progress')
    .select('*')
    .eq('course_id', courseId)
    .eq('user_id', userId)
    .single();

  if (progressError || !progress) {
    throw new Error('Progress not found');
  }

  const typedProgress = progress as unknown as CourseProgress;
  const conceptsProgress = typedProgress.concepts_progress || {};

  // Ensure concept exists
  if (!conceptsProgress[conceptName]) {
    throw new Error(`Concept "${conceptName}" not found in progress. Must initialize topics first.`);
  }

  const conceptProgress = conceptsProgress[conceptName];

  // Initialize all items with SM-2 defaults
  itemNames.forEach(itemName => {
    if (!conceptProgress.itemsProgress[itemName]) {
      conceptProgress.itemsProgress[itemName] = {
        itemName,
        easeFactor: 2.5,
        interval: 0,
        lastReviewPosition: 0,
        nextDuePosition: 0,
        successCount: 0,
        attempts: [],
      };
    }
  });

  // Save to database
  const { error: updateError } = await supabase
    .from('course_progress')
    .update({
      concepts_progress: conceptsProgress as unknown as Json,
    })
    .eq('course_id', courseId)
    .eq('user_id', userId);

  if (updateError) {
    throw new Error(`Failed to initialize concept items: ${updateError.message}`);
  }
}

/**
 * Calculate concept mastery percentage (0-100%)
 */
export function calculateConceptMastery(
  conceptProgress: ConceptProgressTracking
): number {
  const topicScores = Object.values(conceptProgress.topicProgress).map(
    (tp) => tp.currentComprehension
  );

  const itemScores = Object.values(conceptProgress.itemsProgress).map((ip) =>
    ip.successCount >= 2 ? 1.0 : ip.successCount / 2
  );

  const allScores = [...topicScores, ...itemScores];
  if (allScores.length === 0) return 0;

  const average = allScores.reduce((sum, score) => sum + score, 0) / allScores.length;
  return Math.round(average * 100);
}

/**
 * Count flashcards that are due for review
 */
export function countDueFlashcards(
  conceptProgress: ConceptProgressTracking
): number {
  const currentPosition = conceptProgress.globalPositionCounter;
  return Object.values(conceptProgress.itemsProgress).filter(
    (ip) => ip.nextDuePosition <= currentPosition && ip.successCount < 2
  ).length;
}

/**
 * Calculate overall course progress (0-100%)
 */
export function calculateOverallProgress(
  conceptsProgress: Record<string, ConceptProgressTracking>,
  totalConcepts: number
): number {
  const completedConcepts = Object.values(conceptsProgress).filter(
    (cp) => calculateConceptMastery(cp) >= 80 // 80% mastery = completed
  ).length;

  return Math.round((completedConcepts / totalConcepts) * 100);
}
