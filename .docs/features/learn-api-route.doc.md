# Learn API Route

## Overview
The `/learn` API route orchestrates the entire interactive learning experience, managing question delivery, answer evaluation, progress tracking, and phase transitions through a structured action-based API design.

## User Perspective
Students interact with this API through two primary flows:
1. **Getting Questions**: Receive contextually appropriate questions based on current learning phase and progress
2. **Submitting Answers**: Provide answers and receive immediate AI feedback with intelligent next-question delivery

The API intelligently selects question types (high-level overview, concept deep-dive, flashcard recall, or synthesis scenarios) and adapts difficulty based on demonstrated comprehension, creating a personalized learning path through the course material.

## Data Flow

### Action: "get-question"

1. User requests next question via learning canvas
2. API validates authentication and loads course data from `courses` table
3. Validates `course_data` JSON structure using `CourseJSONSchema`
4. Loads current progress from `course_progress` table
5. Calls `selectNextQuestion(progress, courseData)` which:
   - Examines `current_phase` to determine question type
   - **high-level**: Generates AI question covering all course concepts
   - **concept-learning**: Focuses on unmastered topics (comprehension < 1.0) within current concept
   - **memorization**: Uses SM-2 algorithm to select due flashcard items
   - **drawing-connections**: Generates cross-concept synthesis scenarios
6. Returns `QuestionData` with question text, type, and optional metadata (targetTopic, targetItem)

### Action: "submit-answer"

1. User submits answer with `userAnswer`, `questionData`, `phase`, and `concept`
2. API validates required fields are present
3. Looks up concept details from `course_data.concepts`
4. **Evaluation**: Calls `evaluateAnswer()` which:
   - Selects phase-appropriate AI evaluation prompt
   - Uses AI SDK's `generateObject()` to get structured response
   - Returns comprehension score (0-1) and detailed feedback
5. **Progress Tracking**: Calls `autoSaveProgress()` which:
   - Updates `concepts_progress` with latest attempt
   - Updates `topicProgress` for concept-learning questions
   - Recalculates `performance` metrics (comprehension_scores, flashcard_accuracy)
   - Maintains `session_memory` (last 20 messages)
   - Sets `last_accessed_at` timestamp
6. **SM-2 Scheduling** (flashcards only): Calls `recordFlashcardAttempt()` which:
   - Increments `globalPositionCounter` for concept
   - Updates item's SM-2 parameters (easeFactor, interval, nextDuePosition)
   - Records attempt in `itemsProgress[itemName].attempts[]`
   - Adjusts successCount (increments on ≥0.8, resets on failure)
7. **Phase Transition**: Calls `checkPhaseTransition()` which:
   - **high-level → concept-learning**: Average comprehension ≥ 0.7
   - **concept-learning → memorization**: ALL topics = 1.0
   - **memorization → next concept/connections**: ALL items successCount ≥ 2
   - Updates `current_phase` in database if transition occurs
8. **Re-fetch Progress**: Loads updated progress to get fresh state after saves
9. **Next Question Optimization**: Generates next question immediately using updated progress
10. Returns comprehensive response including evaluation, transition info, and pre-loaded next question

## Implementation

### Key Files
- `src/app/api/courses/[courseId]/learn/route.ts` - Main API handler orchestrating all learning modules
- `src/lib/learning/question-selector.ts` - Phase-aware question selection algorithm
- `src/lib/learning/comprehension-evaluator.ts` - AI-based answer evaluation service
- `src/lib/learning/progress-tracker.ts` - Auto-save progress and metrics calculation
- `src/lib/learning/phase-manager.ts` - Phase transition logic with mastery thresholds
- `src/lib/learning/sm2-scheduler.ts` - Spaced repetition scheduling for flashcards

### Database
- Tables: `courses` - Course name and structured course_data JSON
- Tables: `course_progress` - User progress including current_phase, concepts_progress, performance, session_memory
- Schema: `CourseJSONSchema` validates course_data structure with concepts array
- Progress structure: `concepts_progress[conceptName]` contains topicProgress and itemsProgress

## Integration

### Learning Module Orchestration

The API route coordinates five specialized learning modules:

1. **Question Selector** (`selectNextQuestion`):
   - Input: CourseProgress + CourseJSON
   - Logic: Phase-based routing to appropriate question generator
   - Output: QuestionData with question text and metadata
   - AI Integration: Uses `streamText()` for high-level and concept questions

2. **Comprehension Evaluator** (`evaluateAnswer`):
   - Input: Question, userAnswer, phase, concept details
   - Logic: Phase-specific AI prompts (highLevelPrompts, conceptLearningPrompts, flashcardPrompts)
   - Output: EvaluationData with 0-1 score and feedback
   - AI Integration: Uses `generateObject()` with structured schema

