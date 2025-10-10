# Interactive Learning System

## Overview
The Interactive Learning System transforms LearnFast courses into adaptive, AI-powered learning sessions. It guides students through a proven 5-phase progression (high-level → concept-learning → memorization → drawing-connections → complete), using spaced repetition (SM-2 algorithm) and comprehension-based scoring to optimize retention and mastery.

## User Perspective

### The Learning Journey

When you start a learning session, the system takes you through a carefully designed progression:

1. **High-Level Phase**: Build foundational understanding
   - AI asks broad questions about the course concepts
   - Questions cover background knowledge across all topics
   - Progress when you reach 70% average comprehension
   - Example: "Explain the main differences between red and white wines"

2. **Concept-Learning Phase**: Deep dive into each concept
   - Focus on one concept at a time (e.g., "Wine Varieties")
   - AI asks probing questions about specific topics
   - Each topic requires 100% mastery to proceed
   - System tracks which topics need more work and prioritizes them
   - Example: "How does terroir affect wine characteristics?"

3. **Memorization Phase**: Solidify knowledge with flashcards
   - Review individual items (e.g., "Cabernet Sauvignon", "Chardonnay")
   - Spaced repetition schedules reviews at optimal intervals
   - Each item needs 2 successful recalls (80%+ comprehension) to master
   - Most overdue items appear first
   - Special questions (elaboration, connections) appear strategically
   - Example: "What can you tell me about Chardonnay?"

4. **Drawing-Connections Phase**: Synthesize across concepts
   - Apply knowledge to real-world scenarios
   - Connect insights from different concepts
   - Example: "A sommelier must pair wine with spicy food. Which principles apply?"

5. **Complete**: Course mastered!

### The Learning Loop

Each question follows this flow:

```
1. System presents question → You read
2. You type your answer → System validates
3. You submit → AI evaluates (0-1 comprehension score)
4. System shows feedback → You review insights
5. Progress auto-saves → Continue to next question
```

### AI Feedback

After each answer, you receive:
- **Comprehension Score**: 0-100% (how well you understood)
- **Detailed Feedback**: AI explains what was correct, what was missing
- **Target Topic**: Which topic this question addressed (concept-learning)
- **Automatic Progress Tracking**: Mastery updates in real-time

### Scoring Scale

- **80-100%**: Strong mastery (long interval, ease factor bonus)
- **60-80%**: Good understanding (medium interval increase)
- **40-60%**: Partial understanding (review at current interval)
- **20-40%**: Minimal grasp (short interval, ease penalty)
- **0-20%**: No understanding (reset to 1 position)

## Data Flow

### Question → Answer → Evaluation → Save → Next Question

1. **User requests next question**
   - Frontend calls `POST /api/courses/[courseId]/learn` with `action: "get-question"`
   - API loads course data and progress from Supabase
   - `question-selector.ts` determines which question to ask based on:
     - Current phase (high-level, concept-learning, memorization, etc.)
     - Progress state (which topics/items need work)
     - SM-2 scheduling (for flashcards)
   - Question generated using phase-specific AI prompts
   - Returns: `{ question, questionType, targetTopic/targetItem }`

2. **User answers question**
   - Frontend sends answer via `POST /api/courses/[courseId]/learn` with `action: "submit-answer"`
   - API receives: `{ userAnswer, questionData, phase, concept }`

3. **AI evaluates comprehension**
   - `comprehension-evaluator.ts` uses `generateObject` with GPT-4.1
   - Selects phase-appropriate evaluation prompt
   - Returns: `{ score: 0-1, response: string, targetTopic?: string }`

4. **Progress auto-saves**
   - `progress-tracker.ts` updates Supabase `course_progress` table:
     - Updates `concepts_progress` JSONB (topic/item progress)
     - Appends to `performance.comprehension_scores` array
     - Calculates `flashcard_accuracy` percentage
     - Updates `session_memory.messages` (last 20)
     - Sets `last_accessed_at` timestamp

