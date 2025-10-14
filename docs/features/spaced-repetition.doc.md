# Spaced Repetition Learning System

## Overview
The spaced repetition system implements the SM-2 algorithm to optimize long-term memory retention through scientifically-proven review intervals. It tracks individual flashcard mastery using ease factors (1.3-2.5), adapts review schedules based on comprehension scores (0-1 scale), and guides learners through multiple phases (initialization, high-level, concept-learning, memorization, drawing-connections) with phase-specific teaching strategies.

## User Perspective
Users experience adaptive learning that responds to their individual memory patterns:
- System presents flashcard questions at optimal intervals based on past performance
- Successful recalls exponentially increase the time until next review
- Failed recalls reset items to early review positions for rapid reinforcement
- Special questions (elaboration, connection, application) appear strategically for deeper understanding
- Progress through distinct learning phases with automatic transitions based on mastery thresholds
- Real-time comprehension scoring (0-1) provides granular feedback on understanding depth
- Different item types tracked separately: high-level topics, memorization items, and connection scenarios

## Data Flow

1. User continues learning session from dashboard
2. System loads course data and progress including `concepts_progress` JSONB field
3. AI tutor determines next item based on SM-2 scheduling algorithm (due position vs current position)
4. User receives flashcard question and provides answer
5. AI evaluates response, assigns comprehension score (0-1 scale)
6. Comprehension score triggers SM-2 interval adjustment:
   - Score ≥ 0.8: Interval increased by ease factor, position advanced
   - Score 0.4-0.8: Interval maintained, same position in queue
   - Score < 0.4: Reset to position 1, ease factor decreased
7. Special questions appear when high-mastery items detected or synthesis opportunities identified (max 20% of interactions)
8. System updates `concepts_progress` with new item state, ease factors, intervals
9. Phase mastery calculated from aggregate performance across all items in phase
10. When phase mastery ≥ 0.8, automatic transition to next learning phase
11. Progress API persists updated state including performance metrics and flashcard schedules

## Implementation

### Key Files
- `src/types/course.ts` - Spaced repetition type definitions (FlashcardAttempt, ItemProgress, ConceptProgressTracking, FlashcardSchedule)
- `src/types/database.types.ts` - Database schema types including `concepts_progress`, `current_phase`, `performance` JSONB fields
- `src/app/api/courses/[courseId]/progress/route.ts` - Progress API with comprehension score and flashcard accuracy tracking
- `src/app/api/courses/[courseId]/learn/route.ts` - Learning session API that streams AI tutor responses
- `src/lib/ai/learning-tutor.ts` - AI tutor implementation with SM-2 scheduling logic
- `src/components/learning/chat-interface.tsx` - User interface for flashcard interactions
- `src/components/dashboard/course-card.tsx` - Progress display using flashcard_accuracy field

### Database

Tables:
- `course_progress` - Primary progress tracking table with spaced repetition state
  - `id` (UUID) - Primary key
  - `user_id` (UUID) - Foreign key to auth.users
  - `course_id` (UUID) - Foreign key to courses
  - `current_phase` (TEXT) - One of: initialization, high-level, concept-learning, memorization, drawing-connections
  - `current_concept` (TEXT) - Name of concept currently being learned
  - `concepts_progress` (JSONB) - Per-concept spaced repetition tracking
    - Structure: `Record<string, ConceptProgressTracking>`
    - Each concept tracks: itemsProgress, topicProgress, specialQuestionsAsked, globalPositionCounter
  - `performance` (JSONB) - Aggregate performance metrics
    - `comprehension_scores` (number[]) - History of 0-1 scores for SM-2 algorithm
    - `flashcard_accuracy` (number) - Overall accuracy percentage (0-100)
    - `time_spent` (number) - Minutes spent learning
    - Legacy fields: `correct_answers` (optional), `total_questions` (optional)
  - `session_memory` (JSONB) - Conversation context for AI continuity
  - `last_accessed_at` (TIMESTAMPTZ) - Last activity timestamp
  - `started_at` (TIMESTAMPTZ) - Session start time
  - `completed_at` (TIMESTAMPTZ) - Completion timestamp (nullable)

