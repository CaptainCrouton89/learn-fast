# Evaluation and Grading System Analysis

**Investigation Date:** 2025-10-09
**Codebase:** learn-fast (Next.js 15 + React 19 + TypeScript)
**Related Systems:** learning-ai (original evaluation service)

---

## Executive Summary

The evaluation system is a sophisticated AI-powered assessment framework that scores user answers on a **0-1 scale** (0-100%) and provides adaptive feedback. It combines:

1. **AI-based comprehension evaluation** using GPT-4.1
2. **SM-2 spaced repetition algorithm** for flashcard scheduling
3. **Phase-based transition logic** for learning progression
4. **Multi-tier scoring thresholds** for granular assessment

The system operates across **5 learning phases**, each with distinct evaluation criteria and success thresholds.

---

## Core Components

### 1. Comprehension Evaluator
**File:** `/Users/silasrhyneer/Code/learning/learn-fast/src/lib/learning/comprehension-evaluator.ts`

#### Purpose
Evaluates user answers using AI and returns a structured comprehension score (0-1 scale).

#### Key Function: `evaluateAnswer()`

```typescript
export async function evaluateAnswer(params: {
  question: string;
  userAnswer: string;
  phase: string;
  courseName: string;
  conceptName?: string;
  topics?: string[];
  fields?: string[];
}): Promise<EvaluationData>
```

**Returns:**
```typescript
interface EvaluationData {
  score: number;              // 0-1 comprehension score
  response: string;           // AI feedback
  targetTopic?: string;       // Topic addressed (concept-learning phase)
  keyInsights?: string[];     // Highlighted points
  relatedConcepts?: string[]; // Cross-references
}
```

#### Scoring Scale

| Range | Category | Description | SM-2 Impact |
|-------|----------|-------------|-------------|
| 0.0-0.2 | **No Understanding** | Incorrect or "I don't know" | Reset interval to 1 |
| 0.2-0.4 | **Minimal Grasp** | Some recognition, major gaps | Short interval, ease × 0.8 |
| 0.4-0.6 | **Partial Understanding** | Partially correct | Repeat current interval |
| 0.6-0.8 | **Good Understanding** | Strong with minor gaps | Increase interval, ease × 3 |
| 0.8-1.0 | **Strong Mastery** | Excellent comprehension | Long interval, ease × 5 |

#### Phase-Specific Prompts

The evaluator uses different prompts based on the current learning phase:

```typescript
function getEvaluationPrompt(
  phase: string,
  courseName: string,
  conceptName?: string,
  topics?: string[],
  fields?: string[]
): string
```

**Phase mapping:**
- `high-level` → `highLevelPrompts.evaluationSystem()`
- `concept-learning` → `conceptLearningPrompts.evaluationSystem()`
- `memorization` → `flashcardPrompts.evaluationSystem()`
- `drawing-connections` → Custom synthesis evaluation

---

### 2. Phase Manager
**File:** `/Users/silasrhyneer/Code/learning/learn-fast/src/lib/learning/phase-manager.ts`

#### Purpose
Manages progression through the 5-phase learning system based on mastery thresholds.

#### Learning Phases

```
initialization → high-level → concept-learning → memorization → drawing-connections → complete
```

#### Transition Thresholds

```typescript
export async function checkPhaseTransition(
  progress: CourseProgress,
  course: CourseJSON,
  currentConceptName?: string
): Promise<PhaseTransitionCheck>
```

| Current Phase | Transition Condition | Next Phase | Threshold |
|--------------|---------------------|------------|-----------|
| **high-level** | Average comprehension across all topics | `concept-learning` | ≥ 0.7 (70%) |
| **concept-learning** | ALL topics in current concept mastered | `memorization` | = 1.0 (100%) |
| **memorization** | ALL items have 2+ successful recalls | Next concept or `drawing-connections` | successCount ≥ 2 |
| **drawing-connections** | All scenarios answered | `complete` | Manual check |

#### Critical Transition Logic

**High-Level Phase:**
```typescript
case 'high-level': {
  const topics = course.concepts.flatMap((c) => c['high-level']);
  const avgComprehension = calculateAverageComprehension(
    concepts_progress || {},
    topics
  );

  if (avgComprehension >= 0.7) {
    return {
      shouldTransition: true,
      nextPhase: 'concept-learning',
      reason: `High-level mastery: ${(avgComprehension * 100).toFixed(0)}%`,
    };
  }
}
```

