# Plan: Fix Phase Transition Mastery Threshold

## Summary

**Goal:** Fix phase-manager.ts to use 0.8 comprehension threshold for concept mastery instead of 1.0

**Type:** Bug Fix

**Problem:** Phase transition from concept-learning to memorization never occurs because phase-manager checks for 1.0 (100%) comprehension, but the rest of the learning system uses 0.8 (80%) as the mastery threshold.

---

## Reasoning

**Why this approach:**
- Consistent mastery threshold (0.8) used throughout codebase:
  - `question-selector.ts:92` - background knowledge mastery check: `< 0.8`
  - `question-selector.ts:245` - concept topic mastery check: `< 0.8`
  - `sm2-scheduler.ts:38` - success count increment: `>= 0.8`
  - `answer/route.ts:360` - unmastered topics filter: `< 0.8`
- Current behavior creates impossible condition: topics reach 0.8+ but phase never transitions
- Testing confirmed all topics at 0.884 comprehension, but system stuck in concept-learning

**Alternatives considered:**
- Change all other thresholds to 1.0: Rejected - 0.8 is more realistic and already validated through testing

---

## Impact Analysis

### Main Affected Files

**Files requiring changes:** 1 file

**Backend (1 file):**
- `src/lib/learning/phase-manager.ts:158` - Change getUnmasteredTopics threshold from 1.0 to 0.8
- `src/lib/learning/phase-manager.ts:18` - Update comment to reflect 0.8 threshold

**Tests (0 files):**
- No test files exist for phase-manager currently

### Key Integration Points

1. **Answer endpoint** (`answer/route.ts:240`) - Calls checkPhaseTransition after saving progress
2. **Question selector** (`question-selector.ts:245`) - Uses 0.8 for topic mastery decisions
3. **SM-2 scheduler** (`sm2-scheduler.ts:38`) - Uses 0.8 for success counting

---

## Current System

### Relevant Files

**Backend:**
- `src/lib/learning/phase-manager.ts:158` - getUnmasteredTopics checks `< 1.0`
- `src/lib/learning/phase-manager.ts:71-91` - concept-learning transition logic

### Current Flow

User answers question → Progress saved (autoSaveProgress) →
checkPhaseTransition called (phase-manager.ts:71) →
getUnmasteredTopics filters topics (line 158: check < 1.0) →
Returns topics as "unmastered" even at 0.8+ comprehension →
Never transitions to memorization phase

---

## New/Modified System Design

### Modified Files

- `src/lib/learning/phase-manager.ts:158` - Change threshold check from `< 1.0` to `< 0.8`
- `src/lib/learning/phase-manager.ts:18` - Update documentation comment

### New/Modified Flow

User answers question → Progress saved (autoSaveProgress) →
checkPhaseTransition called (phase-manager.ts:71) →
getUnmasteredTopics filters topics (line 158: check < 0.8) →
Returns empty array when all topics >= 0.8 →
Transitions to memorization phase correctly

---

## Implementation Changes

**File: src/lib/learning/phase-manager.ts**

**Line 18 (comment update):**
```typescript
// Change from:
// Concept-Learning → Memorization: ALL topics = 1.0 (100%)

// To:
// Concept-Learning → Memorization: ALL topics >= 0.8 (80% mastery threshold)
```

**Line 158 (threshold fix):**
```typescript
// Change from:
return !topicProg || topicProg.currentComprehension < 1.0;

// To:
return !topicProg || topicProg.currentComprehension < 0.8;
```

---

## Testing Validation

**Current test state:**
- All 4 topics at 0.884 comprehension (above 0.8 threshold)
- System stuck in concept-learning phase
- Question endpoint throws error: "All topics mastered for concept"

**Expected after fix:**
- Next answer submission triggers phase transition
- System moves to memorization phase
- Flashcard questions begin

**Validation steps:**
1. Apply fix to phase-manager.ts
2. Submit one more answer for any topic
3. Verify metadata event shows `transitioned: true, nextPhase: "memorization"`
4. Verify database updated: `current_phase = "memorization"`
5. Verify next question returns flashcard type

---

## Implementation Checklist

- [ ] Update threshold at line 158 from 1.0 to 0.8
- [ ] Update documentation comment at line 18
- [ ] Test phase transition with existing progress (all topics 0.884)
- [ ] Verify flashcard questions work in memorization phase