Indexes:
- `idx_course_progress_user_id` - Fast user-based lookups
- `idx_course_progress_course_id` - Fast course-based lookups
- `idx_course_progress_last_accessed` - Sort by recent activity

RLS Policies:
- All operations require `auth.uid() = user_id`
- Users can SELECT, INSERT, UPDATE, DELETE only their own progress

RPC Functions:
- `get_due_flashcard_items(concept_name, concepts_progress_data, current_position)` - Returns items where `duePosition <= current_position`
- `get_concept_comprehension(concept_name, concepts_progress_data)` - Calculates weighted comprehension from item success rates
- `get_course_progress_percentage(concepts_progress_data, total_concepts)` - Overall course completion based on phase mastery

## Data Structures

### FlashcardAttempt
Individual attempt with AI evaluation:
```typescript
interface FlashcardAttempt {
  question: string;
  userAnswer: string;
  aiResponse: {
    comprehension: number;  // 0-1 score: correctness + completeness + depth
    response: string;
  };
  timestamp: Date;
}
```

### ItemProgress
Tracks individual memorization items (e.g., specific wine varietal):
```typescript
interface ItemProgress {
  itemName: string;
  attempts: FlashcardAttempt[];
  successCount: number;
  easeFactor: number;         // 1.3 (difficult) to 2.5 (easy)
  interval: number;           // Positions until next review
  lastReviewPosition: number; // When last reviewed in global sequence
  nextDuePosition: number;    // When should be reviewed next
}
```

### TopicProgress
High-level topic comprehension within concept:
```typescript
interface TopicProgress {
  topicName: string;
  currentComprehension: number; // 0-1 score of understanding
  attempts: ConceptAttempt[];
}
```

### ConceptProgressTracking
Complete progress for a single concept:
```typescript
interface ConceptProgressTracking {
  conceptName: string;
  itemsProgress: Record<string, ItemProgress>;       // Memorization items
  topicProgress: Record<string, TopicProgress>;      // High-level topics
  specialQuestionsAsked: SpecialQuestion[];          // Deeper learning questions
  globalPositionCounter: number;                     // Current position in sequence
}
```

Stored in `concepts_progress` JSONB field as:
```json
{
  "Wine Basics": {
    "conceptName": "Wine Basics",
    "itemsProgress": {
      "Chardonnay": {
        "itemName": "Chardonnay",
        "easeFactor": 2.1,
        "interval": 5,
        "lastReviewPosition": 10,
        "nextDuePosition": 15,
        "successCount": 3,
        "attempts": [...]
      }
    },
    "topicProgress": {
      "Fermentation Process": {
        "topicName": "Fermentation Process",
        "currentComprehension": 0.85,
        "attempts": [...]
      }
    },
    "specialQuestionsAsked": [],
    "globalPositionCounter": 15
  }
}
```

## SM-2 Algorithm Implementation

### Ease Factor Calculation
```typescript
function updateEaseFactor(
  currentEase: number,
  comprehensionScore: number
): number {
  // SM-2 formula: EF' = EF + (0.1 - (5 - score) * (0.08 + (5 - score) * 0.02))
  // Adapted for 0-1 scale instead of 0-5
  const score5Scale = comprehensionScore * 5;
  const adjustment = 0.1 - (5 - score5Scale) * (0.08 + (5 - score5Scale) * 0.02);
  const newEase = Math.max(1.3, Math.min(2.5, currentEase + adjustment));
  return newEase;
}
```

### Interval Adjustment Rules
Based on comprehension score:
- **High comprehension (≥ 0.8):** `nextInterval = currentInterval * easeFactor`
  - Example: interval=3, ease=2.0 → nextInterval=6
- **Medium comprehension (0.4-0.8):** `nextInterval = currentInterval`
  - Example: interval=3 → nextInterval=3 (repeat)
- **Low comprehension (< 0.4):** `nextInterval = 1`
  - Example: interval=10 → reset to position 1

