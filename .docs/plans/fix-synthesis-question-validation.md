# Plan: Fix Synthesis Question Validation in Drawing-Connections Phase

## Summary

**Goal:** Fix validation and restoration logic to properly handle synthesis questions with `targetItem` instead of `targetTopic` or `targetBackgroundTerm`

**Type:** Bug Fix

**Problem:** When users skip to drawing-connections phase, the system generates synthesis questions with `targetItem: 'scenario_X'`, but the question restoration and validation logic only accepts questions with `targetBackgroundTerm` OR `targetTopic`, causing errors.

---

## Root Cause Analysis

### The Problem Flow

1. User clicks "Skip Phase" while in drawing-connections phase
2. `skip-phase/route.ts:192` clears `session_memory` to `{ messages: [] }`
3. User clicks for next question
4. `question-selector.ts:411-462` `generateConnectionScenario()` creates:
   ```typescript
   {
     question: "...",
     questionType: 'synthesis',
     targetItem: 'scenario_0'  // NOT targetTopic or targetBackgroundTerm
   }
   ```
5. Question is saved to `session_memory` with `targetItem` metadata
6. On next page load, `question/route.ts:99-136` tries to restore the question
7. **FAILS**: Line 102-136 only handles `targetBackgroundTerm`, `targetItem` (flashcard), or `targetTopic` cases
8. Synthesis questions use `targetItem` but aren't flashcards, so they fall through to line 135 error

### Why This Happens

**Question type metadata mapping:**
- `background-knowledge` → `targetBackgroundTerm` + `backgroundType`
- `concept`/`elaboration`/`connection` → `targetTopic` + `concept`
- `flashcard` → `targetItem` + `concept` + `fields`
- **`synthesis` (drawing-connections) → `targetItem` ONLY** ⚠️ Not handled!

**The code assumes `targetItem` = flashcard, but synthesis questions also use `targetItem` for scenario tracking.**

---

## Impact Analysis

### ALL Affected Files

**Files requiring changes:** 2 files total

**Backend (2 files):**
- `src/app/api/courses/[courseId]/learn/question/route.ts:99-136` - Add synthesis question restoration case
- `src/app/api/courses/[courseId]/learn/answer/route.ts:249-251` - Update validation to exclude synthesis from targetTopic requirement

**Frontend (0 files):**
- `src/components/learning/learning-canvas.tsx:60-65` - Already removed by user (validation was here but no longer exists)

### Call Sites and Dependencies

**Question restoration (`question/route.ts:99-136`):**
- Called when last message in `session_memory` is assistant question
- Returns `QuestionData` to frontend via JSON response
- Used by: `learning-canvas.tsx` via `useNextQuestion` SWR hook

**Answer validation (`answer/route.ts:249-251`):**
- Called during answer submission before DB operations
- Validates required fields based on question type
- Throws error if validation fails (HTTP 500)

### Ripple Effects

**None** - Changes are isolated to validation/restoration logic. No schema changes, no type changes, no data migrations needed.

### Breaking Changes

**None** - This is a bug fix that adds missing functionality. All existing question types continue to work unchanged.

---

## Current System

### Relevant Files

**Question Generation:**
- `src/lib/learning/question-selector.ts:411-462` - `generateConnectionScenario()` already correctly generates synthesis questions with `targetItem`

**Question Restoration:**
- `src/app/api/courses/[courseId]/learn/question/route.ts:86-143`
  - Line 99-109: Handles `targetBackgroundTerm` (background-knowledge)
  - Line 110-124: Handles `targetItem` with placeholder check (flashcard)
  - Line 125-136: Handles `targetTopic` (concept)
  - Line 135: **Throws error** if none match

**Answer Validation:**
- `src/app/api/courses/[courseId]/learn/answer/route.ts:239-251`
  - Line 243-244: Validates `targetBackgroundTerm` for background-knowledge
  - Line 246-247: Validates `targetItem` for flashcard
  - Line 249-251: **Requires `targetTopic`** for all non-background-knowledge, non-flashcard questions
  - **Missing:** Exception for synthesis questions

### Current Flow

Skip phase → Clear session_memory → Generate synthesis question → Save to session_memory → Try to restore → **ERROR**

---

## New/Modified System Design

### Modified Files

**1. `src/app/api/courses/[courseId]/learn/question/route.ts:99-136`**
- Add synthesis question restoration case after flashcard check (line ~125)
- Check: `if (lastMessage.targetItem && !lastMessage.targetTopic && !lastMessage.targetBackgroundTerm)`
- This distinguishes synthesis (only targetItem) from flashcard (targetItem + concept + fields)
- Reconstruct QuestionData with `questionType: 'synthesis'` and `targetItem`

**2. `src/app/api/courses/[courseId]/learn/answer/route.ts:249-251`**
- Update validation condition to exclude synthesis from targetTopic requirement
- Change: `questionData.questionType !== 'flashcard'` → `questionData.questionType !== 'flashcard' && questionData.questionType !== 'synthesis'`
- Or alternatively: Check for synthesis type and validate targetItem instead

