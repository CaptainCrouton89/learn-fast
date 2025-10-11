# Consolidated Investigation Findings

## Executive Summary

After deep investigation into the recurring question selection issues, we've identified the root problems and can now design a proper solution.

## Key Discoveries

### ✅ Good News: Already Deterministic
**Topic selection is ALREADY code-based and deterministic** - AI only generates question text, not topic decisions. The "recurring problems" in history.md were bugs in the deterministic algorithms (e.g., selecting highest vs lowest scores), not AI involvement.

### ❌ Core Problems Identified

1. **Duplicate Topic Selection Logic** (CRITICAL)
   - Identical algorithms exist in TWO places:
     - `answer/route.ts:378-410` (follow-up generation after scoring)
     - `question-selector.ts:296-315` (question endpoint)
   - Creates maintenance burden and potential inconsistencies
   - Both implementations can drift and select different topics

2. **Stale Phase Context Bug** (HIGH PRIORITY)
   - Answer endpoint uses request `phase` parameter for follow-up generation
   - If phase transition occurs during answer processing, follow-up question uses OLD phase
   - Results in wrong question type after phase transitions
   - Location: `answer/route.ts:332` uses `phase` instead of `transitionCheck.nextPhase`

3. **Incomplete Phase Implementation** (BLOCKS COMPLETION)
   - Special questions in memorization: 60% missing functionality
   - Drawing connections phase: completely unimplemented
   - Drawing connections completion: always returns false → courses can never complete

## Detailed Problem Analysis

### Problem 1: Duplicate Logic Creates Inconsistency

**Current State:**
```
User answers question → Score → Update progress → Generate follow-up
                                                    ↓
                                      Topic selection happens HERE
                                      (duplicated logic in answer endpoint)

User requests question → Check transition → Generate question
                                             ↓
                                Topic selection happens HERE
                                (original logic in question-selector)
```

**Why This Is Bad:**
- Two implementations of same algorithm must stay in sync
- Follow-up generation happens after scoring (has fresh data)
- Question endpoint generation happens before scoring (uses stale data)
- Different timing = potential different results
- Anti-repetition logic only exists in answer endpoint

### Problem 2: Phase Context Timing Bug

**Scenario:**
```typescript
// User answers last question in concept-learning phase perfectly
// This triggers transition to memorization phase

// answer/route.ts:248-252 - Phase transition detected
const transitionCheck = await checkPhaseTransition(...);
// transitionCheck.shouldTransition = true
// transitionCheck.nextPhase = 'memorization'

// answer/route.ts:264-278 - Database updated with NEW phase
await supabase.from('course_progress').update({
  current_phase: 'memorization'
});

// answer/route.ts:332 - BUG: Uses OLD phase from request
switch (phase) {  // This is still 'concept-learning'!
  case 'concept-learning': {
    // Generates concept-learning question when it should be memorization
  }
}
```

**Impact:** User sees wrong question type after phase transitions

### Problem 3: Incomplete Phases Block Completion

From phase-requirements investigation:

**Memorization Phase (40% implemented):**
- ✅ Basic flashcard recall works
- ❌ Elaboration questions (for struggling items ≤0.4 score)
- ❌ Connection questions (for mastered items ≥0.8 score)
- ❌ High-level integration questions (0.4-0.8 score)
- Location: `question-selector.ts:399-424` returns `{ type: null }`

**Drawing Connections Phase (0% implemented):**
- ❌ Throws "Not implemented" error
- ❌ Completion always returns false
- **CRITICAL:** Courses can never complete
- Location: `question-selector.ts:388`, `phase-manager.ts:131`

## Timing Analysis

### Current Flow (Working But Duplicated)
```
1. Answer submitted
2. AI scores answer (parallel with feedback streaming)
3. Score available → Update progress in DB
4. Check phase transition
5. Generate follow-up question
   └─> Topic selection happens HERE (after scoring) ✅
   └─> Uses DUPLICATE logic ❌
   └─> Uses STALE phase context ❌
```

### Question Endpoint Flow
```
1. Question requested
2. Check phase transition
3. Generate question
   └─> Topic selection happens HERE (before scoring)
   └─> Uses ORIGINAL logic in question-selector
```

**Key Insight:** Topic selection DOES happen after scoring (in follow-up flow), which is correct. The problem is the duplication and stale phase context, not the timing.

## What User Actually Wants

Based on user's request:
> "Let's have it be deterministic... using random and code rather than using the AI to determine the next topic"

**It already IS deterministic!** But the user is experiencing bugs from:
1. Duplicate implementations diverging
2. Phase context bugs after transitions
3. Missing phase implementations

## Solution Requirements

### Must-Have Fixes

1. **Consolidate Topic Selection**
   - Single source of truth in `question-selector.ts`
   - Remove duplicate logic from `answer/route.ts`
   - Ensure consistency between follow-up and new question generation

2. **Fix Phase Context Bug**
   - Use `transitionCheck.nextPhase` when transition occurs
   - Ensure follow-up questions match new phase

3. **Handle Phase Transitions Properly**
   - When phase transition detected during answer processing
   - Next question should be from NEW phase
   - Properly initialize new phase data

### Should-Have Improvements

4. **Implement Missing Phases**
   - Special questions in memorization (60% of functionality)
   - Drawing connections phase (blocks completion)
   - Fix drawing connections completion logic

5. **Enhance Topic Selection**
   - Integrate fresh comprehension score into selection
   - Better anti-repetition across both flows
   - Consistent randomization for variety

## Recommended Implementation Strategy

### Stage 1: Fix Critical Bugs (Immediate)
1. Fix stale phase context in answer endpoint
2. Consolidate topic selection logic
3. Remove duplicate implementation

### Stage 2: Complete Missing Phases (Short-term)
4. Implement special questions in memorization
5. Implement drawing connections phase
6. Fix completion logic

### Stage 3: Enhance System (Future)
7. Integrate real-time score feedback into selection
8. Add struggling items detection
9. Improve CourseJSON schema for connections

## References

- **Question Selection Flow:** `.docs/investigation/question-selection-flow.md`
- **Scoring Timing Analysis:** `.docs/investigation/scoring-timing-analysis.md`
- **Phase Requirements:** `.docs/investigation/phase-requirements.md`
