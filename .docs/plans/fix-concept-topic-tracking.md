# Plan: Fix Concept Topic Tracking and Selection

## Summary

**Goal:** Fix bugs where concept-learning phase repeatedly selects the same topic and scores affect multiple topics instead of the one being asked about.

**Type:** Bug Fix

**Problem:**
1. Question selection can return the same topic consecutively due to random selection without history checking
2. Progress updates use AI-inferred topic instead of the question's actual targetTopic, causing scores to affect wrong topics

---

## Reasoning

**Why this approach:**
- Mirrors the working background-knowledge pattern where `targetBackgroundTerm` is the source of truth (question-selector.ts:169-170, progress-tracker.ts:86-94)
- Question selector already returns `targetTopic` in QuestionData (question-selector.ts:323) - just not being used correctly
- Eliminates unreliable AI topic inference which can identify ANY topic from the concept, not just the one asked about
- Prevents consecutive repetition by checking session history before selection

**Alternatives considered:**
- Keep AI topic inference: Rejected - causes scores to affect wrong topics when AI identifies topics not being asked about
- Complex topic rotation algorithm: Rejected - simple history check is sufficient and matches background-knowledge pattern

---

## Impact Analysis

### Main Affected Files

**Files requiring changes:** 3 files total

**Learning System (2 files):**
- `src/lib/learning/question-selector.ts:261` - Add consecutive topic prevention using session history check
- `src/lib/learning/parallel-evaluator.ts:14-17, 185-191` - Remove targetTopic from ScoreSchema and topic identification section

**API Routes (1 file):**
- `src/app/api/courses/[courseId]/learn/answer/route.ts:200, 204-206` - Use `questionData.targetTopic` instead of `scoreResult.targetTopic`

### Key Integration Points

1. **QuestionData interface** (`src/lib/learning/types.ts:24`) - Already has `targetTopic` field ✅
2. **Progress tracking** (`src/lib/learning/progress-tracker.ts:186-198`) - Already accepts `targetTopic` parameter ✅
3. **Session memory** (`route.ts:268`) - Already stores `targetTopic` metadata ✅

---

## Current System

### Relevant Files

**Question Selection:**
- `src/lib/learning/question-selector.ts:228-325` - generateConceptQuestion() selects target topic and returns it in QuestionData
  - Line 261: Random selection from worst 3 topics (NO consecutive prevention)
  - Line 323: Returns targetTopic in QuestionData ✅

**Answer Evaluation:**
- `src/lib/learning/parallel-evaluator.ts:43-167` - Evaluates answers and generates scores
  - Line 14-17: ScoreSchema includes targetTopic (AI inference)
  - Line 185-191: Topic identification section asks AI to identify topic
  - Line 142-145: Returns targetTopic from AI evaluation

**Answer Processing:**
- `src/app/api/courses/[courseId]/learn/answer/route.ts:123-224` - Processes answer submission
  - Line 200: Uses `scoreResult.targetTopic` (from AI inference) ❌
  - Line 204-206: Validates targetTopic exists
  - Line 216: Passes targetTopic to autoSaveProgress

### Current Flow (Buggy)

Question Selection → AI generates question about Topic A (targetTopic='A' in QuestionData) →
User answers about Topic A →
Parallel Evaluator identifies answer is about Topics B & C (targetTopic='B' from AI) →
Progress update saves score to Topic B ❌ →
Next question: Random selection can pick Topic A again (no history check) ❌

**Evidence of Bug:**
- User reports: "same topic every single time"
- User reports: "response will have an effect on multiple topics within that concept"
- Code confirms: No consecutive topic prevention (question-selector.ts:261)
- Code confirms: AI can identify any topic from full concept list (parallel-evaluator.ts:185-191)

---

## New/Modified System Design

### Modified Files

**1. `src/lib/learning/question-selector.ts:261`**
- **Change:** Add session history check before topic selection
- **Pattern:** Mirrors background-knowledge term selection (line 122-127)
- **Logic:**
  ```
  1. Get last question's targetTopic from session_memory
  2. If topicsToFocus.length > 1 AND lastTopic in topicsToFocus:
     - Filter out lastTopic
     - Select randomly from remaining topics
  3. Else: Select randomly from all topicsToFocus
  ```