5. **SM-2 scheduling (if flashcard)**
   - `sm2-scheduler.ts` updates item schedule:
     - Increments `globalPositionCounter`
     - Updates `easeFactor` (1.3-4.0 based on comprehension)
     - Calculates `interval` (positions until next review)
     - Sets `nextDuePosition` (globalPosition + interval)
     - Updates `successCount` (reset on failure)

6. **Phase transition check**
   - `phase-manager.ts` evaluates if phase should advance:
     - **High-level → Concept-learning**: Avg comprehension ≥ 70%
     - **Concept-learning → Memorization**: All topics = 100%
     - **Memorization → Next concept**: All items ≥ 2 successes
     - **All concepts → Drawing-connections**: Manual
   - If transition occurs, updates `current_phase` in database

7. **Next question generated**
   - API fetches updated progress
   - Generates next question with new context
   - Returns full response with evaluation + next question

8. **UI updates**
   - Frontend displays feedback
   - Progress bars update
   - Next question loads

## Implementation

### Key Files

**Core Learning Logic:**
- `src/lib/learning/question-selector.ts` - Selects next question based on phase and SM-2 scheduling
- `src/lib/learning/comprehension-evaluator.ts` - AI-based answer evaluation with 0-1 scoring
- `src/lib/learning/phase-manager.ts` - Phase transition logic and threshold checks
- `src/lib/learning/sm2-scheduler.ts` - Spaced repetition algorithm (SM-2)
- `src/lib/learning/progress-tracker.ts` - Auto-save progress, calculate mastery metrics
- `src/lib/learning/types.ts` - Type definitions and SM2_CONFIG constants

**API Integration:**
- `src/app/api/courses/[courseId]/learn/route.ts` - Main learning API endpoint
  - Handles `get-question` and `submit-answer` actions
  - Orchestrates question selection, evaluation, progress saving, and phase transitions
  - Returns comprehensive response with evaluation + next question

**Test Suite:**
- `src/lib/learning/comprehension-evaluator.test.ts` - Tests AI evaluation across answer qualities (excellent/good/partial/poor/"I don't know")
- `src/lib/learning/sm2-scheduler.test.ts` - Tests spaced repetition algorithm with different comprehension scenarios
- `src/lib/learning/phase-manager.test.ts` - Tests phase transition logic across all scenarios
- `src/lib/learning/progress-tracker.test.ts` - Tests progress calculation and metrics
- `src/lib/learning/question-selector.test.ts` - Tests question selection logic per phase
- `src/lib/learning/test-fixtures.ts` - Shared test data (sample courses, mock progress)

**AI Prompts:**
- `src/ai/prompts/highLevel.ts` - High-level phase prompts (questions + evaluation)
- `src/ai/prompts/conceptLearning.ts` - Concept-learning phase prompts
- `src/ai/prompts/memorization/flashcard.ts` - Flashcard prompts
- `src/ai/prompts/memorization/elaboration.ts` - Elaboration questions (when struggling)
- `src/ai/prompts/memorization/connectionQuestion.ts` - Connection questions (link strong/weak items)
- `src/ai/prompts/memorization/conceptAwareHighLevel.ts` - High-level synthesis during memorization

**UI Components:**
- `src/components/learning/learning-canvas.tsx` - Main learning interface with state machine (not yet created, planned)

### Database

**Tables:**
- `course_progress` - Tracks learning progress
  - `current_phase` (TEXT): Current phase ('high-level', 'concept-learning', 'memorization', 'drawing-connections')
  - `current_concept` (TEXT): Name of current concept being studied
  - `concepts_progress` (JSONB): Detailed progress per concept
    - Structure: `Record<conceptName, ConceptProgressTracking>`
    - Contains: `topicProgress`, `itemsProgress`, `specialQuestionsAsked`, `globalPositionCounter`
  - `performance` (JSONB): Performance metrics
    - `comprehension_scores: number[]` - All comprehension scores
    - `flashcard_accuracy: number` - Percentage of scores ≥ 80%
    - `time_spent: number` - Total minutes spent learning
  - `session_memory` (JSONB): Session context
    - `messages: Array<{role, content}>` - Last 20 messages
    - `context: unknown` - Additional context
  - `last_accessed_at` (TIMESTAMPTZ): Last learning activity

**Key Data Structures:**