**Concept-Learning Phase:**
```typescript
case 'concept-learning': {
  const concept = course.concepts.find((c) => c.name === current_concept);
  const unmasteredTopics = getUnmasteredTopics(
    concepts_progress?.[current_concept!],
    concept['high-level']
  );

  if (unmasteredTopics.length === 0) {  // All topics = 1.0
    return {
      shouldTransition: true,
      nextPhase: 'memorization',
      reason: `All topics mastered in ${current_concept}`,
    };
  }
}
```

**Memorization Phase:**
```typescript
case 'memorization': {
  const unmasteredItems = getUnmasteredItems(
    concepts_progress?.[current_concept!]
  );

  if (unmasteredItems.length === 0) {  // All items: successCount >= 2
    const hasMoreConcepts = currentIndex < course.concepts.length - 1;

    return {
      shouldTransition: true,
      nextPhase: hasMoreConcepts ? 'concept-learning' : 'drawing-connections',
      reason: hasMoreConcepts
        ? 'Concept complete, moving to next'
        : 'All concepts complete, synthesizing',
    };
  }
}
```

---

### 3. SM-2 Spaced Repetition Scheduler
**File:** `/Users/silasrhyneer/Code/learning/learn-fast/src/lib/learning/sm2-scheduler.ts`

#### Purpose
Implements the SM-2 algorithm for optimal flashcard scheduling based on comprehension performance.

#### SM-2 Configuration

```typescript
export const SM2_CONFIG: SM2Config = {
  MIN_EASE_FACTOR: 1.3,
  MAX_EASE_FACTOR: 4.0,
  INITIAL_EASE_FACTOR: 2.5,

  INTERVAL_MULTIPLIERS: {
    VERY_POOR: 1,      // Comprehension ≤ 0.2
    POOR: 0.8,         // Comprehension 0.2-0.4
    MEDIUM: 1.0,       // Comprehension 0.4-0.6
    GOOD: 3.0,         // Comprehension 0.6-0.8
    PERFECT: 5.0,      // Comprehension 0.8-1.0
  },

  EASE_ADJUSTMENTS: {
    VERY_POOR: 0.8,    // 20% penalty
    POOR: 0.85,        // 15% penalty
    PERFECT: 1.15,     // 15% bonus
  },
};
```

#### Core Algorithm

```typescript
export function updateSM2Schedule(
  currentSchedule: {
    easeFactor: number;
    interval: number;
    nextDuePosition: number;
    successCount: number;
  },
  comprehension: number,
  globalPosition: number
): SM2Update
```

**Steps:**
1. **Update ease factor** based on comprehension quality
2. **Calculate new interval** using ease factor × interval multiplier
3. **Set next due position** = current position + new interval
4. **Update success count** (increment if ≥ 0.8, reset to 0 if < 0.8)

**Example calculation:**
```typescript
// Initial state: easeFactor = 2.5, interval = 1
// User scores 0.9 (PERFECT)

newEaseFactor = 2.5 × 1.15 = 2.875
newInterval = ceil(2.875 × 5.0) = 15
nextDuePosition = currentPosition + 15
successCount = currentCount + 1
```

#### Flashcard Selection Priority

```typescript
export function selectNextFlashcardItem(
  conceptProgress: ConceptProgressTracking,
  conceptName: string
): { item: string; question: string } | null
```

**Priority order:**
1. **Overdue items** (nextDuePosition ≤ currentPosition)
   - Sorted by overdueness (most overdue first)
2. **Upcoming items** (earliest nextDuePosition)
3. **Never select** items with successCount ≥ 2 (mastered)

---

### 4. Progress Tracker
**File:** `/Users/silasrhyneer/Code/learning/learn-fast/src/lib/learning/progress-tracker.ts`

#### Purpose
Auto-saves progress and calculates performance metrics after each interaction.

#### Auto-Save Function

```typescript
export async function autoSaveProgress(params: {
  userId: string;
  courseId: string;
  phase: string;
  conceptName: string | null;
  comprehension: number;
  targetTopic?: string;
  targetItem?: string;
  userAnswer: string;
  aiResponse: string;
  questionType: string;
}): Promise<void>
```

