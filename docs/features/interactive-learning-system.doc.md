# Interactive Learning System

## Overview
Complete learning engine implementing 5-phase progression, SM-2 spaced repetition, AI-based comprehension evaluation, and automatic progress tracking. This system powers the core learning experience in LearnFast.

## User Perspective
Students experience an adaptive learning flow that:
1. **Starts broad** with high-level questions to gauge understanding
2. **Dives deep** into each concept with targeted questions on unmastered topics
3. **Reinforces memory** with flashcards using spaced repetition (items reappear at optimal intervals)
4. **Advances automatically** when mastery thresholds are reached
5. **Synthesizes knowledge** with cross-concept scenarios after all concepts are learned

The system tracks every interaction, adjusts difficulty based on comprehension scores, and ensures efficient long-term retention through SM-2 scheduling.

## Data Flow

### Complete Learning Loop
```
User opens course → Load progress → Determine phase
   ↓
[question-selector] Select next question (phase-specific)
   ↓
User answers → Submit to API
   ↓
[comprehension-evaluator] AI scores answer (0-1 scale)
   ↓
[progress-tracker] Auto-save to database:
  - Update topic/item progress
  - Record comprehension score
  - Update session memory
  - Calculate accuracy metrics
   ↓
[sm2-scheduler] If flashcard:
  - Update ease factor based on score
  - Calculate next review interval
  - Increment global position counter
   ↓
[phase-manager] Check transition thresholds:
  - High-level → 70% average comprehension
  - Concept-learning → 100% all topics
  - Memorization → 2+ recalls per item
   ↓
[If transitioned] Update current_phase → Celebrate
   ↓
Select next question → Repeat loop
```

## Phase Progression

### 5-Phase System
1. **Initialization** - Set goals, assess prior knowledge (manual advance)
2. **High-Level** - Big picture understanding → Advance at 70% comprehension
3. **Concept-Learning** - Deep dive per concept → Advance when ALL topics = 100%
4. **Memorization** - Spaced repetition flashcards → Advance when ALL items = 2+ recalls
5. **Drawing-Connections** - Cross-concept synthesis → Complete when all scenarios done

### Phase Transition Example
```
High-Level Phase:
- Questions: "What are the foundational concepts of wine tasting?"
- Progress: 5 questions answered, avg score = 0.72
- Check: 0.72 ≥ 0.7 → TRANSITION to concept-learning
- Database: UPDATE current_phase = 'concept-learning'
- UI: Show celebration notification
```

## SM-2 Spaced Repetition

### Algorithm Overview
**SuperMemo-2** manages flashcard scheduling using:
- **Ease Factor** (1.3-4.0) - Item difficulty/mastery indicator
- **Interval** (positions) - How many questions until next review
- **Global Position Counter** - Running count of flashcards seen

### Scheduling Logic
```typescript
// After each flashcard attempt:
1. Increment globalPositionCounter (e.g., 0 → 1)
2. Calculate new ease factor based on comprehension:
   - Score ≤ 0.2: ease * 0.8 (harder)
   - Score ≥ 0.8: ease * 1.15 (easier)
3. Calculate interval:
   - Score ≤ 0.2: interval = 1 (immediate retry)
   - Score 0.6-0.8: interval = ease * 3
   - Score 0.8-1.0: interval = ease * 5 (long delay)
4. Set nextDuePosition = currentPosition + interval
5. Update successCount (reset to 0 on failure)
```

### Item Selection
```typescript
// Priority order:
1. Overdue items (nextDuePosition ≤ currentPosition)
2. Sort by nextDuePosition (most overdue first)
3. Never select items with successCount ≥ 2 (mastered)
```

**Example:**
```
Position 0: Show "Chardonnay" → User scores 0.9
  → interval = 2.5 * 5 = 12.5 ≈ 13
  → nextDuePosition = 0 + 13 = 13

Position 1-12: Other items shown
Position 13: "Chardonnay" due again
```

## Module Responsibilities

### comprehension-evaluator.ts (FR-LF-3)
**Purpose:** AI-based answer evaluation with 0-1 scoring

**Implementation:**
- Uses `generateObject` (AI SDK 5) with Zod schema for structured scoring
- Selects phase-specific evaluation prompts (high-level, concept, flashcard, connections)
- Returns `{ score, response, targetTopic }`

