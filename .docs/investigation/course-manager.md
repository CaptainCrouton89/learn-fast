# Course Manager System Analysis

**Source:** `/Users/silasrhyneer/Code/learning-ai/src/services/courseManager.ts` and `mongoCourseManager.ts`

**Date:** 2025-10-09

---

## Executive Summary

The CourseManager system is a **state persistence and progress tracking layer** that sits between the learning phases (high-level, concept-learning, memorization, drawing-connections) and the storage backend. It orchestrates the learning journey by maintaining granular progress data, managing spaced repetition scheduling, and providing analytics methods for adaptive learning recommendations.

### Key Characteristics:
- **Storage-agnostic architecture**: File-based (`CourseManager`) and MongoDB (`MongoCourseManager`) implementations with identical interfaces
- **Hierarchical progress tracking**: Course → Concept → (Items + Topics + Special Questions)
- **Spaced repetition engine**: Built-in SM-2-inspired algorithm with ease factors and interval scheduling
- **Analytics foundation**: Provides getters for struggling items, well-performing items, mastery checks, and comprehension maps

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      Learning Phases                             │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐       │
│  │HighLevel │→ │ Concept  │→ │Memorize  │→ │Connect   │       │
│  │          │  │ Learning │  │ (SR)     │  │          │       │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘       │
└───────┼─────────────┼─────────────┼─────────────┼──────────────┘
        │             │             │             │
        └─────────────┴─────────────┴─────────────┘
                      │
        ┌─────────────▼──────────────────────────────────┐
        │        CourseManager Interface                  │
        │  ┌──────────────────────────────────────────┐  │
        │  │  Session Management                      │  │
        │  │  - createSession()                       │  │
        │  │  - loadSession()                         │  │
        │  │  - saveSession()                         │  │
        │  │  - updateSessionPhase()                  │  │
        │  └──────────────────────────────────────────┘  │
        │  ┌──────────────────────────────────────────┐  │
        │  │  Progress Tracking                       │  │
        │  │  - updateItemProgress()                  │  │
        │  │  - updateConceptTopicProgress()          │  │
        │  │  - addSpecialQuestion()                  │  │
        │  └──────────────────────────────────────────┘  │
        │  ┌──────────────────────────────────────────┐  │
        │  │  Spaced Repetition                       │  │
        │  │  - getItemScheduling()                   │  │
        │  │  - incrementGlobalPosition()             │  │
        │  │  - getGlobalPosition()                   │  │
        │  └──────────────────────────────────────────┘  │
        │  ┌──────────────────────────────────────────┐  │
        │  │  Analytics & Mastery                     │  │
        │  │  - isItemMastered()                      │  │
        │  │  - isTopicMastered()                     │  │
        │  │  - getUnmasteredItems/Topics()           │  │
        │  │  - getStrugglingItems()                  │  │
        │  │  - getWellPerformingItems()              │  │
        │  │  - getAllTopicsComprehension()           │  │
        │  └──────────────────────────────────────────┘  │
        └─────────────┬──────────────────────────────────┘
                      │
        ┌─────────────▼──────────────────────────────────┐
        │        Storage Implementations                  │
        │  ┌────────────────┐    ┌──────────────────┐   │
        │  │ CourseManager  │    │ MongoCourseManager│  │
        │  │ (File-based)   │    │ (MongoDB)        │   │
        │  │ - JSON files   │    │ - Collections    │   │
        │  │ - Local FS     │    │ - Indexes        │   │
        │  └────────────────┘    └──────────────────┘   │
        └─────────────────────────────────────────────────┘