- **Why:** Prevents consecutive repetition while maintaining randomization

**2. `src/lib/learning/parallel-evaluator.ts`**
- **Line 14-17:** Remove `targetTopic` from ScoreSchema
  ```typescript
  // Before: targetTopic: z.string().optional()...
  // After: DELETE this line
  ```
- **Line 185-191:** Remove topic identification section
  ```typescript
  // Before: const topicIdentificationSection = includeTopicIdentification ? ... : '';
  // After: DELETE entire topicIdentificationSection logic
  ```
- **Line 142-145:** Return only comprehension score
  ```typescript
  // Before: return { comprehension: object.comprehension, targetTopic: object.targetTopic };
  // After: return { comprehension: object.comprehension };
  ```
- **Why:** Removes unreliable AI inference - questionData is source of truth

**3. `src/app/api/courses/[courseId]/learn/answer/route.ts`**
- **Line 144:** Update scoreResult type
  ```typescript
  // Before: let scoreResult: { comprehension: number; targetTopic?: string } | null = null;
  // After: let scoreResult: { comprehension: number } | null = null;
  ```
- **Line 200:** Use questionData.targetTopic
  ```typescript
  // Before: const targetTopic = scoreResult!.targetTopic;
  // After: const targetTopic = questionData.targetTopic;
  ```
- **Line 204-206:** Update error message
  ```typescript
  // Before: 'targetTopic missing from score result. AI evaluation must provide targetTopic.'
  // After: 'targetTopic missing from questionData. Question must specify which topic it addresses.'
  ```
- **Why:** Uses question's declared topic instead of AI-inferred topic

### New/Modified Flow

Question Selection (checks history, avoids last topic) →
Generates question about Topic A (targetTopic='A' in QuestionData) →
User answers about Topic A →
Parallel Evaluator scores comprehension ONLY (no topic inference) →
Progress update uses questionData.targetTopic='A' ✅ →
Score correctly applied to Topic A ✅ →
Next question: History check prevents selecting Topic A again ✅

---

## Validation of Assumptions

**✅ Assumption 1:** QuestionData already includes targetTopic
- **Confirmed:** `src/lib/learning/types.ts:24` - `targetTopic?: string;`
- **Confirmed:** `src/lib/learning/question-selector.ts:323` - Returns `targetTopic`

**✅ Assumption 2:** Progress tracker accepts targetTopic parameter
- **Confirmed:** `src/lib/learning/progress-tracker.ts:36` - `targetTopic?: string` in params
- **Confirmed:** `src/lib/learning/progress-tracker.ts:186-198` - Uses targetTopic for updateTopicProgress

**✅ Assumption 3:** Session memory stores targetTopic
- **Confirmed:** `src/app/api/courses/[courseId]/learn/answer/route.ts:268` - Stores targetTopic in questionMetadata
- **Confirmed:** Messages have targetTopic field for filtering history

**✅ Assumption 4:** Background knowledge uses same pattern
- **Confirmed:** `src/lib/learning/question-selector.ts:169-170` - Returns targetBackgroundTerm
- **Confirmed:** `src/lib/learning/progress-tracker.ts:79, 86-94` - Validates and uses targetBackgroundTerm directly
- **Confirmed:** No AI inference for background knowledge term identification

**✅ Assumption 5:** Current code uses scoreResult.targetTopic
- **Confirmed:** `src/app/api/courses/[courseId]/learn/answer/route.ts:200` - `const targetTopic = scoreResult!.targetTopic;`
- **Confirmed:** Only one location uses scoreResult.targetTopic

---

## Implementation Checklist

- [x] Main affected files identified (3 files)
- [x] Key integration points validated (QuestionData, progress tracker, session memory)
- [x] Pattern validated (background-knowledge uses same approach)
- [x] All assumptions confirmed with file:line references
- [x] Edge cases considered (single topic in topicsToFocus, no history yet)
- [ ] Implementation: question-selector.ts consecutive prevention
- [ ] Implementation: parallel-evaluator.ts remove topic inference
- [ ] Implementation: route.ts use questionData.targetTopic
- [ ] Testing: Verify consecutive topics are different
- [ ] Testing: Verify scores affect correct topic only