3. **Progress Tracker** (`autoSaveProgress`):
   - Input: User answer, AI evaluation, question metadata
   - Logic: Updates topicProgress using exponential moving average (30% new, 70% old)
   - Output: Updated concepts_progress and performance saved to database
   - Metrics: Calculates accuracy as (scores ≥ 0.8 / total) * 100

4. **SM-2 Scheduler** (`recordFlashcardAttempt`):
   - Input: Comprehension score, current SM-2 parameters
   - Logic: Adjusts easeFactor and interval based on performance
   - Output: Updated itemsProgress with new scheduling parameters
   - Algorithm: Interval multipliers (1x, 0.8x, 1x, 3x, 5x) based on comprehension bands

5. **Phase Manager** (`checkPhaseTransition`):
   - Input: Current progress, course structure, active concept
   - Logic: Checks phase-specific completion criteria
   - Output: PhaseTransitionCheck with shouldTransition flag
   - Database: Updates current_phase when transition occurs

### Error Handling

**Validation Errors** (400):
- Missing action parameter
- Invalid action type (not "get-question" or "submit-answer")
- Missing userAnswer or questionData for submit-answer action

**Authentication Errors** (401):
- User not authenticated via Supabase auth

**Not Found Errors** (404):
- Course not found for courseId
- Course doesn't belong to user (user_id mismatch)
- Progress record missing for course

**Data Errors** (500):
- Corrupted course_data (fails CourseJSONSchema validation) - throws "Course data is corrupted. Please regenerate the course."
- Failed to fetch updated progress after saves
- Database save operations fail (captured in autoSaveProgress, recordFlashcardAttempt)

**Question Generation Resilience**:
- Next question generation failure is caught and logged
- Returns response without nextQuestion field
- Frontend falls back to separate get-question request

**General Error Handling**:
- All errors logged to console.error
- Error responses include error message in JSON body
- Structured Error objects preserve message property

## Response Format

### GET Question Response
```typescript
{
  question: string;           // Generated question text
  questionType: QuestionType; // "high-level" | "concept" | "flashcard" | etc
  targetTopic?: string;       // For concept-learning (which topic being tested)
  targetItem?: string;        // For flashcards (which item to recall)
  hint?: string;              // Optional contextual hint
  fields?: string[];          // For flashcards (e.g., ["Varietal", "Region"])
}
```

### SUBMIT Answer Response
```typescript
{
  // Evaluation
  score: number;              // 0-1 comprehension score
  response: string;           // AI feedback message
  targetTopic?: string;       // Topic addressed in answer
  keyInsights?: string[];     // Highlighted points (future)
  relatedConcepts?: string[]; // Cross-references (future)

  // Phase Transition
  transitioned: boolean;      // Did phase change occur?
  newPhase?: string;          // New phase name if transitioned
  transitionReason?: string;  // Why transition occurred

  // Optimization
  nextQuestion: QuestionData | null; // Pre-loaded next question
}
```

The `nextQuestion` optimization eliminates a round-trip by immediately generating the next question using the freshly updated progress state. If generation fails (network, AI service issues), the field is null and the frontend gracefully falls back to a separate get-question call.

## Configuration
- Environment variables: `OPENAI_API_KEY` - Required for AI evaluation and question generation
- AI Models: Uses `gpt-4.1` for both question generation (`streamText`) and evaluation (`generateObject`)

## Usage Example
```typescript
// Get first question
const response = await fetch(`/api/courses/${courseId}/learn`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    action: 'get-question',
    phase: progress.current_phase,
    concept: progress.current_concept,
  }),
});

const question = await response.json();
// { question: "Explain the key characteristics of...", questionType: "high-level" }

// Submit answer
const submitResponse = await fetch(`/api/courses/${courseId}/learn`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    action: 'submit-answer',
    phase: progress.current_phase,
    concept: progress.current_concept,
    userAnswer: "The main characteristics are...",
    questionData: question,
  }),
});

const result = await submitResponse.json();
// {
//   score: 0.85,
//   response: "Excellent understanding! You correctly identified...",
//   transitioned: false,
//   nextQuestion: { question: "...", questionType: "concept" }
// }
```

## Testing
- Manual test: Navigate to any course's learn page
- Submit various quality answers (poor, medium, excellent) to verify scoring accuracy
- Verify phase transitions occur at correct thresholds:
  - High-level: Answer questions until average ≥ 0.7
  - Concept-learning: Master all topics (comprehension = 1.0)
  - Memorization: Successfully recall items 2+ times each
- Check database updates in `course_progress` table after each answer
- Verify nextQuestion is pre-loaded in submit-answer responses

## Related Documentation
- Architecture: `.docs/requirements/interactive-learning-requirements.md`
- Module Guide: `src/lib/learning/CLAUDE.md`
- Types: `src/lib/learning/types.ts`
- API Route: `src/app/api/courses/[courseId]/learn/route.ts`
