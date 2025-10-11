# Phase Metadata Analysis: Session Memory Bug Investigation

## Overview

Analysis of the session memory bug across all phase handlers in `src/app/api/courses/[courseId]/learn/answer/route.ts` lines 338-636.

**Critical Finding**: All phases suffer from the session memory bug where OLD metadata from client request is sent to client instead of NEW metadata from centralized question selection.

## Phase-by-Phase Analysis

| Phase | NEW Data Variables | Generation Line | Used in Prompt | Sent to Client | Bug Present? |
|-------|-------------------|----------------|----------------|----------------|--------------|
| background-knowledge | `newTargetTerm`, `newBackgroundType` | 370-371 | ✅ Lines 377-384 | ❌ Uses OLD `questionData.*` (576-578) | **YES** |
| high-level | `newTargetTopic` | 419 | ✅ Lines 430-437 | ❌ Uses OLD `targetTopic` (634) | **YES** |
| concept-learning | `newTargetTopic` | 474 | ✅ Lines 486-493 | ❌ Uses OLD `targetTopic` (634) | **YES** |
| memorization | `newTargetItem` | 528 | ✅ Lines 534-540 | ⚠️ Uses placeholder (582) | **YES** |
| drawing-connections | N/A | N/A | N/A | N/A | Not implemented |

## Detailed Findings

### Background-Knowledge Phase (Lines 340-386)

**NEW Data Generation:**
- Line 370: `const newTargetTerm = questionResult.targetBackgroundTerm;`
- Line 371: `const newBackgroundType = questionResult.backgroundType;`

**Correct Usage in Prompt:**
- Lines 377-384: Prompt uses NEW variables (`newTargetTerm`, `newBackgroundType`)

**Bug in Metadata (Lines 576-578):**
```typescript
followUpMetadata = {
  targetBackgroundTerm: questionData.targetBackgroundTerm, // ❌ OLD data from client
  backgroundType: questionData.backgroundType              // ❌ OLD data from client
};
```

**Should be:**
```typescript
followUpMetadata = {
  targetBackgroundTerm: newTargetTerm,    // ✅ NEW data from selectNextQuestion
  backgroundType: newBackgroundType       // ✅ NEW data from selectNextQuestion
};
```

### High-Level Phase (Lines 388-439)

**NEW Data Generation:**
- Line 419: `newTargetTopic = questionResult.targetTopic;`

**Correct Usage in Prompt:**
- Lines 430-437: Prompt correctly uses high-level concepts (not topic-specific)

**Bug in Metadata (Line 634):**
```typescript
targetTopic: newTargetTopic || targetTopic  // ❌ Falls back to OLD targetTopic
```

### Concept-Learning Phase (Lines 441-495)

**NEW Data Generation:**
- Line 474: `newTargetTopic = questionResult.targetTopic;`

**Correct Usage in Prompt:**
- Lines 486-493: Prompt correctly uses concept-level data

**Bug in Metadata (Line 634):**
- Same issue as high-level phase

### Memorization Phase (Lines 497-542)

**NEW Data Generation:**
- Line 528: `const newTargetItem = questionResult.targetItem;`

**Correct Usage in Prompt:**
- Lines 534-540: Prompt uses concept-level data (correct for memorization)

**Bug in Metadata (Line 582):**
```typescript
followUpMetadata = {
  targetItem: 'placeholder',  // ❌ Hardcoded placeholder instead of newTargetItem
  concept
};
```

## Root Cause Analysis

### Primary Issue
**Inconsistent Variable Usage**: NEW variables are correctly used for prompt generation but OLD/incorrect variables are used for session memory metadata.

### Affected Code Sections

1. **Lines 574-588**: `followUpMetadata` construction uses OLD client data
2. **Lines 623-635**: `followUpQuestionData` construction repeats the same bug
3. **Lines 575-578**: Background-knowledge specifically uses `questionData.*` (OLD)
4. **Line 634**: Concept phases use `newTargetTopic || targetTopic` fallback (OLD)
5. **Line 582**: Memorization uses hardcoded `'placeholder'` instead of `newTargetItem`

### Impact
- Session memory contains incorrect metadata
- Client receives wrong question context
- Next question selection may be affected by stale metadata
- Learning progress tracking becomes inconsistent

## Fix Strategy

**Option A** (Recommended): Use NEW variables consistently throughout
- Replace `questionData.targetBackgroundTerm` with `newTargetTerm`
- Replace `questionData.backgroundType` with `newBackgroundType`
- Replace `newTargetTopic || targetTopic` with just `newTargetTopic`
- Replace `'placeholder'` with `newTargetItem`

**Scope**: All phases except drawing-connections (not implemented) require fixes.

## Implementation Priority

1. **Critical**: Background-knowledge phase (most complex logic, clearest bug)
2. **High**: Memorization phase (hardcoded placeholder)
3. **Medium**: High-level and concept-learning phases (fallback logic masks issue)