# Question Selection Flow Investigation

## Executive Summary

**CRITICAL FINDING**: Topic selection is **code-based**, not AI-based. The AI only generates question text - topic selection happens deterministically before AI generation.

## Section 1: Current Architecture

### Complete Flow Sequence

```
User answers question
       ↓
1. Answer Processing (answer/route.ts:123-134)
   - evaluateAnswerParallel() starts AI scoring + feedback generation
   - AI generates feedback text (streaming)
   - AI generates comprehension score (0-1)

2. Database Operations (answer/route.ts:217-232)
   - autoSaveProgress() updates topic/concept progress
   - recordFlashcardAttempt() for SM-2 scheduling
   - checkPhaseTransition() determines if phase should change

3. Follow-up Question Generation (answer/route.ts:324-435)
   - CODE selects next topic deterministically
   - AI generates question text for selected topic

4. Question Endpoint (question/route.ts:217-224)
   - selectNextQuestion() calls deterministic algorithms
   - AI generates question text only
```

### Who Chooses Topics?

**Answer: CODE chooses topics, AI generates question text**

| Component | Responsibility | File:Line |
|-----------|---------------|-----------|
| **question-selector.ts** | Topic selection algorithms | question-selector.ts:298-315 |
| **AI (OpenAI)** | Question text generation only | answer/route.ts:438-456 |

### Key Decision Points

1. **Background Knowledge**: `generateBackgroundKnowledgeQuestion()` - question-selector.ts:82
   - Selects unstarted items first, then worst-performing started items
   - CODE decides which background term to focus on

2. **Concept Learning**: Lines 398-410 in answer/route.ts
   - CODE applies anti-repetition algorithm (avoid last 3 topics)
   - CODE selects weakest available topic deterministically
   - Identical algorithm exists in question-selector.ts:296-315

3. **Phase Transitions**: Handled by phase-manager.ts, triggered during question generation

## Section 2: Problems Identified

### Problem 1: Topic Selection Timing ❌

**Issue**: Topic selection happens AFTER scoring in answer endpoint, creating potential inconsistency.

**Evidence**:
```typescript
// answer/route.ts:398-410 - Topic selection AFTER scoring
const unmasteredTopics = Object.entries(conceptProgress.topicProgress)
  .filter(([, topicProg]) => topicProg.currentComprehension < 0.8)
  .sort((a, b) => a[1].currentComprehension - b[1].currentComprehension)
  .map(([topicName]) => topicName);

// Select the weakest available topic for follow-up question
newTargetTopic = availableTopics[0];
```

vs

```typescript
// question-selector.ts:276-315 - Same logic, different timing
const unmasteredTopics = Object.entries(conceptProgress.topicProgress)
  .filter(([, topicProg]) => topicProg.currentComprehension < 0.8)
  .sort((a, b) => a[1].currentComprehension - b[1].currentComprehension)
  .map(([topicName]) => topicName);

const targetTopic = availableTopics[0];
```

### Problem 2: Duplicate Topic Selection Logic ❌

**Issue**: Identical algorithms exist in two places, creating maintenance burden.

**Evidence**:
- answer/route.ts:398-410 (follow-up generation)
- question-selector.ts:296-315 (question endpoint)

### Problem 3: Phase Transitions During Question Generation ⚠️

**Issue**: Phase transitions can occur mid-flow, but system handles this correctly.

**Evidence**:
```typescript
// question/route.ts:147-151 - Handles phase transitions before question selection
const transitionCheck = await checkPhaseTransition(progress, courseData, progress.current_concept);
if (transitionCheck.shouldTransition && transitionCheck.nextPhase) {
  // Updates database with new phase
  // Initializes topics/items for new phase
}
```

**Status**: ✅ Actually working correctly

## Section 3: Code Evidence

### Background Knowledge Selection (Code-Based)

```typescript
// question-selector.ts:111-125
let itemsToSelect: typeof allItems;
if (unstartedItems.length > 0) {
  console.log('[BG-SELECT] Using unstarted items (priority over low-scoring started)');
  itemsToSelect = unstartedItems;
} else if (unmasteredStartedItems.length > 0) {
  console.log('[BG-SELECT] Using unmastered started items (no unstarted available)');
  itemsToSelect = unmasteredStartedItems;
}

// Select random item from worst 3 (or all if less than 3)
const itemsToFocus = itemsToSelect.slice(0, 3);
const targetItem = itemsToFocus[Math.floor(Math.random() * itemsToFocus.length)];
```

**Result**: CODE determines which background knowledge term to assess.

### Concept Learning Selection (Code-Based)

```typescript
// question-selector.ts:296-315
// Topic selection algorithm - ensures variety while prioritizing weaker topics:
// 1. Start with all unmastered topics sorted by comprehension (weakest first)
// 2. Filter out last 3 topics if we have alternatives (prevents repetition)
// 3. Always select the weakest topic from remaining pool (deterministic)
let availableTopics = unmasteredTopics;
if (unmasteredTopics.length > 1) {
  const notRecentTopics = unmasteredTopics.filter(topic => !recentTopicQuestions.includes(topic));
  if (notRecentTopics.length > 0) {
    availableTopics = notRecentTopics;
  }
}

// Select the weakest available topic (first in sorted array)
const targetTopic = availableTopics[0];
```

**Result**: CODE deterministically selects weakest non-recent topic.

### AI Involvement (Text Generation Only)

```typescript
// question-selector.ts:356-365
const { textStream } = streamText({
  model: openai("gpt-4.1-mini"),
  messages,
  // ...AI generates question text for predetermined topic
});
```

**Result**: AI only generates question text for topics chosen by code.

### Phase Transition Logic (Code-Based)

```typescript
// phase-manager.ts:78-89 - Concept Learning → Memorization
const unmasteredTopics = getUnmasteredTopics(
  concepts_progress?.[current_concept!],
  concept['high-level']
);

if (unmasteredTopics.length === 0) {
  return {
    shouldTransition: true,
    nextPhase: 'memorization',
    reason: `All topics mastered in ${current_concept}`,
  };
}
```

**Result**: CODE determines phase transitions based on mastery thresholds.

## Conclusion

The system is **correctly designed** - AI does not determine topics. The "recurring problem" mentioned in history likely refers to bugs in the deterministic algorithms, not AI involvement. All topic selection is code-based and deterministic.

**No AI-based topic selection exists in the codebase.**