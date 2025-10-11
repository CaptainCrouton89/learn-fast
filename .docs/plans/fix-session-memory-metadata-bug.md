# Implementation Plan: Fix Session Memory Metadata Bug (Option A)

## Overview

Fix the session memory bug where OLD metadata from client requests is stored/sent instead of NEW metadata from centralized question selection.

**References:**
- Investigation: `.docs/investigation/phase-metadata-analysis.md`
- Root cause: `answer/route.ts` uses `questionData.*` (OLD) instead of NEW variables
- Scope: All 4 implemented phases (background-knowledge, high-level, concept-learning, memorization)

## Problem Summary

When a user answers a question:
1. ✅ Score is saved correctly to the answered topic
2. ❌ Session memory stores OLD topic metadata (from previous question)
3. ✅ NEW question is generated with correct topic
4. ❌ Client receives OLD metadata instead of NEW
5. ❌ Next answer scores the wrong topic

**Example**: Answer about "eukaryote" → scores "diffusion" instead

## Solution: Use NEW Variables Consistently

**File**: `src/app/api/courses/[courseId]/learn/answer/route.ts`

### Changes Required

#### 1. Background-Knowledge Phase

**Lines 574-578** - `followUpMetadata` construction:
```typescript
// BEFORE
followUpMetadata = {
  targetBackgroundTerm: questionData.targetBackgroundTerm,  // ❌ OLD
  backgroundType: questionData.backgroundType               // ❌ OLD
};

// AFTER
followUpMetadata = {
  targetBackgroundTerm: newTargetTerm,    // ✅ NEW (from line 370)
  backgroundType: newBackgroundType       // ✅ NEW (from line 371)
};
```

**Lines 623-628** - `followUpQuestionData` construction:
```typescript
// BEFORE
const followUpQuestionData = effectivePhase === 'initialization' || effectivePhase === 'background-knowledge'
  ? {
      question: followUpQuestionText,
      questionType: 'background-knowledge' as const,
      targetBackgroundTerm: questionData.targetBackgroundTerm,  // ❌ OLD
      backgroundType: questionData.backgroundType,              // ❌ OLD
    }

// AFTER
const followUpQuestionData = effectivePhase === 'initialization' || effectivePhase === 'background-knowledge'
  ? {
      question: followUpQuestionText,
      questionType: 'background-knowledge' as const,
      targetBackgroundTerm: newTargetTerm,    // ✅ NEW
      backgroundType: newBackgroundType,       // ✅ NEW
    }
```

#### 2. High-Level & Concept-Learning Phases

**Line 587** - `followUpMetadata` construction:
```typescript
// BEFORE
followUpMetadata = { targetTopic: newTargetTopic || targetTopic, concept };  // ❌ Fallback to OLD

// AFTER
followUpMetadata = { targetTopic: newTargetTopic, concept };  // ✅ NEW only
```

**Line 634** - `followUpQuestionData` construction:
```typescript
// BEFORE
targetTopic: newTargetTopic || targetTopic,  // ❌ Fallback to OLD

// AFTER
targetTopic: newTargetTopic,  // ✅ NEW only
```

#### 3. Memorization Phase

**Lines 580-584** - `followUpMetadata` construction:
```typescript
// BEFORE
followUpMetadata = {
  targetItem: 'placeholder',  // ❌ Hardcoded
  concept
};

// AFTER
followUpMetadata = {
  targetItem: newTargetItem,  // ✅ NEW (from line 528)
  concept
};
```

**Lines 629-633** - `followUpQuestionData` construction:
```typescript
// BEFORE
: {
    question: followUpQuestionText,
    questionType: 'flashcard' as const,
    targetItem: questionData.targetItem,  // ❌ OLD
    concept,
  };

// AFTER
: {
    question: followUpQuestionText,
    questionType: 'flashcard' as const,
    targetItem: newTargetItem,  // ✅ NEW
    concept,
  };
```

## Implementation Steps

1. **Declare NEW variables at function scope** (if not already):
   - `newTargetTerm`, `newBackgroundType` for background-knowledge
   - `newTargetTopic` for high-level/concept-learning
   - `newTargetItem` for memorization

2. **Update `followUpMetadata` construction** (lines 574-588):
   - Remove all OLD variable references
   - Use only NEW variables from centralized selection

3. **Update `followUpQuestionData` construction** (lines 623-635):
   - Remove all OLD variable references
   - Use only NEW variables from centralized selection

4. **Validate variable scope**:
   - Ensure NEW variables are accessible at lines 574-635
   - May need to hoist declarations outside switch statement

## Risks & Mitigations

### Risk 1: Variable Scope Issues
**Problem**: NEW variables declared inside switch cases may not be accessible at lines 574-635

**Mitigation**: Declare NEW variables at function scope before switch statement:
```typescript
let newTargetTerm: string | undefined;
let newBackgroundType: 'vocabulary' | 'concept' | undefined;
let newTargetTopic: string | undefined;
let newTargetItem: string | undefined;
```

### Risk 2: Undefined NEW Variables
**Problem**: If centralized selection fails, NEW variables may be undefined

**Mitigation**: Add validation before metadata construction:
```typescript
if (!newTargetTerm || !newBackgroundType) {
  throw new Error('Failed to generate new question metadata');
}
```

### Risk 3: Breaking Error Handling
**Problem**: Changing variable references may affect error recovery paths

**Mitigation**: Test error scenarios after implementation

## Testing Strategy

### Manual Testing
1. Answer question about "diffusion" → check next question is about different term
2. Verify session_memory contains correct `targetBackgroundTerm` for new question
3. Answer new question → verify score applies to correct term
4. Test all phases (background-knowledge, high-level, concept-learning, memorization)

### Database Verification
```sql
SELECT
  session_memory->'messages'->-1 as last_question,
  background_knowledge_progress
FROM course_progress
WHERE course_id = '<courseId>';
```

Verify `last_question.targetBackgroundTerm` matches the actual question content.

## Success Criteria

- ✅ Session memory contains NEW question metadata, not OLD
- ✅ Client receives correct metadata in response
- ✅ Next answer scores the correct topic/term/item
- ✅ All phases work correctly
- ✅ Database consistency maintained
- ✅ No variable scope errors

## Rollback Plan

If issues occur:
1. Revert changes to `answer/route.ts`
2. Test with original code
3. Re-analyze issue
4. Implement with additional safeguards

## Implementation Time Estimate

- Variable scope changes: 10 minutes
- Metadata construction updates: 15 minutes
- Testing & validation: 20 minutes
- **Total: ~45 minutes**