### Position-Based Scheduling
Items tracked by position in global learning sequence:
```typescript
interface FlashcardSchedule {
  item: string;
  easeFactor: number;
  interval: number;
  duePosition: number;    // When item should appear
  successCount: number;
}

// Determine next item to present
function getNextItem(
  items: FlashcardSchedule[],
  currentPosition: number
): FlashcardSchedule | null {
  // Priority: overdue > due today > upcoming
  const dueItems = items
    .filter(item => item.duePosition <= currentPosition)
    .sort((a, b) => a.duePosition - b.duePosition); // Longest overdue first

  if (dueItems.length > 0) {
    return dueItems[0];
  }

  // No items due yet
  return null;
}
```

## Learning Phases

### Phase Progression
```
initialization → high-level → concept-learning → memorization → drawing-connections
```

Each phase transition occurs when `phaseMastery >= 0.8`:
```typescript
interface ConceptProgressTracking {
  // ...
  phaseMastery: number; // Calculated from aggregate performance
}

// Phase mastery calculation
function calculatePhaseMastery(
  conceptProgress: ConceptProgressTracking
): number {
  const items = Object.values(conceptProgress.itemsProgress);
  const totalComprehension = items.reduce((sum, item) => {
    const recentScores = item.attempts.slice(-3).map(a => a.aiResponse.comprehension);
    const avgComprehension = recentScores.reduce((s, c) => s + c, 0) / recentScores.length;
    return sum + avgComprehension;
  }, 0);

  return totalComprehension / items.length;
}
```

### Phase-Specific Strategies

**Initialization:**
- Orient learner to course structure
- Assess existing knowledge
- Set learning goals

**High-Level:**
- Present conceptual frameworks
- Explain core principles
- Build mental models

**Concept-Learning:**
- Deep dive into specific topics
- Interactive examples
- Formative assessment

**Memorization:**
- Flashcard-based repetition
- SM-2 scheduled reviews
- Rapid recall practice

**Drawing-Connections:**
- Synthesis across concepts
- Application scenarios
- Transfer learning

## Special Questions

Strategic deeper questions (max 20% of interactions):

### Elaboration Questions
Target: High-mastery items (ease factor > 2.2)
```typescript
interface SpecialQuestion {
  type: 'elaboration';
  question: string;     // "Why is Chardonnay considered a versatile grape?"
  answer: string;
  targetItem: string;   // "Chardonnay"
  timestamp: Date;
}
```

### Connection Questions
Target: Multiple related items
```typescript
interface SpecialQuestion {
  type: 'connection';
  question: string;        // "How does Chardonnay relate to Pinot Noir in Burgundy?"
  answer: string;
  targetItem: string;      // "Chardonnay"
  connectedItem: string;   // "Pinot Noir"
  timestamp: Date;
}
```

### Application Questions
Target: Real-world scenarios
```typescript
interface SpecialQuestion {
  type: 'application';
  question: string;  // "A customer wants a crisp white wine. Recommend a Chardonnay style."
  answer: string;
  timestamp: Date;
}
```

## Performance Metrics

### Comprehension Scoring (0-1 Scale)
AI evaluates responses on three dimensions:
1. **Correctness** (0.4 weight) - Factual accuracy
2. **Completeness** (0.3 weight) - Coverage of key points
3. **Depth** (0.3 weight) - Understanding beyond surface level

Example:
```typescript
{
  comprehension: 0.85,
  response: "Great answer! You correctly identified all key characteristics and explained the underlying fermentation process. To deepen understanding, consider how oak aging affects these properties."
}
```

### Flashcard Accuracy
Overall performance metric (0-100%):
```typescript
const flashcardAccuracy = (
  successfulAttempts / totalAttempts
) * 100;

// Successful attempt: comprehension >= 0.8
```

### Comprehension Score History
Tracked for trend analysis:
```typescript
performance: {
  comprehension_scores: [0.6, 0.7, 0.85, 0.9], // Recent history
  flashcard_accuracy: 78.5,
  time_spent: 45
}
```

## API Endpoints

### PATCH /api/courses/[courseId]/progress
Updates progress with spaced repetition data.