```typescript
// Per-concept progress tracking
ConceptProgressTracking {
  conceptName: string;
  globalPositionCounter: number;        // Increments after each flashcard

  topicProgress: Record<string, {       // Concept-learning phase
    topicName: string;
    currentComprehension: number;       // 0-1 (exponential moving average)
    attempts: ConceptAttempt[];
  }>;

  itemsProgress: Record<string, {       // Memorization phase
    itemName: string;
    successCount: number;               // Need 2 for mastery
    easeFactor: number;                 // 1.3-4.0 (SM-2)
    interval: number;                   // Positions until next review
    nextDuePosition: number;            // When item is due
    lastReviewPosition: number;
    attempts: FlashcardAttempt[];
  }>;

  specialQuestionsAsked: Array<{        // Track special questions
    type: 'elaboration' | 'connection' | 'high-level';
    timestamp: Date;
  }>;
}
```

### SM-2 Algorithm Configuration

```typescript
SM2_CONFIG = {
  MIN_EASE_FACTOR: 1.3,
  MAX_EASE_FACTOR: 4.0,
  INITIAL_EASE_FACTOR: 2.5,

  // Interval multipliers based on comprehension
  INTERVAL_MULTIPLIERS: {
    VERY_POOR: 1,       // ≤ 0.2: Reset to 1 position
    POOR: 0.8,          // 0.2-0.4: Short interval
    MEDIUM: 1.0,        // 0.4-0.6: Maintain interval
    GOOD: 3.0,          // 0.6-0.8: 3x ease factor
    PERFECT: 5.0,       // 0.8-1.0: 5x ease factor
  },

  // Ease factor adjustments
  EASE_ADJUSTMENTS: {
    VERY_POOR: 0.8,     // 20% penalty (multiply ease by 0.8)
    POOR: 0.85,         // 15% penalty
    PERFECT: 1.15,      // 15% bonus
  },
};
```

## Phase Progression Details

### Phase 1: High-Level (Background Knowledge)

**Purpose**: Build foundational understanding across all course concepts

**How it works**:
- AI asks broad questions covering all high-level topics from all concepts
- Each answer receives a comprehension score (0-1)
- System tracks average comprehension across all topics
- Progress tracked in `concepts_progress[conceptName].topicProgress`

**Completion criteria**: Average comprehension ≥ 0.7 (70%)

**Example questions**:
- "What are the foundational concepts of wine tasting?"
- "Explain the main differences between red and white wines"

**Maps to requirement**: FR-PT-1, FR-PT-2 (High-Level → Concept-Learning threshold)

---

### Phase 2: Concept-Learning (Deep Understanding)

**Purpose**: Master each topic within a concept to 100%

**How it works**:
- Focus on one concept at a time (e.g., "Wine Varieties")
- AI asks deep questions about individual topics
- Each topic has a `currentComprehension` score (0-1)
- Score updated using exponential moving average (30% new, 70% old)
- System prioritizes unmastered topics (comprehension < 1.0)

**Completion criteria**: ALL topics in current concept reach 1.0 (100%)

**Example questions**:
- "Explain how tannins affect wine structure"
- "How does terroir affect wine characteristics?"

**Maps to requirement**: FR-PT-1, FR-PT-2 (Concept-Learning → Memorization threshold)

---

### Phase 3: Memorization (Flashcard Spaced Repetition)

**Purpose**: Solidify knowledge of individual items with optimal scheduling

**How it works**:
- Review individual items (e.g., "Cabernet Sauvignon", "Chardonnay")
- SM-2 algorithm schedules each item based on comprehension
- `globalPositionCounter` increments after each flashcard
- Items become "due" when `nextDuePosition ≤ globalPositionCounter`
- Most overdue items appear first
- Each item needs `successCount ≥ 2` to master

**Special Questions** (strategic interruptions):
- **Elaboration** (40% when struggling ≤ 0.4): Deeper explanation
- **Connection** (30% when mastering ≥ 0.8): Link strong item to weak item
- **High-Level** (20% anytime): Synthesis question

**Completion criteria**: ALL items have `successCount ≥ 2`