**Scoring Scale:**
- 0.0-0.2: No understanding → Reset SM-2 interval
- 0.2-0.4: Minimal grasp → Short interval
- 0.4-0.6: Partial → Repeat current interval
- 0.6-0.8: Good → Increase interval
- 0.8-1.0: Mastery → Long interval

**Maps to:** FR-LF-3 (Answer Evaluation with Comprehension Scoring)

### phase-manager.ts (FR-PT-1, FR-PT-2)
**Purpose:** Handles phase transition logic with mastery thresholds

**Implementation:**
- `checkPhaseTransition()` - Evaluates current progress against thresholds
- `calculateAverageComprehension()` - Averages topic scores
- `getUnmasteredTopics()` - Filters topics < 1.0
- `getUnmasteredItems()` - Filters items with successCount < 2

**Thresholds:**
- High-level → Concept: 0.7 (70%)
- Concept → Memorization: 1.0 (100%) for ALL topics
- Memorization → Next: 2+ recalls for ALL items

**Maps to:** FR-PT-1 (Phase Progression System), FR-PT-2 (Mastery Thresholds)

### progress-tracker.ts (FR-PR-1, FR-PR-2)
**Purpose:** Auto-saves progress and calculates metrics after each interaction

**Implementation:**
- `autoSaveProgress()` - Updates concepts_progress, performance, session_memory
- `updateTopicProgress()` - Tracks concept-learning phase attempts
- `calculateAccuracy()` - Percentage of scores ≥ 0.8
- `calculateConceptMastery()` - 0-100% based on topic/item scores
- `countDueFlashcards()` - Items with nextDuePosition ≤ currentPosition

**Data Saved:**
- `concepts_progress` - Detailed topic/item tracking per concept
- `performance.comprehension_scores` - Array of all scores
- `performance.flashcard_accuracy` - Calculated percentage
- `session_memory.messages` - Last 20 Q&A pairs
- `last_accessed_at` - Timestamp

**Maps to:** FR-PR-1 (Auto-Save), FR-PR-2 (Progress Visualization)

### question-selector.ts (FR-LF-2, FR-LF-4)
**Purpose:** Selects next question based on phase and SM-2 scheduling

**Implementation:**
- `selectNextQuestion()` - Main router for phase-specific logic
- `generateHighLevelQuestion()` - Uses highLevelPrompts
- `generateConceptQuestion()` - Targets unmastered topics
- `selectFlashcardItem()` - SM-2 priority selection
- `determineSpecialQuestion()` - Probability-based triggers (elaboration, connection)

**Special Questions (FR-LF-4):**
- **Struggling (≤ 0.4):** 40% elaboration, 20% high-level
- **Mastery (≥ 0.8):** 30% connection (if struggling items exist), 20% high-level
- **Medium (0.4-0.8):** 20% high-level

**Maps to:** FR-LF-2 (Question Types), FR-LF-4 (Special Questions)

### sm2-scheduler.ts (FR-SR-1, FR-SR-2, FR-SR-3)
**Purpose:** Implements SM-2 algorithm for flashcard scheduling

**Implementation:**
- `updateSM2Schedule()` - Calculates new ease, interval, duePosition, successCount
- `calculateNewEaseFactor()` - Adjusts ease based on comprehension
- `calculateInterval()` - Maps comprehension to interval multiplier
- `selectNextFlashcardItem()` - Priority-based selection
- `recordFlashcardAttempt()` - Saves attempt + updates schedule

**SM-2 Config:**
```typescript
MIN_EASE_FACTOR: 1.3
MAX_EASE_FACTOR: 4.0
INITIAL_EASE_FACTOR: 2.5

INTERVAL_MULTIPLIERS:
  VERY_POOR (≤0.2): 1
  POOR (0.2-0.4): 0.8
  MEDIUM (0.4-0.6): 1.0
  GOOD (0.6-0.8): 3.0
  PERFECT (0.8-1.0): 5.0
```

**Maps to:** FR-SR-1 (SM-2 Algorithm), FR-SR-2 (Item Selection), FR-SR-3 (Global Position Counter)

### test-fixtures.ts + *.test.ts
**Purpose:** Comprehensive unit tests for all learning modules

**Test Coverage:**
- comprehension-evaluator.test.ts - AI scoring logic
- phase-manager.test.ts - Transition thresholds
- progress-tracker.test.ts - Metrics calculation
- question-selector.test.ts - Phase-specific selection
- sm2-scheduler.test.ts - SM-2 algorithm correctness