Request (camelCase):
```typescript
{
  currentModule: number;
  currentLesson: number;
  performance: {
    comprehensionScores: number[];  // Append new scores
    flashcardAccuracy: number;      // Recalculated percentage
    timeSpent: number;              // Incremented minutes
  };
  sessionMemory: {
    messages: Array<{ role: "user" | "assistant"; content: string }>;
    context: unknown;
  };
}
```

Internal transformation (snake_case for database):
```typescript
updateData.performance = {
  comprehension_scores: performance.comprehensionScores,
  flashcard_accuracy: performance.flashcardAccuracy,
  time_spent: performance.timeSpent,
};
```

Response:
```typescript
{
  data: CourseProgress;  // Updated with new SM-2 state
  message: "Progress updated successfully";
}
```

### POST /api/courses/[courseId]/learn
Streams AI tutor response with SM-2 scheduling.

Request:
```typescript
{
  messages: UIMessage[];  // User conversation history
  context: {
    moduleIndex: number;
    lessonIndex: number;
  };
}
```

Response (streaming):
```typescript
// Server-Sent Events stream
data: { role: "assistant", content: "..." }
```

AI tutor accesses `concepts_progress` from database to:
1. Calculate which items are due for review
2. Select next flashcard based on scheduling
3. Evaluate user response with comprehension score
4. Update item intervals and ease factors
5. Determine if special questions should be triggered

## Configuration
Environment variables (from `.env.local`):
- `NEXT_PUBLIC_SUPABASE_URL` - Database access for progress storage
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Authenticated requests
- `OPENAI_API_KEY` - AI evaluation of comprehension scores

Feature flags:
- None currently implemented
- Future: Toggle SM-2 algorithm strictness levels

## Usage Example

### Typical Learning Flow
```typescript
// 1. User starts learning session
const { data: progress } = await supabase
  .from("course_progress")
  .select("*")
  .eq("course_id", courseId)
  .single();

// 2. System determines next flashcard
const concept = progress.concepts_progress["Wine Basics"];
const dueItems = Object.values(concept.itemsProgress)
  .filter(item => item.nextDuePosition <= concept.globalPositionCounter);

// 3. AI presents flashcard question
const nextItem = dueItems[0];
// Question: "What are the key characteristics of Chardonnay?"

// 4. User provides answer
const userAnswer = "Chardonnay is a white grape that makes crisp wines...";

// 5. AI evaluates with comprehension score
const evaluation = {
  comprehension: 0.85,
  response: "Excellent! You covered body, acidity, and flavor profile..."
};

// 6. Update SM-2 state
const newEaseFactor = updateEaseFactor(nextItem.easeFactor, 0.85);
const newInterval = Math.round(nextItem.interval * newEaseFactor);
const newDuePosition = concept.globalPositionCounter + newInterval;

// 7. Persist updated state
await supabase
  .from("course_progress")
  .update({
    concepts_progress: {
      ...progress.concepts_progress,
      "Wine Basics": {
        ...concept,
        itemsProgress: {
          ...concept.itemsProgress,
          "Chardonnay": {
            ...nextItem,
            easeFactor: newEaseFactor,
            interval: newInterval,
            lastReviewPosition: concept.globalPositionCounter,
            nextDuePosition: newDuePosition,
            successCount: nextItem.successCount + 1,
          }
        },
        globalPositionCounter: concept.globalPositionCounter + 1,
      }
    },
    performance: {
      comprehension_scores: [
        ...progress.performance.comprehension_scores,
        0.85
      ],
      flashcard_accuracy: calculateAccuracy(...),
      time_spent: progress.performance.time_spent + sessionDuration,
    }
  })
  .eq("id", progress.id);
```

## Testing

### Manual Test: SM-2 Interval Adjustment
1. Start new course with memorization items
2. Answer first flashcard correctly (expect high comprehension score ≥ 0.8)
3. Observe in database: `interval` increases, `nextDuePosition` pushed forward
4. Answer next flashcard incorrectly (expect low comprehension score < 0.4)
5. Expected behavior:
   - Item `interval` resets to 1
   - Item `nextDuePosition` set to current position + 1
   - Item `easeFactor` decreases (minimum 1.3)