**Saves:**
- Phase tracking (current_phase, current_concept)
- Concept progress (topics, items, attempts)
- Performance metrics (scores, accuracy, time)
- Session memory (last 20 messages)
- Timestamps (last_accessed_at)

#### Topic Progress Update

Uses **exponential moving average** for topic comprehension:

```typescript
function updateTopicProgress(
  conceptProgress: ConceptProgressTracking,
  targetTopic: string,
  attempt: ConceptAttempt
): void {
  const alpha = 0.3;  // New score weight
  topicProgress.currentComprehension =
    alpha * attempt.aiResponse.comprehension +
    (1 - alpha) * topicProgress.currentComprehension;
}
```

**Formula:** `newScore = 0.3 × currentScore + 0.7 × previousScore`

This smooths out fluctuations while still adapting to recent performance.

#### Accuracy Calculation

```typescript
function calculateAccuracy(scores: number[]): number {
  const successCount = scores.filter((s) => s >= 0.8).length;
  return (successCount / scores.length) * 100;
}
```

**Success threshold:** Score ≥ 0.8 (80%)

#### Concept Mastery Calculation

```typescript
export function calculateConceptMastery(
  conceptProgress: ConceptProgressTracking
): number {
  const topicScores = Object.values(conceptProgress.topicProgress)
    .map((tp) => tp.currentComprehension);

  const itemScores = Object.values(conceptProgress.itemsProgress)
    .map((ip) => ip.successCount >= 2 ? 1.0 : ip.successCount / 2);

  const allScores = [...topicScores, ...itemScores];
  const average = allScores.reduce((sum, score) => sum + score, 0) / allScores.length;

  return Math.round(average * 100);
}
```

**Mastery components:**
- Topic comprehension (0-1 scale)
- Item mastery (0, 0.5, or 1.0 based on successCount)

---

### 5. Question Selector
**File:** `/Users/silasrhyneer/Code/learning/learn-fast/src/lib/learning/question-selector.ts`

#### Purpose
Selects the next appropriate question based on phase and SM-2 scheduling.

#### Selection Flow

```typescript
export async function selectNextQuestion(
  progress: CourseProgress,
  course: CourseJSON
): Promise<QuestionData>
```

**Phase-based routing:**
```typescript
switch (current_phase) {
  case 'high-level':
    return generateHighLevelQuestion(course, progress);

  case 'concept-learning':
    return generateConceptQuestion(current_concept!, course, progress);

  case 'memorization': {
    const shouldAskSpecial = determineSpecialQuestion(progress, current_concept!);
    if (shouldAskSpecial.type) {
      return generateSpecialQuestion(shouldAskSpecial, course, progress);
    }
    return selectFlashcardItem(concepts_progress![current_concept!], current_concept!);
  }

  case 'drawing-connections':
    return generateConnectionScenario(course, progress);
}
```

#### Special Question Triggers

**Trigger rules** (from learning-ai system):

| Condition | Trigger Type | Probability |
|-----------|-------------|-------------|
| Comprehension ≤ 0.4 | Elaboration | 40% |
| Comprehension ≤ 0.4 | High-Level | 20% |
| Comprehension ≥ 0.8 (with struggling items) | Connection | 30% |
| Comprehension ≥ 0.8 | High-Level | 20% |
| Comprehension 0.4-0.8 | High-Level | 20% |

**Special question types:**
- **Elaboration:** Deep dive on struggling item
- **Connection:** Link performing item to struggling item
- **High-Level:** Concept-aware synthesis question

---

## Data Structures

### CourseProgress

```typescript
interface CourseProgress {
  current_phase: 'initialization' | 'high-level' | 'concept-learning' |
                 'memorization' | 'drawing-connections' | 'complete';
  current_concept: string | null;
  concepts_progress: Record<string, ConceptProgressTracking> | null;
  performance: {
    comprehension_scores: number[];
    flashcard_accuracy: number;
    time_spent: number;
  } | null;
  session_memory: {
    messages: Array<{ role: 'user' | 'assistant'; content: string }>;
    context: unknown;
  } | null;
}
```

### ConceptProgressTracking

```typescript
interface ConceptProgressTracking {
  conceptName: string;
  itemsProgress: Record<string, ItemProgress>;
  topicProgress: Record<string, TopicProgress>;
  specialQuestionsAsked: SpecialQuestion[];
  globalPositionCounter: number;  // For SM-2 scheduling
}
```