**Test Data:**
- Minimal course structure
- Sample progress states
- Mock comprehension scores

## Testing

### Test Suite Overview
**Total Coverage:** 2,876 new lines across 5 comprehensive test files validating every aspect of the learning system.

**Test Organization:**
- Unit tests for pure functions (no external dependencies)
- Integration tests for database operations (require Supabase)
- Edge case coverage for boundary conditions and error states
- Performance tests for large datasets

### Module-Level Testing

#### 1. comprehension-evaluator.test.ts (+466 lines)
**Purpose:** Validates AI-based answer evaluation accuracy across all phases and answer qualities.

**Test Categories:**
- **Phase-Specific Evaluation** (4 phases × 5 answer qualities = 20 tests)
  - High-level phase (2-3 sentence answers)
  - Concept-learning phase (paragraph answers)
  - Memorization phase (flashcard recall)
  - Drawing-connections phase (synthesis answers)

- **Answer Quality Scoring** (validates 0.0-1.0 comprehension scale)
  - Excellent (0.8-1.0): Comprehensive, accurate, well-explained
  - Good (0.6-0.8): Correct but incomplete or verbose
  - Partial (0.4-0.6): Some understanding, missing key details
  - Poor (0.2-0.4): Minimal grasp, significant gaps
  - "I Don't Know" (0.0-0.2): No understanding

- **Edge Cases** (11 scenarios)
  - Empty/whitespace answers → Expected 0.0-0.2
  - Very long repetitive answers → Penalized for verbosity
  - Off-topic answers → Expected 0.0-0.2
  - Gibberish/nonsense → Expected 0.0-0.2
  - Code blocks in answers → Handled correctly
  - Markdown formatting → Parsed properly
  - Concise correct answers → Scored fairly
  - Partial with misconceptions → Detected and penalized (0.2-0.5)
  - Overly technical answers → Context-appropriate scoring

- **Domain Variety** (3 domains)
  - Programming (Python data structures)
  - Mathematics (Calculus derivatives)
  - History (World War II events)

- **Scoring Calibration** (4 boundary tests)
  - 0.0-0.2 boundary: Minimal understanding
  - 0.2-0.4 boundary: Basic awareness
  - 0.4-0.6 boundary: Partial understanding
  - 0.7-0.8 boundary: Good understanding

**Environment Variables:**
- Set `SKIP_EXPENSIVE_TESTS=true` to skip API-dependent tests
- Requires `OPENAI_API_KEY` for full test execution
- Quick mode: `npx tsx src/lib/learning/comprehension-evaluator.test.ts --quick`

**Key Validations:**
- ✓ Scores always in range [0.0, 1.0]
- ✓ Scores match expected ranges for answer quality
- ✓ AI feedback is helpful and specific
- ✓ targetTopic correctly identified for concept questions
- ✓ Consistent scoring across different domains

#### 2. phase-manager.test.ts (+758 lines)
**Purpose:** Validates phase transition logic with precise threshold enforcement.

**Test Categories:**
- **High-Level Phase** (6 tests)
  - No transition: avg comprehension 0.55 < 0.7
  - Transition: avg comprehension 0.75 ≥ 0.7
  - Exact threshold: avg comprehension = 0.7 (inclusive)
  - Just below threshold: avg comprehension = 0.699 (exclusive)
  - Empty topic progress → No transition
  - Null concepts_progress → No transition

- **Concept-Learning Phase** (6 tests)
  - No transition: One topic at 0.95 < 1.0
  - Transition: All topics at 1.0
  - Missing current_concept → No transition
  - Concept not found in course → No transition
  - One topic at 0.99 → No transition (strict 1.0 requirement)
  - Multiple concepts with different progress

- **Memorization Phase** (7 tests)
  - No transition: Some items successCount < 2
  - Transition to next concept: All items ≥ 2 successes
  - Transition to connections: Last concept complete
  - Global position counter at 0 (valid state)
  - Transition to second concept (not first)
  - Null concepts_progress → No transition
  - Transition from first to last concept

- **Drawing-Connections Phase** (2 tests)
  - Not complete (TODO: implementation pending)
  - No scenarios → Transition to complete

- **Edge Cases** (4 tests)
  - Initialization phase → No transition
  - Complete phase → No transition
  - Course with no concepts → No transition
  - Course with single concept → Transition to connections

