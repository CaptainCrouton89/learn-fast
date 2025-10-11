# Plan: Enhanced Topic-Aware Question Context

## Summary

**Goal:** Improve question generation context by providing last 3 general message pairs + up to 5 topic-specific Q&A pairs

**Type:** Enhancement

**Problem:** Current implementation provides only general recent context (last 3 message pairs) OR topic-specific history. The AI should receive BOTH types of context to generate better questions:
1. **General context** - Last 3 message pairs for overall session awareness
2. **Topic-specific context** - Up to 5 Q&A pairs for that specific topic (no feedback)

---

## Reasoning

**Why this approach:**
- **Dual context strategy** - AI benefits from both broad session awareness and focused topic history
- **Current implementation already provides foundation** (src/lib/learning/question-selector.ts:143-179)
  - Random selection from worst 3 topics ✅
  - Topic-specific history filtering ✅
  - Session memory with metadata ✅
- **Minimal changes required** - Adjust message filtering and assembly logic only
- **Follows existing patterns** - Uses established session_memory structure (src/types/course.ts:140-148)

**Current behavior (needs enhancement):**
- `recentContext` passed to `selectNextQuestion()` contains last 6 messages (3 pairs) from session_memory
- `topicHistory` filters messages by targetTopic and excludes feedback
- Both contexts passed to AI, but NOT properly separated/documented

**What needs to change:**
- Clarify that `recentContext` should be **last 3 message pairs** (general awareness)
- Ensure `topicHistory` provides **up to 5 Q&A pairs** for selected topic only
- Format prompt to distinguish between general and topic-specific context

---

## Impact Analysis

### Main Affected Files

**Files requiring changes:** 3 files total

**Backend (2 files):**
- `src/lib/learning/question-selector.ts:157-179` - Update topicHistory slice limit and prompt message
- `src/app/api/courses/[courseId]/learn/question/route.ts:81-82` - Document recentContext extraction

**Documentation (1 file):**
- `.docs/plans/topic-aware-question-context-IMPLEMENTED.md` - Update to reflect enhanced context strategy

### Key Integration Points

1. **session_memory structure** (src/types/course.ts:140-148) - Already stores targetTopic and messageType ✅
2. **Question generation flow** (src/lib/learning/question-selector.ts:119-212, 217-313) - Uses both contexts
3. **Answer endpoint** (src/app/api/courses/[courseId]/learn/answer/route.ts:252-268) - Already saves metadata ✅

---

## Current System

### Relevant Files

**Question Selector:**
- `src/lib/learning/question-selector.ts:157-159` - Topic history filtering (currently `.slice(-10)` = up to 5 Q&A pairs)
- `src/lib/learning/question-selector.ts:172-179` - Message assembly with both contexts

**Question Endpoint:**
- `src/app/api/courses/[courseId]/learn/question/route.ts:81-82` - Extracts `recentContext.slice(-6)` (last 3 pairs)
- `src/app/api/courses/[courseId]/learn/question/route.ts:85-91` - Passes recentContext to selectNextQuestion

**Answer Endpoint:**
- `src/app/api/courses/[courseId]/learn/answer/route.ts:252-268` - Updates session_memory with metadata

### Current Flow

1. **Question endpoint** extracts last 6 messages (3 pairs) as `recentContext`
2. **selectNextQuestion()** receives `recentContext`
3. **generateHighLevelQuestion()** filters session_memory for topic-specific history
4. Both contexts passed to AI in single messages array
5. AI generates question based on combined context

---

## Modified System Design

### No New Files

This is a refinement of existing logic - no new files needed.

### Modified Files

**1. `src/lib/learning/question-selector.ts:157-179`** - Clarify context separation
```typescript
// CURRENT (line 157-159):
const topicHistory = sessionMemory
  .filter(msg => msg.targetTopic === targetTopic && msg.messageType !== 'feedback')
  .slice(-10);  // Up to 5 Q&A pairs (10 messages)

// KEEP AS-IS - already correct
// Just update prompt to clarify dual context strategy
```

**2. `src/lib/learning/question-selector.ts:172-179`** - Update prompt message
```typescript
// CURRENT (line 172-179):
const messages = [
  { role: 'system' as const, content: systemPrompt },
  ...recentContext.map(msg => ({ role: msg.role as 'user' | 'assistant', content: msg.content })),
  ...topicHistory.map(msg => ({ role: msg.role as 'user' | 'assistant', content: msg.content })),
  {
    role: 'user' as const,
    content: topicHistory.length > 0
      ? `Here are recent questions you've already asked on this topic, along with my answers. Please ask me an appropriate new question that will help further my understanding.`
      : `Ask me a question about ${targetTopic}.`,
  },
];

