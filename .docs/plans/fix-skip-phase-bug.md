# Skip Phase Bug Fix - Implementation Plan

## Summary

Fix the skip-phase functionality to properly clear session_memory and generate new questions when transitioning between phases.

## Related Documents

- **Root Cause**: `.docs/investigation/skip-phase-root-cause.md`
- **Requirements**: `.docs/requirements/skip-phase-fix-requirements.md`

## Implementation Strategy

### Phase 1: Backend - Skip Phase Endpoint
**File**: `src/app/api/courses/[courseId]/skip-phase/route.ts`

**Changes**:
1. Clear `session_memory` to reset conversation history
2. Generate new question for the transitioned phase (reuse question-selector logic)
3. Return new question in API response
4. Handle edge case: skipping to "complete" phase (no question needed)

**Code Changes**:
```typescript
// After marking phase complete (line 154), add:

// Clear session memory for clean slate
updatedProgress.session_memory = { messages: [] };

// Generate new question for the next phase (unless complete)
let nextQuestion = null;
if (nextPhase !== 'complete') {
  const { selectNextQuestion } = await import('@/lib/learning/question-selector');

  // Create progress snapshot with new phase
  const progressSnapshot = {
    ...updatedProgress,
    current_phase: nextPhase,
  };

  nextQuestion = selectNextQuestion(
    courseData,
    progressSnapshot,
    nextPhase
  );
}

// Update database with session_memory cleared
const { data: savedProgress, error: updateError } = await supabase
  .from('course_progress')
  .update({
    current_phase: nextPhase,
    background_knowledge_progress: updatedProgress.background_knowledge_progress,
    concepts_progress: updatedProgress.concepts_progress,
    session_memory: updatedProgress.session_memory, // ADD THIS
    last_accessed_at: new Date().toISOString(),
  })
  .eq('course_id', courseId)
  .eq('user_id', user.id)
  .select()
  .single();

// Return new question in response
return NextResponse.json({
  updatedProgress: savedProgress,
  message: `Successfully skipped ${currentPhase} phase`,
  nextQuestion, // ADD THIS
});
```

**Dependencies**:
- `@/lib/learning/question-selector` - Import selectNextQuestion function
- May need to extract question generation logic from question/route.ts

**Testing**:
- Skip each phase and verify session_memory is cleared
- Verify new question is generated and returned
- Verify question metadata matches new phase

### Phase 2: Frontend - Question State Management
**Files**:
- `src/app/(dashboard)/learn/[courseId]/page.tsx`
- `src/components/learning/learning-canvas.tsx`

**Changes**:

#### 2.1: Update handleSkipPhase in page.tsx
```typescript
async function handleSkipPhase() {
  if (!currentProgress || !course) return;

  const phases = ['initialization', 'background-knowledge', 'concept-learning', 'memorization', 'drawing-connections', 'complete'];
  const currentPhaseIndex = phases.indexOf(currentProgress.current_phase || 'initialization');
  const nextPhase = phases[Math.min(currentPhaseIndex + 1, phases.length - 1)];

  try {
    const response = await fetch(`/api/courses/${courseId}/skip-phase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        currentPhase: currentProgress.current_phase,
        nextPhase,
      }),
    });

    if (!response.ok) throw new Error('Failed to skip phase');

    const { updatedProgress, nextQuestion } = await response.json();

    // Update local state with new phase
    setLocalProgress(updatedProgress);

    // Revalidate SWR cache to get fresh data
    await mutateProgress();

    // Trigger question refresh in LearningCanvas
    // Option A: Pass nextQuestion to LearningCanvas as prop
    // Option B: Use callback to clear and refetch question
    // Option C: Add key prop to remount LearningCanvas

    // Need to examine LearningCanvas to determine best approach
  } catch (err) {
    console.error('Failed to skip phase:', err);
    alert('Failed to skip phase. Please try again.');
  }
}
```

#### 2.2: Examine LearningCanvas Question State
**Investigation needed**:
- How does LearningCanvas manage question state?
- Does it use SWR hook `useNextQuestion`?
- How can we trigger question refresh from parent?

**Options**:
1. **Callback approach**: Pass `onSkipPhase` callback to LearningCanvas that clears question state
2. **Key prop approach**: Add `key={currentProgress.current_phase}` to remount LearningCanvas on phase change
3. **Question prop approach**: Pass `nextQuestion` from skip response directly to LearningCanvas

**Decision**: Need to read LearningCanvas implementation to choose

#### 2.3: Update LearningCanvas (TBD based on investigation)
Possible changes:
- Add `onSkipPhase` callback that clears question state
- OR accept external question prop
- OR expose question refresh method
- Ensure `useNextQuestion` SWR hook can be manually revalidated

**Testing**:
- Skip phase and verify old question disappears
- Verify new question appears immediately
- Verify answering new question works without errors

### Phase 3: Answer Endpoint Validation (Optional but Recommended)
**File**: `src/app/api/courses/[courseId]/learn/answer/route.ts`

**Changes**:
Add phase validation near start of POST handler:

```typescript
// After loading progress (around line 50)
const { data: progress, error: progressError } = await supabase
  .from('course_progress')
  .select('*')
  .eq('course_id', courseId)
  .eq('user_id', user.id)
  .single();