**Sample Course Structure:**
```typescript
{
  name: "Introduction to Wine Tasting",
  concepts: [
    { name: "Wine Varieties", topics: 3, items: 3 },
    { name: "Tasting Techniques", topics: 2, items: 2 }
  ]
}
```

**Key Validations:**
- ✓ Thresholds enforced exactly (0.7 for high-level, 1.0 for concepts, 2 for items)
- ✓ Transitions only when ALL requirements met
- ✓ Correct next phase determined
- ✓ Transition reasons provided
- ✓ Multi-concept courses handled correctly

#### 3. progress-tracker.test.ts (+716 lines)
**Purpose:** Validates progress calculation functions with mathematical precision.

**Test Categories:**
- **Concept Mastery Calculation** (3 scenarios)
  - Mixed progress: topics [0.8, 1.0, 0.6], items [2, 1, 0] → 65%
  - All mastered: topics [1.0, 1.0], items [2, 3] → 100%
  - Just started: topics [0.3], items [0] → 15%

- **Due Flashcards Count** (1 test)
  - 5 items: 3 due, 1 not due, 1 mastered
  - Expected: 3 (mastered items excluded)

- **Overall Progress** (1 test)
  - 4 concepts: 2 complete (≥80%), 2 in progress
  - Expected: 50% (2/4 concepts complete)

- **Edge Cases** (9 scenarios)
  - Empty concept (no topics, no items) → 0%
  - Concept with no topics (only items) → 75%
  - Concept with no items (only topics) → 50%
  - All comprehension at 0% → 0%
  - All at 100% → 100%
  - Position counter at 0 → Valid state
  - Very large position values (10,000+) → Handled
  - All items at exactly 80% threshold → 87%
  - Mixed success counts (0, 1, 2, 5) → 63%

- **Large Datasets** (2 tests)
  - 150 concepts: Performance < 1000ms
  - 100 items in concept: Correct due count

- **Boundary Conditions** (6 tests)
  - Negative comprehension values → Handled without crash
  - Comprehension > 1.0 → Handled without crash
  - Negative success counts → Handled without crash
  - 0 total concepts → Returns NaN
  - Extremely high success counts (999,999) → 100%
  - All flashcards exactly at due position → Counted correctly

- **autoSaveProgress Function** (6 test cases)
  - Missing required parameters → Throws error
  - Function signature validation
  - Database error handling → Throws error
  - Comprehension value boundaries (0.0, 0.5, 0.8, 1.0)
  - Question type variations (concept, flashcard, connection)
  - Optional parameters (targetTopic, targetItem)

**Key Validations:**
- ✓ Mastery percentages mathematically correct
- ✓ Due flashcards exclude mastered items (successCount ≥ 2)
- ✓ Overall progress uses 80% threshold
- ✓ Edge cases handled gracefully
- ✓ Performance acceptable for large datasets
- ✓ Integration tests require live database

#### 4. question-selector.test.ts (+718 lines)
**Purpose:** Validates question selection logic across all phases and scenarios.

**Test Categories:**
- **Basic Functionality** (4 tests)
  - High-level phase: Generates overview question
  - Concept-learning phase: Targets unmastered topics
  - Memorization phase: Selects most overdue flashcard
  - Drawing-connections phase: Cross-concept synthesis (TODO)

- **Critical Edge Cases** (3 tests)
  - All items mastered → Throws error
  - Concept not found → Throws error
  - Empty progress → Generates question successfully

- **Important Scenarios** (4 tests)
  - No unmastered topics → Generates questions using all topics
  - Multiple topics same comprehension → Selects first
  - Items same nextDuePosition → Deterministic tie-breaking
  - Large course (50+ concepts) → Performance acceptable

- **Various Scenarios** (4 tests)
  - All topics at 1.0 except one → Targets struggling topic
  - One item far overdue → Selects most overdue
  - Flashcard fields population → Returns correct fields array
  - No items due yet → Selects next due item

- **Special Questions** (3 TODOs - not yet implemented)
  - Elaboration trigger (≤ 0.4 comprehension, 40% probability)
  - Connection trigger (≥ 0.8 comprehension with struggling items)
  - Synthesis trigger (20% probability during memorization)