**Example questions**:
- "What can you tell me about Chardonnay?"
- "How does Chardonnay relate to Sauvignon Blanc?" (connection question)

**Maps to requirement**: FR-SR-1, FR-SR-2, FR-SR-3 (SM-2 algorithm), FR-LF-4 (Special questions)

---

### Phase 4: Drawing-Connections (Synthesis)

**Purpose**: Apply knowledge across concepts to real-world scenarios

**How it works**:
- Present cross-concept scenarios from course's `drawing-connections` array
- Student synthesizes insights from multiple concepts
- Tests ability to apply knowledge practically

**Completion criteria**: All connection scenarios completed

**Example questions**:
- "A sommelier must pair wine with spicy food. Which principles apply?"

**Maps to requirement**: FR-PT-1 (Drawing-Connections → Complete)

---

### Phase 5: Complete

**Purpose**: Course mastered!

**How it works**:
- All concepts, topics, and items mastered
- Student can review anytime
- Certificate of completion (future feature)

## Module Responsibilities

### question-selector.ts

**Purpose**: Determines which question to ask next based on current phase

**Key functions**:
- `selectNextQuestion(progress, course)` - Main entry point
  - Switches on `current_phase`
  - Delegates to phase-specific generators
  - Returns `QuestionData` with question text, type, target

**Phase-specific logic**:
- **High-level**: Generates broad questions covering all topics
- **Concept-learning**: Focuses on unmastered topics (comprehension < 1.0)
- **Memorization**: Uses SM-2 scheduling or special question triggers
- **Drawing-connections**: Selects from course scenarios

**Maps to requirement**: FR-LF-2 (Question types by phase)

---

### comprehension-evaluator.ts

**Purpose**: Evaluates user answers using AI and returns 0-1 comprehension score

**Key functions**:
- `evaluateAnswer(params)` - Evaluates answer with AI
  - Uses `generateObject` from Vercel AI SDK 5
  - Selects phase-appropriate evaluation prompt
  - Returns structured: `{ score: number, response: string, targetTopic?: string }`

**Evaluation prompts**:
- High-level: `highLevelPrompts.evaluationSystem()`
- Concept-learning: `conceptLearningPrompts.evaluationSystem()`
- Memorization: `flashcardPrompts.evaluationSystem()`
- Drawing-connections: Custom prompt (TODO)

**Scoring scale**:
- 0.8-1.0: Strong mastery
- 0.6-0.8: Good understanding
- 0.4-0.6: Partial understanding
- 0.2-0.4: Minimal grasp
- 0.0-0.2: No understanding

**Maps to requirement**: FR-LF-3 (Answer evaluation)

---

### phase-manager.ts

**Purpose**: Checks if current phase should transition to next phase

**Key functions**:
- `checkPhaseTransition(progress, course, conceptName?)` - Returns `{ shouldTransition, nextPhase?, reason? }`

**Transition logic**:
- **High-level → Concept-learning**: `calculateAverageComprehension() >= 0.7`
- **Concept-learning → Memorization**: `getUnmasteredTopics().length === 0` (all topics = 1.0)
- **Memorization → Next concept**: `getUnmasteredItems().length === 0` (all items ≥ 2 successes)
  - If more concepts exist: → Concept-learning for next concept
  - If last concept: → Drawing-connections
- **Drawing-connections → Complete**: All scenarios answered

**Helper functions**:
- `calculateAverageComprehension()` - Averages topic comprehension across concepts
- `getUnmasteredTopics()` - Filters topics with comprehension < 1.0
- `getUnmasteredItems()` - Filters items with successCount < 2

**Maps to requirement**: FR-PT-1, FR-PT-2, FR-PT-3 (Phase transitions)

---

### sm2-scheduler.ts

**Purpose**: Implements SM-2 spaced repetition algorithm for optimal flashcard scheduling

**Key functions**:
- `updateSM2Schedule(currentSchedule, comprehension, globalPosition)` - Returns new schedule
  - Updates `easeFactor` based on comprehension
  - Calculates new `interval`
  - Determines `nextDuePosition = globalPosition + interval`
  - Updates `successCount` (increments if ≥ 0.8, resets if < 0.8)

