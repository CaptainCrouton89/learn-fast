/**
 * Question Selection Logic
 * Selects appropriate questions based on phase and SM-2 scheduling
 *
 * Based on: .docs/requirements/interactive-learning-requirements.md FR-LF-2, FR-LF-4
 */

import { backgroundKnowledgePrompts, conceptLearningPrompts, elaborationPrompts, connectionQuestionPrompts, conceptAwareHighLevelPrompts, drawingConnectionsPrompts } from '@/ai/prompts';
import { BackgroundKnowledgeProgress, Concept, ConceptProgressTracking, CourseJSON, CourseProgress, TutorMessage } from '@/types/course';
import { openai } from '@ai-sdk/openai';
import { streamText } from 'ai';
import { QuestionData, SpecialQuestionTrigger } from './types';

export interface RecentAnswerContext {
  concept?: string;
  topic?: string;
  score?: number;
  sessionMemory?: TutorMessage[];
}

/**
 * Select the next question based on current phase and progress
 */
export async function selectNextQuestion(
  progress: CourseProgress,
  course: CourseJSON,
  depth: string,
  existingUnderstanding: string,
  timeAvailable: string,
  recentContext: Array<{ role: string; content: string; targetTopic?: string; messageType?: string }> = [],
  recentAnswer?: RecentAnswerContext
): Promise<QuestionData> {
  const { current_phase, current_concept, concepts_progress } = progress;

  switch (current_phase) {
    case 'initialization':
      // Initialization phase should start with background knowledge questions
      // This is the first question when a course is started
      return generateBackgroundKnowledgeQuestion(course, progress, depth, existingUnderstanding, timeAvailable, recentContext, recentAnswer);

    case 'background-knowledge':
      return generateBackgroundKnowledgeQuestion(course, progress, depth, existingUnderstanding, timeAvailable, recentContext, recentAnswer);

    case 'concept-learning':
      return generateConceptQuestion(current_concept!, course, progress, depth, existingUnderstanding, timeAvailable, recentContext, recentAnswer);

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
        current_concept!,
        course
      );
    }

    case 'drawing-connections':
      return generateConnectionScenario(course, progress);

    case 'complete':
      throw new Error('Course is complete. No more questions available.');

    default:
      throw new Error(`Unknown phase: ${current_phase}`);
  }
}

/**
 * Get background knowledge items with comprehension below threshold
 * Returns items sorted by comprehension (lowest first)
 */
export function getUnmasteredBackgroundKnowledge(
  backgroundKnowledgeProgress: Record<string, BackgroundKnowledgeProgress>,
  threshold: number = 0.8
): Array<{ term: string; type: 'vocabulary' | 'concept' }> {
  return Object.entries(backgroundKnowledgeProgress)
    .filter(([, bgProg]) => bgProg.currentComprehension < threshold)
    .sort((a, b) => a[1].currentComprehension - b[1].currentComprehension)
    .map(([, bgProg]) => ({ term: bgProg.term, type: bgProg.type }));
}

/**
 * Generate background knowledge question
 */
