# Learning Canvas

## Overview
The LearningCanvas component is the primary interactive learning interface that replaces the previous ChatInterface + CourseOutline dual-pane design. It manages the complete student learning journey through a state machine pattern, handling question delivery, answer submission, AI evaluation, and phase transitions.

## User Perspective
Students interact with a single-pane, focused learning experience that guides them through adaptive questions. The interface presents:

1. **Question Display** - Shows the current question with metadata (type, topic)
2. **Answer Input** - Text area for typing responses with keyboard shortcuts (Ctrl+Enter to submit)
3. **Action Buttons** - Submit, Skip, and "I Don't Know" options
4. **Evaluation Feedback** - Comprehension score (0-100%), AI feedback, and key insights
5. **Phase Transitions** - Celebration screens when advancing between learning phases
6. **Loading States** - Spinners during question fetching and answer evaluation

The flow is linear and focused: question → answer → feedback → next question. Students cannot navigate backwards or jump between questions, ensuring deliberate practice.

## Data Flow

1. **User loads /learn/[courseId]** - Page fetches course data and current progress from API
2. **LearningCanvas mounts** - Triggers `loadNextQuestion()` via useEffect
3. **Get Question** - POST to `/api/courses/[courseId]/learn` with `action: "get-question"`
   - Server calls `selectNextQuestion(progress, courseData)` to determine next question
   - Response includes: question text, type, targetTopic/targetItem, optional hint
4. **User types answer and clicks Submit** - Dispatches `SUBMIT_ANSWER` action, state → "evaluating"
5. **Submit Answer** - POST to `/api/courses/[courseId]/learn` with `action: "submit-answer"`
   - Server evaluates answer using `evaluateAnswer()` (AI-powered comprehension scoring)
   - Server saves progress via `autoSaveProgress()` and `recordFlashcardAttempt()` (for flashcards)
   - Server checks `checkPhaseTransition()` to determine if student advances phases
   - Response includes: score, AI feedback, insights, phase transition data, **nextQuestion**
6. **Update UI** - Dispatches `SHOW_FEEDBACK` or `PHASE_TRANSITION` based on response
7. **User clicks Continue** - Dispatches `CONTINUE` action, state → "loading"
8. **Load Next Question** - Checks sessionStorage for cached `nextQuestion` from step 5
   - If cached: use immediately (no API call)
   - If not cached: falls back to separate `get-question` API call

## Implementation

### Key Files
- `src/components/learning/learning-canvas.tsx` - Main UI component with state machine integration
- `src/lib/learning/learning-reducer.ts` - State machine reducer managing UI transitions
- `src/lib/learning/types.ts` - Type definitions for LearningState, QuestionData, EvaluationData
- `src/app/(dashboard)/learn/[courseId]/page.tsx` - Page wrapper providing courseId and currentPhase
- `src/app/api/courses/[courseId]/learn/route.ts` - API route handling get-question and submit-answer actions

### State Machine
LearningCanvas uses `useReducer` with discriminated union types for type-safe state management:

```typescript
type LearningState =
  | { status: 'loading' }
  | { status: 'question'; data: QuestionData; hint?: string }
  | { status: 'evaluating'; userAnswer: string }
  | { status: 'feedback'; evaluation: EvaluationData }
  | { status: 'phase-transition'; from: string; to: string; reason: string }
  | { status: 'error'; error: Error }
```

**State Transitions:**
- `loading` → `question` (LOAD_QUESTION action)
- `question` → `evaluating` (SUBMIT_ANSWER action)
- `evaluating` → `feedback` (SHOW_FEEDBACK action)
- `evaluating` → `phase-transition` (PHASE_TRANSITION action)
- `feedback` → `loading` (CONTINUE action)
- `phase-transition` → `loading` (CONTINUE action)
- any → `error` (ERROR action)

### Database
- Tables:
  - `courses` - Stores `course_data` (JSON) containing concepts, topics, flashcards
  - `course_progress` - Tracks `current_phase`, `current_concept`, `concept_progress` (JSONB)
  - `learning_history` - Records each Q&A interaction (question, answer, score, AI feedback)
  - `flashcard_history` - SM-2 scheduling data (easeFactor, interval, nextDuePosition)
- No RPC functions (direct table access via Supabase client)

### API Contract

**POST /api/courses/[courseId]/learn**