- `selectNextFlashcardItem(conceptProgress, conceptName)` - Returns next item to review
  - Finds all unmastered items (`successCount < 2`)
  - Prioritizes overdue items (`nextDuePosition ≤ globalPositionCounter`)
  - Sorts by most overdue first
  - If no overdue, selects earliest `nextDuePosition`

- `recordFlashcardAttempt(params)` - Saves flashcard attempt
  - Increments `globalPositionCounter`
  - Calls `updateSM2Schedule()`
  - Records attempt in `itemsProgress[itemName].attempts`
  - Saves to database

**Maps to requirement**: FR-SR-1, FR-SR-2, FR-SR-3 (SM-2 algorithm)

---

### progress-tracker.ts

**Purpose**: Auto-saves progress and calculates mastery metrics

**Key functions**:
- `autoSaveProgress(params)` - Auto-saves after each interaction
  - Updates `concepts_progress` based on question type
  - Updates `performance` metrics (comprehension_scores, flashcard_accuracy)
  - Updates `session_memory.messages` (keeps last 20)
  - Sets `last_accessed_at` timestamp

- `calculateConceptMastery(conceptProgress)` - Returns 0-100%
  - Averages topic comprehension (0-1 scale)
  - Averages item mastery (successCount / 2, max 1.0)
  - Combines both and converts to percentage

- `countDueFlashcards(conceptProgress)` - Returns count
  - Filters items where `nextDuePosition ≤ globalPositionCounter`
  - Excludes mastered items (`successCount >= 2`)

- `calculateOverallProgress(conceptsProgress, totalConcepts)` - Returns 0-100%
  - Counts concepts with mastery ≥ 80%
  - Divides by total concepts

**Maps to requirement**: FR-PR-1, FR-PR-2 (Progress tracking and visualization)

## Testing

### Manual Test Flow

1. **Start learning session**:
   - Navigate to `/learn/[courseId]`
   - Verify learning canvas loads with first question
   - Should be in "high-level" phase

2. **Answer high-level questions**:
   - Submit varied answers (excellent, good, partial, poor)
   - Verify comprehension scores match answer quality
   - Check progress sidebar updates in real-time
   - Continue until average comprehension ≥ 70%

3. **Observe phase transition**:
   - Should see celebration: "High-level mastery: 75%"
   - Phase transitions to "concept-learning"
   - Current concept set to first concept

4. **Answer concept questions**:
   - Submit answers for each topic in concept
   - Verify topic progress bars fill up
   - Each topic needs 100% comprehension
   - Check that system prioritizes unmastered topics

5. **Phase transitions to memorization**:
   - Celebration: "All topics mastered in [Concept]"
   - Start flashcard reviews

6. **Flashcard scheduling**:
   - Answer flashcards with varied comprehension
   - Verify overdue items appear first
   - Check that well-answered items have longer intervals
   - Poorly-answered items reset to position 1
   - Each item needs 2 successful recalls (≥ 80%)

7. **Complete concept, move to next**:
   - After all items mastered, should transition to next concept's "concept-learning"
   - If last concept, transitions to "drawing-connections"

### Unit Tests

Run with: `npx tsx src/lib/learning/[module].test.ts`

**comprehension-evaluator.test.ts**:
- Tests AI evaluation across answer qualities:
  - Excellent (0.8-1.0), Good (0.6-0.8), Partial (0.4-0.6), Poor (0.2-0.4), "I don't know" (0.0-0.2)
- Tests all three phases: high-level, concept-learning, memorization
- Validates score ranges and AI feedback quality

**sm2-scheduler.test.ts**:
- Tests perfect recall (0.8-1.0): Ease ↑15%, long intervals
- Tests poor recall (0.0-0.4): Ease ↓20%, reset to position 1
- Tests medium recall (0.4-0.8): Ease unchanged, moderate intervals
- Tests realistic progression to mastery (mixed performance)
- Tests flashcard selection (overdue priority, mastered items skipped)
- Tests no overdue items (selects next due)

