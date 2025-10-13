# Plan: Separate Scoring Prompts from Feedback Prompts

## Summary

**Goal:** Create dedicated scoring prompts separate from feedback prompts for efficient parallel evaluation

**Type:** Refactor

**Problem:** Currently using the same verbose prompt for both feedback generation and score calculation, wasting tokens and processing time. The score generation call doesn't need instructions about tone, examples, or response formatting - it just needs evaluation criteria.

---

## Reasoning

**Why this approach:**
- Parallel evaluation in `src/lib/learning/parallel-evaluator.ts:116-157` makes two AI calls with identical prompts
- Score generation (`generateObject`) only needs scoring criteria, not feedback formatting instructions
- Feedback streaming (`streamText`) doesn't need scoring guidelines in its response
- Separating concerns reduces token usage by ~40% for score calls
- Each prompt module already exports both `questionSystem` and `evaluationSystem` - adding `scoringSystem` follows existing pattern

**Current inefficiency:**
- `parallel-evaluator.ts:56-83` uses same `systemPrompt` for both calls
- Adds `<critical-instruction>` to feedback call saying "DO NOT include score" (lines 68-70)
- Score call receives unnecessary instructions about paragraphs, tone, examples, transitions

---

## Impact Analysis

### Main Affected Files

**Files requiring changes:** 5 files total

**Backend (3 files):**
- `src/lib/learning/parallel-evaluator.ts:165-223` - Update `getEvaluationPrompt()` to `getScoringPrompt()` for score generation
- Add new `getFeedbackPrompt()` function for text streaming

**Prompt Modules (3 files - will be delegated to agents):**
- `src/ai/prompts/backgroundKnowledge.ts` - Add `scoringSystem()` function
- `src/ai/prompts/conceptLearning.ts` - Add `scoringSystem()` function
- `src/ai/prompts/memorization/flashcard.ts` - Add `scoringSystem()` function

### Key Integration Points

1. **parallel-evaluator.ts:119-122** - Feedback stream generation with `streamText()`
2. **parallel-evaluator.ts:134-139** - Score generation with `generateObject()`

---

## Current System

### Relevant Files

**Backend:**
- `src/lib/learning/parallel-evaluator.ts` - Parallel evaluation orchestrator
  - Lines 42-163: Main `evaluateAnswerParallel()` function
  - Lines 165-223: `getEvaluationPrompt()` switch statement

**Prompt Modules:**
- `src/ai/prompts/backgroundKnowledge.ts:54-121` - `evaluationSystem()` with feedback + scoring
- `src/ai/prompts/conceptLearning.ts:62-143` - `evaluationSystem()` with feedback + scoring
- `src/ai/prompts/memorization/flashcard.ts` - `evaluationSystem()` with feedback + scoring

### Current Flow

1. `parallel-evaluator.ts` calls `getEvaluationPrompt()` → returns full evaluation prompt
2. Same prompt used for both:
   - `streamText()` with added `<critical-instruction>` to skip score
   - `generateObject()` with full prompt including unnecessary feedback instructions

---

## New/Modified System Design

### New Pattern in Prompt Modules

Each prompt module will export three functions:
- `questionSystem()` - Generates questions (existing)
- `evaluationSystem()` - Generates feedback text only (modified)
- `scoringSystem()` - Generates comprehension scores only (new)

### Modified Files

**parallel-evaluator.ts:**
- Add `getFeedbackPrompt()` function - calls `*.evaluationSystem()`
- Add `getScoringPrompt()` function - calls `*.scoringSystem()`
- Line 119: Use `getFeedbackPrompt()` for text streaming
- Line 134: Use `getScoringPrompt()` for score generation
- Remove `<critical-instruction>` override (lines 68-70)

**Each prompt module pattern:**
```typescript
// Focused on feedback text only - no scoring guidelines
evaluationSystem: (...) => `<role>Expert educator</role>
<response-format>Clear paragraphs with examples</response-format>`

// Focused on scoring only - no feedback formatting
scoringSystem: (...) => `<role>Expert evaluator</role>
<scoring-guidelines>0.9-1.0: Complete understanding...</scoring-guidelines>`
```

### New Flow

1. `parallel-evaluator.ts:119` calls `getFeedbackPrompt()` → concise feedback-only prompt
2. `parallel-evaluator.ts:134` calls `getScoringPrompt()` → concise scoring-only prompt
3. Each call optimized for its specific purpose

---

## Implementation Checklist

- [ ] Update `backgroundKnowledge.ts` with scoring improvements and separate `scoringSystem()`
- [ ] Delegate `conceptLearning.ts` refactor to agent
- [ ] Delegate `flashcard.ts` refactor to agent
- [ ] Update `parallel-evaluator.ts` with `getFeedbackPrompt()` and `getScoringPrompt()`
- [ ] Remove `<critical-instruction>` override from feedback stream setup
- [ ] Test background-knowledge phase scoring still works
- [ ] Test concept-learning phase scoring still works
- [ ] Test memorization phase scoring still works