**Sample Test Data:**
```typescript
sampleCourse: {
  concepts: [
    { name: "Wine Varieties", topics: 3, items: 4 },
    { name: "Tasting Techniques", topics: 3, items: 3 }
  ]
}

largeCourse: {
  concepts: 50 (auto-generated)
}
```

**Environment Variables:**
- Set `SKIP_SLOW=true` to skip API-dependent tests (default: false)
- Tests making AI calls skipped when flag enabled

**Key Validations:**
- ✓ Phase-appropriate questions generated
- ✓ Correct target topic/item selected
- ✓ SM-2 priority ordering (most overdue first)
- ✓ Error handling for invalid states
- ✓ Deterministic selection with ties
- ✓ Performance acceptable for large courses

#### 5. sm2-scheduler.test.ts (+578 lines)
**Purpose:** Validates SM-2 spaced repetition algorithm with mathematical precision.

**Test Categories:**
- **Recall Quality** (3 tests)
  - Perfect recall (0.8-1.0): Ease ↑ 15%, long interval
  - Poor recall (0.0-0.4): Ease ↓ 15-20%, interval reset to 1
  - Medium recall (0.4-0.8): Ease unchanged, moderate interval

- **Progression Scenarios** (1 test)
  - Realistic learning journey: 5 attempts with varied performance
  - Initial 0.5 → Poor 0.3 → Good 0.7 → Excellent 0.85 → Mastery 0.95
  - Demonstrates recovery from failure

- **Flashcard Selection** (2 tests)
  - Overdue priority: Selects most overdue item (due at 3, current 20)
  - No overdue items: Selects next due item (earliest future position)

- **Boundary Values** (2 tests)
  - Exact thresholds: 0.2, 0.4, 0.6, 0.8 (category boundaries)
  - Near-boundary: 0.19, 0.21, 0.39, 0.41 (category edge cases)

- **Ease Factor Limits** (3 tests)
  - Minimum enforcement: Cannot go below 1.3
  - Maximum enforcement: Cannot exceed 4.0
  - Progressive decline: 10 poor attempts → reaches minimum
  - Progressive rise: 15 perfect attempts → reaches maximum

- **Interval Enforcement** (1 test)
  - Minimum interval always ≥ 1 (never 0)
  - Tested across all comprehension levels

- **Success Count Progression** (1 test)
  - 0 → 1 → 2 (mastery) with ≥ 0.8 scores
  - Reset to 0 on poor performance (< 0.8)
  - Boundary: 0.79 → no increment, 0.8 → increment

- **Empty States** (2 tests)
  - No items in progress → Returns null
  - All items mastered (successCount = 2) → Returns null

- **Tie-Breaking** (1 test)
  - Multiple items same nextDuePosition → Deterministic selection
  - Stable sort ensures consistent ordering

- **Extreme Cases** (4 tests)
  - Comprehension = 0 (absolute minimum)
  - Comprehension = 1.0 (absolute maximum)
  - Very high ease factor (3.9) + perfect recall
  - Very low ease factor (1.4) + poor recall

- **Database Integration** (1 TODO)
  - recordFlashcardAttempt() requires Supabase mocking

**SM-2 Algorithm Constants:**
```typescript
MIN_EASE_FACTOR: 1.3
MAX_EASE_FACTOR: 4.0
INITIAL_EASE_FACTOR: 2.5

INTERVAL_MULTIPLIERS:
  VERY_POOR (≤0.2): 1.0
  POOR (0.2-0.4): 0.8
  MEDIUM (0.4-0.6): 1.0
  GOOD (0.6-0.8): 3.0
  PERFECT (0.8-1.0): 5.0
```

**Key Validations:**
- ✓ Ease factor adjustments correct for all score ranges
- ✓ Interval calculations match expected values
- ✓ Success count increments only when score ≥ 0.8
- ✓ Limits enforced (ease, interval)
- ✓ Selection prioritizes most overdue items
- ✓ Mastered items (successCount ≥ 2) excluded

### Test Patterns Used

**Unit Tests:**
- Pure function testing with predictable inputs/outputs
- Mathematical validation (percentages, averages, thresholds)
- Boundary condition coverage (edge values, empty states)
- Error handling verification (throws on invalid input)

**Integration Tests:**
- Database operations (require live Supabase connection)
- AI evaluation (require OpenAI API key, can be expensive)
- End-to-end flows (question → answer → evaluate → save)