**Request (get-question):**
```json
{
  "action": "get-question",
  "phase": "concept-learning",
  "concept": "Syrah/Shiraz"
}
```

**Response (get-question):**
```json
{
  "question": "Explain the climate differences between Northern and Southern Rhône Valley",
  "questionType": "concept",
  "targetTopic": "Climate & terroir"
}
```

**Request (submit-answer):**
```json
{
  "action": "submit-answer",
  "phase": "concept-learning",
  "concept": "Syrah/Shiraz",
  "userAnswer": "Northern Rhône has continental climate with steep slopes...",
  "questionData": { "question": "...", "questionType": "concept", "targetTopic": "Climate & terroir" }
}
```

**Response (submit-answer):**
```json
{
  "score": 0.85,
  "response": "Excellent understanding of the climate contrast...",
  "targetTopic": "Climate & terroir",
  "keyInsights": ["Continental vs Mediterranean", "Elevation differences"],
  "relatedConcepts": ["Grenache", "Appellations"],
  "transitioned": false,
  "newPhase": null,
  "transitionReason": null,
  "nextQuestion": {
    "question": "What are the key soil types in Hermitage?",
    "questionType": "concept",
    "targetTopic": "Climate & terroir"
  }
}
```

### Optimization: Next Question Caching
To prevent double API calls, submit-answer responses include `nextQuestion` in the payload. LearningCanvas caches this in sessionStorage:

```typescript
// After receiving submit-answer response
if (evaluationData.nextQuestion) {
  sessionStorage.setItem(
    `nextQuestion-${courseId}`,
    JSON.stringify(evaluationData.nextQuestion)
  );
}

// On loadNextQuestion(), check cache first
const cachedQuestionStr = sessionStorage.getItem(`nextQuestion-${courseId}`);
if (cachedQuestionStr) {
  sessionStorage.removeItem(`nextQuestion-${courseId}`);
  const questionData = JSON.parse(cachedQuestionStr);
  dispatch({ type: "LOAD_QUESTION", question: questionData });
  return; // Skip API call
}
```

## Configuration
- Environment variables: `OPENAI_API_KEY` - Required for AI answer evaluation
- Feature flags: None (always enabled once course has progress record)

## Usage Example
```typescript
// In /learn/[courseId]/page.tsx
import { LearningCanvas } from "@/components/learning/learning-canvas";

<LearningCanvas
  courseId={courseId}
  currentPhase={progress.current_phase || "initialization"}
  currentConcept={progress.current_concept || undefined}
/>
```

## Testing

### Manual Test Flow
1. Navigate to `/learn/[courseId]` for any course with progress
2. **Question state:**
   - Verify question text displays clearly
   - Check question type badge shows correct type (high-level, concept, flashcard, etc.)
   - Confirm topic label displays when applicable
   - Type answer in text area, verify Ctrl+Enter submits
3. **Submit answer:**
   - Click "Submit Answer" button
   - Verify button shows "Evaluating..." with spinner
   - Confirm state transitions to loading spinner overlay
4. **Feedback state:**
   - Check comprehension score displays (0-100%) with progress bar
   - Verify AI feedback renders in prose format
   - Confirm key insights list displays when present
   - Click "Continue" button
5. **Next question:**
   - Verify smooth transition back to question state
   - Confirm new question loads (should be instant if cached)
6. **Phase transition:**
   - Answer questions correctly to trigger phase advancement
   - Verify celebration screen displays: "Phase Complete!" with from/to phases
   - Check transition reason displays
   - Click "Continue to Next Phase"
7. **Error handling:**
   - Disconnect network, submit answer
   - Verify error state shows with retry button

### Expected Behavior
- **No blank screens** - Every state has visual feedback (spinner, content, or error)
- **No double API calls** - Next question should load instantly after feedback (cached)
- **Type safety** - Component should never render invalid state (TypeScript guards)
- **Keyboard shortcuts** - Ctrl+Enter submits answer
- **Loading indicators** - Buttons disabled during async operations
- **Phase transitions persist** - After refresh, new phase should be active

## Related Documentation
- Architecture: `src/lib/learning/CLAUDE.md` - Learning system module overview
- Requirements: `.docs/requirements/interactive-learning-requirements.md` - Original feature spec (FR-UX-2)
- State machine: `src/lib/learning/learning-reducer.ts` - Reducer implementation details
- API implementation: `src/app/api/courses/[courseId]/learn/route.ts` - Server-side logic