if (progressError || !progress) {
  return NextResponse.json({ error: 'Progress not found' }, { status: 404 });
}

// ADD PHASE VALIDATION
const questionPhase = questionData.metadata?.phase || phase;
const currentPhase = progress.current_phase;

if (questionPhase && currentPhase && questionPhase !== currentPhase) {
  return NextResponse.json({
    error: `Phase mismatch: question is from ${questionPhase} phase, but you are currently in ${currentPhase} phase. Please refresh to get a new question.`,
    code: 'PHASE_MISMATCH',
  }, { status: 400 });
}
```

**Dependencies**:
- Requires questionData to include phase in metadata
- May need to update question generation to include phase field

**Testing**:
- Manually test by trying to answer old question after skip
- Should return clear error message
- Should not corrupt progress data

### Phase 4: Question Selector Enhancement
**File**: `src/lib/learning/question-selector.ts`

**Investigation**:
- Does selectNextQuestion already exist and handle all phases?
- Does it return proper metadata including phase?
- Is it pure function or does it have side effects?

**Potential Changes**:
- Ensure selectNextQuestion includes phase in metadata
- Ensure it handles all phase types correctly
- Add logging for debugging

### Phase 5: Type Definitions
**File**: `src/types/course.ts`

**Changes**:
Update SkipPhaseResponse type if it exists, or create it:

```typescript
export interface SkipPhaseResponse {
  updatedProgress: CourseProgress;
  message: string;
  nextQuestion?: {
    phase: string;
    concept?: string;
    topic?: string;
    question: string;
    questionType: string;
    targetItem?: string;
    metadata: QuestionMetadata;
  } | null;
}
```

## Implementation Order

1. ✅ **Investigate LearningCanvas** - Read learning-canvas.tsx to understand question state management
2. ✅ **Update skip-phase endpoint** - Add session_memory clearing and question generation
3. ✅ **Update frontend handler** - Pass new question to LearningCanvas
4. ✅ **Update LearningCanvas** - Handle question prop or add refresh mechanism
5. ✅ **Add answer validation** (optional) - Defensive check for phase mismatch
6. ✅ **Test manually** - Skip each phase and answer new questions
7. ✅ **Update types** - Add proper TypeScript definitions

## Testing Plan

### Unit Tests (Future)
- `skip-phase/route.ts`: Mock supabase and verify session_memory cleared
- `question-selector.ts`: Verify question generation for each phase

### Integration Tests (Manual)
1. **Test Background Knowledge Skip**
   ```bash
   1. Create course with background knowledge
   2. Start learning (get first BG question)
   3. Click "Skip Background"
   4. Verify new concept-learning question appears
   5. Answer question successfully
   6. Verify progress updated correctly
   ```

2. **Test Concept Learning Skip**
   ```bash
   1. Create course, skip to concept-learning
   2. Get first concept question
   3. Click "Skip Concept Learning"
   4. Verify new memorization question appears
   5. Answer flashcard successfully
   ```

3. **Test Memorization Skip**
   ```bash
   1. Create course, skip to memorization
   2. Get first flashcard
   3. Click "Skip Memorization"
   4. Verify new drawing-connections question appears
   5. Answer successfully
   ```

4. **Test Phase Mismatch Error**
   ```bash
   1. Get question for phase A
   2. Manually skip to phase B via API
   3. Try to answer phase A question
   4. Verify error returned (if validation added)
   ```

### Browser Testing
- Chrome DevTools Network tab to verify API payloads
- Console logs for debugging question state
- React DevTools to inspect component state

## Rollback Plan

If issues arise:
1. Revert skip-phase endpoint changes (restore git version)
2. Frontend changes are backwards compatible (handle missing nextQuestion)
3. Answer validation is optional (can be removed without breaking existing flow)

## Risk Assessment

### Low Risk
- Clearing session_memory (worst case: lose conversation history)
- Adding nextQuestion to response (backwards compatible)
- Type definitions (TypeScript only)

### Medium Risk
- Question generation in skip-phase endpoint (could fail, need error handling)
- Frontend question state management (need to understand LearningCanvas internals)

### High Risk
- None identified

## Success Criteria

- ✅ User can skip any phase without errors
- ✅ New question appears immediately after skip (< 2s)
- ✅ Answering new question works correctly
- ✅ Session memory is cleared (verify in database)
- ✅ Progress sidebar shows new phase
- ✅ No console errors after skip

## Files to Modify

1. `src/app/api/courses/[courseId]/skip-phase/route.ts` - Main fix
2. `src/app/(dashboard)/learn/[courseId]/page.tsx` - Frontend handler
3. `src/components/learning/learning-canvas.tsx` - Question state management
4. `src/app/api/courses/[courseId]/learn/answer/route.ts` - Validation (optional)
5. `src/types/course.ts` - Type definitions

## Timeline Estimate

- Investigation: 30 min (COMPLETE)
- Backend implementation: 45 min
- Frontend implementation: 30 min
- Testing: 30 min
- **Total**: ~2 hours

## Next Steps

1. Read `learning-canvas.tsx` to understand question state management
2. Implement backend changes in skip-phase endpoint
3. Implement frontend changes based on LearningCanvas architecture
4. Test manually with all phase transitions
5. Update history.md with changes made