```

---

## Core Data Structures

### 1. LearningSession
**Purpose:** Represents a user's learning journey through a course

```typescript
interface LearningSession {
  userId: string;
  courseId: string;
  currentPhase: 'initialization' | 'high-level' | 'concept-learning'
                | 'memorization' | 'drawing-connections';
  currentConcept?: string;
  conceptsProgress: Map<string, ConceptProgress>;  // Key: concept name
  conversationHistory: Array<{
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
  }>;
  startTime: Date;
  lastActivityTime: Date;
  existingUnderstanding: string;  // User's self-reported level
  timeAvailable: string;          // e.g., '15-60min'
}
```

**Key Insight:** Session is the root of all progress tracking. Phase transitions are tracked via `currentPhase` and `currentConcept`.

---

### 2. ConceptProgress
**Purpose:** Tracks all learning activity for a single concept

```typescript
interface ConceptProgress {
  conceptName: string;
  itemsProgress: Map<string, ItemProgress>;        // Flashcard items
  topicProgress: Map<string, TopicProgress>;       // High-level topics
  specialQuestionsAsked: SpecialQuestion[];        // Elaboration/connection questions
  globalPositionCounter: number;                   // Spaced repetition counter
}
```

**Key Insight:**
- **Two parallel progress tracks**: Topics (concept-learning phase) and Items (memorization phase)
- **Global position counter**: Used for spaced repetition scheduling (not time-based)

---

### 3. ItemProgress (Flashcard/Memorization)
**Purpose:** Tracks spaced repetition data for individual memorization items

```typescript
interface ItemProgress {
  itemName: string;
  attempts: FlashcardAttempt[];
  successCount: number;              // Must reach 2 to be "mastered"
  easeFactor: number;                // SM-2 ease factor (1.3-4.0, default 2.5)
  interval: number;                  // Questions to wait before next review
  lastReviewPosition: number;        // Global position when last seen
  nextDuePosition: number;           // Global position when due next
}
```

**Mastery Criteria:** `successCount >= 2` (two consecutive correct answers with comprehension >= 4/5)

**Spaced Repetition Algorithm:**
- **Ease factor adjustment:**
  - Comprehension ≤ 1: ease × 0.8
  - Comprehension ≤ 3: ease × 0.85
  - Comprehension = 5: ease × 1.15
  - Bounded: [1.3, 4.0]

- **Interval calculation:**
  - Comprehension ≤ 1: 1 card
  - Comprehension ≤ 3: max(2, ease × 0.8)
  - Comprehension = 4: ease × 3
  - Comprehension = 5: ease × 5

---

### 4. TopicProgress (Concept Learning)
**Purpose:** Tracks understanding of high-level topics within a concept

```typescript
interface TopicProgress {
  topicName: string;
  currentComprehension: number;      // 0-5 scale (max ever achieved)
  attempts: ConceptAttempt[];
}
```

**Mastery Criteria:** `currentComprehension >= 5` (full mastery, never decreases)

**Key Insight:** Comprehension is a **high-water mark** - it only increases, never decreases, even if later answers are weaker.

---

### 5. SpecialQuestion
**Purpose:** Tracks special intervention questions asked during memorization

```typescript
interface SpecialQuestion {
  type: 'elaboration' | 'connection' | 'high-level';
  question: string;
  answer: string;
  targetItem?: string;       // Item being elaborated on
  connectedItem?: string;    // Item being connected to struggling item
  timestamp: Date;
}
```

**Usage in Memorization Phase:**
- **Elaboration** (40% chance if struggling, comprehension ≤ 2): "Why does X work this way?"
- **Connection** (30% chance if excelling, comprehension = 5): Connect well-known item to struggling item
- **High-level** (50% chance if excelling, 20% chance if medium): Recall overall concept principles

---

## Key Methods and Responsibilities

### Session Lifecycle

#### `createSession(courseId, userId)`
- Initializes new learning session
- Sets phase to 'initialization'
- Creates empty progress maps
- **Returns:** Fresh LearningSession object

#### `saveSession(session)`
- **File version:** Serializes Maps to arrays, writes JSON to `sessions/{courseId}-session.json`
- **MongoDB version:** Converts Maps to arrays, upserts to `sessions` collection with unique index on `(userId, courseId)`
- **Critical:** All Maps are converted to array structures for JSON compatibility

#### `loadSession(courseId, userId)`
- **File version:** Reads JSON, reconstructs Maps from arrays
- **MongoDB version:** Queries by `(userId, courseId)`, transforms document back to LearningSession
- **Returns:** LearningSession | null

#### `updateSessionPhase(session, phase, currentConcept?)`
- Updates `currentPhase` and optionally `currentConcept`
- Bumps `lastActivityTime`
- **Persists immediately** (not deferred)

---

### Progress Tracking

#### `updateItemProgress(session, conceptName, itemName, attempt, scheduling?)`
**Purpose:** Records flashcard attempt and updates spaced repetition data

**Flow:**
1. Ensure concept exists in `session.conceptsProgress` (create if missing)
2. Ensure item exists in `conceptProgress.itemsProgress` (create with defaults if missing)
3. Append attempt to `itemProgress.attempts[]`
4. If `scheduling` provided (from memorization phase):
   - Update `easeFactor`, `interval`, `nextDuePosition`, `successCount`
   - Set `lastReviewPosition` to current global counter
5. Else if comprehension >= 4: increment `successCount`
6. Save session

**Key Detail:** `globalPositionCounter` is NOT incremented here - that's done separately via `incrementGlobalPosition()`

---

#### `updateConceptTopicProgress(session, conceptName, attempt)`
**Purpose:** Records topic comprehension during concept-learning phase

**Flow:**
1. Ensure concept exists
2. Extract `targetTopic` from `attempt.aiResponse.targetTopic`
3. Ensure topic exists in `conceptProgress.topicProgress` (create if missing)
4. Append attempt to `topicProgress.attempts[]`
5. **Update comprehension:** `topicProgress.currentComprehension = Math.max(current, attempt.aiResponse.comprehension)`
6. Save session

**Critical Behavior:** Comprehension is a **high-water mark** - once you score 5/5 on a topic, it stays at 5/5 even if you later answer poorly.

---

#### `addSpecialQuestion(session, conceptName, question)`
- Appends to `conceptProgress.specialQuestionsAsked[]`
- Used for tracking elaboration, connection, and high-level recall questions
- **No comprehension scoring** - purely for history and analytics

---

### Spaced Repetition Scheduling

#### `getItemScheduling(session, conceptName, itemName)`
**Returns:** `{ easeFactor, interval, nextDuePosition, successCount } | null`

Used by memorization phase to:
1. Restore previous scheduling state when resuming a session
2. Check if item is already mastered before adding to queue

---

#### `incrementGlobalPosition(session, conceptName)`
**Returns:** New global position counter

**Called:** Once per flashcard question asked (in memorization phase)

**Purpose:** Advances the "virtual time" for spaced repetition scheduling

---

#### `getGlobalPosition(session, conceptName)`
**Returns:** Current counter value

**Used:** To determine which cards are "overdue" (duePosition <= currentPosition)

---

### Analytics & Mastery Checks

#### `isItemMastered(session, conceptName, itemName)`
**Returns:** `successCount >= 2`

**Used:** To determine if flashcard should be removed from active queue

---

#### `isTopicMastered(session, conceptName, topicName)`
**Returns:** `currentComprehension >= 5`

**Used:** To determine if topic has been fully mastered during concept-learning phase

---

#### `getUnmasteredItems(session, conceptName)`
**Returns:** Array of item names with `successCount < 2`

**Used:** Unknown in provided code (likely for analytics/UI)

---

#### `getUnmasteredTopics(session, conceptName, allTopics)`
**Returns:** Array of topics with `currentComprehension < 5`

**Used:** In concept-learning phase to drive the learning loop:
```typescript
while (unmasteredTopics.length > 0) {
  // Ask questions, update progress, refresh unmasteredTopics
}
```

---

#### `getAllTopicsComprehension(session, conceptName, allTopics)`
**Returns:** `Map<string, number>` with 0 for unstarted topics

**Used:** For progress display and analytics dashboards

---

#### `getStrugglingItems(session, conceptName, threshold = 2)`
**Returns:** Array of `{ item, averageComprehension }` sorted by lowest comprehension first

**Algorithm:**
- Calculate average comprehension across all attempts for each item
- Filter items with average ≤ threshold
- Sort ascending (worst first)

**Used:**
- To generate **connection questions** (connect well-performing item to struggling item)
- For analytics and recommendations

---

#### `getWellPerformingItems(session, conceptName, threshold = 4)`
**Returns:** Array of `{ item, averageComprehension }` sorted by highest comprehension first

**Used:** To select items for connection questions (teach by analogy)

---

#### `getLastAttemptComprehension(session, conceptName, item)`
**Returns:** Comprehension score of most recent attempt | null

**Used:** Unknown in provided code (likely for UI feedback)

---

## Integration Points

### 1. Phase Orchestration
**Source:** `/Users/silasrhyneer/Code/learning-ai/src/commands/start.ts`

```typescript
const session = await courseManager.createSession(course.name, 'cli-user');
session.existingUnderstanding = existingUnderstanding;
session.timeAvailable = timeAvailable;