**phase-manager.test.ts**:
- Tests high-level transitions (threshold: 0.7)
- Tests concept-learning transitions (all topics = 1.0)
- Tests memorization transitions:
  - To next concept (more concepts exist)
  - To drawing-connections (last concept)
- Tests no transition scenarios (incomplete mastery)

**progress-tracker.test.ts**:
- Tests auto-save after each interaction
- Tests mastery calculations (concept, overall)
- Tests due flashcard counts
- Tests accuracy calculations

**question-selector.test.ts**:
- Tests question selection per phase
- Tests high-level question generation
- Tests concept-learning topic prioritization
- Tests memorization SM-2 scheduling
- Tests special question triggers

### Expected Behavior

**Phase transitions**:
- High-level → Concept-learning: Automatic when avg comprehension ≥ 70%
- Concept-learning → Memorization: Automatic when all topics = 100%
- Memorization → Next concept: Automatic when all items ≥ 2 successes
- All concepts → Drawing-connections: Automatic
- Drawing-connections → Complete: Manual (all scenarios answered)

**SM-2 scheduling**:
- Perfect recall (≥ 0.8): Long interval (ease × 5), ease ↑15%
- Good recall (0.6-0.8): Medium interval (ease × 3), ease unchanged
- Partial recall (0.4-0.6): Maintain interval (ease × 1.0), ease unchanged
- Poor recall (0.2-0.4): Short interval (ease × 0.8), ease ↓15%
- Very poor recall (≤ 0.2): Reset to position 1, ease ↓20%

**Progress tracking**:
- Auto-saves after every question
- Mastery updates in real-time
- Progress bars reflect topic/item completion
- Comprehension scores stored in array
- Flashcard accuracy = (scores ≥ 0.8) / total scores × 100%

## Configuration

### Environment Variables

- `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase public API key
- `OPENAI_API_KEY` - OpenAI API key for GPT-4.1 (evaluations and questions)

### Feature Flags

None currently. All features are enabled by default.

### SM2_CONFIG Constants

Located in `src/lib/learning/types.ts` (lines 101-119)

**Do not modify** without updating `.docs/requirements/interactive-learning-requirements.md`

These values are tuned based on research:
- `INITIAL_EASE_FACTOR: 2.5` - Standard SM-2 default
- `MIN_EASE_FACTOR: 1.3` - Prevents items from becoming too difficult
- `MAX_EASE_FACTOR: 4.0` - Prevents items from becoming too easy
- Interval multipliers calibrated to 0-1 comprehension scale
- Ease adjustments provide 15-20% penalties/bonuses

## Usage Example

### API Integration

```typescript
// Frontend learning session flow

// 1. Get next question
const questionResponse = await fetch(`/api/courses/${courseId}/learn`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    action: 'get-question',
    phase: progress.current_phase,
    concept: progress.current_concept,
  }),
});

const questionData = await questionResponse.json();
// Returns: { question, questionType, targetTopic?, targetItem? }

// 2. User answers question
const userAnswer = "Red wines are made by fermenting...";

// 3. Submit answer
const submitResponse = await fetch(`/api/courses/${courseId}/learn`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    action: 'submit-answer',
    userAnswer,
    questionData,
    phase: progress.current_phase,
    concept: progress.current_concept,
  }),
});

const evaluation = await submitResponse.json();
// Returns: {
//   score: 0.85,
//   response: "Excellent! You correctly identified...",
//   targetTopic: "Red vs White wine characteristics",
//   transitioned: true,
//   newPhase: "concept-learning",
//   transitionReason: "High-level mastery: 75%",
//   nextQuestion: { ... }
// }

// 4. Display feedback and update UI
showFeedback(evaluation.response, evaluation.score);
updateProgressBars();

// 5. If phase transitioned, show celebration
if (evaluation.transitioned) {
  showPhaseTransition(evaluation.newPhase, evaluation.transitionReason);
}

// 6. Load next question
loadQuestion(evaluation.nextQuestion);
```

### Direct Module Usage

```typescript
import { selectNextQuestion } from '@/lib/learning/question-selector';
import { evaluateAnswer } from '@/lib/learning/comprehension-evaluator';
import { checkPhaseTransition } from '@/lib/learning/phase-manager';
import { autoSaveProgress } from '@/lib/learning/progress-tracker';