### ItemProgress (Flashcards)

```typescript
interface ItemProgress {
  itemName: string;
  attempts: FlashcardAttempt[];
  successCount: number;           // # of times scored ≥ 0.8
  easeFactor: number;             // SM-2 ease (1.3-4.0)
  interval: number;               // Questions until next review
  lastReviewPosition: number;     // Position when last reviewed
  nextDuePosition: number;        // Position when due
}
```

### TopicProgress (Concepts)

```typescript
interface TopicProgress {
  topicName: string;
  currentComprehension: number;   // 0-1, exponential moving avg
  attempts: ConceptAttempt[];
}
```

---

## Evaluation Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                   User submits answer                        │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│            POST /api/courses/[courseId]/learn                │
│                  action: "submit-answer"                     │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│              evaluateAnswer()                                │
│   ┌─────────────────────────────────────────────────┐       │
│   │ 1. Select phase-specific prompt                 │       │
│   │ 2. Call AI (GPT-4.1) with structured schema     │       │
│   │ 3. Extract: score (0-1), response, targetTopic  │       │
│   └─────────────────────────────────────────────────┘       │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│              autoSaveProgress()                              │
│   ┌─────────────────────────────────────────────────┐       │
│   │ IF questionType = 'concept':                    │       │
│   │   - Update topicProgress with EMA               │       │
│   │                                                  │       │
│   │ IF questionType = 'flashcard':                  │       │
│   │   - Increment globalPositionCounter             │       │
│   │   - Update SM-2 schedule                        │       │
│   │   - Record attempt                              │       │
│   │                                                  │       │
│   │ ALWAYS:                                         │       │
│   │   - Add to comprehension_scores                 │       │
│   │   - Update flashcard_accuracy                   │       │
│   │   - Append to session_memory (last 20)          │       │
│   │   - Update last_accessed_at                     │       │
│   └─────────────────────────────────────────────────┘       │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│         checkPhaseTransition()                               │
│   ┌─────────────────────────────────────────────────┐       │
│   │ Evaluate current phase conditions:              │       │
│   │                                                  │       │
│   │ high-level:        avg ≥ 0.7?                   │       │
│   │ concept-learning:  all topics = 1.0?            │       │
│   │ memorization:      all items successCount ≥ 2?  │       │
│   │ drawing-connections: scenarios complete?        │       │
│   │                                                  │       │
│   │ Return: shouldTransition, nextPhase, reason     │       │
│   └─────────────────────────────────────────────────┘       │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│         IF shouldTransition = true:                          │
│           Update current_phase in database                   │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│         selectNextQuestion()                                 │
│   ┌─────────────────────────────────────────────────┐       │
│   │ Based on new phase:                             │       │
│   │   - high-level: AI-generated overview Q         │       │
│   │   - concept-learning: Focus on unmastered topics│       │
│   │   - memorization: SM-2 flashcard selection      │       │
│   │   - drawing-connections: Synthesis scenario     │       │
│   └─────────────────────────────────────────────────┘       │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│           Return to frontend:                                │
│             - score, response, targetTopic                   │
│             - transitioned, newPhase, transitionReason       │
│             - nextQuestion                                   │
└─────────────────────────────────────────────────────────────┘
```

---

## Evaluation Criteria by Phase

### 1. High-Level Phase

**Prompt:** `highLevelPrompts.evaluationSystem()`

**Evaluation focus:**
- Understanding of course overview topics
- Ability to connect background knowledge
- Conceptual grasp before diving deep

**Success criteria:**
- Average comprehension ≥ 0.7 across all topics
- Topics evaluated only if actually addressed in answer

**Response format:**
```
✓ Acknowledge their response
+ Teach any gaps or add depth
+ Connect to real-world applications
+ Ask follow-up exploring new aspects
```

**Special handling:**
- "I don't know" → Answer the EXACT question from history
- Focus on new territory, not re-testing

---

### 2. Concept-Learning Phase

**Prompt:** `conceptLearningPrompts.evaluationSystem()`

**Evaluation focus:**
- Deep understanding of concept topics
- Ability to explain "why" not just "what"
- Mastery of high-level topics within concept

**Success criteria:**
- ALL topics reach 1.0 (100%) comprehension
- Uses exponential moving average (30% new, 70% previous)

**Response format:**
```
✓ Acknowledge response with specific feedback
**Teach the concept:** Detailed explanation
**Connect and apply:** Analogies and examples
**Follow-up:** Question exploring different aspects
```

**Special handling:**
- "NO IDEA" → Find and answer the EXACT question from conversation history
- Focus on specific mechanism asked about

---

### 3. Memorization Phase

**Prompt:** `flashcardPrompts.evaluationSystem()`

**Evaluation focus:**
- Recall of specific items (e.g., wine varietals)
- Coverage of all required fields (e.g., Region, Flavor, Pairing)
- Retention through spaced repetition

**Success criteria:**
- Each item: successCount ≥ 2
- Score ≥ 0.8 increments successCount
- SM-2 algorithm schedules optimal review intervals

**Response formats by score:**

**Score 5 (Excellent):**
```
✓ Perfect understanding!
```

**Score 4 (Good):**
```
✓ Good grasp!
{missing detail}
{related concept}
```

**Score 2-3 (Partial):**
```
✓ You're getting there!