### Manual Test: Phase Progression
1. Start course in "initialization" phase
2. Complete initialization interactions
3. Progress to "high-level" phase
4. Database check: `current_phase` updates to "high-level"
5. Expected behavior:
   - Phase transition occurs when concept `phaseMastery >= 0.8`
   - AI teaching strategy adapts to new phase
   - Progress percentage reflects phase completion

### Manual Test: Special Questions
1. Master a flashcard item (achieve ease factor > 2.2)
2. Continue learning session
3. Expected behavior:
   - Elaboration question appears: "Why/how does this work?"
   - Special question logged in `specialQuestionsAsked` array
   - Special questions limited to 20% of total interactions
   - Never two special questions consecutively

### Manual Test: Due Item Prioritization
1. Create multiple flashcard items with different `nextDuePosition` values
2. Set some items overdue (duePosition < current position)
3. Continue learning
4. Expected behavior:
   - Overdue items presented first
   - Longest overdue item selected (lowest duePosition)
   - New items appear only when no items due

### Manual Test: Comprehension Score Accuracy
1. Provide perfect answer to flashcard
2. Observe AI response includes comprehension score near 1.0
3. Provide incomplete answer
4. Observe comprehension score in 0.4-0.8 range
5. Provide incorrect answer
6. Observe comprehension score < 0.4
7. Expected behavior:
   - Scores accurately reflect correctness + completeness + depth
   - AI feedback explains score rationale

## Edge Cases

### All Items Overdue
**Scenario:** User returns after extended absence, all items past due
**Handling:**
```typescript
const overdueItems = items
  .filter(item => item.nextDuePosition < currentPosition)
  .sort((a, b) => a.nextDuePosition - b.nextDuePosition);

// Present longest overdue first
return overdueItems[0];
```

### No Items Due
**Scenario:** All items reviewed recently, none due yet
**Handling:**
- If in memorization phase: Present new items from course content
- If in drawing-connections phase: Trigger synthesis scenario
- Advance `globalPositionCounter` to eventually reach next due items

### Perfect Scores Consistently
**Scenario:** User achieves comprehension ≥ 0.95 on multiple items
**Handling:**
```typescript
if (recentAverageComprehension >= 0.95) {
  triggerSpecialQuestion({
    type: 'elaboration',
    targetItem: item.itemName,
  });
}
```

### Repeatedly Failing Item
**Scenario:** User fails same item 5+ times
**Handling:**
- Ease factor bottoms at 1.3 (never goes lower)
- Suggest concept review: "Let's revisit the fundamentals..."
- Offer alternative explanation approaches
- Consider breaking item into smaller sub-concepts

### Phase Mastery Stagnation
**Scenario:** User stuck at 0.75 mastery, can't reach 0.8 threshold
**Handling:**
- Identify weakest items (lowest comprehension)
- Focus review on problematic items
- Provide additional examples/explanations
- Consider adjusting phase transition threshold

## Related Documentation
- Architecture: `.docs/architecture/database-schema.md` - JSONB field structures
- PRD: `.docs/prd.md` - Feature 4: Spaced Repetition Learning System (lines 465-510)
- Progress Tracking: `.docs/features/progress-tracking.doc.md` - Base progress system
- AI Learning: `.docs/features/ai-interactive-learning.doc.md` - Tutor integration
- Types: `src/types/course.ts` - FlashcardAttempt, ItemProgress, ConceptProgressTracking types
- Database: `src/types/database.types.ts` - Schema definitions for `course_progress` table

## Future Enhancements

### Planned (Based on PRD)
- Adaptive ease factor adjustment based on item difficulty patterns
- Cross-concept connection tracking (items that relate across concepts)
- Optimal session length recommendations (stop before fatigue)
- Performance analytics dashboard (weak areas, mastery trends)
- Export spaced repetition data for external tools (Anki, SuperMemo)

### Research Opportunities
- Compare SM-2 vs SM-15 vs FSRS algorithms for this use case
- Optimal special question frequency (currently 20% max)
- Phase transition threshold tuning (currently fixed at 0.8)
- Comprehension score calibration (AI evaluation vs human assessment)
- Long-term retention validation (30-day, 90-day recall tests)
