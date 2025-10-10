/**
 * Question Selection Logic
 * Selects appropriate questions based on phase and SM-2 scheduling
 *
 * Based on: .docs/requirements/interactive-learning-requirements.md FR-LF-2, FR-LF-4
 */

import { conceptLearningPrompts, highLevelPrompts } from '@/ai/prompts';
import { Concept, ConceptProgressTracking, CourseJSON, CourseProgress } from '@/types/course';
import { openai } from '@ai-sdk/openai';
import { streamText } from 'ai';
import { QuestionData, SpecialQuestionTrigger } from './types';

/**
 * Select the next question based on current phase and progress
 */
export async function selectNextQuestion(
  progress: CourseProgress,
  course: CourseJSON,
  depth: string,
  existingUnderstanding: string,
  timeAvailable: string,
  recentContext: Array<{ role: string; content: string; targetTopic?: string; messageType?: string }> = []
): Promise<QuestionData> {
  const { current_phase, current_concept, concepts_progress } = progress;

  switch (current_phase) {
    case 'initialization':
      // Initialization phase should start with high-level questions
      // This is the first question when a course is started
      return generateHighLevelQuestion(course, progress, depth, existingUnderstanding, timeAvailable, recentContext);

    case 'high-level':
      return generateHighLevelQuestion(course, progress, depth, existingUnderstanding, timeAvailable, recentContext);

    case 'concept-learning':
      return generateConceptQuestion(current_concept!, course, progress, depth, existingUnderstanding, timeAvailable, recentContext);

    case 'memorization': {
      // Check if special question should be asked
      const shouldAskSpecial = determineSpecialQuestion(
        progress,
        current_concept!
      );

      if (shouldAskSpecial.type) {
        return generateSpecialQuestion(shouldAskSpecial, course, progress);
      }

      // Otherwise, use SM-2 scheduling
      return selectFlashcardItem(
        concepts_progress![current_concept!],
        current_concept!
      );
    }

    case 'drawing-connections':
      return generateConnectionScenario(course, progress);

    default:
      throw new Error(`Unknown phase: ${current_phase}`);
  }
}

/**
 * Get high-level topics with comprehension below threshold
 * Aggregates comprehension across all concepts for each topic
 * Returns topics sorted by comprehension (lowest first) for variety in question selection
 */
export function getUnmasteredHighLevelTopics(
  conceptsProgress: Record<string, ConceptProgressTracking>,
  concepts: Concept[],
  threshold: number = 0.8  // Match mastery threshold in answer endpoint
): string[] {
  const allTopics = concepts.flatMap(c => c['high-level']);

  if (Object.keys(conceptsProgress).length === 0) {
    return allTopics;  // No progress data = all topics need work
  }

  const topicScores = new Map<string, number>();

  // Calculate average comprehension for each topic across all concepts
  allTopics.forEach(topic => {
    const scores: number[] = [];
    Object.values(conceptsProgress).forEach(conceptProg => {
      const topicProg = conceptProg.topicProgress[topic];
      if (topicProg) {
        scores.push(topicProg.currentComprehension);
      }
    });

    // Calculate average, or use 0 if no progress data exists
    const avg = scores.length > 0
      ? scores.reduce((sum, s) => sum + s, 0) / scores.length
      : 0;
    topicScores.set(topic, avg);
  });

  // Filter topics below threshold and sort by comprehension (lowest first)
  const unmasteredTopics = allTopics
    .filter(topic => {
      const score = topicScores.get(topic) ?? 0;
      return score < threshold;
    })
    .sort((a, b) => {
      const scoreA = topicScores.get(a) ?? 0;
      const scoreB = topicScores.get(b) ?? 0;
      return scoreA - scoreB; // Ascending: lowest comprehension first
    });

  // Fallback to all topics if everything is mastered (unlikely in high-level)
  return unmasteredTopics.length > 0 ? unmasteredTopics : allTopics;
}

/**
 * Generate high-level overview question
 */