### Integration Points

**None** - Changes are self-contained within validation logic

### Modified Flow

Skip phase → Clear session_memory → Generate synthesis question → Save to session_memory → Restore synthesis question successfully → Display to user

---

## Implementation Details

### Change 1: Question Restoration Logic

**File:** `src/app/api/courses/[courseId]/learn/question/route.ts`
**Lines:** 99-136
**Modification:** Add synthesis case after line 124 (flashcard case), before line 125 (targetTopic case)

**New logic to insert:**
```typescript
} else if (lastMessage.targetItem && lastMessage.questionType === 'synthesis') {
  // Synthesis question (drawing-connections phase)
  restoredQuestion = {
    question: lastMessage.content,
    questionType: 'synthesis' as const,
    targetItem: lastMessage.targetItem
  };
```

**Rationale:**
- Synthesis questions have ONLY `targetItem` (no concept, no topic, no background term)
- Must be checked AFTER flashcard (which also has targetItem) to avoid collision
- Checking `questionType === 'synthesis'` in metadata ensures correct detection

**Edge cases:**
- Integration questions (line 265 in question-selector.ts) also use `questionType: 'synthesis'` with `targetItem`
- This is fine - they both represent scenario-based synthesis questions

### Change 2: Answer Validation Logic

**File:** `src/app/api/courses/[courseId]/learn/answer/route.ts`
**Lines:** 249-251
**Modification:** Update condition to exclude synthesis questions from targetTopic requirement

**Current code:**
```typescript
if (!targetTopic && questionData.questionType !== 'background-knowledge' && questionData.questionType !== 'flashcard') {
  throw new Error('targetTopic missing from questionData. Question must specify which topic it addresses.');
}
```

**New code:**
```typescript
if (!targetTopic &&
    questionData.questionType !== 'background-knowledge' &&
    questionData.questionType !== 'flashcard' &&
    questionData.questionType !== 'synthesis') {
  throw new Error('targetTopic missing from questionData. Question must specify which topic it addresses.');
}
```

**Rationale:**
- Synthesis questions use `targetItem` for scenario tracking, not `targetTopic`
- Without this exception, synthesis answers fail validation
- This matches the existing pattern for flashcard (which also uses targetItem)

---

## Testing Checklist

### Manual Testing

- [ ] Skip to drawing-connections phase from any prior phase
- [ ] Verify synthesis question generates without error
- [ ] Verify question displays correctly in UI
- [ ] Submit answer to synthesis question
- [ ] Verify answer processes without validation errors
- [ ] Verify progress is tracked in `connections_progress.scenario_X`
- [ ] Refresh page and verify question restores from `session_memory`
- [ ] Answer restored question and verify it processes correctly

### Regression Testing (Other Question Types)

- [ ] Background-knowledge questions still restore correctly (targetBackgroundTerm path)
- [ ] Concept questions still restore correctly (targetTopic path)
- [ ] Flashcard questions still restore correctly (targetItem + concept path)
- [ ] Elaboration questions still work (targetItem + concept, special question)
- [ ] Connection questions still work (targetItem with multiple items)

### Edge Cases

- [ ] Synthesis question with empty session_memory (should generate new question)
- [ ] Synthesis question followed by phase transition (should not break)
- [ ] Multiple synthesis questions in a row (anti-repetition logic works)
- [ ] Integration questions (also use synthesis type) still work

---

## Risks and Edge Cases

### Risk 1: Collision with Flashcard Detection

**Issue:** Both flashcard and synthesis use `targetItem`

**Mitigation:** Check `questionType === 'synthesis'` explicitly in metadata OR check for absence of `concept` field (synthesis has no concept, flashcard has concept)

**Resolution:** Use explicit `questionType` check for clarity and safety

### Risk 2: Integration Questions

**Issue:** Integration questions (question-selector.ts:265) also return `questionType: 'synthesis'`

**Impact:** None - integration questions are scenario-based synthesis questions during memorization phase, so they share the same validation logic

**Action:** No special handling needed

### Risk 3: Progress Tracking

**Issue:** Does `autoSaveProgress()` handle synthesis questions?

**Investigation Needed:** Check progress-tracker.ts to see if synthesis questions are tracked

**Resolution:** Synthesis questions should track to `connections_progress.scenario_X` - verify this path exists

---

## Implementation Checklist

- [ ] Modified question restoration logic in question/route.ts
- [ ] Modified answer validation logic in answer/route.ts
- [ ] Tested synthesis question generation
- [ ] Tested synthesis question restoration
- [ ] Tested synthesis answer submission
- [ ] Verified progress tracking works
- [ ] Regression tested other question types
- [ ] Verified no breaking changes to frontend

---

## References

- Recent skip-phase fix: `.docs/implementation/skip-phase-fix-summary.md`
- Question types defined: `src/lib/learning/types.ts:12-18`
- Question selector logic: `src/lib/learning/question-selector.ts:411-462`
- Phase manager: `src/lib/learning/phase-manager.ts:129-159`
