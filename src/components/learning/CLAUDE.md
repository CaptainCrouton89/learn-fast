# Learning Components

Interactive learning UI components for the adaptive learning system.

## Component Types

**Canvas Components** (`learning-canvas.tsx`)
- Client components with `useReducer` for state management
- Use `learning-reducer` for learning flow states
- Handle API calls to `/api/courses/[courseId]/learn`
- SessionStorage caching for question prefetching

**Stream Components** (`message-stream.tsx`)
- Display conversation-style learning interactions
- Auto-scroll behavior with refs
- 4 message types: question, answer, feedback, phase-transition
- Timestamp formatting utilities

**UI Components** (`chat-interface.tsx`, `course-outline.tsx`, `progress-sidebar.tsx`)
- Standard client components for learning UI
- Follow parent shadcn/ui patterns

## State Management

Import from `@/lib/learning/learning-reducer`:
- `learningReducer` - handles all state transitions
- `initialLearningState` - starting state

Import types from `@/lib/learning/types`:
- `QuestionData`, `EvaluationData`, `LearningState`

## API Integration

All learning actions POST to `/api/courses/[courseId]/learn`:
```typescript
{
  action: "get-question" | "submit-answer"
  phase: string
  concept?: string
  userAnswer?: string
  questionData?: QuestionData
}
```

Response includes `nextQuestion` for prefetching.

## Patterns

- Use `CardContent` without `CardHeader` for cleaner spacing
- Include loading states with `Loader2` icon
- Auto-scroll message containers on new content
- Cache next questions in sessionStorage by courseId
