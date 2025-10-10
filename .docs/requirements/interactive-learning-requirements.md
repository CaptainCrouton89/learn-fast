# Interactive Learning System - Technical Requirements
## LearnFast v1.0 - Learning Flow, Progress Tracking, and Phase Transitions

**Version:** 1.0
**Date:** 2025-10-09
**Status:** Approved for Implementation
**Reference Implementation:** learning-ai codebase (Supabase + Next.js patterns)

---

## Table of Contents
1. [Executive Summary](#executive-summary)
2. [System Architecture](#system-architecture)
3. [Learning Flow Requirements](#learning-flow-requirements)
4. [Phase Transition Logic](#phase-transition-logic)
5. [SM-2 Spaced Repetition](#sm-2-spaced-repetition)
6. [Progress Tracking](#progress-tracking)
7. [User Experience Design](#user-experience-design)
8. [API Specifications](#api-specifications)
9. [Data Models](#data-models)
10. [Implementation Roadmap](#implementation-roadmap)

---

## Executive Summary

### Scope
This document defines requirements for the **interactive learning experience** in LearnFast, covering:
- ✅ Interactive learning sessions (Q&A with AI tutor)
- ✅ Progress tracking and persistence
- ✅ Phase transitions (5-phase learning system)
- ✅ SM-2 spaced repetition scheduling
- ✅ Special questions (elaboration, connection, synthesis)
- ✅ User navigation and control

**Out of Scope:**
- ❌ Course generation (already implemented)
- ❌ Initial onboarding flow
- ❌ User authentication/authorization

### Current State vs Requirements

| Feature | Current Status | Required |
|---------|----------------|----------|
| Course Structure | ✅ Implemented | CourseJSON with concepts |
| Database Schema | ✅ Ready | All SM-2 fields exist |
| AI Prompts | ✅ Complete | All 13 prompt files ready |
| Learning State Machine | ❌ Missing | 5-phase progression logic |
| Question Selection | ❌ Missing | Phase-specific algorithms |
| Comprehension Scoring | ❌ Missing | 0-1 scale with ease factors |
| Progress Auto-Save | ❌ Missing | After each interaction |
| Chat Interface | ⚠️ Disabled | Re-enable for AI SDK 5 |

### Reference Implementation
The **learning-ai codebase** (`/Users/silasrhyneer/Code/learning-ai/`) provides proven patterns for:
- Phase transition thresholds
- SM-2 algorithm implementation
- Question selection strategies
- Special question triggers
- Progress tracking structures

**Key Difference:** learning-ai was already web-based (Next.js + Supabase), not CLI. We adapt its logic for our architecture.

---

## System Architecture

### High-Level Flow

```
┌─────────────┐     ┌──────────────┐     ┌────────────┐
│   User      │────▶│  Learning    │────▶│  AI Tutor  │
│  Interface  │◀────│  State       │◀────│  (GPT-4.1) │
└─────────────┘     │  Machine     │     └────────────┘
                    └──────┬───────┘
                           │
                    ┌──────▼───────┐
                    │  Progress    │
                    │  Tracker     │
                    └──────┬───────┘
                           │
                    ┌──────▼───────┐
                    │   Supabase   │
                    │   Database   │
                    └──────────────┘
```

### Component Architecture

```typescript
// Server Components (Data Fetching)
app/(dashboard)/learn/[courseId]/page.tsx
  └─ Loads course + progress from Supabase
  └─ Passes to client components

// Client Components (Interactive UI)
components/learning/
  ├── learning-canvas.tsx          // Main state machine coordinator
  ├── question-card.tsx            // Question display
  ├── answer-input.tsx             // User input with validation
  ├── evaluation-card.tsx          // AI feedback display
  ├── concept-sidebar.tsx          // Progress visualization
  └── learning-header.tsx          // Navigation

// Services (Business Logic)
lib/learning/
  ├── phase-manager.ts             // Phase transition logic
  ├── question-selector.ts         // SM-2 scheduling algorithm
  ├── comprehension-evaluator.ts   // AI-based scoring
  └── progress-tracker.ts          // Auto-save and updates

// AI Integration (Vercel AI SDK 5)
lib/ai/
  ├── learning-tutor.ts            // streamText for questions
  ├── evaluation-service.ts        // generateObject for scoring
  └── prompts/ (existing)          // 13 phase-specific prompts
```

### Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | Next.js 15.5.4 + React 19 | Server + Client Components |
| **UI** | shadcn/ui + Tailwind v4 | Component library |
| **State** | React useReducer + Context | Learning state machine |
| **AI** | Vercel AI SDK 5 (streamText, generateObject) | Question generation + evaluation |
| **Database** | Supabase PostgreSQL | Progress persistence |
| **Real-time** | AI SDK streaming | Instant feedback |

---

## Learning Flow Requirements

### FR-LF-1: Core Learning Loop

**Priority:** P0 (Critical)

**User Story:**
> As a learner, I want to answer AI-generated questions and receive immediate feedback so that I can learn efficiently.

**Flow:**
```
1. System presents question → User reads
2. User types answer → System validates length
3. User submits → System evaluates comprehension
4. System shows feedback → User reviews
5. User continues → Return to step 1
```

**Acceptance Criteria:**
- [ ] Question loads within 2 seconds
- [ ] Answer input supports markdown preview
- [ ] Evaluation completes within 3 seconds
- [ ] Feedback streams in with typewriter effect
- [ ] Progress auto-saves after each question

**Implementation:**

```typescript
// learning-canvas.tsx
type LearningState =
  | { status: 'loading' }
  | { status: 'question'; data: QuestionData }
  | { status: 'evaluating'; userAnswer: string }
  | { status: 'feedback'; evaluation: EvaluationData }
  | { status: 'concept-complete' };

function LearningCanvas({ courseId, initialProgress }: Props) {
  const [state, dispatch] = useReducer(learningReducer, initialState);

  const handleSubmit = async (answer: string) => {
    dispatch({ type: 'EVALUATE', answer });

    // Call AI evaluation service
    const evaluation = await evaluateAnswer({
      question: state.data.question,
      userAnswer: answer,
      phase: progress.current_phase,
      conceptName: progress.current_concept,
    });

    dispatch({ type: 'SHOW_FEEDBACK', evaluation });

    // Auto-save progress
    await updateProgress({
      courseId,
      comprehension: evaluation.score,
      phase: progress.current_phase,
      concept: progress.current_concept,
    });
  };

  // Render based on state.status
}
```

**Reference:** `/Users/silasrhyneer/Code/learning-ai/src/phases/`

---

### FR-LF-2: Question Types by Phase

**Priority:** P0 (Critical)

**Requirement:**
System MUST generate phase-appropriate questions using correct prompts.

**Question Types:**

| Phase | Question Type | Prompt File | Example |
|-------|--------------|-------------|---------|
| **High-Level** | Overview questions | `highLevel.ts` | "What are the foundational concepts of wine tasting?" |
| **Concept-Learning** | Deep understanding | `conceptLearning.ts` | "Explain how tannins affect wine structure." |
| **Memorization** | Flashcard recall | `memorization/flashcard.ts` | "What are the characteristics of Chardonnay?" |
| **Memorization (Special)** | Elaboration | `memorization/elaboration.ts` | "Why do certain grapes thrive in cooler climates?" |
| **Memorization (Special)** | Connection | `memorization/connectionQuestion.ts` | "How does Chardonnay relate to Sauvignon Blanc in acidity?" |
| **Memorization (Special)** | High-level recall | `memorization/conceptAwareHighLevel.ts` | "Synthesize: How do growing conditions affect wine profiles?" |
| **Drawing-Connections** | Cross-concept scenarios | `connection.ts` | "A sommelier must pair wine with spicy food. Which principles apply?" |

**Implementation:**

```typescript
// lib/learning/question-selector.ts
import { highLevelPrompts, conceptLearningPrompts, flashcardPrompts, connectionPrompts } from '@/ai/prompts';

async function selectNextQuestion(
  progress: CourseProgress,
  course: CourseJSON
): Promise<QuestionData> {
  const { current_phase, current_concept, concepts_progress } = progress;

  switch (current_phase) {
    case 'high-level':
      return generateHighLevelQuestion(course, progress);

    case 'concept-learning':
      return generateConceptQuestion(current_concept, course, progress);

    case 'memorization':
      // Check if special question should be asked
      const shouldAskSpecial = determineSpecialQuestion(progress, current_concept);
      if (shouldAskSpecial.type) {
        return generateSpecialQuestion(shouldAskSpecial.type, ...);
      }
      // Otherwise, use SM-2 scheduling
      return selectFlashcardItem(concepts_progress, current_concept);

    case 'drawing-connections':
      return generateConnectionScenario(course, progress);

    default:
      throw new Error(`Unknown phase: ${current_phase}`);
  }
}
```

**Reference:**
- Question generation: `/Users/silasrhyneer/Code/learning-ai/src/services/ai/generationService.ts`
- Prompt files: `/Users/silasrhyneer/Code/learning/learn-fast/src/ai/prompts/`

---

### FR-LF-3: Answer Evaluation with Comprehension Scoring

**Priority:** P0 (Critical)

**Requirement:**
System MUST evaluate user answers using AI and return a 0-1 comprehension score.

**Scoring Scale:**

| Score | Meaning | Impact |
|-------|---------|--------|
| **0.0-0.2** | No understanding | Reset SM-2 interval to 1 |
| **0.2-0.4** | Minimal grasp | Short interval (ease * 0.8) |
| **0.4-0.6** | Partial understanding | Repeat at current interval |
| **0.6-0.8** | Good understanding | Increase interval (ease * 3) |
| **0.8-1.0** | Strong mastery | Long interval (ease * 5) |

**Implementation:**

```typescript
// lib/learning/comprehension-evaluator.ts
import { generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import { flashcardPrompts } from '@/ai/prompts';
import { z } from 'zod';

const EvaluationSchema = z.object({
  comprehension: z.number().min(0).max(1),
  response: z.string(),
  targetTopic: z.string().optional(), // For concept-learning phase
});

async function evaluateAnswer(params: {
  question: string;
  userAnswer: string;
  phase: string;
  conceptName?: string;
  topics?: string[];
}): Promise<{ score: number; response: string; targetTopic?: string }> {
  const { question, userAnswer, phase, conceptName, topics } = params;

  // Select appropriate evaluation prompt
  const systemPrompt = getEvaluationPrompt(phase, conceptName, topics);

  const { object } = await generateObject({
    model: openai('gpt-4.1'),
    schema: EvaluationSchema,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'assistant', content: question },
      { role: 'user', content: userAnswer },
    ],
  });

  return {
    score: object.comprehension,
    response: object.response,
    targetTopic: object.targetTopic,
  };
}

function getEvaluationPrompt(phase: string, conceptName?: string, topics?: string[]): string {
  switch (phase) {
    case 'high-level':
      return highLevelPrompts.evaluationSystem(courseName, topics, userLevel);
    case 'concept-learning':
      return conceptLearningPrompts.evaluationSystem(conceptName, topics, [], userLevel);
    case 'memorization':
      return flashcardPrompts.evaluationSystem(conceptName, fields, userLevel);
    case 'drawing-connections':
      return connectionPrompts.evaluationSystem(courseName, userLevel);
    default:
      throw new Error(`Unknown phase: ${phase}`);
  }
}
```

**Vercel AI SDK 5 Pattern:**
- Use `generateObject` for structured evaluation (not `streamText`)
- Zod schema ensures type-safe comprehension scores
- Return both score and feedback response

**Reference:** `/Users/silasrhyneer/Code/learning-ai/src/services/ai/evaluationService.ts:274-325`

---

### FR-LF-4: Special Question Triggers

**Priority:** P1 (High)

**Requirement:**
System SHOULD ask special questions (elaboration, connection, high-level) at strategic moments to enhance retention.

**Trigger Rules (from learning-ai):**

| Comprehension | Question Type | Probability | Condition |
|--------------|---------------|-------------|-----------|
| **≤ 0.4** (Struggling) | Elaboration | **40%** | Always |
| **≤ 0.4** (Struggling) | High-Level | **20%** | Always |
| **≥ 0.8** (Mastery) | Connection | **30%** | Only if struggling items exist |
| **≥ 0.8** (Mastery) | High-Level | **20%** | Always |
| **0.4-0.8** (Medium) | High-Level | **20%** | Always |

**Maximum Frequency:** 20-30% of total interactions (probabilistic, not hard limit)

**Implementation:**

```typescript
// lib/learning/question-selector.ts
function determineSpecialQuestion(
  lastComprehension: number,
  conceptProgress: ConceptProgressTracking,
  conceptName: string
): { type: 'elaboration' | 'connection' | 'high-level' | null; targetItem?: string } {
  const random = Math.random();

  if (lastComprehension <= 0.4) {
    // Struggling - offer deeper explanation
    if (random < 0.4) return { type: 'elaboration' };
    if (random < 0.6) return { type: 'high-level' };
  } else if (lastComprehension >= 0.8) {
    // Mastery - use to teach struggling items
    const strugglingItems = getStrugglingItems(conceptProgress);
    if (strugglingItems.length > 0 && random < 0.3) {
      return { type: 'connection', targetItem: strugglingItems[0].item };
    }
    if (random < 0.5) return { type: 'high-level' };
  } else {
    // Medium performance - occasional high-level
    if (random < 0.2) return { type: 'high-level' };
  }

  return { type: null };
}

function getStrugglingItems(
  conceptProgress: ConceptProgressTracking
): Array<{ item: string; avgComprehension: number }> {
  const strugglingThreshold = 0.4; // Average comprehension ≤ 0.4

  return Object.entries(conceptProgress.itemsProgress)
    .filter(([_, progress]) => {
      const avg = progress.attempts.reduce((sum, a) => sum + a.aiResponse.comprehension, 0)
                  / progress.attempts.length;
      return avg <= strugglingThreshold;
    })
    .map(([item, progress]) => ({
      item,
      avgComprehension: progress.attempts.reduce((sum, a) => sum + a.aiResponse.comprehension, 0)
                        / progress.attempts.length,
    }))
    .sort((a, b) => a.avgComprehension - b.avgComprehension);
}
```

**Reference:** `/Users/silasrhyneer/Code/learning-ai/src/phases/memorization.ts:326-428`

---

### FR-LF-5: User Navigation and Control

**Priority:** P1 (High)

**User Stories:**
1. **Skip Question:** "As a learner, I want to skip questions I'm not ready for and come back later."
2. **Jump to Concept:** "As a learner, I want to choose which concept to study from the sidebar."
3. **Review Mode:** "As a learner, I want to review all my skipped/struggling items."
4. **"I Don't Know" Button:** "As a learner, I want to admit I don't know and see the explanation immediately."

**Navigation Controls:**

```typescript
// User actions in learning interface
interface NavigationActions {
  skipQuestion(): void;      // Skip current item, mark for later review
  skipConcept(): void;       // Skip entire concept, all items postponed
  jumpToConcept(name: string): void; // Navigate to specific concept
  iDontKnow(): void;         // Trigger explanation, score = 0
  showHint(): void;          // Show contextual hint (doesn't skip)
  reviewMode(): void;        // Enter review session for due/struggling items
}
```

**Implementation:**

```tsx
// components/learning/action-bar.tsx
function ActionBar({ onAction }: { onAction: NavigationActions }) {
  return (
    <div className="flex items-center justify-between">
      {/* Secondary Actions */}
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onAction.showHint}>
          <Lightbulb className="w-4 h-4 mr-2" />
          Hint
        </Button>
        <Button variant="outline" size="sm" onClick={onAction.skipQuestion}>
          <SkipForward className="w-4 h-4 mr-2" />
          Skip
        </Button>
      </div>

      {/* Primary Actions */}
      <div className="flex gap-2">
        <Button variant="ghost" onClick={onAction.iDontKnow}>
          <HelpCircle className="w-4 h-4 mr-2" />
          I Don't Know
        </Button>
        <Button variant="default" size="lg" onClick={onAction.submitAnswer}>
          <Check className="w-4 h-4 mr-2" />
          Submit Answer
        </Button>
      </div>
    </div>
  );
}
```

**Skip Behavior:**
- **Skip Question:** Mark item with `nextDuePosition = currentPosition + 2` (review soon)
- **Skip Concept:** Mark all items as skipped, add to review queue
- **"I Don't Know":** Immediately show explanation with comprehension = 0

**Reference:** No CLI skip logic exists; designed from UX requirements.

---

## Phase Transition Logic

### FR-PT-1: Phase Progression System

**Priority:** P0 (Critical)

**Requirement:**
System MUST transition between learning phases based on mastery thresholds.

**5-Phase System:**
```
initialization → high-level → concept-learning → memorization → drawing-connections
```

**Phase Descriptions:**

| Phase | Purpose | Duration | Completion Criteria |
|-------|---------|----------|---------------------|
| **Initialization** | Set learning goals, assess prior knowledge | 1-2 questions | User confirms readiness |
| **High-Level** | Understand big picture, background concepts | Varies | Average comprehension ≥ 0.7 (70%) |
| **Concept-Learning** | Deep dive into each concept's topics | Per concept | ALL topics ≥ 1.0 (100%) mastery |
| **Memorization** | Flashcard review with spaced repetition | Per concept | ALL items ≥ 2 successful recalls |
| **Drawing-Connections** | Synthesis across concepts | 5-10 scenarios | Complete all connection scenarios |

### FR-PT-2: Mastery Thresholds (learning-ai values)

**Priority:** P0 (Critical)

**Thresholds:**

| Transition | Metric | Threshold | Reference |
|-----------|--------|-----------|-----------|
| **High-Level → Concept-Learning** | Average topic comprehension | **≥ 0.7** (70%) | `route.ts:295` |
| **Concept-Learning → Memorization** | Per-topic comprehension | **1.0** (100%) for ALL topics | `courseManager.ts:291` |
| **Memorization → Next Concept** | Success count per item | **≥ 2** correct recalls | `courseManager.ts:224` |
| **All Concepts → Drawing-Connections** | All concepts complete | Memorization phase done | Manual |
| **Drawing-Connections → Complete** | All scenarios answered | User completes all | Manual |

**Note:** learning-ai used a 0-5 scale. We convert:
- learning-ai 3.5/5 = 0.7 (70%) in our 0-1 scale
- learning-ai 5/5 = 1.0 (100%) in our 0-1 scale
- learning-ai 4/5 = 0.8 (80%) in our 0-1 scale

**Implementation:**

```typescript
// lib/learning/phase-manager.ts
async function checkPhaseTransition(
  progress: CourseProgress,
  course: CourseJSON
): Promise<{ shouldTransition: boolean; nextPhase?: string; reason?: string }> {
  const { current_phase, current_concept, concepts_progress } = progress;

  switch (current_phase) {
    case 'high-level': {
      // Calculate average comprehension across all high-level topics
      const topics = course.backgroundKnowledge || course.concepts.flatMap(c => c['high-level']);
      const avgComprehension = calculateAverageComprehension(concepts_progress, topics);

      if (avgComprehension >= 0.7) {
        return {
          shouldTransition: true,
          nextPhase: 'concept-learning',
          reason: `High-level mastery: ${(avgComprehension * 100).toFixed(0)}%`,
        };
      }
      break;
    }

    case 'concept-learning': {
      // Check if ALL topics in current concept are mastered (1.0)
      const concept = course.concepts.find(c => c.name === current_concept);
      const unmasteredTopics = getUnmasteredTopics(
        concepts_progress[current_concept],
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
        concepts_progress[current_concept]
      );

      if (unmasteredItems.length === 0) {
        // Move to next concept or drawing-connections
        const currentIndex = course.concepts.findIndex(c => c.name === current_concept);
        const hasMoreConcepts = currentIndex < course.concepts.length - 1;

        return {
          shouldTransition: true,
          nextPhase: hasMoreConcepts ? 'concept-learning' : 'drawing-connections',
          reason: hasMoreConcepts
            ? `Concept complete, moving to next`
            : `All concepts complete, synthesizing`,
        };
      }
      break;
    }

    case 'drawing-connections': {
      // Check if all connection scenarios answered
      const scenariosComplete = checkConnectionsComplete(progress);

      if (scenariosComplete) {
        return {
          shouldTransition: true,
          nextPhase: 'complete',
          reason: 'Course complete! 🎉',
        };
      }
      break;
    }
  }

  return { shouldTransition: false };
}

function calculateAverageComprehension(
  conceptsProgress: Record<string, ConceptProgressTracking>,
  topics: string[]
): number {
  const scores = topics.map(topic => {
    // Find topic in any concept's topicProgress
    for (const conceptProgress of Object.values(conceptsProgress)) {
      if (conceptProgress.topicProgress[topic]) {
        return conceptProgress.topicProgress[topic].currentComprehension;
      }
    }
    return 0; // Not yet covered
  });

  return scores.reduce((sum, score) => sum + score, 0) / scores.length;
}

function getUnmasteredTopics(
  conceptProgress: ConceptProgressTracking,
  allTopics: string[]
): string[] {
  const threshold = 1.0; // 100% mastery required

  return allTopics.filter(topic => {
    const topicProgress = conceptProgress.topicProgress[topic];
    return !topicProgress || topicProgress.currentComprehension < threshold;
  });
}

function getUnmasteredItems(
  conceptProgress: ConceptProgressTracking
): string[] {
  const minSuccessCount = 2;

  return Object.entries(conceptProgress.itemsProgress)
    .filter(([_, progress]) => progress.successCount < minSuccessCount)
    .map(([item, _]) => item);
}
```

**Reference:**
- High-level threshold: `/Users/silasrhyneer/Code/learning-ai/src/app/api/sessions/[id]/route.ts:293-298`
- Concept-learning threshold: `/Users/silasrhyneer/Code/learning-ai/src/services/courseManager.ts:278-297`
- Memorization threshold: `/Users/silasrhyneer/Code/learning-ai/src/services/courseManager.ts:219-239`

---

### FR-PT-3: Automatic Phase Updates

**Priority:** P0 (Critical)

**Requirement:**
System MUST automatically update `course_progress.current_phase` when thresholds are met.

**Implementation:**

```typescript
// After each question's comprehension is recorded
async function recordComprehensionAndCheckTransition(params: {
  courseId: string;
  comprehension: number;
  targetTopic?: string;
  targetItem?: string;
}): Promise<{ transitioned: boolean; newPhase?: string }> {
  // 1. Record comprehension in concepts_progress
  await updateConceptsProgress(...);

  // 2. Check if phase transition should occur
  const progress = await getProgress(courseId);
  const course = await getCourse(courseId);
  const transitionCheck = await checkPhaseTransition(progress, course);

  // 3. If should transition, update current_phase
  if (transitionCheck.shouldTransition) {
    await supabase
      .from('course_progress')
      .update({
        current_phase: transitionCheck.nextPhase,
        last_accessed_at: new Date().toISOString(),
      })
      .eq('course_id', courseId);

    return { transitioned: true, newPhase: transitionCheck.nextPhase };
  }

  return { transitioned: false };
}
```

**User Experience:**
When phase transition occurs, show celebration modal:
```tsx
<Dialog open={transitioned}>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Phase Complete! 🎉</DialogTitle>
      <DialogDescription>
        {transitionReason}
      </DialogDescription>
    </DialogHeader>
    <div className="space-y-4">
      <p>Ready for the next phase: <strong>{newPhase}</strong></p>
      <Button onClick={() => setTransitioned(false)}>
        Continue Learning
      </Button>
    </div>
  </DialogContent>
</Dialog>
```

---

## SM-2 Spaced Repetition

### FR-SR-1: SM-2 Algorithm Implementation

**Priority:** P0 (Critical)

**Requirement:**
System MUST implement SM-2 algorithm for flashcard scheduling during memorization phase.

**SM-2 Parameters (from learning-ai):**

```typescript
const SM2_CONFIG = {
  MIN_EASE_FACTOR: 1.3,
  MAX_EASE_FACTOR: 4.0,
  INITIAL_EASE_FACTOR: 2.5,

  // Interval multipliers based on comprehension
  INTERVAL_MULTIPLIERS: {
    VERY_POOR: 1,           // Comprehension ≤ 0.2
    POOR: 0.8,              // Comprehension 0.2-0.4
    MEDIUM: 1.0,            // Comprehension 0.4-0.6
    GOOD: 3.0,              // Comprehension 0.6-0.8
    PERFECT: 5.0,           // Comprehension 0.8-1.0
  },

  // Ease factor adjustments
  EASE_ADJUSTMENTS: {
    VERY_POOR: 0.8,         // 20% penalty
    POOR: 0.85,             // 15% penalty
    PERFECT: 1.15,          // 15% bonus
  },
};
```

**Implementation:**

```typescript
// lib/learning/sm2-scheduler.ts
interface SM2Update {
  easeFactor: number;
  interval: number;
  nextDuePosition: number;
  successCount: number;
}

function updateSM2Schedule(
  currentSchedule: FlashcardSchedule,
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

  // 4. Update success count
  const successCount = comprehension >= 0.8
    ? currentSchedule.successCount + 1
    : 0; // Reset on failure

  return {
    easeFactor: newEaseFactor,
    interval: newInterval,
    nextDuePosition,
    successCount,
  };
}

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
```

**Reference:** `/Users/silasrhyneer/Code/learning-ai/src/phases/memorization.ts:156-180`

---

### FR-SR-2: Item Selection Algorithm

**Priority:** P0 (Critical)

**Requirement:**
System MUST select next flashcard item based on due position and priority.

**Selection Priority:**
1. **Overdue items first** (nextDuePosition ≤ currentGlobalPosition)
2. Sort by nextDuePosition ascending (most overdue first)
3. If no overdue, select item with earliest nextDuePosition
4. Never select items with successCount ≥ 2 (already mastered)

**Implementation:**

```typescript
// lib/learning/sm2-scheduler.ts
function selectNextFlashcardItem(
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
```

**Reference:** `/Users/silasrhyneer/Code/learning-ai/src/phases/memorization.ts:130-154`

---

### FR-SR-3: Global Position Counter

**Priority:** P0 (Critical)

**Requirement:**
System MUST maintain a global position counter per concept that increments after each flashcard interaction.

**Purpose:**
- Position-based scheduling (instead of time-based)
- Tracks learning progress through the concept
- Used to determine when items are "due"

**Implementation:**

```typescript
// Update after each flashcard answer
async function recordFlashcardAttempt(params: {
  courseId: string;
  conceptName: string;
  item: string;
  userAnswer: string;
  comprehension: number;
}): Promise<void> {
  const { courseId, conceptName, item, userAnswer, comprehension } = params;

  // 1. Get current progress
  const progress = await getProgress(courseId);
  const conceptProgress = progress.concepts_progress[conceptName];

  // 2. Increment global position
  conceptProgress.globalPositionCounter += 1;
  const currentPosition = conceptProgress.globalPositionCounter;

  // 3. Update item's SM-2 schedule
  const itemProgress = conceptProgress.itemsProgress[item];
  const sm2Update = updateSM2Schedule(
    {
      easeFactor: itemProgress.easeFactor,
      interval: itemProgress.interval,
      nextDuePosition: itemProgress.nextDuePosition,
      successCount: itemProgress.successCount,
    },
    comprehension,
    currentPosition
  );

  // 4. Record attempt
  itemProgress.attempts.push({
    question: `What are the characteristics of ${item}?`,
    userAnswer,
    aiResponse: { comprehension, response: '...' },
    timestamp: new Date(),
  });

  // 5. Update SM-2 metadata
  itemProgress.easeFactor = sm2Update.easeFactor;
  itemProgress.interval = sm2Update.interval;
  itemProgress.lastReviewPosition = currentPosition;
  itemProgress.nextDuePosition = sm2Update.nextDuePosition;
  itemProgress.successCount = sm2Update.successCount;

  // 6. Save to database
  await supabase
    .from('course_progress')
    .update({
      concepts_progress: progress.concepts_progress,
      last_accessed_at: new Date().toISOString(),
    })
    .eq('course_id', courseId);
}
```

**Reference:** `/Users/silasrhyneer/Code/learning-ai/src/services/courseManager.ts:417-428`

---

## Progress Tracking

### FR-PR-1: Auto-Save After Each Interaction

**Priority:** P0 (Critical)

**Requirement:**
System MUST automatically save progress after every question is answered.

**What to Save:**
```typescript
interface ProgressUpdate {
  // Phase tracking
  current_phase: string;
  current_concept: string;

  // Detailed progress per concept
  concepts_progress: {
    [conceptName: string]: {
      globalPositionCounter: number;
      itemsProgress: Record<string, ItemProgress>;
      topicProgress: Record<string, TopicProgress>;
      specialQuestionsAsked: SpecialQuestion[];
    };
  };

  // Performance metrics
  performance: {
    comprehension_scores: number[];
    flashcard_accuracy: number;
    time_spent: number;
  };

  // Session continuity
  session_memory: {
    messages: Array<{ role: string; content: string }>;
    context: unknown;
  };

  // Timestamps
  last_accessed_at: string; // ISO 8601
}
```

**Implementation:**

```typescript
// lib/learning/progress-tracker.ts
async function autoSaveProgress(params: {
  courseId: string;
  comprehension: number;
  targetTopic?: string;
  targetItem?: string;
  userAnswer: string;
  aiResponse: string;
}): Promise<void> {
  const { courseId, comprehension, targetTopic, targetItem, userAnswer, aiResponse } = params;

  // 1. Load current progress
  const progress = await getProgress(courseId);
  const { current_phase, current_concept, concepts_progress, performance } = progress;

  // 2. Update concepts_progress based on phase
  if (current_phase === 'concept-learning' && targetTopic) {
    updateTopicProgress(concepts_progress[current_concept], targetTopic, {
      question: '...',
      userAnswer,
      aiResponse: { comprehension, response: aiResponse, targetTopic },
      timestamp: new Date(),
    });
  } else if (current_phase === 'memorization' && targetItem) {
    await recordFlashcardAttempt({
      courseId,
      conceptName: current_concept,
      item: targetItem,
      userAnswer,
      comprehension,
    });
    return; // recordFlashcardAttempt handles saving
  }

  // 3. Update performance metrics
  performance.comprehension_scores.push(comprehension);
  performance.flashcard_accuracy = calculateAccuracy(performance.comprehension_scores);
  performance.time_spent += calculateTimeSpent(lastSaveTimestamp, now);

  // 4. Update session_memory
  const session_memory = {
    messages: [
      ...progress.session_memory.messages,
      { role: 'user', content: userAnswer },
      { role: 'assistant', content: aiResponse },
    ].slice(-20), // Keep last 20 messages
    context: null,
  };

  // 5. Save to database
  await supabase
    .from('course_progress')
    .update({
      concepts_progress,
      performance,
      session_memory,
      last_accessed_at: new Date().toISOString(),
    })
    .eq('course_id', courseId);
}

function calculateAccuracy(scores: number[]): number {
  if (scores.length === 0) return 0;
  const successCount = scores.filter(s => s >= 0.8).length;
  return (successCount / scores.length) * 100;
}
```

**Frequency:** After EVERY question, not batched.

---

### FR-PR-2: Progress Visualization

**Priority:** P1 (High)

**Requirement:**
System SHOULD display real-time progress indicators in the UI.

**Progress Metrics:**

```typescript
interface ProgressMetrics {
  // Overall course
  overallProgress: number;        // 0-100%
  courseCompletion: string;       // "47% complete"
  estimatedTimeRemaining: string; // "12h remaining"

  // Per concept
  conceptMastery: number;         // 0-100%
  flashcardsDue: number;          // Count of items with nextDuePosition ≤ now
  lastReviewed: string;           // "2 hours ago"

  // Session stats
  todayTime: number;              // Minutes
  questionsAnswered: number;      // Count
  avgAccuracy: number;            // 0-100%
  currentStreak: number;          // Days
}
```

**Implementation:**

```tsx
// components/learning/concept-sidebar.tsx
function ConceptProgressCard({ concept, progress }: Props) {
  const conceptProgress = progress.concepts_progress[concept.name];
  const mastery = calculateConceptMastery(conceptProgress);
  const dueCount = countDueFlashcards(conceptProgress);

  return (
    <Card className={cn(
      "cursor-pointer transition-all hover:shadow-md",
      mastery >= 90 && "border-green-500",
      mastery >= 70 && mastery < 90 && "border-blue-500",
      mastery < 40 && "border-red-500"
    )}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          {concept.name}
          {mastery >= 90 && <Check className="text-green-500" />}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {/* Circular progress ring */}
          <div className="flex items-center gap-4">
            <CircularProgress value={mastery} />
            <div>
              <p className="text-sm font-medium">{mastery}% Mastered</p>
              {dueCount > 0 && (
                <p className="text-xs text-muted-foreground">
                  {dueCount} flashcards due
                </p>
              )}
            </div>
          </div>

          {/* Topics mastery bar */}
          <div className="space-y-1">
            {concept['high-level'].map(topic => {
              const topicProgress = conceptProgress?.topicProgress[topic];
              const topicMastery = topicProgress?.currentComprehension || 0;
              return (
                <div key={topic} className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${topicMastery * 100}%` }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {Math.round(topicMastery * 100)}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function calculateConceptMastery(conceptProgress: ConceptProgressTracking): number {
  if (!conceptProgress) return 0;

  // Average of topic comprehension and item success rates
  const topicScores = Object.values(conceptProgress.topicProgress)
    .map(t => t.currentComprehension);
  const avgTopicMastery = topicScores.length > 0
    ? topicScores.reduce((sum, s) => sum + s, 0) / topicScores.length
    : 0;

  const itemScores = Object.values(conceptProgress.itemsProgress)
    .map(i => i.successCount >= 2 ? 1.0 : i.successCount / 2);
  const avgItemMastery = itemScores.length > 0
    ? itemScores.reduce((sum, s) => sum + s, 0) / itemScores.length
    : 0;

  return Math.round(((avgTopicMastery + avgItemMastery) / 2) * 100);
}

function countDueFlashcards(conceptProgress: ConceptProgressTracking): number {
  if (!conceptProgress) return 0;

  const currentPosition = conceptProgress.globalPositionCounter;
  return Object.values(conceptProgress.itemsProgress)
    .filter(item =>
      item.nextDuePosition <= currentPosition &&
      item.successCount < 2
    ).length;
}
```

---

## User Experience Design

### FR-UX-1: Component Structure

**Priority:** P0 (Critical)

**Main Components:**

```
app/(dashboard)/learn/[courseId]/page.tsx
  ↓
<LearningPage>
  <LearningHeader>                      // Top navigation
    <CourseTitle />
    <PhaseIndicator />
    <GlobalProgress />
  </LearningHeader>

  <div className="flex">
    <ConceptSidebar>                    // Left sidebar (desktop)
      <PhaseDisplay />
      <ConceptList>
        <ConceptCard[] />
      </ConceptList>
      <SessionStats />
    </ConceptSidebar>

    <LearningCanvas>                    // Main content
      {state.status === 'loading' && <LoadingState />}
      {state.status === 'question' && (
        <QuestionCard>
          <QuestionHeader />
          <QuestionContent />
          <HintSection />
          <AnswerInput />
          <ActionBar />
        </QuestionCard>
      )}
      {state.status === 'feedback' && (
        <EvaluationCard>
          <ComprehensionScore />
          <AIFeedback />
          <ContinueButton />
        </EvaluationCard>
      )}
      {state.status === 'concept-complete' && (
        <ConceptCompletion>
          <ConfettiAnimation />
          <MasteryStats />
          <NextConceptPreview />
        </ConceptCompletion>
      )}
    </LearningCanvas>
  </div>
</LearningPage>
```

### FR-UX-2: State Machine

**Priority:** P0 (Critical)

**Learning States:**

```typescript
type LearningState =
  | { status: 'loading' }
  | { status: 'question'; data: QuestionData; hint?: string }
  | { status: 'evaluating'; userAnswer: string }
  | { status: 'feedback'; evaluation: EvaluationData }
  | { status: 'concept-complete'; stats: ConceptStats }
  | { status: 'phase-transition'; from: string; to: string }
  | { status: 'error'; error: Error };

type LearningAction =
  | { type: 'LOAD_QUESTION'; question: QuestionData }
  | { type: 'SUBMIT_ANSWER'; answer: string }
  | { type: 'SHOW_FEEDBACK'; evaluation: EvaluationData }
  | { type: 'CONTINUE' }
  | { type: 'SKIP_QUESTION' }
  | { type: 'I_DONT_KNOW' }
  | { type: 'SHOW_HINT'; hint: string }
  | { type: 'CONCEPT_COMPLETE'; stats: ConceptStats }
  | { type: 'PHASE_TRANSITION'; from: string; to: string }
  | { type: 'ERROR'; error: Error };

function learningReducer(state: LearningState, action: LearningAction): LearningState {
  switch (action.type) {
    case 'LOAD_QUESTION':
      return { status: 'question', data: action.question };
    case 'SUBMIT_ANSWER':
      return { status: 'evaluating', userAnswer: action.answer };
    case 'SHOW_FEEDBACK':
      return { status: 'feedback', evaluation: action.evaluation };
    case 'CONTINUE':
      return { status: 'loading' };
    case 'CONCEPT_COMPLETE':
      return { status: 'concept-complete', stats: action.stats };
    case 'PHASE_TRANSITION':
      return { status: 'phase-transition', from: action.from, to: action.to };
    case 'ERROR':
      return { status: 'error', error: action.error };
    default:
      return state;
  }
}
```

### FR-UX-3: Responsive Design

**Priority:** P1 (High)

**Breakpoints:**
- Desktop: ≥1024px (sidebar always visible)
- Tablet: 768px-1023px (sidebar as slide-out sheet)
- Mobile: <768px (sidebar as bottom drawer)

**Mobile Optimizations:**
- Larger touch targets (minimum 48px)
- Simplified header (hamburger menu)
- Bottom sticky progress bar
- Buttons stack vertically if needed
- Auto-zoom prevention on input focus

### FR-UX-4: Accessibility

**Priority:** P1 (High)

**Requirements:**
- [ ] WCAG AA compliance (4.5:1 contrast ratio)
- [ ] Full keyboard navigation
- [ ] Screen reader announcements for state changes
- [ ] Focus management (auto-focus answer field)
- [ ] Skip links for keyboard-only users
- [ ] Reduced motion support

**Keyboard Shortcuts:**
- `Enter`: Submit answer / Continue
- `Ctrl+Enter`: Explicit submit (from within textarea)
- `Escape`: Close modals, clear focus
- `Ctrl+H`: Show hint
- `Ctrl+S`: Skip question

---

## API Specifications

### API-1: POST /api/courses/[courseId]/learn

**Purpose:** Stream AI-generated questions and handle user interactions

**Request:**
```typescript
{
  action: 'get-question' | 'submit-answer';
  phase: string;
  concept?: string;
  userAnswer?: string;
  context?: {
    moduleIndex: number; // Legacy, can be removed
    lessonIndex: number; // Legacy, can be removed
  };
}
```

**Response (Streaming):**
```typescript
// For 'get-question' action
{
  question: string;
  questionType: 'high-level' | 'concept' | 'flashcard' | 'elaboration' | 'connection' | 'synthesis';
  targetTopic?: string;
  targetItem?: string;
  hint?: string;
}

// For 'submit-answer' action (streaming AI evaluation)
stream: {
  comprehension: number; // Final score
  response: string;      // Streamed feedback
  targetTopic?: string;
}
```

**Implementation:**

```typescript
// app/api/courses/[courseId]/learn/route.ts
export async function POST(
  request: Request,
  { params }: { params: { courseId: string } }
) {
  const { action, phase, concept, userAnswer } = await request.json();

  // Get course and progress
  const course = await getCourse(params.courseId);
  const progress = await getProgress(params.courseId);

  if (action === 'get-question') {
    // Generate next question using question-selector
    const question = await selectNextQuestion(progress, course);

    return NextResponse.json({ data: question });
  }

  if (action === 'submit-answer') {
    // Evaluate answer using comprehension-evaluator
    const evaluation = await evaluateAnswer({
      question: progress.lastQuestion,
      userAnswer,
      phase: progress.current_phase,
      conceptName: progress.current_concept,
    });

    // Auto-save progress
    await autoSaveProgress({
      courseId: params.courseId,
      comprehension: evaluation.score,
      targetTopic: evaluation.targetTopic,
      userAnswer,
      aiResponse: evaluation.response,
    });

    // Check phase transition
    const transitionCheck = await checkPhaseTransition(progress, course);

    // Stream response
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(JSON.stringify({
          comprehension: evaluation.score,
          response: evaluation.response,
          targetTopic: evaluation.targetTopic,
          transitioned: transitionCheck.shouldTransition,
          newPhase: transitionCheck.nextPhase,
        }));
        controller.close();
      },
    });

    return new Response(stream, {
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
```

### API-2: PATCH /api/courses/[courseId]/progress

**Purpose:** Manually update progress (existing, keep as-is)

**Request:**
```typescript
{
  current_module?: number;
  current_lesson?: number;
  current_phase?: string;
  current_concept?: string;
  concepts_progress?: Record<string, ConceptProgressTracking>;
  performance?: {
    comprehensionScores?: number[];
    flashcardAccuracy?: number;
    timeSpent?: number;
  };
  session_memory?: {
    messages: TutorMessage[];
    context: unknown;
  };
}
```

**Response:**
```typescript
{
  data: {
    progress: CourseProgress;
  };
  message: "Progress updated successfully";
}
```

---

## Data Models

### Type Definitions

**Already Defined (Keep as-is):**
- `CourseJSON` - `/Users/silasrhyneer/Code/learning/learn-fast/src/types/course.ts:22-33`
- `ConceptProgressTracking` - `/Users/silasrhyneer/Code/learning/learn-fast/src/types/course.ts:213-219`
- `ItemProgress` - `/Users/silasrhyneer/Code/learning/learn-fast/src/types/course.ts:173-181`
- `TopicProgress` - `/Users/silasrhyneer/Code/learning/learn-fast/src/types/course.ts:196-200`
- `FlashcardAttempt` - `/Users/silasrhyneer/Code/learning/learn-fast/src/types/course.ts:162-170`

**New Types Needed:**

```typescript
// lib/learning/types.ts
export interface QuestionData {
  question: string;
  questionType: 'high-level' | 'concept' | 'flashcard' | 'elaboration' | 'connection' | 'synthesis';
  targetTopic?: string;      // For concept-learning phase
  targetItem?: string;        // For memorization phase
  hint?: string;              // Optional hint
  fields?: string[];          // For flashcard questions (e.g., ["Varietal", "Region"])
}

export interface EvaluationData {
  score: number;              // 0-1 comprehension score
  response: string;           // AI feedback
  targetTopic?: string;       // Topic this answer addressed
  keyInsights?: string[];     // Highlighted points
  relatedConcepts?: string[]; // Cross-references
}

export interface ConceptStats {
  conceptName: string;
  mastery: number;            // 0-100%
  questionsCompleted: number;
  flashcardsMastered: number;
  itemsNeedReview: number;
  timeSpent: number;          // Minutes
}

export interface FlashcardSchedule {
  item: string;
  easeFactor: number;
  interval: number;
  duePosition: number;
  successCount: number;
}
```

### Database Schema

**Existing (No changes needed):**
```sql
-- courses table
CREATE TABLE courses (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  directory_path TEXT,
  course_data JSONB NOT NULL,  -- CourseJSON
  metadata JSONB NOT NULL,     -- CourseMetadata
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- course_progress table
CREATE TABLE course_progress (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL,
  course_id UUID NOT NULL,
  current_module INTEGER DEFAULT 0,
  current_lesson INTEGER DEFAULT 0,
  current_phase TEXT,           -- 'initialization' | 'high-level' | 'concept-learning' | 'memorization' | 'drawing-connections'
  current_concept TEXT,
  concepts_progress JSONB,      -- Record<string, ConceptProgressTracking>
  session_memory JSONB,         -- { messages, context }
  performance JSONB,            -- { comprehension_scores, flashcard_accuracy, time_spent }
  last_accessed_at TIMESTAMPTZ DEFAULT NOW(),
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);
```

**Helper Functions (Existing):**
- `get_due_flashcard_items(concept_name, concepts_progress_data, current_position)` → JSON
- `get_concept_comprehension(concept_name, concepts_progress_data)` → number
- `get_course_progress_percentage(concepts_progress_data, total_concepts)` → number

---

## Implementation Roadmap

### Phase 1: Core Learning Flow (2 weeks)

**Priority:** P0 (MVP)

**Tasks:**
1. ✅ Learning state machine
   - [ ] Create `learning-canvas.tsx` with useReducer
   - [ ] Implement state transitions
   - [ ] Add error boundaries

2. ✅ Question generation
   - [ ] Create `question-selector.ts` service
   - [ ] Implement phase-specific selection logic
   - [ ] Integrate with existing prompts

3. ✅ Answer evaluation
   - [ ] Create `comprehension-evaluator.ts` service
   - [ ] Implement AI-based scoring with `generateObject`
   - [ ] Map 0-5 scale to 0-1 scale

4. ✅ Progress auto-save
   - [ ] Create `progress-tracker.ts` service
   - [ ] Auto-save after each question
   - [ ] Update `concepts_progress` JSONB

**Success Criteria:**
- User can answer questions and receive feedback
- Progress saves automatically
- Comprehension scores recorded

### Phase 2: Phase Transitions & SM-2 (2 weeks)

**Priority:** P0 (Critical)

**Tasks:**
1. ✅ Phase transition logic
   - [ ] Create `phase-manager.ts` service
   - [ ] Implement threshold checks
   - [ ] Auto-update `current_phase`

2. ✅ SM-2 spaced repetition
   - [ ] Create `sm2-scheduler.ts` service
   - [ ] Implement ease factor updates
   - [ ] Implement interval calculation
   - [ ] Implement item selection algorithm

3. ✅ Global position counter
   - [ ] Track position per concept
   - [ ] Increment after each flashcard
   - [ ] Use for due date calculations

**Success Criteria:**
- Phases transition automatically at thresholds
- Flashcards scheduled with SM-2
- Items presented in optimal order

### Phase 3: Special Questions & UX Polish (1 week)

**Priority:** P1 (High)

**Tasks:**
1. ✅ Special question triggers
   - [ ] Implement elaboration questions
   - [ ] Implement connection questions
   - [ ] Implement high-level synthesis

2. ✅ UI components
   - [ ] Build `question-card.tsx`
   - [ ] Build `evaluation-card.tsx`
   - [ ] Build `concept-sidebar.tsx`
   - [ ] Build `learning-header.tsx`

3. ✅ Progress visualization
   - [ ] Circular progress rings
   - [ ] Due flashcard badges
   - [ ] Session stats

**Success Criteria:**
- Special questions appear at right moments
- UI is polished and responsive
- Progress clearly visible

### Phase 4: Navigation & Controls (1 week)

**Priority:** P1 (High)

**Tasks:**
1. ✅ Skip functionality
   - [ ] Skip question button
   - [ ] Skip concept feature
   - [ ] Update SM-2 schedules

2. ✅ "I Don't Know" button
   - [ ] Show immediate explanation
   - [ ] Record comprehension = 0
   - [ ] Schedule for near-term review

3. ✅ Hint system
   - [ ] Inline hint display
   - [ ] Contextual hints per question type

4. ✅ Concept navigation
   - [ ] Click concept to jump
   - [ ] Lock/unlock based on prerequisites

**Success Criteria:**
- Users can skip and navigate freely
- Skipped items return in review
- "I don't know" provides helpful explanations

### Phase 5: Mobile & Accessibility (1 week)

**Priority:** P2 (Nice-to-have)

**Tasks:**
1. ✅ Responsive design
   - [ ] Mobile sidebar (bottom drawer)
   - [ ] Tablet layout (slide-out sheet)
   - [ ] Touch-optimized buttons

2. ✅ Accessibility
   - [ ] Keyboard navigation
   - [ ] Screen reader support
   - [ ] Focus management
   - [ ] WCAG AA compliance

**Success Criteria:**
- Works on all device sizes
- Fully keyboard accessible
- Passes accessibility audit

---

## Appendix

### Reference Files

**Investigation Results:**
- Phase transition logic: Agent investigation output above
- Session flow analysis: Agent investigation output above
- UX design: Agent design output above

**Existing Codebase:**
- Types: `/Users/silasrhyneer/Code/learning/learn-fast/src/types/course.ts`
- Database: `/Users/silasrhyneer/Code/learning/learn-fast/src/types/database.types.ts`
- Prompts: `/Users/silasrhyneer/Code/learning/learn-fast/src/ai/prompts/`
- Current page: `/Users/silasrhyneer/Code/learning/learn-fast/src/app/(dashboard)/learn/[courseId]/page.tsx`

**Reference Implementation:**
- learning-ai services: `/Users/silasrhyneer/Code/learning-ai/src/services/`
- learning-ai phases: `/Users/silasrhyneer/Code/learning-ai/src/phases/`

### Glossary

- **Phase:** One of 5 learning stages (initialization → high-level → concept-learning → memorization → drawing-connections)
- **Concept:** A major learning unit with high-level topics and memorization items
- **Topic:** A high-level understanding point within a concept
- **Item:** A flashcard memorization piece (e.g., "Chardonnay")
- **Comprehension Score:** 0-1 AI-evaluated understanding level
- **Ease Factor:** SM-2 metric (1.3-4.0) indicating item difficulty/mastery
- **Interval:** Number of positions until next review
- **Global Position:** Running counter of flashcards seen in a concept
- **Due Position:** Position when item should be reviewed next
- **Special Question:** Elaboration, connection, or synthesis question for deeper learning

---

**End of Document**
