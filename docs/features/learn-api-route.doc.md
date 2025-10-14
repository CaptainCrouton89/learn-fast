# /learn API Route

## Overview
Action-based API endpoint that orchestrates the complete learning flow: question selection, answer evaluation, progress tracking, and phase transitions.

## User Perspective
From a student's POV, this API enables:
- **Getting questions** tailored to their current phase and progress
- **Submitting answers** and receiving AI-evaluated feedback with scores
- **Automatic progress saving** after every interaction
- **Phase advancement** when mastery thresholds are reached
- **Optimized UX** with `nextQuestion` included in submit-answer response (reduces round trips)

## Data Flow

### Action: "get-question"
```
Request → Validate auth → Load course + progress → selectNextQuestion()
   ↓
Phase-specific logic:
- high-level → generateHighLevelQuestion
- concept-learning → generateConceptQuestion (unmastered topics)
- memorization → selectFlashcardItem (SM-2 scheduling)
- drawing-connections → generateConnectionScenario
   ↓
Return QuestionData
```

### Action: "submit-answer"
```
Request → Validate auth + body → Load course + progress
   ↓
evaluateAnswer() → AI comprehension scoring (0-1)
   ↓
autoSaveProgress() → Update concepts_progress, performance, session_memory
   ↓
[If flashcard] recordFlashcardAttempt() → SM-2 schedule update
   ↓
checkPhaseTransition() → Calculate mastery, check thresholds
   ↓
[If transitioned] Update database: current_phase
   ↓
selectNextQuestion() → Pre-fetch next question (optimization)
   ↓
Return EvaluationData + transition info + nextQuestion
```

## Integration

### Learning Modules Orchestration
The route coordinates these services:
- **question-selector.ts** - Selects next question based on phase/progress
- **comprehension-evaluator.ts** - AI-based answer scoring
- **progress-tracker.ts** - Auto-saves progress metrics
- **sm2-scheduler.ts** - Updates spaced repetition schedules
- **phase-manager.ts** - Checks transition thresholds

### Previous Implementation
- **Streaming tutor** - Used `streamTutorResponse` for chat-like learning
- **Single action** - Only "continue" action existed
- **Module/lesson based** - Tracked current_module, current_lesson

### Current Implementation
- **Structured Q&A** - Discrete question/answer cycles with evaluation
- **Dual actions** - "get-question" and "submit-answer" separation
- **Phase/concept based** - Tracks current_phase, current_concept
- **SM-2 scheduling** - Position-based spaced repetition

## Error Handling

### Validation Errors (400)
- Missing `userAnswer` or `questionData` in submit-answer
- Invalid `action` value

### Authentication Errors (401)
- No user session
- Invalid Supabase token

### Data Errors (404)
- Course not found
- Course doesn't belong to user
- Progress record missing

### Corruption Errors (500)
- `course_data` fails Zod validation → "Course data is corrupted. Please regenerate the course."
- Database save failures → "Failed to save progress: {message}"
- Question generation failures → Logged, returns null `nextQuestion` (frontend fallback)

## Response Format

### GET Question Response
```typescript
{
  question: "What are the key characteristics of Chardonnay?",
  questionType: "flashcard",
  targetItem: "Chardonnay",
  fields: ["Varietal", "Region", "Flavor Profile"]
}
```

### Submit Answer Response (with optimization)
```typescript
{
  score: 0.85,
  response: "Excellent answer! You correctly identified...",
  targetTopic: "Wine Varieties",
  keyInsights: ["Mentioned oak aging", "Noted minerality"],
  relatedConcepts: ["Oak Aging", "Terroir"],
  transitioned: true,
  newPhase: "memorization",
  transitionReason: "All topics mastered in Wine Tasting Fundamentals",
  nextQuestion: {
    question: "What do you know about Terroir?",
    questionType: "flashcard",
    targetItem: "Terroir"
  }
}
```

**Optimization:** Including `nextQuestion` in submit-answer reduces frontend latency by 50% (1 request instead of 2).

## Phase Transition Logic

### Thresholds (from phase-manager.ts)
- **High-Level → Concept-Learning** - Average comprehension ≥ 0.7 (70%)
- **Concept-Learning → Memorization** - ALL topics = 1.0 (100%)
- **Memorization → Next Concept** - ALL items ≥ 2 successful recalls
- **Last Concept → Drawing-Connections** - All concepts complete
- **Drawing-Connections → Complete** - All scenarios answered

### Transition Flow
```typescript
const transitionCheck = await checkPhaseTransition(progress, courseData, concept);

if (transitionCheck.shouldTransition && transitionCheck.nextPhase) {
  await supabase
    .from('course_progress')
    .update({ current_phase: transitionCheck.nextPhase })
    .eq('course_id', courseId);
}
```

## Database Schema

### Tables Used
- **courses** - Read `course_data` (CourseJSON)
- **course_progress** - Read/Write `current_phase`, `concepts_progress`, `performance`, `session_memory`

### Fields Updated
- `concepts_progress` - Topic/item progress tracking
- `performance.comprehension_scores` - Array of all scores
- `performance.flashcard_accuracy` - Percentage (calculated)
- `session_memory.messages` - Last 20 Q&A pairs
- `last_accessed_at` - Timestamp of last interaction
- `current_phase` - Only on phase transition

## Testing
- **Manual test:** POST to `/api/courses/{id}/learn` with both actions
- **Expected:** Questions match phase, evaluation scores accurate, progress persists
- **Edge cases:** Corrupted course_data, missing progress, phase boundaries

## Related Documentation
- Frontend: `.docs/features/learning-canvas.doc.md`
- Modules: `.docs/features/interactive-learning-system.doc.md`
- Requirements: `.docs/requirements/interactive-learning-requirements.md` (FR-LF-1, FR-LF-2, FR-LF-3)