async function generateHighLevelQuestion(
  course: CourseJSON,
  progress: CourseProgress,
  depth: string,
  existingUnderstanding: string,
  timeAvailable: string,
  recentContext: Array<{ role: string; content: string; targetTopic?: string; messageType?: string }> = []
): Promise<QuestionData> {
  // Filter topics by comprehension (returns sorted by lowest comprehension first)
  const unmasteredTopics = getUnmasteredHighLevelTopics(
    progress.concepts_progress || {},
    course.concepts
  );

  // Random selection from worst 3 topics
  const topicsToFocus = unmasteredTopics.slice(0, 3);

  if (topicsToFocus.length === 0) {
    throw new Error('No topics available for high-level question');
  }

  const targetTopic = topicsToFocus[Math.floor(Math.random() * topicsToFocus.length)];

  // Extract topic-specific history - STRICT: Messages MUST have metadata
  const sessionMemory = progress.session_memory?.messages || [];

  // Validate all messages have required metadata (no legacy data allowed)
  const invalidMessages = sessionMemory.filter(msg =>
    msg.messageType !== 'feedback' && (!msg.targetTopic || !msg.messageType)
  );

  if (invalidMessages.length > 0) {
    throw new Error(
      `Invalid session_memory: ${invalidMessages.length} messages missing targetTopic or messageType. ` +
      'Delete progress and recreate to continue.'
    );
  }

  const topicHistory = sessionMemory
    .filter(msg => msg.targetTopic === targetTopic && msg.messageType !== 'feedback')
    .slice(-10);

  // Generate question using highLevelPrompts with filtered topics and user preferences
  const systemPrompt = highLevelPrompts.questionSystem(
    course.name,
    [targetTopic],
    existingUnderstanding,
    depth,
    timeAvailable
  );

  const messages = [
    { role: 'system' as const, content: systemPrompt },
    ...recentContext.map(msg => ({ role: msg.role as 'user' | 'assistant', content: msg.content })),
    ...topicHistory.map(msg => ({ role: msg.role as 'user' | 'assistant', content: msg.content })),
    {
      role: 'user' as const,
      content: topicHistory.length > 0
        ? `Here are recent questions you've already asked on this topic, along with my answers. Please ask me an appropriate new question that will help further my understanding.`
        : `Ask me a question about ${targetTopic}.`,
    },
  ];

  const { textStream } = streamText({
    model: openai('gpt-5-nano'),
    messages,
    providerOptions: {
      openai: {
        reasoningEffort: 'medium',
        textVerbosity: 'low',
      },
    },
  });

  let question = '';
  for await (const chunk of textStream) {
    question += chunk;
  }

  const conceptForTopic = course.concepts.find((c) =>
    c['high-level'].includes(targetTopic)
  );

  if (!conceptForTopic) {
    throw new Error(`No concept found for topic: ${targetTopic}`);
  }

  return {
    question: question.trim(),
    questionType: 'high-level',
    concept: conceptForTopic.name,
    targetTopic,
  };
}

/**
 * Generate concept-specific deep understanding question
 */
async function generateConceptQuestion(
  conceptName: string,
  course: CourseJSON,
  progress: CourseProgress,
  depth: string,
  existingUnderstanding: string,
  timeAvailable: string,
  recentContext: Array<{ role: string; content: string; targetTopic?: string; messageType?: string }> = []
): Promise<QuestionData> {
  // Find the concept
  const concept = course.concepts.find((c) => c.name === conceptName);
  if (!concept) {
    throw new Error(`Concept "${conceptName}" not found in course`);
  }

  const topics = concept['high-level'];

  // Get unmastered topics (comprehension < 0.8) and sort by comprehension (lowest first)
  const conceptProgress = progress.concepts_progress?.[conceptName];
  const unmasteredTopics = conceptProgress
    ? Object.entries(conceptProgress.topicProgress)
        .filter(([, topicProg]) => topicProg.currentComprehension < 0.8)
        .sort((a, b) => a[1].currentComprehension - b[1].currentComprehension) // Ascending
        .map(([topicName]) => topicName)
    : topics;

  // Random selection from worst 3 topics
  const topicsToFocus = unmasteredTopics.slice(0, 3);

  if (topicsToFocus.length === 0) {
    throw new Error(`No topics available for concept "${conceptName}"`);
  }

  const targetTopic = topicsToFocus[Math.floor(Math.random() * topicsToFocus.length)];

  // Extract topic-specific history - STRICT: Messages MUST have metadata
  const sessionMemory = progress.session_memory?.messages || [];

  // Validate all messages have required metadata (no legacy data allowed)
  const invalidMessages = sessionMemory.filter(msg =>
    msg.messageType !== 'feedback' && (!msg.targetTopic || !msg.messageType)
  );

  if (invalidMessages.length > 0) {
    throw new Error(
      `Invalid session_memory: ${invalidMessages.length} messages missing targetTopic or messageType. ` +
      'Delete progress and recreate to continue.'
    );
  }

  const topicHistory = sessionMemory
    .filter(msg => msg.targetTopic === targetTopic && msg.messageType !== 'feedback')
    .slice(-10);

  // Generate question using conceptLearningPrompts with user preferences
  const systemPrompt = conceptLearningPrompts.questionSystem(
    conceptName,
    [targetTopic],
    existingUnderstanding,
    depth,
    timeAvailable
  );

  const messages = [
    { role: "system" as const, content: systemPrompt },
    ...recentContext.map(msg => ({ role: msg.role as 'user' | 'assistant', content: msg.content })),
    ...topicHistory.map(msg => ({ role: msg.role as 'user' | 'assistant', content: msg.content })),
    {
      role: "user" as const,
      content: topicHistory.length > 0
        ? `Here are recent questions you've already asked on this topic, along with my answers. Please ask me an appropriate new question that will help further my understanding.`
        : `Ask me a question about ${targetTopic}.`,
    },
  ];

  const { textStream } = streamText({
    model: openai("gpt-4.1-mini"),
    messages,
    providerOptions: {
      openai: {
        reasoningEffort: "medium",
        textVerbosity: "low",
      },
    },
  });

  let question = '';
  for await (const chunk of textStream) {
    question += chunk;
  }

  return {
    question: question.trim(),
    questionType: 'concept',
    concept: conceptName,
    targetTopic,
  };
}

