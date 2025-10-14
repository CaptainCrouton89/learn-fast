# LearningCanvas Component

## Overview
Interactive learning UI that replaces the previous ChatInterface + CourseOutline with a streamlined question/answer flow using AI evaluation and real-time feedback.

## User Perspective
Students see a conversational learning interface where:
1. AI tutor asks a question
2. Student types answer in text area
3. AI evaluates and provides scored feedback
4. Next question appears automatically
5. Phase transitions are celebrated with notifications

The interface maintains conversation history in localStorage, allowing students to review past Q&A exchanges and continue sessions seamlessly.

## Data Flow
1. **Initialization** → Load messages from localStorage + fetch session_memory from database → Display conversation history
2. **Get Question** → POST `/api/courses/{id}/learn` with `action: "get-question"` → Receive QuestionData → Display in MessageStream
3. **Submit Answer** → POST with `action: "submit-answer"` → AI evaluation → Feedback message → Auto-save progress → Check phase transition
4. **Phase Transition** → If threshold met → Display transition notification → Continue with new phase
5. **Next Question** → Either from submit-answer response (`nextQuestion`) or separate get-question call

## State Machine

### States
```typescript
isInitializing: boolean    // Loading conversation history
isSubmitting: boolean      // Evaluating answer
error: Error | null        // Error state
currentQuestion: QuestionData | null  // Active question
messages: Message[]        // Full conversation history
```

### State Transitions
```
Loading → Question Display
   ↓
User types answer
   ↓
Submitting (evaluating) → Feedback Display
   ↓
[Phase Transition?] → Notification
   ↓
Next Question → Question Display
```

## Implementation

### Key Files
- `src/components/learning/learning-canvas.tsx` - Main state management and API orchestration
- `src/components/learning/message-stream.tsx` - Message display with typewriter effect
- `src/app/(dashboard)/learn/[courseId]/page.tsx` - Server component wrapper
- `src/app/api/courses/[courseId]/learn/route.ts` - API route for question/answer flow

### API Integration

**Get Question:**
```typescript
POST /api/courses/{courseId}/learn
{
  action: "get-question",
  phase: "concept-learning",
  concept: "Wine Tasting Fundamentals"
}
→ Returns QuestionData
```

**Submit Answer:**
```typescript
POST /api/courses/{courseId}/learn
{
  action: "submit-answer",
  phase: "concept-learning",
  concept: "Wine Tasting Fundamentals",
  userAnswer: "Tannins create structure...",
  questionData: { question, questionType, ... }
}
→ Returns EvaluationData + nextQuestion (optimized)
```

### Message Types
- **question** - AI-generated question (role: assistant)
- **answer** - User's response (role: user)
- **feedback** - AI evaluation with score (role: assistant)
- **phase-transition** - System notification (role: system)

### Local Storage Strategy
- **Messages** → `localStorage.getItem('messages-{courseId}')` - Last 50 messages only
- **Next Question Cache** → `sessionStorage.getItem('nextQuestion-{courseId}')` - Optimization to avoid redundant API calls
- **Hydration** → Convert session_memory from database to Message[] format on first load

## User Experience

### Loading States
- **Initial Load** - Spinner with "Initializing learning session..."
- **Submitting Answer** - Button shows "Evaluating..." with spinner
- **Error State** - Card with error message + "Try Again" button

### Feedback Display
- Score shown as percentage (e.g., "85%")
- AI response streams in with markdown support
- Smooth scroll to latest message

### Phase Transitions
System message inserted into conversation:
```
🎉 Phase Complete!
High-level mastery: 78%
Moving to: concept-learning
```

### Action Buttons
1. **Submit Answer** - Primary action (Ctrl+Enter shortcut)
2. **Skip** - Postpone question, load next (TODO: backend logic)
3. **I Don't Know** - Submit with score=0, get immediate explanation

## Component Replacement

### Previous Architecture (Removed)
- **ChatInterface** - Chat-based learning with streaming messages
- **CourseOutline** - Sidebar with module/lesson navigation
- **Stream-based API** - Used `streamTutorResponse` for conversational flow

### New Architecture
- **LearningCanvas** - Structured Q&A with discrete evaluation
- **ProgressSidebar** - Concept-based navigation (not module/lesson)
- **Action-based API** - "get-question" and "submit-answer" actions
- **Message persistence** - localStorage + database session_memory

### Migration Impact
- Old `current_module` / `current_lesson` fields → Deprecated
- New `current_phase` / `current_concept` fields → Active
- Chat history → Converted to structured messages
- Streaming responses → Replaced with generateObject for scoring

## Testing
- Manual test: Navigate to `/learn/{courseId}`, answer questions, verify feedback
- Expected: Conversation persists across refreshes, phase transitions trigger correctly
- Edge cases: Handle missing course data, corrupted localStorage, API failures

## Related Documentation
- API: `.docs/features/learn-api-route.doc.md`
- System: `.docs/features/interactive-learning-system.doc.md`
- Requirements: `.docs/requirements/interactive-learning-requirements.md`