await highLevelPhase.start(course, session);      // Phase 1: Background knowledge
await conceptLearningPhase.start(course, session); // Phase 2: Deep dive
await connectionsPhase.start(course, session);     // Phase 3: Drawing connections
```

**Key Insight:** Phases are sequential and all operate on the same `session` object, which is mutated and persisted throughout.

---

### 2. Concept Learning Phase
**Source:** `/Users/silasrhyneer/Code/learning-ai/src/phases/conceptLearning.ts`

**Integration Pattern:**
```typescript
// Phase setup
await courseManager.updateSessionPhase(session, "concept-learning", concept.name);

// Mastery-driven loop
let unmasteredTopics = courseManager.getUnmasteredTopics(
  session, concept.name, concept["high-level"]
);

while (unmasteredTopics.length > 0) {
  // 1. AI generates question about unmastered topics
  // 2. User answers
  // 3. AI scores comprehension for each topic addressed

  for (const update of comprehensionUpdates) {
    const attempt: ConceptAttempt = { /* ... */ };
    await courseManager.updateConceptTopicProgress(session, concept.name, attempt);
  }

  // 4. Refresh unmastered topics
  unmasteredTopics = courseManager.getUnmasteredTopics(session, concept.name, concept["high-level"]);
}
```

**Key Coordination:**
- AI's `scoreComprehension()` returns array of `{ topic, comprehension }`
- Each topic gets its own `ConceptAttempt` record
- Loop exits when all topics reach 5/5

---

### 3. Memorization Phase (Spaced Repetition)
**Source:** `/Users/silasrhyneer/Code/learning-ai/src/phases/memorization.ts`

**Integration Pattern:**
```typescript
// Phase setup
await courseManager.updateSessionPhase(session, "memorization", concept.name);

