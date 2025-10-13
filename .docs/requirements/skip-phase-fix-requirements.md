# Skip Phase Fix - Requirements

## Overview

Fix the skip-phase functionality to properly clear state and generate new questions when transitioning between phases.

## Functional Requirements

### FR1: Clear Session Memory on Skip
**Requirement**: When a phase is skipped, the `session_memory` field must be cleared to remove conversation history from the previous phase.

**Rationale**: Session memory contains phase-specific conversation context. Leaving it intact after a skip creates confusion and potential errors.

**Acceptance Criteria**:
- `session_memory` is reset to empty/initial state after successful skip
- No conversation history from skipped phase persists
- New phase starts with clean conversation slate

### FR2: Generate New Question After Skip
**Requirement**: The skip-phase endpoint must generate and return a new question appropriate for the newly transitioned phase.

**Rationale**: Users need an immediate question to continue learning. Without this, the UI shows a stale question from the skipped phase.

**Acceptance Criteria**:
- New question is generated using the existing question-selector logic
- Question metadata matches the new phase
- Question is returned in the skip-phase API response
- Question follows same structure as GET /learn/question endpoint

### FR3: Frontend Question State Management
**Requirement**: The frontend must clear the current question and display the new question returned from skip-phase.

**Rationale**: Even if backend generates a new question, the frontend needs to update its state to show it.

**Acceptance Criteria**:
- LearningCanvas clears old question state when skip completes
- New question from skip-phase response is displayed immediately
- No manual refresh required
- User can answer the new question without errors

### FR4: Phase Validation on Answer Submission
**Requirement**: The answer endpoint should validate that the submitted question's phase matches the current progress phase.

**Rationale**: Defensive programming to catch any edge cases where stale questions slip through.

**Acceptance Criteria**:
- Answer endpoint extracts phase from question metadata
- Compares with current progress phase from database
- Returns clear error if mismatch detected
- Error message guides user to refresh/fetch new question

## Non-Functional Requirements

### NFR1: Backwards Compatibility
**Requirement**: Existing courses and progress data must continue to work without migration.

**Impact**: Session memory clearing should handle both null and populated states gracefully.

### NFR2: Idempotency
**Requirement**: Skipping the same phase multiple times should be safe (no side effects).

**Impact**: Skip endpoint should check if already in target phase and handle gracefully.

### NFR3: Performance
**Requirement**: Skip operation should complete in under 2 seconds.

**Impact**: Question generation adds latency but is necessary for correct behavior.

## User Stories

### US1: Skip Background Knowledge
**As a** learner who already knows the background material
**I want to** skip the background knowledge phase
**So that** I can immediately start learning concepts without answering questions I already know

**Acceptance Criteria**:
- Click "Skip Background" button
- All background knowledge items marked as mastered
- New concept-learning question appears immediately
- No errors when answering the new question

### US2: Skip Concept Learning
**As a** learner who already understands the concepts
**I want to** skip the concept-learning phase
**So that** I can move directly to memorization/flashcards

**Acceptance Criteria**:
- Click "Skip Concept Learning" button
- All topics marked as mastered (comprehension = 1.0)
- New memorization question appears immediately
- Progress sidebar shows memorization phase active

### US3: Skip Memorization
**As a** learner who has already memorized the material
**I want to** skip the memorization phase
**So that** I can move to drawing connections

**Acceptance Criteria**:
- Click "Skip Memorization" button
- All flashcard items marked as mastered (SM-2 state: interval=10, easeFactor=2.5)
- New drawing-connections question appears immediately
- No due flashcards remain

## Data Requirements

### session_memory Structure
When cleared, should be set to:
```json
{
  "messages": []
}
```

### Question Response Structure
Skip-phase endpoint should return:
```typescript
{
  updatedProgress: CourseProgress,
  message: string,
  nextQuestion: {
    phase: string,
    concept?: string,
    topic?: string,
    question: string,
    questionType: string,
    targetItem?: string,
    metadata: QuestionMetadata
  }
}
```

## Edge Cases

### EC1: Skip Final Phase
**Scenario**: User tries to skip "drawing-connections" phase (last before complete)

**Expected**: Transition to "complete" phase, no question generated (course finished)

### EC2: Skip Already Skipped Phase
**Scenario**: User clicks skip while API is processing previous skip

**Expected**: Second request should be idempotent (no duplicate transitions)

### EC3: Answer Submission During Skip
**Scenario**: User submits answer while skip-phase API is processing

**Expected**: Answer submission should either succeed (if skip hasn't committed) or fail gracefully with clear error

### EC4: Network Failure During Skip
**Scenario**: Skip API fails mid-request (network issue)

**Expected**: Progress remains in previous phase, no partial state updates

## Security Requirements

### SEC1: Authorization
**Requirement**: Users can only skip phases for courses they own

**Implementation**: Existing auth checks in skip-phase endpoint are sufficient

### SEC2: Data Validation
**Requirement**: currentPhase and nextPhase must be valid enum values

**Implementation**: Use zod schema validation (already in place)

## Testing Requirements

### Unit Tests
- session_memory clearing logic
- Question generation for each phase transition
- Phase validation in answer endpoint

### Integration Tests
- Full skip flow: initialization → background-knowledge
- Full skip flow: background-knowledge → concept-learning
- Full skip flow: concept-learning → memorization
- Full skip flow: memorization → drawing-connections
- Answer submission after skip (should succeed)

### Manual Testing Scenarios
1. Skip background knowledge, answer new question
2. Skip concept learning, answer new question
3. Skip memorization, answer new question
4. Skip multiple phases in succession
5. Network interruption during skip
6. Rapid double-click skip button

## Success Metrics

### Primary Metrics
- ✅ No errors when answering questions after skip
- ✅ New question displayed immediately after skip (< 2s)
- ✅ Session memory properly cleared
- ✅ Progress sidebar shows correct new phase

### Secondary Metrics
- ⏱️ Skip operation latency (target: < 2s p95)
- 🐛 Error rate on post-skip answer submissions (target: 0%)
- 🔄 Skip success rate (target: 99%+)

## Dependencies

### Internal
- `src/lib/learning/question-selector.ts` - Question generation logic
- `src/lib/learning/phase-manager.ts` - Phase transition logic
- `src/app/api/courses/[courseId]/learn/question/route.ts` - Question generation endpoint (reuse logic)

### External
- Supabase database (course_progress table)
- OpenAI API (for question generation)

## Out of Scope

- Undo skip functionality (not required for MVP)
- Partial skip (skipping only some items within a phase)
- Skip confirmation dialog (UI concern, separate ticket)
- Analytics/tracking of skip events