// ENHANCED:
const messages = [
  { role: 'system' as const, content: systemPrompt },
  ...recentContext.map(msg => ({ role: msg.role as 'user' | 'assistant', content: msg.content })),
  ...topicHistory.map(msg => ({ role: msg.role as 'user' | 'assistant', content: msg.content })),
  {
    role: 'user' as const,
    content: topicHistory.length > 0
      ? `Above, you can see our recent conversation for general context. The most recent messages show questions you've already asked specifically about "${targetTopic}", along with my answers. Please ask me an appropriate new question about this topic that will help further my understanding.`
      : `Ask me a question about ${targetTopic}.`,
  },
];
```

**3. `src/app/api/courses/[courseId]/learn/question/route.ts:81-82`** - Add documentation
```typescript
// CURRENT (line 81-82):
const sessionMemory = progress.session_memory?.messages || [];
const recentContext = sessionMemory.slice(-6);

// ENHANCED (add comment):
// Extract last 3 message pairs (6 messages) as general context for question generation
const sessionMemory = progress.session_memory?.messages || [];
const recentContext = sessionMemory.slice(-6);
```

**4. Same changes apply to `generateConceptQuestion()`** (lines 267-289)

---

## Modified Flow

**Enhanced question generation flow:**

1. **Question endpoint** extracts last 6 messages (3 pairs) as `recentContext` (general session awareness)
2. **selectNextQuestion()** receives `recentContext`
3. **generateHighLevelQuestion()/generateConceptQuestion()**:
   - Randomly selects topic from worst 3 performing
   - Filters session_memory for topic-specific Q&A pairs (up to 5 pairs = 10 messages)
4. **Message assembly**:
   ```typescript
   [
     system prompt,
     ...recentContext,      // Last 3 message pairs (general context)
     ...topicHistory,       // Up to 5 Q&A pairs for selected topic
     user prompt            // Clarifies dual context purpose
   ]
   ```
5. AI generates question with full awareness of both general and topic-specific context

---

## Implementation Checklist

- [ ] Update prompt message in `generateHighLevelQuestion()` to clarify dual context
- [ ] Update prompt message in `generateConceptQuestion()` to clarify dual context
- [ ] Add documentation comment in question endpoint for recentContext
- [ ] Update implementation doc to reflect enhanced context strategy
- [ ] Test with real course data to verify improved question quality

---

## Key Requirements

### 1. Last 3 General Message Pairs
- ✅ Already implemented in `question/route.ts:82` - `recentContext = sessionMemory.slice(-6)`
- Provides overall session awareness
- Includes all message types (questions, answers, feedback)

### 2. Up to 5 Topic-Specific Q&A Pairs
- ✅ Already implemented in `question-selector.ts:157-159` - `.slice(-10)`
- Filters by `targetTopic` and excludes `feedback`
- Max 10 messages = 5 Q&A pairs

### 3. Dual Context Format
- ✅ Already implemented - both contexts passed to AI
- **Enhancement needed:** Update user prompt to clarify purpose of each context section

### 4. Internal Selection Logic
- ✅ Already implemented - Random selection from worst 3 topics (line 140)
- Uses comprehension scores from `concepts_progress`

---

## Testing Strategy

### Manual Testing
1. Create course with multiple topics
2. Answer questions to build session history
3. Verify question endpoint response includes appropriate context
4. Check AI generates varied questions without repetition

### Validation
- Session memory contains proper metadata (targetTopic, messageType)
- Topic history filtered correctly (excludes feedback)
- Recent context includes last 3 message pairs
- AI prompt clearly distinguishes context types

---

## Notes

**Why minimal changes?**
- Current implementation ALREADY does most of what's required
- The contexts are passed correctly to the AI
- Main gap: Prompt message doesn't clarify the dual context strategy

**What's actually changing?**
1. User prompt message clarity (lines 176-178, 286-288)
2. Documentation comments for maintainability
3. Implementation doc update

**No breaking changes:**
- No schema changes
- No database migrations
- No new API parameters
- Works with existing session_memory data