// Build initial queue from items not yet mastered
const scheduleQueue: FlashcardSchedule[] = [];
for (const item of concept.memorize.items) {
  const existingSchedule = courseManager.getItemScheduling(session, concept.name, item);
  if (existingSchedule && existingSchedule.successCount >= 2) continue;
  scheduleQueue.push({ item, ...existingSchedule || defaults });
}

// Spaced repetition loop
while (scheduleQueue.length > 0) {
  const nextCard = await selectNextCard(scheduleQueue, session, concept.name);

  // 1. Ask question
  const evaluation = await ai.evaluateFlashcardAnswer(/* ... */);

  // 2. Increment global position
  const currentPosition = courseManager.incrementGlobalPosition(session, concept.name);

  // 3. Calculate new scheduling
  const newEase = updateEaseFactor(evaluation.comprehension, schedule.easeFactor);
  const newInterval = calculateInterval(evaluation.comprehension, newEase);
  schedule.duePosition = currentPosition + newInterval;

  // 4. Persist progress
  await courseManager.updateItemProgress(session, concept.name, item, attempt, {
    easeFactor: newEase,
    interval: newInterval,
    nextDuePosition: schedule.duePosition,
    successCount: schedule.successCount
  });

  // 5. Maybe ask special question
  if (shouldAskSpecialQuestion()) {
    const question = await ai.generateSpecialQuestion(/* ... */);
    await courseManager.addSpecialQuestion(session, concept.name, question);
  }
}
```

**Scheduling Algorithm (SM-2 variant):**
- **Card selection:** Lowest `duePosition` among cards with `duePosition <= currentPosition`, else lowest overall
- **Interval growth:** Based on ease factor and comprehension
- **Reset on failure:** `successCount = 0` if comprehension < 4

---

### 4. Evaluation Service
**Source:** `/Users/silasrhyneer/Code/learning-ai/src/services/ai/evaluationService.ts`

**No direct dependency on CourseManager**. Instead:
- Takes session data as input parameters
- Returns structured evaluation objects
- Phases call both AI evaluation AND courseManager updates

**Example flow:**
```typescript
// Phase calls evaluation service
const comprehensionUpdates = await ai.scoreComprehension(answer, topics, history, level, "concept");