// Select next question
const question = await selectNextQuestion(progress, course);

// Evaluate user answer
const evaluation = await evaluateAnswer({
  question: question.question,
  userAnswer: "User's response here",
  phase: 'concept-learning',
  courseName: 'Introduction to Wine Tasting',
  conceptName: 'Wine Varieties',
  topics: ['Red vs White', 'Grape varieties'],
});

// Auto-save progress
await autoSaveProgress({
  userId: user.id,
  courseId: course.id,
  phase: 'concept-learning',
  conceptName: 'Wine Varieties',
  comprehension: evaluation.score,
  targetTopic: evaluation.targetTopic,
  userAnswer: "User's response",
  aiResponse: evaluation.response,
  questionType: 'concept',
});

// Check phase transition
const transition = await checkPhaseTransition(progress, course);
if (transition.shouldTransition) {
  console.log(`Transitioning to ${transition.nextPhase}: ${transition.reason}`);
}
```

## Related Documentation

### Architecture
- **Requirements**: `.docs/requirements/interactive-learning-requirements.md` - Full technical requirements with FR-* identifiers
- **Module Architecture**: `src/lib/learning/CLAUDE.md` - Module responsibilities and patterns
- **Type Definitions**: `src/lib/learning/types.ts` - All TypeScript types

### API
- **Learning Endpoint**: `src/app/api/courses/[courseId]/learn/route.ts` - Main API implementation

### AI Prompts
- **High-Level**: `src/ai/prompts/highLevel.ts`
- **Concept-Learning**: `src/ai/prompts/conceptLearning.ts`
- **Flashcards**: `src/ai/prompts/memorization/flashcard.ts`
- **Elaboration**: `src/ai/prompts/memorization/elaboration.ts`
- **Connections**: `src/ai/prompts/memorization/connectionQuestion.ts`

### Database
- **Schema**: Supabase dashboard → Database → Tables → `course_progress`
- **Types**: `src/types/database.types.ts` - Generated Supabase types
- **Course Types**: `src/types/course.ts` - Course and progress types

### Testing
- **Test Fixtures**: `src/lib/learning/test-fixtures.ts` - Sample courses and mock data
- **Unit Tests**: `src/lib/learning/*.test.ts` - All module tests

## Requirements Mapping

### Functional Requirements Implemented

**Learning Flow (FR-LF-*)**:
- FR-LF-1: Core learning loop (question → answer → feedback → continue) ✅
- FR-LF-2: Question types by phase (high-level, concept, flashcard, special) ✅
- FR-LF-3: Answer evaluation with 0-1 comprehension scoring ✅
- FR-LF-4: Special question triggers (elaboration, connection, high-level) 🚧 (Partially implemented)
- FR-LF-5: User navigation (skip, jump, "I don't know", hints) ❌ (Not yet implemented)

**Phase Transitions (FR-PT-*)**:
- FR-PT-1: Phase progression system (5 phases) ✅
- FR-PT-2: Mastery thresholds (0.7, 1.0, 2 successes) ✅
- FR-PT-3: Automatic phase updates ✅

**Spaced Repetition (FR-SR-*)**:
- FR-SR-1: SM-2 algorithm implementation ✅
- FR-SR-2: Item selection algorithm (overdue priority) ✅
- FR-SR-3: Global position counter per concept ✅

**Progress Tracking (FR-PR-*)**:
- FR-PR-1: Auto-save after each interaction ✅
- FR-PR-2: Progress visualization metrics ✅ (Backend implemented, UI pending)

**User Experience (FR-UX-*)**:
- FR-UX-1: Component structure ❌ (Not yet implemented)
- FR-UX-2: State machine ❌ (Not yet implemented)
- FR-UX-3: Responsive design ❌ (Not yet implemented)
- FR-UX-4: Accessibility ❌ (Not yet implemented)

**API (API-*)**:
- API-1: POST /api/courses/[courseId]/learn ✅

### Legend
- ✅ Fully implemented and tested
- 🚧 Partially implemented
- ❌ Not yet implemented