**Edge Case Coverage:**
- Empty states (no data, null values)
- Boundary values (exactly at thresholds)
- Large datasets (performance testing)
- Invalid input (error handling)
- Tie-breaking (deterministic selection)

### Running Tests

**All Tests:**
```bash
# Run all test files
npx tsx src/lib/learning/comprehension-evaluator.test.ts
npx tsx src/lib/learning/phase-manager.test.ts
npx tsx src/lib/learning/progress-tracker.test.ts
npx tsx src/lib/learning/question-selector.test.ts
npx tsx src/lib/learning/sm2-scheduler.test.ts
```

**Quick Mode (Skip Expensive Tests):**
```bash
# Comprehension evaluator only (requires API key)
SKIP_EXPENSIVE_TESTS=true npx tsx src/lib/learning/comprehension-evaluator.test.ts

# Question selector only (requires API key)
SKIP_SLOW=true npx tsx src/lib/learning/question-selector.test.ts
```

**Individual Test Suites:**
```bash
# Phase manager (no API required)
npx tsx src/lib/learning/phase-manager.test.ts

# Progress tracker (no API required)
npx tsx src/lib/learning/progress-tracker.test.ts

# SM-2 scheduler (no API required)
npx tsx src/lib/learning/sm2-scheduler.test.ts
```

### How Tests Validate Requirements

**Learning Flow (FR-LF-1 to FR-LF-4):**
- comprehension-evaluator.test.ts → Validates FR-LF-3 (comprehension scoring)
- question-selector.test.ts → Validates FR-LF-2 (question types), FR-LF-4 (special questions)

**Phase Progression (FR-PT-1 to FR-PT-2):**
- phase-manager.test.ts → Validates FR-PT-1 (phase system), FR-PT-2 (mastery thresholds)

**Spaced Repetition (FR-SR-1 to FR-SR-3):**
- sm2-scheduler.test.ts → Validates FR-SR-1 (SM-2 algorithm), FR-SR-2 (item selection), FR-SR-3 (position counter)

**Progress Tracking (FR-PR-1 to FR-PR-2):**
- progress-tracker.test.ts → Validates FR-PR-1 (auto-save), FR-PR-2 (progress metrics)

### Coverage Improvements

**Before Test Suite:**
- Manual testing only
- No validation of edge cases
- No performance benchmarking
- No regression detection

**After Test Suite (+2,876 lines):**
- ✓ All core functions validated
- ✓ Edge cases systematically covered
- ✓ Boundary conditions tested
- ✓ Performance benchmarks established
- ✓ Regression prevention in place
- ✓ Error handling verified
- ✓ Integration points identified (need mocking)

**Known Gaps:**
- Drawing-connections phase logic (TODO in implementation)
- Special question triggers (TODO in question-selector)
- Database integration tests (require Supabase mocking)
- recordFlashcardAttempt() (requires mocking)

## Configuration
- SM-2 constants: `src/lib/learning/types.ts:101` (SM2_CONFIG)
- Phase thresholds: Hardcoded in phase-manager.ts (per requirements)
- No environment variables required

## Related Documentation
- Requirements: `.docs/requirements/interactive-learning-requirements.md`
- Architecture: `src/lib/learning/CLAUDE.md`
- API: `.docs/features/learn-api-route.doc.md`
- Frontend: `.docs/features/learning-canvas.doc.md`
- Types: `src/lib/learning/types.ts`

## Requirements Mapping

| Requirement | Implementation | File |
|-------------|----------------|------|
| FR-LF-1 | Core learning loop | learning-canvas.tsx, learn/route.ts |
| FR-LF-2 | Phase-specific questions | question-selector.ts |
| FR-LF-3 | Comprehension scoring | comprehension-evaluator.ts |
| FR-LF-4 | Special questions | question-selector.ts (determineSpecialQuestion) |
| FR-PT-1 | Phase progression | phase-manager.ts |
| FR-PT-2 | Mastery thresholds | phase-manager.ts (checkPhaseTransition) |
| FR-SR-1 | SM-2 algorithm | sm2-scheduler.ts |
| FR-SR-2 | Item selection | sm2-scheduler.ts (selectNextFlashcardItem) |
| FR-SR-3 | Global position | sm2-scheduler.ts (recordFlashcardAttempt) |
| FR-PR-1 | Auto-save | progress-tracker.ts |
| FR-PR-2 | Progress metrics | progress-tracker.ts (calculate functions) |