// Phase updates courseManager
for (const update of comprehensionUpdates) {
  const attempt = { /* ... */ aiResponse: { comprehension: update.comprehension, targetTopic: update.topic } };
  await courseManager.updateConceptTopicProgress(session, concept.name, attempt);
}
```

---

### 5. Recommendation Engine
**Source:** `/Users/silasrhyneer/Code/learning-ai/src/services/recommendations.ts`

**Consumes CourseManager data** via `LearningSession` object:

```typescript
class RecommendationEngine {
  async generateRecommendations(course: Course, session: LearningSession) {
    // Uses session.conceptsProgress to analyze:
    // 1. Struggling topics/items
    // 2. Well-performing areas
    // 3. Time-of-day patterns
    // 4. Learning velocity

    return {
      optimalStudyTimes: [/* ... */],
      focusAreas: [/* ... */],        // Uses topicProgress, itemsProgress
      difficultyAdjustments: [/* ... */], // Uses easeFactor
      nextReviewSchedule: [/* ... */],  // Uses nextDuePosition, interval
      learningPath: [/* ... */],
      motivationalMessage: "...",
      estimatedTimeToMastery: "..."
    };
  }
}
```

**Key Methods Used:**
- Iterates `session.conceptsProgress` directly
- Calculates average comprehension from `itemProgress.attempts[]`
- Uses `easeFactor` to determine difficulty level
- Projects next review dates from `interval` values

---

## Database Schemas

### File-Based Storage (`CourseManager`)

**Directory Structure:**
```
courses/
  {courseName}.json
sessions/
  {courseId}-session.json