**Complete understanding:**
• Field 1: {explain with context}
• Field 2: {explain with context}

**Memory aid:** {analogy or pattern}
**Connection:** {link to another concept}
```

**Score 0-1 (Minimal):**
```
Let me teach you step by step:

**What this means:** {concept explanation}
**Each aspect:**
• Field 1: {thorough explanation}
• Field 2: {thorough explanation}

**Memory tip:** {mnemonic}
**Why it matters:** {real-world application}
```

---

### 4. Drawing-Connections Phase

**Prompt:** `connectionPrompts.evaluationSystem()`

**Evaluation focus:**
- Synthesis across multiple concepts
- Application to real-world scenarios
- Strategic thinking and trade-offs

**Success criteria:**
- All connection scenarios answered (manual check currently)

**Response format:**
```
1. ✓ Correct or ❌ Incorrect
2. Missing points (bullets)
3. Key principle
4. Follow-up if score < 3
```

---

## Critical Code Examples

### 1. Exponential Moving Average for Topic Comprehension

```typescript
// From progress-tracker.ts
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

  // Exponential moving average: 30% new, 70% previous
  const alpha = 0.3;
  topicProgress.currentComprehension =
    alpha * attempt.aiResponse.comprehension +
    (1 - alpha) * topicProgress.currentComprehension;
}
```

**Why this matters:** Prevents single poor answers from destroying progress, while still responding to consistent performance changes.

---

### 2. SM-2 Interval Calculation

```typescript
// From sm2-scheduler.ts
function calculateInterval(
  comprehension: number,
  easeFactor: number
): number {
  if (comprehension <= 0.2) {
    return SM2_CONFIG.INTERVAL_MULTIPLIERS.VERY_POOR; // 1
  } else if (comprehension <= 0.4) {
    return Math.max(2, Math.floor(easeFactor * SM2_CONFIG.INTERVAL_MULTIPLIERS.POOR)); // ease × 0.8
  } else if (comprehension <= 0.6) {
    return Math.ceil(easeFactor * SM2_CONFIG.INTERVAL_MULTIPLIERS.MEDIUM); // ease × 1.0
  } else if (comprehension <= 0.8) {
    return Math.ceil(easeFactor * SM2_CONFIG.INTERVAL_MULTIPLIERS.GOOD); // ease × 3.0
  } else {
    return Math.ceil(easeFactor * SM2_CONFIG.INTERVAL_MULTIPLIERS.PERFECT); // ease × 5.0
  }
}
```

**Example progression:**
```
Initial: easeFactor = 2.5, interval = 1
Score 0.9 → interval = ceil(2.5 × 5.0) = 13
Score 0.9 → easeFactor = 2.5 × 1.15 = 2.875, interval = ceil(2.875 × 5.0) = 15
Score 0.5 → interval = ceil(2.875 × 1.0) = 3 (back down)
Score 0.1 → interval = 1, easeFactor = 2.875 × 0.8 = 2.3 (reset)
```

---

### 3. Phase Transition Check (Memorization)

```typescript
// From phase-manager.ts
case 'memorization': {
  const unmasteredItems = getUnmasteredItems(
    concepts_progress?.[current_concept!]
  );

  if (unmasteredItems.length === 0) {
    const currentIndex = course.concepts.findIndex(
      (c) => c.name === current_concept
    );
    const hasMoreConcepts = currentIndex < course.concepts.length - 1;

    return {
      shouldTransition: true,
      nextPhase: hasMoreConcepts ? 'concept-learning' : 'drawing-connections',
      reason: hasMoreConcepts
        ? 'Concept complete, moving to next'
        : 'All concepts complete, synthesizing',
    };
  }
}

