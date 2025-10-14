# Plan: Template-Based Flashcard Questions

## Summary

**Goal:** Replace AI-generated flashcard questions with template-based questions that include field context, eliminating AI cost and latency while maintaining evaluation quality.

**Type:** Enhancement

**Problem:** Flashcard questions currently use generic AI generation (`"What can you tell me about ${itemName}?"`) which costs money and adds latency on every flashcard, while providing no structure about what fields to recall. The `concept.memorize.fields` data exists but isn't leveraged for question generation.

---

## Reasoning

**Why this approach:**
- **Zero AI cost**: Template generation eliminates AI calls for 90%+ of memorization questions (investigation found special questions trigger occasionally, not on every flashcard)
- **Instant display**: String template operations (<1ms) vs AI streaming (~100-500ms)
- **Better UX**: Users get explicit guidance about which fields to recall
- **System-ready**: Investigation revealed evaluation system already fetches fields from course data independently (`answer/route.ts:167`), so question format changes won't break evaluation

**Alternatives considered:**
- **Pure flashcard UI** (Option A): Rejected - breaks conversational flow when special questions (elaboration/connection) appear
- **Cheap AI model** (Option B): Rejected - still adds unnecessary latency and cost for what's essentially structured data display

---

## Impact Analysis

### Main Affected Files

**Files requiring changes:** 2 files total

**Backend (2 files):**
- `src/lib/learning/question-selector.ts:695-759` - Modify `selectFlashcardItem()` to:
  1. Access `course.concepts.find(c => c.name === conceptName).memorize.fields`
  2. Generate template: `"What can you tell me about X? Focus on: field1, field2, field3"`
  3. Populate fields array in returned QuestionData (currently empty with TODO comment)

- `src/lib/learning/question-selector.ts:24-32` - Update `selectNextQuestion()` signature to require `course: CourseJSON` parameter (already present, no change needed)

**Tests (recommended):**
- `src/lib/learning/question-selector.test.ts` - Add tests for:
  - Template generation with fields
  - Template generation without fields (empty array fallback)
  - Fields array population in QuestionData

### Key Integration Points

1. **Answer evaluation** (`answer/route.ts:167`) - Already fetches fields from course data, no changes needed
2. **Special questions** (`question-selector.ts:47-63`) - Already bypass `selectFlashcardItem()`, remain AI-generated
3. **Session memory** (`question/route.ts:242-247`) - Already stores/restores fields metadata, no changes needed
4. **SM-2 scheduling** - Question format doesn't affect scheduling logic, no changes needed

---

## Current System

### Relevant Files

**Backend:**
- `src/lib/learning/question-selector.ts:695-759` - `selectFlashcardItem()` generates generic questions, sets fields to empty array
- `src/lib/learning/question-selector.ts:47-63` - Memorization phase logic checks special questions first, then falls back to flashcard selection
- `src/app/api/courses/[courseId]/learn/answer/route.ts:167` - Gets fields from `currentConcept?.memorize.fields` for evaluation

**Course Data:**
- `src/types/course.ts:6` - MemorizeSchema defines `fields: z.array(z.string())` structure

### Current Flow

```
Memorization Phase:
├── determineSpecialQuestion() checks triggers
│   ├── Elaboration (struggling items ≤0.4) → AI-generated
│   ├── Connection (2+ mastered items) → AI-generated
│   └── Integration (mid-range 0.4-0.8) → AI-generated
└── IF no special question:
    └── selectFlashcardItem()
        ├── SM-2 selects due item
        ├── Generates: "What can you tell me about X?"
        ├── Returns QuestionData with fields: []
        └── Question endpoint saves to session_memory
```

**Answer Evaluation Flow:**
```
Answer endpoint receives questionData →
Gets fields from currentConcept?.memorize.fields (re-fetched) →
evaluateAnswerParallel() uses fields for prompts →
flashcardPrompts.evaluationSystem/scoringSystem receive fields →
Returns comprehension score → SM-2 update
```

---

## New/Modified System Design

### Modified Files

**`src/lib/learning/question-selector.ts:695-759`** - Modify `selectFlashcardItem()`:

**Before:**
```typescript
function selectFlashcardItem(
  conceptProgress: ConceptProgressTracking,
  conceptName: string
): QuestionData {
  // ... SM-2 selection logic ...

  return {
    question: `What can you tell me about ${selectedItem.itemName}?`,
    questionType: 'flashcard',
    concept: conceptName,
    targetItem: selectedItem.itemName,
    fields: [], // Will be filled by prompt system
  };
}
```

**After:**
```typescript
function selectFlashcardItem(
  conceptProgress: ConceptProgressTracking,
  conceptName: string,
  course: CourseJSON  // ADD: Need course for fields access
): QuestionData {
  // ... SM-2 selection logic ...

  // Get fields from course data
  const concept = course.concepts.find(c => c.name === conceptName);
  const fields = concept?.memorize.fields || [];

  // Generate template-based question
  const question = fields.length > 0
    ? `What can you tell me about ${selectedItem.itemName}? Focus on: ${fields.join(', ')}`
    : `What can you tell me about ${selectedItem.itemName}?`;

  return {
    question,
    questionType: 'flashcard',
    concept: conceptName,
    targetItem: selectedItem.itemName,
    fields,  // Now populated
  };
}
```

**`src/lib/learning/question-selector.ts:59`** - Update call to `selectFlashcardItem()`:

**Before:**
```typescript
return selectFlashcardItem(
  concepts_progress![current_concept!],
  current_concept!
);
```

**After:**
```typescript
return selectFlashcardItem(
  concepts_progress![current_concept!],
  current_concept!,
  course  // Add course parameter (already available in function scope)
);
```

### Modified Flow

```
Memorization Phase:
└── IF no special question:
    └── selectFlashcardItem(conceptProgress, conceptName, course)
        ├── SM-2 selects due item
        ├── Gets fields from course.concepts[conceptName].memorize.fields
        ├── Template: "What can you tell me about X? Focus on: A, B, C"
        ├── Returns QuestionData with populated fields array
        └── Question endpoint saves to session_memory (unchanged)
```

**Answer Evaluation:** No changes - already works correctly

---

## Implementation Checklist

### Code Changes
- [x] Main affected files identified
- [x] Key integration points validated
- [x] Investigation confirms evaluation system decoupled from question format
- [x] Special questions remain AI-generated (separate code path)

### Implementation Steps
1. Modify `selectFlashcardItem()` function signature to accept `course` parameter
2. Add fields retrieval logic from `course.concepts[conceptName].memorize.fields`
3. Implement template generation with conditional field display
4. Update `selectFlashcardItem()` call in `selectNextQuestion()` to pass `course`
5. Add unit tests for template generation edge cases

### Testing
- [ ] Unit test: Template with fields
- [ ] Unit test: Template without fields (empty array)
- [ ] Unit test: Fields array populated in QuestionData
- [ ] Integration test: Special questions still AI-generated
- [ ] Manual test: Flashcard flow end-to-end with template questions
- [ ] Manual test: Answer evaluation still works correctly

### Validation
- [ ] Question generation latency < 1ms (template vs ~100-500ms AI)
- [ ] Zero AI calls for regular flashcard questions
- [ ] Fields displayed in question text
- [ ] Answer evaluation quality unchanged (uses same prompts)
- [ ] SM-2 scheduling continues working correctly

---

## Risk Assessment

### Low Risk Changes
- **Question format change**: Evaluation system already decoupled (fetches fields independently)
- **Function signature**: `course` parameter already available in calling scope
- **Fields access**: Pattern already used in elaboration questions (`question-selector.ts:569`)

### No Risk Areas
- **Answer evaluation**: Gets fields from course data, not questionData
- **Special questions**: Separate code path, completely unaffected
- **SM-2 scheduling**: Uses targetItem and score only, format-agnostic
- **Session memory**: Already stores/restores fields metadata

### Edge Cases Handled
- **Empty fields array**: Fallback to simple question format (no "Focus on:" suffix)
- **Missing concept**: Existing error handling already throws (line 698)
- **Special question triggers**: Bypass flashcard selection entirely (lines 54-56)

---

## Success Metrics

**Performance:**
- Question generation: <1ms (vs ~100-500ms)
- Zero AI cost for flashcard questions (~90% of memorization questions)

**Functionality:**
- Fields displayed when available
- Answer evaluation unchanged
- Special questions still AI-generated
- SM-2 scheduling preserved

**Quality:**
- User comprehension scores comparable to baseline
- Session memory correctly stores/restores questions
- No regressions in answer feedback quality
