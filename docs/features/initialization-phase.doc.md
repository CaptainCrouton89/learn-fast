# Initialization Phase Handling

## Overview
The initialization phase is a transient starting state for new learning sessions that automatically routes to high-level questions and transitions to the high-level phase after the first question is answered.

## User Perspective
When a user starts a new course, they immediately receive high-level overview questions without any special initialization flow. The system seamlessly transitions from the initialization state to the high-level learning phase, making the start of learning feel instant and natural.

## Data Flow
1. User starts new course - `current_phase` set to 'initialization' in database
2. Frontend requests first question via `/api/courses/[courseId]/learn` GET endpoint
3. Question selector detects 'initialization' phase and routes to `generateHighLevelQuestion()`
4. User receives high-level question about course overview topics
5. User submits answer via `/api/courses/[courseId]/learn` POST endpoint
6. Comprehension evaluator uses high-level evaluation prompts for scoring
7. Phase manager detects 'initialization' and automatically transitions to 'high-level'
8. Progress tracker updates `current_phase` to 'high-level' in database
9. Next question continues in high-level phase

## Implementation

### Key Files
- `src/lib/learning/question-selector.ts` (lines 24-27) - Routes initialization to high-level questions
- `src/lib/learning/phase-manager.ts` (lines 29-37) - Auto-transitions initialization → high-level
- `src/lib/learning/comprehension-evaluator.ts` (lines 76-82) - Uses high-level evaluation for initialization

### Phase Routing Logic

**Question Selection** (`question-selector.ts:24-27`):
```typescript
case 'initialization':
  // Initialization phase should start with high-level questions
  // This is the first question when a course is started
  return generateHighLevelQuestion(course, progress);
```

**Phase Transition** (`phase-manager.ts:29-37`):
```typescript
case 'initialization': {
  // Automatically transition from initialization to high-level phase
  // This happens after the first question is asked
  return {
    shouldTransition: true,
    nextPhase: 'high-level',
    reason: 'Starting high-level overview',
  };
}
```

**Answer Evaluation** (`comprehension-evaluator.ts:76-82`):
```typescript
case 'initialization':
  // Initialization phase uses high-level evaluation (first questions)
  return highLevelPrompts.evaluationSystem(
    courseName,
    topics || [],
    userLevel
  );
```

### Database
- Tables: `course_progress` - Contains `current_phase` field (LearningPhase type)
- Initial state: `current_phase = 'initialization'` when progress record created
- After first answer: `current_phase = 'high-level'` via phase transition

## Configuration
No special configuration required. The initialization phase is part of the standard phase progression defined in the learning system architecture.

## Usage Example
```typescript
// When progress is first created (in create-course-wizard or progress init)
const initialProgress = {
  current_phase: 'initialization',
  current_concept: null,
  concepts_progress: {},
  // ... other fields
};

// First question request automatically routes to high-level
const question = await selectNextQuestion(progress, course);
// Returns: generateHighLevelQuestion() output

// After first answer is evaluated, transition happens automatically
const transitionCheck = await checkPhaseTransition(progress, course);
// Returns: { shouldTransition: true, nextPhase: 'high-level', reason: '...' }
```

## Problem Solved

### The "Unknown phase: initialization" Error
Prior to this enhancement, the learning system had three components that handled phase-specific logic:
1. `question-selector.ts` - Generated questions based on phase
2. `phase-manager.ts` - Managed transitions between phases
3. `comprehension-evaluator.ts` - Evaluated answers based on phase

All three had switch statements covering the 5 learning phases:
- high-level
- concept-learning
- memorization
- drawing-connections
- complete

However, the database schema defined a 6th phase: `initialization`. This phase was set when a new course progress record was created, but none of the learning modules knew how to handle it. When a user started a new course:

1. Progress record created with `current_phase = 'initialization'`
2. User requested first question
3. `selectNextQuestion()` hit the default case: `throw new Error("Unknown phase: initialization")`
4. Learning session failed to start

### The Solution
The fix recognizes that "initialization" is conceptually identical to the high-level phase - both focus on broad overview questions before diving into specific concepts. The enhancement:

1. Routes initialization questions to the same logic as high-level questions
2. Uses high-level evaluation prompts for initialization answers
3. Auto-transitions from initialization → high-level after first answer
4. Maintains phase consistency across all three modules

This makes initialization a transparent pass-through state that ensures new learning sessions start immediately with appropriate high-level questions, then seamlessly transition to the formal high-level phase.

## Testing
- Manual test: Create new course via course wizard
- Expected behavior:
  1. First GET to `/api/courses/[courseId]/learn` returns high-level question
  2. After answering first question, `current_phase` updates to 'high-level'
  3. No "Unknown phase" errors occur
  4. Subsequent questions continue in high-level phase until transition criteria met

## Related Documentation
- Architecture: `.docs/requirements/interactive-learning-requirements.md` (FR-PT-1, FR-PT-2)
- Feature: `.docs/features/interactive-learning-system.doc.md` (Phase progression overview)
- Feature: `.docs/features/ai-interactive-learning.doc.md` (High-level phase prompts)
- Module: `src/lib/learning/CLAUDE.md` (Phase transition constraints)