function getUnmasteredItems(
  conceptProgress: ConceptProgressTracking | undefined
): string[] {
  if (!conceptProgress) return [];

  return Object.entries(conceptProgress.itemsProgress)
    .filter(([, itemProg]) => itemProg.successCount < 2)
    .map(([itemName]) => itemName);
}
```

**Logic:**
1. Check if any items have successCount < 2
2. If all mastered, determine next phase based on concept index
3. Loop back to concept-learning if more concepts remain
4. Otherwise, advance to drawing-connections

---

## Key Insights

### 1. Dual Scoring Systems

The system uses **two complementary scoring mechanisms**:

**For topics (concept-learning):**
- Exponential moving average (EMA)
- Gradual progression toward 1.0
- Resilient to single poor answers

**For items (memorization):**
- Binary success counting (successCount)
- Reset to 0 on failure (< 0.8)
- Requires 2 consecutive successes for mastery

### 2. Strict Mastery Requirements

**Phase transitions are intentionally strict:**
- Concept-learning → Memorization: ALL topics = 1.0 (not average)
- Memorization → Next: ALL items ≥ 2 successes (not average)
- High-level → Concept-learning: Average ≥ 0.7 (only relaxed threshold)

**Rationale:** Ensures solid foundation before advancing.

### 3. Position-Based Scheduling

SM-2 uses a **global position counter** instead of dates:

```typescript
globalPositionCounter: number;  // Increments with each flashcard attempt
nextDuePosition: number;        // Position when item should be reviewed
```

**Benefits:**
- Works in any session frequency
- No date/time dependencies
- Consistent across different learning paces

### 4. AI-Driven Flexibility

Unlike traditional quizzes with fixed answers, the system:
- Evaluates understanding, not exact wording
- Provides tailored feedback based on comprehension level
- Adapts language complexity to user level (beginner/intermediate/expert)
- Can handle "I don't know" gracefully by teaching

---

## Testing Strategy

The codebase includes comprehensive test files:

**Comprehension Evaluator Tests:**
`/Users/silasrhyneer/Code/learning/learn-fast/src/lib/learning/comprehension-evaluator.test.ts`

**Test scenarios:**
- Excellent answer (expected: 0.8-1.0)
- Good answer (expected: 0.6-0.8)
- Partial answer (expected: 0.4-0.6)
- Poor answer (expected: 0.2-0.4)
- "I don't know" (expected: 0.0-0.2)

**Tested across all phases:**
- high-level
- concept-learning
- memorization

**Phase Manager Tests:**
`/Users/silasrhyneer/Code/learning/learn-fast/src/lib/learning/phase-manager.test.ts`

**Test scenarios:**
- High-level: No transition (avg 0.55)
- High-level: Transition (avg 0.75)
- Concept-learning: No transition (one topic at 0.95)
- Concept-learning: Transition (all topics at 1.0)
- Memorization: No transition (items with < 2 successes)
- Memorization: Transition to next concept
- Memorization: Transition to connections (last concept)

---

## Configuration Constants

### SM-2 Parameters

```typescript
// From types.ts
export const SM2_CONFIG: SM2Config = {
  MIN_EASE_FACTOR: 1.3,
  MAX_EASE_FACTOR: 4.0,
  INITIAL_EASE_FACTOR: 2.5,

  INTERVAL_MULTIPLIERS: {
    VERY_POOR: 1,
    POOR: 0.8,
    MEDIUM: 1.0,
    GOOD: 3.0,
    PERFECT: 5.0,
  },

  EASE_ADJUSTMENTS: {
    VERY_POOR: 0.8,
    POOR: 0.85,
    PERFECT: 1.15,
  },
};
```

⚠️ **Warning:** Do not modify these without updating requirements doc (`.docs/requirements/interactive-learning-requirements.md`)

### Success Thresholds

| Metric | Threshold | Purpose |
|--------|-----------|---------|
| Success score | ≥ 0.8 | Increment flashcard successCount |
| Topic mastery | = 1.0 | Transition from concept-learning |
| Item mastery | successCount ≥ 2 | Mark item as complete |
| High-level completion | avg ≥ 0.7 | Transition to concept-learning |
| Accuracy calculation | ≥ 0.8 | Count as "correct" for accuracy % |

---

## API Integration

### Main Learning Endpoint

**Route:** `POST /api/courses/[courseId]/learn`

**Actions:**
1. `get-question` → Returns next question based on phase
2. `submit-answer` → Evaluates answer, saves progress, checks transitions

**Submit Answer Flow:**
```typescript
1. evaluateAnswer(question, userAnswer, phase, ...)
   → { score, response, targetTopic }

