# Skip Phase Bug - Root Cause Analysis

## Problem Statement

When skipping a phase (especially high-level/background-knowledge), the phase progresses to the next phase in the database, but answering the still-displayed question causes an error.

## Root Cause

The skip-phase endpoint (`src/app/api/courses/[courseId]/skip-phase/route.ts:16-185`) only performs partial state updates:

### What it DOES:
1. ✅ Updates `current_phase` in database
2. ✅ Marks all content as mastered for the skipped phase
3. ✅ Returns updated progress to frontend

### What it DOES NOT do:
1. ❌ **Clear `session_memory`** - Conversation history from old phase remains
2. ❌ **Generate new question** for the next phase
3. ❌ **Clear any pending/unanswered questions**

## Current Flow (Broken)

```
User clicks "Skip Phase"
  ↓
POST /api/courses/[courseId]/skip-phase
  ↓
Database updates:
  - current_phase: "concept-learning"
  - concepts_progress: {...} (all marked mastered)
  - session_memory: UNCHANGED (still has old phase data)
  ↓
Frontend receives updatedProgress
  ↓
Frontend calls mutateProgress() to revalidate
  ↓
UI state:
  - Progress sidebar shows new phase ✓
  - LearningCanvas still displays old question ✗
  ↓
User tries to answer the old question
  ↓
POST /api/courses/[courseId]/learn/answer
  - Expects question to match current phase
  - Old question has metadata from previous phase
  - Mismatch causes error
```

## Evidence

### Skip Phase Endpoint (src/app/api/courses/[courseId]/skip-phase/route.ts:153-177)
```typescript
// Update phase
updatedProgress.current_phase = nextPhase;

// Save to database
const { data: savedProgress, error: updateError } = await supabase
  .from('course_progress')
  .update({
    current_phase: nextPhase,
    background_knowledge_progress: updatedProgress.background_knowledge_progress,
    concepts_progress: updatedProgress.concepts_progress,
    last_accessed_at: new Date().toISOString(),
  })
  .eq('course_id', courseId)
  .eq('user_id', user.id)
  .select()
  .single();
```

**Missing**: No `session_memory` update, no question generation

### Frontend Handler (src/app/(dashboard)/learn/[courseId]/page.tsx:48-80)
```typescript
async function handleSkipPhase() {
  // ...
  const response = await fetch(`/api/courses/${courseId}/skip-phase`, {...});
  const { updatedProgress } = await response.json();

  // Update local state with new phase
  setLocalProgress(updatedProgress);

  // Revalidate SWR cache to get fresh data
  await mutateProgress();
}
```

**Missing**: No question clearing or fetching logic

### LearningCanvas State
The `LearningCanvas` component manages the question state locally. After skip-phase:
- Progress is updated (new phase)
- Question state is NOT cleared
- Old question remains displayed
- User can still submit answer to stale question

## Hypotheses (Ranked)

### 1. Session Memory Not Cleared (HIGH PROBABILITY)
**Evidence**: skip-phase/route.ts:157-168 does not update session_memory
**Impact**: HIGH - Conversation history from old phase persists
**Consequence**: Answer endpoint may expect fresh session_memory for new phase

### 2. No New Question Generated (HIGH PROBABILITY)
**Evidence**: skip-phase endpoint returns immediately after updating progress
**Impact**: HIGH - Old question displayed after phase change
**Consequence**: User answers stale question, causing phase mismatch

### 3. Frontend Doesn't Clear Question State (HIGH PROBABILITY)
**Evidence**: handleSkipPhase only updates progress, doesn't touch question state
**Impact**: HIGH - LearningCanvas continues showing old question
**Consequence**: Even if backend is fixed, UI still shows stale data

### 4. Answer Endpoint Validates Phase (MEDIUM PROBABILITY)
**Evidence**: Need to check answer/route.ts for phase validation
**Impact**: MEDIUM - May reject answers if phase doesn't match question
**Consequence**: Error when submitting answer after skip

### 5. Race Condition (LOW PROBABILITY)
**Evidence**: Frontend awaits both API call and mutate
**Impact**: LOW - Sequential operations reduce race risk
**Consequence**: Unlikely but possible timing issue

## Required Fix

The skip-phase flow needs to:

1. **Backend** (skip-phase/route.ts):
   - Clear `session_memory` to reset conversation history
   - Generate and return a new question for the next phase
   - Update all relevant progress fields atomically

2. **Frontend** (page.tsx + learning-canvas.tsx):
   - Clear current question state when skip-phase succeeds
   - Fetch new question for the transitioned phase
   - Ensure UI reflects the new question immediately

3. **Answer Endpoint** (answer/route.ts):
   - Validate that question phase matches current progress phase
   - Return helpful error if mismatch detected
   - Consider rejecting stale questions gracefully

## Files Involved

- `src/app/api/courses/[courseId]/skip-phase/route.ts` - Main fix location
- `src/app/(dashboard)/learn/[courseId]/page.tsx` - Frontend handler
- `src/components/learning/learning-canvas.tsx` - Question state management
- `src/app/api/courses/[courseId]/learn/answer/route.ts` - Validation (optional)
- `src/app/api/courses/[courseId]/learn/question/route.ts` - Question generation logic (reuse)