/**
 * Generate connection/synthesis scenario
 */
async function generateConnectionScenario(
  _course: CourseJSON,
  _progress: CourseProgress
): Promise<QuestionData> {
  // TODO: Implement using connectionPrompts
  throw new Error('Not implemented');
}

/**
 * Determine if a special question should be asked
 *
 * Trigger Rules (from learning-ai):
 * - Comprehension ≤ 0.4: Elaboration (40%) or High-Level (20%)
 * - Comprehension ≥ 0.8: Connection (30%, if struggling items exist) or High-Level (20%)
 * - Comprehension 0.4-0.8: High-Level (20%)
 */
export function determineSpecialQuestion(
  _progress: CourseProgress,
  _conceptName: string
): SpecialQuestionTrigger {
  // TODO: Implement special question logic
  // Get last comprehension score
  // Apply probability-based triggers
  // Check for struggling items (for connection questions)

  return { type: null };
}

/**
 * Generate special question (elaboration, connection, or high-level)
 */
async function generateSpecialQuestion(
  _trigger: SpecialQuestionTrigger,
  _course: CourseJSON,
  _progress: CourseProgress
): Promise<QuestionData> {
  // TODO: Implement based on trigger.type
  // - elaboration: Use elaborationPrompts
  // - connection: Use connectionQuestionPrompts
  // - high-level: Use conceptAwareHighLevelPrompts
  throw new Error('Not implemented');
}

/**
 * Select next flashcard item based on SM-2 scheduling
 */
function selectFlashcardItem(
  conceptProgress: ConceptProgressTracking,
  conceptName: string
): QuestionData {
  const currentPosition = conceptProgress.globalPositionCounter;
  const itemsProgress = conceptProgress.itemsProgress;

  // Find all items that are due (nextDuePosition ≤ currentPosition)
  const dueItems = Object.entries(itemsProgress)
    .filter(([, progress]) => {
      // Only include items that haven't been mastered yet (successCount < 2)
      return (
        progress.nextDuePosition <= currentPosition &&
        progress.successCount < 2
      );
    })
    .map(([itemName, progress]) => ({
      itemName,
      progress,
      overdueness: currentPosition - progress.nextDuePosition,
    }))
    .sort((a, b) => b.overdueness - a.overdueness); // Most overdue first

  // If no due items, find the next item that will be due
  if (dueItems.length === 0) {
    const nextItems = Object.entries(itemsProgress)
      .filter(([, progress]) => progress.successCount < 2)
      .map(([itemName, progress]) => ({
        itemName,
        progress,
      }))
      .sort((a, b) => a.progress.nextDuePosition - b.progress.nextDuePosition);

    if (nextItems.length === 0) {
      throw new Error(`All items mastered in concept "${conceptName}"`);
    }

    const nextItem = nextItems[0];
    return {
      question: `What can you tell me about ${nextItem.itemName}?`,
      questionType: 'flashcard',
      concept: conceptName,
      targetItem: nextItem.itemName,
      fields: [], // Will be filled by prompt system
    };
  }

  // Return most overdue item
  const selectedItem = dueItems[0];
  return {
    question: `What can you tell me about ${selectedItem.itemName}?`,
    questionType: 'flashcard',
    concept: conceptName,
    targetItem: selectedItem.itemName,
    fields: [], // Will be filled by prompt system
  };
}

/**
 * Get items that are struggling (avg comprehension ≤ 0.4)
 */
function getStrugglingItems(
  _conceptProgress: ConceptProgressTracking
): Array<{ item: string; avgComprehension: number }> {
  // TODO: Implement
  throw new Error('Not implemented');
}