```

**Session File Format:**
```json
{
  "courseId": "string",
  "userId": "string",
  "currentPhase": "concept-learning",
  "currentConcept": "Transformers",
  "conceptsProgress": [
    {
      "key": "Transformers",
      "value": {
        "conceptName": "Transformers",
        "itemsProgress": [
          {
            "key": "Attention Mechanism",
            "value": {
              "itemName": "Attention Mechanism",
              "attempts": [...],
              "successCount": 1,
              "easeFactor": 2.5,
              "interval": 3,
              "lastReviewPosition": 5,
              "nextDuePosition": 8
            }
          }
        ],
        "topicProgress": [
          {
            "key": "Self-Attention",
            "value": {
              "topicName": "Self-Attention",
              "currentComprehension": 4,
              "attempts": [...]
            }
          }
        ],
        "specialQuestionsAsked": [],
        "globalPositionCounter": 12
      }
    }
  ],
  "conversationHistory": [...],
  "startTime": "2025-10-09T10:00:00Z",
  "lastActivityTime": "2025-10-09T11:30:00Z",
  "existingUnderstanding": "Some - I know the basics",
  "timeAvailable": "15-60min"
}
```

---

### MongoDB Storage (`MongoCourseManager`)

#### Courses Collection

**Schema:**
```typescript
{
  _id: ObjectId,
  name: string,
  userId: string,
  backgroundKnowledge?: string[],
  concepts: Array<{
    name: string,
    'high-level': string[],
    memorize: {
      fields: string[],
      items: string[]
    }
  }>,
  'drawing-connections': string[],
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes:**
- `{ name: 1, userId: 1 }` (unique)
- `{ userId: 1 }`

---

#### Sessions Collection

**Schema:**
```typescript
{
  _id: ObjectId,
  userId: string,
  courseId: ObjectId,
  currentPhase: string,
  currentConcept?: string,
  conceptsProgress: Array<{
    conceptName: string,
    itemsProgress: Array<{
      itemName: string,
      attempts: Array<{
        question: string,
        userAnswer: string,
        aiResponse: { comprehension: number, response: string },
        timestamp: Date
      }>,
      successCount: number,
      easeFactor: number,
      interval: number,
      lastReviewPosition: number,
      nextDuePosition: number
    }>,
    topicProgress: Array<{
      topicName: string,
      currentComprehension: number,
      attempts: Array<{
        question: string,
        userAnswer: string,
        aiResponse: { comprehension: number, response: string, targetTopic: string },
        timestamp: Date
      }>
    }>,
    specialQuestionsAsked: Array<{
      type: 'elaboration' | 'connection' | 'high-level',
      question: string,
      answer: string,
      targetItem?: string,
      connectedItem?: string,
      timestamp: Date
    }>,
    globalPositionCounter: number
  }>,
  conversationHistory: Array<{
    role: 'user' | 'assistant',
    content: string,
    timestamp: Date
  }>,
  startTime: Date,
  lastActivityTime: Date,
  existingUnderstanding: string,
  timeAvailable: string,
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes:**
- `{ userId: 1 }`
- `{ userId: 1, courseId: 1 }` (unique)
- `{ userId: 1, updatedAt: -1 }`

**Key Differences from File Storage:**
- `courseId` is ObjectId reference (not string)
- No Map serialization - arrays stored directly
- Additional metadata fields: `createdAt`, `updatedAt`
- Indexed for query performance

---

## State Management Patterns

### 1. **Mutation-First, Persist-Immediately**
```typescript
session.currentPhase = phase;
session.lastActivityTime = new Date();
await this.saveSession(session);  // ← Immediate persistence
```

**Implication:** No transaction batching. Every state change hits storage.

---

### 2. **Lazy Initialization**
```typescript
if (!session.conceptsProgress.has(conceptName)) {
  session.conceptsProgress.set(conceptName, {
    conceptName,
    itemsProgress: new Map(),
    topicProgress: new Map(),
    specialQuestionsAsked: [],
    globalPositionCounter: 0
  });
}
```

**Implication:** Concepts/items are created on-demand when first accessed.

---

### 3. **High-Water Mark for Comprehension**
```typescript
topicProgress.currentComprehension = Math.max(
  topicProgress.currentComprehension,
  attempt.aiResponse.comprehension
);
```

**Implication:** Once you demonstrate mastery (5/5), you can't "lose" it by answering poorly later.

---

### 4. **Position-Based Scheduling (Not Time-Based)**
```typescript
const currentPosition = courseManager.incrementGlobalPosition(session, concept.name);
schedule.nextDuePosition = currentPosition + interval;
```

**Why:**
- Avoids calendar dependency
- Ensures fixed number of reviews between encounters
- Consistent across interrupted sessions

**Trade-off:** Doesn't account for real-time memory decay (3 days vs 3 questions)

---

### 5. **Separation of Concerns: AI vs State**
- **AI services** (EvaluationService) return structured scores
- **Phases** interpret scores and call courseManager updates
- **CourseManager** doesn't "understand" pedagogy - it's a pure data layer

---

## Critical Insights for Migration

### 1. **Session is the Single Source of Truth**
- All progress is stored in a single `LearningSession` object
- No separate tables for items/topics/attempts - all nested in session document
- **Implication:** Session documents can grow large (100s of attempts per item)

### 2. **Maps Are Serialized to Arrays**
```typescript
// In-memory
conceptsProgress: Map<string, ConceptProgress>

// Persisted
conceptsProgress: [{ key: "Transformers", value: {...} }]
```

**Implication:** Map keys are preserved but require reconstruction on load

### 3. **Global Position Counter is Per-Concept**
- Each concept has its own `globalPositionCounter`
- Allows concepts to have independent spaced repetition schedules
- **Problem:** Can't do cross-concept review scheduling

### 4. **No Built-In Review Scheduling**
- CourseManager tracks `nextDuePosition` but doesn't provide "what's due now?" queries
- **Recommendation engine** builds this functionality on top
- **Implication:** Need custom logic for "what should I study today?"

### 5. **Mastery Thresholds are Hardcoded**
- Items: `successCount >= 2`
- Topics: `currentComprehension >= 5`
- **Implication:** No adaptive difficulty or personalized thresholds

### 6. **Conversation History is Unbounded**
- No limit on `conversationHistory` array size
- **Phases** slice last 10 entries when passing to AI: `session.conversationHistory.slice(-10)`
- **Implication:** Session documents can grow indefinitely

---

## Recommendations for learn-fast Migration

### 1. **Consider PostgreSQL Instead of MongoDB**
**Rationale:**
- Better support for relational queries (e.g., "show all struggling items across all concepts")
- JSONB columns can store progress data while maintaining referential integrity
- Row-level security for multi-user access

**Schema Suggestion:**
```sql
sessions (id, user_id, course_id, current_phase, metadata)
concept_progress (id, session_id, concept_name, global_position)
item_progress (id, concept_progress_id, item_name, success_count, ease_factor, ...)
topic_progress (id, concept_progress_id, topic_name, comprehension)
attempts (id, progress_id, user_answer, comprehension, timestamp)
```

### 2. **Add Review Queue API**
```typescript
interface ReviewQueue {
  getItemsDueNow(sessionId: string, conceptName?: string): ReviewItem[];
  getItemsDueByDate(sessionId: string, date: Date): ReviewItem[];
  getNextReviewDate(sessionId: string): Date;
}
```

**Why:** Current implementation requires loading entire session to compute what's due.

### 3. **Add Analytics Aggregations**
```typescript
interface Analytics {
  getWeakAreas(sessionId: string): WeakArea[];
  getStrengthAreas(sessionId: string): StrengthArea[];
  getLearningVelocity(sessionId: string, days: number): number;
}
```

**Why:** Current recommendation engine re-computes these on every call.

### 4. **Implement Conversation History Pruning**
```typescript
const MAX_HISTORY = 100;
if (session.conversationHistory.length > MAX_HISTORY) {
  session.conversationHistory = session.conversationHistory.slice(-MAX_HISTORY);
}
```

### 5. **Consider Time-Based + Position-Based Hybrid**
```typescript
interface ItemSchedule {
  nextDuePosition: number;      // Position-based
  nextDueDate: Date;             // Time-based
  schedulingMode: 'position' | 'date' | 'hybrid';
}
```

**Why:** Position-based is great for active sessions, but time-based is needed for "come back tomorrow" scenarios.

### 6. **Extract Spaced Repetition to Separate Service**
```typescript
class SpacedRepetitionService {
  calculateNextReview(item: ItemProgress, comprehension: number): {
    easeFactor: number;
    interval: number;
    nextDuePosition: number;
  };

  selectNextCard(queue: ItemProgress[], currentPosition: number): ItemProgress;
}
```

**Why:** Algorithm is scattered across memorization phase and courseManager. Centralizing allows A/B testing of different SR algorithms.

---

## Summary

The CourseManager is a **well-architected persistence layer** that successfully abstracts storage (file vs MongoDB) while providing rich analytics capabilities. Its strengths:

1. **Clean separation** between AI evaluation and state management
2. **Flexible storage backends** with identical interfaces
3. **Granular progress tracking** at item, topic, and concept levels
4. **Built-in spaced repetition** with ease factor tuning

Key limitations:

1. **No query optimization** - must load entire session to find due items
2. **Position-based scheduling** doesn't account for time gaps
3. **Unbounded growth** of conversation history and attempts
4. **Hardcoded thresholds** for mastery
5. **No cross-concept scheduling** or dependencies

For **learn-fast**, consider:
- **PostgreSQL with JSONB** for better query performance
- **Dedicated review queue** endpoints
- **Time-based scheduling** for long-term retention
- **Background jobs** for analytics pre-computation
- **Separate tables** for attempts to prevent document bloat

---

**End of Report**