2. autoSaveProgress(userId, courseId, phase, concept, score, ...)
   → Updates database with progress

3. recordFlashcardAttempt(userId, courseId, concept, item, ...)
   → If questionType = 'flashcard'

4. checkPhaseTransition(progress, course, concept)
   → { shouldTransition, nextPhase, reason }

5. Update current_phase if transitioned

6. selectNextQuestion(updatedProgress, course)
   → Next QuestionData

7. Return: { score, response, targetTopic, transitioned, nextQuestion }
```

---

## Related Files

**Core evaluation:**
- `/Users/silasrhyneer/Code/learning/learn-fast/src/lib/learning/comprehension-evaluator.ts`
- `/Users/silasrhyneer/Code/learning/learn-fast/src/lib/learning/phase-manager.ts`
- `/Users/silasrhyneer/Code/learning/learn-fast/src/lib/learning/sm2-scheduler.ts`
- `/Users/silasrhyneer/Code/learning/learn-fast/src/lib/learning/progress-tracker.ts`
- `/Users/silasrhyneer/Code/learning/learn-fast/src/lib/learning/question-selector.ts`

**Type definitions:**
- `/Users/silasrhyneer/Code/learning/learn-fast/src/lib/learning/types.ts`
- `/Users/silasrhyneer/Code/learning/learn-fast/src/types/course.ts`

**Prompts (from learning-ai):**
- `/Users/silasrhyneer/Code/learning-ai/src/services/ai/prompts/highLevel.ts`
- `/Users/silasrhyneer/Code/learning-ai/src/services/ai/prompts/conceptLearning.ts`
- `/Users/silasrhyneer/Code/learning-ai/src/services/ai/prompts/memorization/flashcard.ts`
- `/Users/silasrhyneer/Code/learning-ai/src/services/ai/prompts/connection.ts`

**API routes:**
- `/Users/silasrhyneer/Code/learning/learn-fast/src/app/api/courses/[courseId]/learn/route.ts`

**Tests:**
- `/Users/silasrhyneer/Code/learning/learn-fast/src/lib/learning/comprehension-evaluator.test.ts`
- `/Users/silasrhyneer/Code/learning/learn-fast/src/lib/learning/phase-manager.test.ts`

---

## Future Enhancements

Based on TODO comments in the codebase:

1. **Special Question Implementation** (`question-selector.ts:172-196`)
   - Elaboration questions for struggling items
   - Connection questions linking concepts
   - High-level synthesis questions
   - Probability-based triggers

2. **Connection Scenarios** (`phase-manager.ts:166-178`)
   - Track which scenarios have been answered
   - Auto-complete logic for drawing-connections phase

3. **User Profiles** (`comprehension-evaluator.ts:72`)
   - Store user level (beginner/intermediate/expert)
   - Adapt prompts based on profile

4. **Struggling Items Analysis** (`question-selector.ts:261-266`)
   - Identify items with avg comprehension ≤ 0.4
   - Trigger connection questions to link with performing items

---

## Conclusion

The evaluation system is a sophisticated, multi-layered framework that:

1. **Evaluates understanding** using AI with 0-1 scoring
2. **Schedules reviews** using proven SM-2 algorithm
3. **Manages progression** through strict phase transitions
4. **Adapts feedback** to user comprehension level
5. **Tracks progress** with detailed metrics and history

The system prioritizes **mastery over speed**, requiring complete understanding (1.0) of topics and consistent success (2+) on flashcards before advancing. This ensures learners build solid foundations before tackling more complex material.

**Key Strength:** Combines the flexibility of AI evaluation with the proven effectiveness of spaced repetition and structured learning phases.

**Design Philosophy:** Research-only investigation reveals a production-ready system that balances strict academic rigor with adaptive, personalized learning experiences.