async function generateBackgroundKnowledgeQuestion(
  course: CourseJSON,
  progress: CourseProgress,
  depth: string,
  existingUnderstanding: string,
  timeAvailable: string,
  recentContext: Array<{ role: string; content: string; targetTopic?: string; messageType?: string }> = [],
  recentAnswer?: RecentAnswerContext
): Promise<QuestionData> {
  const backgroundKnowledgeProgress = progress.background_knowledge_progress || {};

  // Get all course background knowledge items
  const allItems = course.backgroundKnowledge || [];
  if (allItems.length === 0) {
    throw new Error('No background knowledge items defined in course');
  }

  // Find unstarted items first - these have priority
  const unstartedItems = allItems.filter(
    item => !backgroundKnowledgeProgress[item.term]
  );
  console.log('[BG-SELECT] Unstarted items:', unstartedItems.map(i => i.term));

  // Get unmastered started items (comprehension < 0.8)
  let unmasteredStartedItems = getUnmasteredBackgroundKnowledge(backgroundKnowledgeProgress);
  console.log('[BG-SELECT] Unmastered started items:', unmasteredStartedItems.map(i => i.term));

  // PRIORITY: Unstarted items take precedence over low-scoring started items
  // This fixes the issue where a single started item (0.678) kept being selected
  // even when 6 other items were unstarted
  let itemsToSelect: typeof allItems;
  if (unstartedItems.length > 0) {
    console.log('[BG-SELECT] Using unstarted items (priority over low-scoring started)');
    itemsToSelect = unstartedItems;
  } else if (unmasteredStartedItems.length > 0) {
    console.log('[BG-SELECT] Using unmastered started items (no unstarted available)');
    itemsToSelect = unmasteredStartedItems;
  } else {
    // All items are started AND mastered - phase transition should happen
    throw new Error('All background knowledge items mastered - phase transition required');
  }

  // Apply anti-repetition: prevent asking same item consecutively
  // Use recentAnswer.sessionMemory if provided (post-scoring context), otherwise fall back to progress
  const sessionMemory = recentAnswer?.sessionMemory || progress.session_memory?.messages || [];
  const lastBackgroundQuestion = sessionMemory
    .filter(msg => msg.messageType === 'question' && msg.targetBackgroundTerm)
    .slice(-1)[0];

  const lastAskedTerm = lastBackgroundQuestion?.targetBackgroundTerm;

  // Filter out last asked term if we have alternatives
  let availableItems = itemsToSelect;
  if (lastAskedTerm && itemsToSelect.length > 1) {
    const notRecentItems = itemsToSelect.filter(item => item.term !== lastAskedTerm);
    if (notRecentItems.length > 0) {
      availableItems = notRecentItems;
    }
  }

  // Select random item from worst 3 available (or all if less than 3)
  const itemsToFocus = availableItems.slice(0, 3);
  const targetItem = itemsToFocus[Math.floor(Math.random() * itemsToFocus.length)];
  console.log('[BG-SELECT] Selected:', targetItem.term, 'from', itemsToFocus.map(i => i.term));

  // Extract history for this specific term
  const termHistory = sessionMemory
    .filter(msg =>
      msg.targetBackgroundTerm === targetItem.term &&
      msg.messageType !== 'feedback'
    )
    .slice(-6);

  // Generate question using background knowledge prompts
  const systemPrompt = backgroundKnowledgePrompts.questionSystem(
    targetItem.term,
    targetItem.type,
    course.name,
    existingUnderstanding,
    depth,
    timeAvailable
  );

  const messages = [
    { role: 'system' as const, content: systemPrompt },
    ...termHistory.map(msg => ({ role: msg.role as 'user' | 'assistant', content: msg.content })),
    {
      role: 'user' as const,
      content: termHistory.length > 0
        ? `Ask me another question to assess my understanding of "${targetItem.term}".`
        : `Ask me a question to assess my understanding of "${targetItem.term}".`,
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

  return {
    question: question.trim(),
    questionType: 'background-knowledge',
    targetBackgroundTerm: targetItem.term,
    backgroundType: targetItem.type,
  };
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
 * Generate concept-specific deep understanding question
 */
async function generateConceptQuestion(
  conceptName: string,
  course: CourseJSON,
  progress: CourseProgress,
  depth: string,
  existingUnderstanding: string,
  timeAvailable: string,
  recentContext: Array<{ role: string; content: string; targetTopic?: string; messageType?: string }> = [],
  recentAnswer?: RecentAnswerContext
): Promise<QuestionData> {
  // Find the concept
  const concept = course.concepts.find((c) => c.name === conceptName);
  if (!concept) {
    throw new Error(`Concept "${conceptName}" not found in course`);
  }

  const topics = concept['high-level'];

  // Get unmastered topics (comprehension < 0.8) and sort by comprehension (lowest first)
  const conceptProgress = progress.concepts_progress?.[conceptName];

  // Strict validation: conceptProgress and topicProgress must exist
  if (!conceptProgress || !conceptProgress.topicProgress) {
    throw new Error(
      `Concept "${conceptName}" not initialized in concepts_progress. ` +
      'This indicates topics were not properly initialized when entering concept-learning phase. ' +
      'initializeConceptTopics() must be called during phase transition.'
    );
  }

  // Verify all topics from the course are tracked
  const trackedTopics = Object.keys(conceptProgress.topicProgress);
  const missingTopics = topics.filter(topic => !trackedTopics.includes(topic));

  if (missingTopics.length > 0) {
    throw new Error(
      `Topics not initialized for concept "${conceptName}": ${missingTopics.join(', ')}. ` +
      'All topics must be initialized before question selection.'
    );
  }

  // Filter topics below mastery threshold (< 0.8 = 80%)
  const unmasteredTopics = Object.entries(conceptProgress.topicProgress)
    .filter(([, topicProg]) => topicProg.currentComprehension < 0.8)
    .sort((a, b) => a[1].currentComprehension - b[1].currentComprehension) // Ascending: weakest first
    .map(([topicName]) => topicName);

  if (unmasteredTopics.length === 0) {
    throw new Error(
      `All topics mastered for concept "${conceptName}" (all >= 0.8 comprehension). ` +
      'Phase transition to memorization should occur.'
    );
  }

  // Get last 3 topics from session history for stronger anti-repetition
  // Use recentAnswer.sessionMemory if provided (post-scoring context), otherwise fall back to progress
  const sessionMemory = recentAnswer?.sessionMemory || progress.session_memory?.messages || [];
  const recentTopicQuestions = sessionMemory
    .filter(msg => msg.messageType === 'question' && msg.targetTopic && msg.concept === conceptName)
    .slice(-3)
    .map(msg => msg.targetTopic);

  // Topic selection algorithm - ensures variety while prioritizing weaker topics:
  // 1. Start with all unmastered topics sorted by comprehension (weakest first)
  // 2. Filter out last 3 topics if we have alternatives (prevents repetition)
  // 3. Always select the weakest topic from remaining pool (deterministic)
  //
  // Example with 2 topics ["Weak" (30%), "Strong" (70%)]:
  // - Q1: Select "Weak" (weakest overall)
  // - Q2: Select "Strong" (only non-recent option)
  // - Q3: Select "Weak" (weakest again, Strong is recent)
  // Result: Alternating pattern that favors weaker topics
  let availableTopics = unmasteredTopics;
  if (unmasteredTopics.length > 1) {
    const notRecentTopics = unmasteredTopics.filter(topic => !recentTopicQuestions.includes(topic));
    if (notRecentTopics.length > 0) {
      availableTopics = notRecentTopics;
    }
  }

  // Select the weakest available topic (first in sorted array)
  const targetTopic = availableTopics[0];

  // Extract topic-specific history - STRICT: Messages MUST have metadata

  // Validate all messages have required metadata (no legacy data allowed)
  // Messages must have messageType AND one of: targetTopic, targetBackgroundTerm, or targetItem
  const invalidMessages = sessionMemory.filter(msg => {
    if (msg.messageType === 'feedback') {
      return false; // Feedback messages don't need target fields
    }
    const hasMessageType = !!msg.messageType;
    const hasTargetField = !!(msg.targetTopic || msg.targetBackgroundTerm || msg.targetItem);
    return !hasMessageType || !hasTargetField;
  });

  if (invalidMessages.length > 0) {
    throw new Error(
      `Invalid session_memory: ${invalidMessages.length} messages missing messageType or target field (targetTopic/targetBackgroundTerm/targetItem). ` +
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
  course: CourseJSON,
  progress: CourseProgress
): Promise<QuestionData> {
  const scenarios = course['drawing-connections'];
  if (!scenarios || scenarios.length === 0) {
    throw new Error('No drawing connections scenarios in course');
  }

  // Get or initialize connections progress
  const connectionsProgress = (progress.concepts_progress as any)?.connections_progress || {};

  // Score scenarios: unasked > low-scoring > least-recent
  const scenarioScores = scenarios.map((scenario, idx) => ({
    scenario,
    index: idx,
    timesAsked: connectionsProgress[`scenario_${idx}`]?.timesAsked || 0,
    lastScore: connectionsProgress[`scenario_${idx}`]?.lastScore || 0
  }));

  // Prioritize unasked, then low-scoring
  scenarioScores.sort((a, b) => {
    if (a.timesAsked === 0 && b.timesAsked > 0) return -1;
    if (b.timesAsked === 0 && a.timesAsked > 0) return 1;
    if (a.lastScore !== b.lastScore) return a.lastScore - b.lastScore;
    return a.timesAsked - b.timesAsked;
  });

  const targetScenario = scenarioScores[0];

  // Generate question using AI
  const messages = drawingConnectionsPrompts.questionSystem(
    course,
    targetScenario.scenario
  );

  const { textStream } = streamText({
    model: openai("gpt-4.1-mini"),
    messages
  });

  let question = '';
  for await (const chunk of textStream) {
    question += chunk;
  }

  return {
    question: question.trim(),
    questionType: 'synthesis',
    targetItem: `scenario_${targetScenario.index}` // For progress tracking
  };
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
  progress: CourseProgress,
  conceptName: string
): SpecialQuestionTrigger {
  const conceptProgress = progress.concepts_progress?.[conceptName];
  if (!conceptProgress || !conceptProgress.itemsProgress) {
    return { type: null };
  }

  const itemsProgress = conceptProgress.itemsProgress;

  // Categorize items by performance - use latest attempt for comprehension
  const strugglingItems = Object.entries(itemsProgress)
    .filter(([, itemProg]) => {
      const lastAttempt = itemProg.attempts[itemProg.attempts.length - 1];
      return lastAttempt && lastAttempt.aiResponse.comprehension <= 0.4;
    })
    .map(([item]) => item);

  const masteredItems = Object.entries(itemsProgress)
    .filter(([, itemProg]) => {
      const lastAttempt = itemProg.attempts[itemProg.attempts.length - 1];
      return lastAttempt && lastAttempt.aiResponse.comprehension >= 0.8 && itemProg.successCount >= 2;
    })
    .map(([item]) => item);

  const midRangeItems = Object.entries(itemsProgress)
    .filter(([, itemProg]) => {
      const lastAttempt = itemProg.attempts[itemProg.attempts.length - 1];
      return lastAttempt && lastAttempt.aiResponse.comprehension > 0.4 && lastAttempt.aiResponse.comprehension < 0.8;
    })
    .map(([item]) => item);

  // Priority 1: Elaboration questions for struggling items
  if (strugglingItems.length > 0) {
    const item = strugglingItems[Math.floor(Math.random() * strugglingItems.length)];
    return {
      type: 'elaboration',
      targetItem: item
    };
  }

  // Priority 2: Connection questions linking 2+ mastered items
  if (masteredItems.length >= 2) {
    const items = masteredItems.slice(0, 2);
    return {
      type: 'connection',
      targetItems: items
    };
  }

  // Priority 3: Integration questions for mid-range items
  if (midRangeItems.length > 0) {
    const item = midRangeItems[Math.floor(Math.random() * midRangeItems.length)];
    return {
      type: 'integration',
      targetItem: item
    };
  }

  // No special questions needed
  return { type: null };
}

/**
 * Generate special question (elaboration, connection, or integration)
 */
async function generateSpecialQuestion(
  trigger: SpecialQuestionTrigger,
  course: CourseJSON,
  progress: CourseProgress
): Promise<QuestionData> {
  const { current_concept } = progress;
  if (!current_concept) {
    throw new Error('No current concept for special question generation');
  }

  const concept = course.concepts.find(c => c.name === current_concept);
  if (!concept) {
    throw new Error(`Concept "${current_concept}" not found in course`);
  }

  switch (trigger.type) {
    case 'elaboration': {
      if (!trigger.targetItem) {
        throw new Error('Target item required for elaboration question');
      }

      const fields = concept.memorize.fields;
      const systemPrompt = elaborationPrompts.generationSystem(trigger.targetItem, current_concept);
      const userPrompt = elaborationPrompts.generationPrompt(trigger.targetItem, fields);

      const { textStream } = streamText({
        model: openai('gpt-4.1-mini'),
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ]
      });

      let question = '';
      for await (const chunk of textStream) {
        question += chunk;
      }

      return {
        question: question.trim(),
        questionType: 'elaboration',
        concept: current_concept,
        targetItem: trigger.targetItem
      };
    }

    case 'connection': {
      if (!trigger.targetItems || trigger.targetItems.length < 2) {
        throw new Error('Two target items required for connection question');
      }

      const [item1, item2] = trigger.targetItems;
      const systemPrompt = connectionQuestionPrompts.generationSystem(item1, item2, current_concept);
      const userPrompt = connectionQuestionPrompts.generationPrompt(item1, item2);

      const { textStream } = streamText({
        model: openai('gpt-4.1-mini'),
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ]
      });

      let question = '';
      for await (const chunk of textStream) {
        question += chunk;
      }

      return {
        question: question.trim(),
        questionType: 'connection',
        concept: current_concept,
        targetItem: trigger.targetItems.join(', ')  // Store both items
      };
    }

    case 'integration': {
      if (!trigger.targetItem) {
        throw new Error('Target item required for integration question');
      }

      // Use conceptAwareHighLevelPrompts for integration questions
      const conceptProgress = progress.concepts_progress?.[current_concept];
      const existingUnderstanding = 'Some - I know the basics';  // Default for memorization phase

      // Get weak topics and struggling items for context
      const weakTopics: Array<{ topic: string; comprehension: number }> = [];
      const strugglingItems: Array<{ item: string; averageComprehension: number }> = [];

      if (conceptProgress?.itemsProgress) {
        Object.entries(conceptProgress.itemsProgress).forEach(([item, itemProgress]) => {
          // Calculate average comprehension from recent attempts
          const recentAttempts = itemProgress.attempts.slice(-3);
          const avgComprehension = recentAttempts.length > 0
            ? recentAttempts.reduce((sum, attempt) => sum + attempt.aiResponse.comprehension, 0) / recentAttempts.length
            : 0;

          if (avgComprehension <= 0.4) {
            strugglingItems.push({ item, averageComprehension: avgComprehension });
          }
        });
      }

      const systemPrompt = conceptAwareHighLevelPrompts.generationSystem(
        current_concept,
        existingUnderstanding,
        weakTopics,
        strugglingItems
      );

      const userPrompt = conceptAwareHighLevelPrompts.generationPrompt(
        concept,
        [trigger.targetItem],
        existingUnderstanding,
        weakTopics,
        strugglingItems
      );

      const { textStream } = streamText({
        model: openai('gpt-4.1-mini'),
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ]
      });

      let question = '';
      for await (const chunk of textStream) {
        question += chunk;
      }

      return {
        question: question.trim(),
        questionType: 'synthesis',  // Use existing synthesis type for integration
        concept: current_concept,
        targetItem: trigger.targetItem
      };
    }

    default:
      throw new Error(`Unknown special question type: ${trigger.type}`);
  }
}

/**
 * Select next flashcard item based on SM-2 scheduling
 */
function selectFlashcardItem(
  conceptProgress: ConceptProgressTracking,
  conceptName: string,
  course: CourseJSON
): QuestionData {
  const currentPosition = conceptProgress.globalPositionCounter;
  const itemsProgress = conceptProgress.itemsProgress;

  // Validate that items have been initialized
  if (!itemsProgress || Object.keys(itemsProgress).length === 0) {
    throw new Error(
      `No memorization items initialized for concept "${conceptName}". ` +
      'Items must be initialized when transitioning to memorization phase.'
    );
  }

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

    // Get fields from course data
    const concept = course.concepts.find(c => c.name === conceptName);
    const fields = concept?.memorize.fields || [];

    // Generate template-based question
    const question = fields.length > 0
      ? `What can you tell me about ${nextItem.itemName}? Focus on: ${fields.join(', ')}`
      : `What can you tell me about ${nextItem.itemName}?`;

    return {
      question,
      questionType: 'flashcard',
      concept: conceptName,
      targetItem: nextItem.itemName,
      fields,
    };
  }

  // Return most overdue item
  const selectedItem = dueItems[0];

  // Get fields from course data
  const concept = course.concepts.find(c => c.name === conceptName);
  const fields = concept?.memorize.fields || [];

  // Generate template-based question
  const question = fields.length > 0
    ? `What can you tell me about ${selectedItem.itemName}? Focus on: ${fields.join(', ')}`
    : `What can you tell me about ${selectedItem.itemName}?`;

  return {
    question,
    questionType: 'flashcard',
    concept: conceptName,
    targetItem: selectedItem.itemName,
    fields,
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
