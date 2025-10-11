# Skip Phase Bug Root Cause Analysis

## Investigation Summary

When users skip a phase (especially deep learning/high-level), the skip endpoint successfully updates the database phase but **does not generate a new question**. The UI continues displaying the old question from the previous phase. When users attempt to answer this stale question, the answer endpoint fails because it tries to save progress using the old phase metadata while the database has been updated to the new phase.

## Root Cause Analysis

### Phase 1: Investigation Findings

**Critical Discovery**: The skip endpoint (`/api/courses/[courseId]/skip-phase/route.ts`) has a fundamental architectural flaw:

1. **Phase Updated Without Question Generation**: Lines 154-168 update `current_phase` in database but do NOT generate a new question for the new phase
2. **UI Displays Stale Question**: Frontend continues showing the question from the old phase
3. **Metadata Mismatch**: When answering the stale question, the answer endpoint receives old phase metadata but database contains new phase

### Phase 2: Evidence for Top Hypotheses

#### Hypothesis 1: **Skip endpoint doesn't generate new question** ⭐⭐⭐ (HIGH PROBABILITY)

**Supporting Evidence:**
```typescript
// skip-phase/route.ts lines 154-168
updatedProgress.current_phase = nextPhase;

const { data: savedProgress, error: updateError } = await supabase
  .from('course_progress')
  .update({
    current_phase: nextPhase,
    // ... other fields
  })
  // NO QUESTION GENERATION AFTER THIS
```

**Impact**: The skip endpoint only updates database state but leaves UI with stale question content.

#### Hypothesis 2: **Frontend skip handler is incomplete placeholder** ⭐⭐⭐ (HIGH PROBABILITY)

**Supporting Evidence:**
```typescript
// learning-canvas.tsx lines 545-556
async function handleSkip() {
  // TODO: Implement skip logic with backend
  // For now, just load next question
  setIsSubmitting(true);
  try {
    await loadNextQuestion(); // WRONG: calls question endpoint, not skip endpoint
  }
}
```

**Impact**: Frontend skip button doesn't call the skip-phase endpoint at all - it only fetches a new question without updating the phase.

#### Hypothesis 3: **Phase consistency validation failure in answer endpoint** ⭐⭐ (MEDIUM PROBABILITY)

**Supporting Evidence:**
```typescript
// answer/route.ts lines 218-232
await autoSaveProgress({
  userId: user.id,
  courseId,
  phase, // ⚠️ Uses phase from request body (old phase)
  conceptName: concept,
  // ...
});
```

**Context from progress-tracker.ts:**
```typescript
// progress-tracker.ts - autoSaveProgress validates phase but uses request parameter
// If DB phase = 'concept-learning' but request phase = 'high-level',
// this creates metadata inconsistency
```

**Impact**: Answer endpoint uses old phase from request body while database has new phase, causing metadata validation failures.

### Phase 3: Supporting Evidence

#### Race Condition Evidence
- **No Mutual Exclusion**: Skip and answer endpoints can execute concurrently
- **State Inconsistency Window**: DB phase updated but UI question unchanged creates inconsistent state
- **Session Memory Corruption**: Question metadata in session_memory becomes stale after skip

#### Frontend State Management Issues
```typescript
// learning-canvas.tsx - Skip button implementation
<Button
  variant="outline"
  onClick={handleSkip} // ❌ Calls wrong endpoint
  disabled={isSubmitting || !currentQuestion}
>
  Skip
</Button>
```

#### Backend Integration Gap
- Skip endpoint exists but frontend doesn't use it
- No coordination between phase updates and question generation
- Question endpoint and skip endpoint work in isolation

## Hypothesis Ranking by Probability and Impact

### 🥇 **Rank 1: Skip endpoint architectural flaw**
- **Probability**: 95% - Code clearly shows missing question generation
- **Impact**: HIGH - Core functionality broken
- **Evidence**: Direct code inspection shows skip only updates DB, never generates questions

### 🥈 **Rank 2: Frontend skip handler incomplete**
- **Probability**: 95% - TODO comment and wrong endpoint call
- **Impact**: HIGH - User action doesn't work as intended
- **Evidence**: Code shows placeholder implementation calling wrong endpoint

### 🥉 **Rank 3: Phase metadata consistency failure**
- **Probability**: 80% - autoSaveProgress receives stale phase parameter
- **Impact**: MEDIUM - Causes specific error when answering after skip
- **Evidence**: autoSaveProgress uses request body phase, not current DB phase

## Contributing Factors

### 4. **Session memory timing issue** (MEDIUM PROBABILITY)
- Answer endpoint fetches conversation history before updating phase
- Creates race condition where session_memory contains old phase questions

### 5. **Question endpoint phase transition logic** (LOW PROBABILITY)
- Question endpoint checks for phase transitions but may miss edge cases
- Pre-phase-transition questions could remain in UI

### 6. **Missing phase synchronization** (HIGH PROBABILITY)
- No mechanism to ensure UI question matches current database phase
- Frontend question state can become stale after phase changes

### 7. **Database transaction isolation** (LOW PROBABILITY)
- Phase updates and question generation not wrapped in transaction
- Could create temporary inconsistent states

### 8. **SWR cache invalidation** (MEDIUM PROBABILITY)
- Frontend uses SWR for question fetching but skip doesn't invalidate cache
- Stale questions could persist in frontend cache

## Resolution Requirements

To fix this bug, the system needs:

1. **Skip endpoint integration**: Frontend must call actual skip-phase endpoint
2. **Post-skip question generation**: Skip endpoint must generate new question after phase update
3. **Phase synchronization**: Ensure UI question always matches current database phase
4. **State invalidation**: Clear stale questions when phase changes
5. **Atomic phase transitions**: Wrap phase updates and question generation in consistent operations

## Error Reproduction Steps

1. User in 'high-level' phase with active question displayed
2. User clicks "Skip" button (but this currently just loads new question, doesn't skip phase)
3. If skip endpoint were properly called: phase updates to next phase in DB
4. UI still displays old question from previous phase
5. User answers old question
6. Answer endpoint receives old phase metadata but DB has new phase
7. autoSaveProgress fails due to phase/metadata mismatch

## Key Files Affected

- `/api/courses/[courseId]/skip-phase/route.ts` - Missing question generation
- `src/components/learning/learning-canvas.tsx` - Skip handler calls wrong endpoint
- `/api/courses/[courseId]/learn/answer/route.ts` - Uses stale phase from request
- `src/lib/learning/progress-tracker.ts` - Phase validation logic