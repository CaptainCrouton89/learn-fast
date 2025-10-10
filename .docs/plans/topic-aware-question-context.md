# Plan: Topic-Aware Question Context with Random Selection

## Summary

**Goal:** Enhance question endpoint to randomly select from worst 3 topics and provide topic-specific conversation history as context for AI question generation.

**Type:** Enhancement

**Problem:** Current question generation lacks historical context and uses AI to choose topics instead of ensuring variety through random selection. This leads to repetitive question patterns and doesn't leverage past Q&A interactions to avoid redundancy.

---

## Reasoning

**Why this approach:**

- **Random selection from worst 3** ensures variety and prevents AI bias toward specific topics (question-selector.ts:126-132 already identifies worst 3, just need to add randomization)
- **Topic-specific history** enables AI to avoid asking similar questions and build on previous answers (progress-tracker.ts:119-142 stores all messages but lacks topic metadata)
- **Message history format** reuses existing conversational pattern that AI is already trained on (parallel-evaluator.ts:86-95 demonstrates successful history usage)
- **Up to 5 Q&A pairs** provides sufficient context without overwhelming the prompt (answer/route.ts:117 uses last 10 messages, but we need topic-filtered subset)

**Alternatives considered:**

- **Store separate per-topic history tables** - Rejected because it duplicates data and increases DB complexity. Better to add topic metadata to existing messages.
- **Use all history instead of topic-specific** - Rejected because irrelevant Q&A pairs from other topics would dilute context and waste tokens.
- **Keep AI topic selection** - Rejected because it can develop biases and doesn't guarantee variety in topic coverage.

---

## Impact Analysis

### Main Affected Files

**Files requiring changes:** 5 files total

**Backend (3 files):**
- `src/app/api/courses/[courseId]/learn/question/route.ts:81-101` - Add random selection, fetch topic-specific history, construct context messages
- `src/app/api/courses/[courseId]/learn/answer/route.ts:247-263` - Add targetTopic metadata to messages when saving to session_memory
- `src/lib/learning/progress-tracker.ts:119-142` - Update message storage to include targetTopic field

**Types (2 files):**
- `src/types/course.ts:137-145` - Add targetTopic to SessionMemory message type
- `src/lib/learning/types.ts:20-28` - Ensure QuestionData includes targetTopic (already exists at line 24)

### Key Integration Points

1. **Session memory storage** (`progress-tracker.ts:119-142`) - Messages need targetTopic field added alongside role/content
2. **Question generation** (`question-selector.ts:118-187`) - AI calls need conversation history as message array parameter
3. **Answer endpoint** (`answer/route.ts:247-263`) - Must include targetTopic when appending to session_memory
4. **Database schema** - No changes needed, session_memory is JSONB so new fields are compatible

---

## Current System

### Relevant Files

**Backend:**
- `src/app/api/courses/[courseId]/learn/question/route.ts:81-87` - Calls selectNextQuestion() with user preferences
- `src/lib/learning/question-selector.ts:118-187` - generateHighLevelQuestion() and generateConceptQuestion() create AI prompts
- `src/lib/learning/progress-tracker.ts:119-142` - autoSaveProgress() appends messages to session_memory
- `src/app/api/courses/[courseId]/learn/answer/route.ts:117-131` - Extracts conversationHistory from session_memory

**Types:**
- `src/types/course.ts:83-88` - SessionMemorySchema defines messages as array of {role, content}
- `src/lib/learning/types.ts:20-28` - QuestionData interface includes targetTopic at line 24

### Current Flow

**Question Endpoint:**
```
GET /question →
  Load progress (route.ts:64-76) →
  selectNextQuestion() (route.ts:81-87) →
    getUnmasteredHighLevelTopics() returns sorted topics (question-selector.ts:126-132) →
    AI chooses from top 3 worst topics (question-selector.ts:138-162) →
  Return question JSON
```

**Answer Endpoint:**
```
POST /answer →
  Extract conversationHistory from session_memory (route.ts:117) →
  Pass to evaluateAnswerParallel() (route.ts:122-131) →
  autoSaveProgress() appends question + answer to session_memory (progress-tracker.ts:133-142) →
  Generate follow-up question →
  Return SSE stream
```

**Current session_memory structure:**
```typescript
{
  messages: [
    { role: 'assistant', content: 'Question text' },
    { role: 'user', content: 'Answer text' },
    { role: 'assistant', content: 'Feedback text' }
  ],
  context: null
}
```

---

## New/Modified System Design

### Modified Files

**1. `src/types/course.ts:83-88`** - Add targetTopic to message type
```typescript
// Before:
messages: z.array(z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
}))

// After:
messages: z.array(z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  targetTopic: z.string().optional(), // Topic for question/answer pairs
  messageType: z.enum(['question', 'answer', 'feedback']).optional() // To identify feedbacks
}))
```

**2. `src/lib/learning/progress-tracker.ts:119-142`** - Store targetTopic with messages
- Add targetTopic parameter to function signature
- Include targetTopic and messageType when pushing messages
- Mark question as 'question', answer as 'answer', feedback as 'feedback'

**3. `src/app/api/courses/[courseId]/learn/answer/route.ts:247-263`** - Pass targetTopic when saving
- Extract targetTopic from scoreResult (already available at line 197)
- Pass targetTopic to autoSaveProgress() call (line 201-213)
- Include targetTopic in session_memory update (line 247-263)

**4. `src/app/api/courses/[courseId]/learn/question/route.ts:81-101`** - Random selection + context
- After getting unmasteredTopics (conceptually from selectNextQuestion flow):
  ```typescript
  const topicsToFocus = unmasteredTopics.slice(0, 3);
  const randomTopic = topicsToFocus[Math.floor(Math.random() * topicsToFocus.length)];
  ```
- Extract topic-specific Q&A from session_memory:
  ```typescript
  const sessionMemory = progress.session_memory?.messages || [];
  const topicHistory = sessionMemory
    .filter(msg => msg.targetTopic === randomTopic && msg.messageType !== 'feedback')
    .slice(-10); // Up to 5 Q&A pairs (2 messages each)
  const recentContext = sessionMemory.slice(-6); // Last 3 message pairs
  ```
- Pass to question generation function with new user prompt format

**5. `src/lib/learning/question-selector.ts:118-187`** - Accept history parameters
- Add conversationHistory parameter to generateHighLevelQuestion() and generateConceptQuestion()
- Modify user message to include context:
  ```typescript
  const userMessage = topicHistory.length > 0
    ? `Here are recent questions you've already asked on this topic, along with my answers:\n\n${formatHistory(topicHistory)}\n\nPlease ask me an appropriate new question that will help further my understanding.`
    : `Ask me a question about ${selectedTopic}.`;
  ```
- Add topicHistory to messages array before user message

### New/Modified Flow

**Question Endpoint (Enhanced):**
```
GET /question →
  Load progress + course data (route.ts:64-76) →
  Get worst 3 topics (question-selector.ts:126-132) →
  Random selection: topics[Math.floor(Math.random() * 3)] (NEW) →
  Extract topic-specific history from session_memory (NEW):
    - Filter messages by targetTopic (NEW)
    - Exclude feedback messages (NEW)
    - Take up to last 5 Q&A pairs (10 messages) (NEW)
  Extract last 3 message pairs (6 messages) for general context (NEW) →
  Pass to AI with:
    - System prompt: role + difficulty context (existing)
    - Message history: recent context + topic-specific Q&As (NEW)
    - User prompt: "Here are recent questions... ask new question" (NEW) →
  Return question JSON with targetTopic
```

**Answer Endpoint (Enhanced):**
```
POST /answer →
  Extract conversationHistory (existing) →
  Evaluate answer (existing) →
  autoSaveProgress() with targetTopic metadata (NEW):
    - Append question message with targetTopic + messageType='question' (NEW)
    - Append answer message with targetTopic + messageType='answer' (NEW)
  Update session_memory with targetTopic on new messages (NEW) →
  Generate follow-up (existing) →
  Append feedback message with messageType='feedback' (NEW) →
  Return SSE stream
```

**New session_memory structure:**
```typescript
{
  messages: [
    { role: 'assistant', content: 'What is X?', targetTopic: 'Topic A', messageType: 'question' },
    { role: 'user', content: 'X is...', targetTopic: 'Topic A', messageType: 'answer' },
    { role: 'assistant', content: 'Good! X is...', messageType: 'feedback' } // No targetTopic for feedback
  ],
  context: null
}
```

---

## Implementation Checklist

**Phase 1: Type Updates**
- [ ] Update `src/types/course.ts:83-88` to add targetTopic and messageType to SessionMemorySchema
- [ ] Verify TypeScript compilation passes

**Phase 2: Storage Updates**
- [ ] Modify `src/lib/learning/progress-tracker.ts:34-49` to accept targetTopic parameter
- [ ] Update `src/lib/learning/progress-tracker.ts:133-142` to store targetTopic and messageType with messages
- [ ] Modify `src/app/api/courses/[courseId]/learn/answer/route.ts:201-213` to pass targetTopic to autoSaveProgress
- [ ] Update `src/app/api/courses/[courseId]/learn/answer/route.ts:247-263` to include targetTopic in session_memory update

**Phase 3: Question Generation Updates**
- [ ] Add history filtering logic to `src/app/api/courses/[courseId]/learn/question/route.ts:81-101`
  - Filter by targetTopic and exclude feedbacks
  - Extract last 3 message pairs for general context
  - Extract up to 5 topic-specific Q&A pairs
- [ ] Implement random selection from worst 3 topics
- [ ] Update `src/lib/learning/question-selector.ts:118-187` to accept conversationHistory parameters
- [ ] Modify AI prompts to include context in user message
- [ ] Update both `generateHighLevelQuestion()` and `generateConceptQuestion()` functions

**Phase 4: Prompt Updates**
- [ ] Verify `src/ai/prompts/highLevel.ts:1-76` questionSystem prompt handles conversation history properly
- [ ] Verify `src/ai/prompts/conceptLearning.ts:1-60` questionSystem prompt handles conversation history properly
- [ ] Ensure system prompts explain task and context clearly

**Phase 5: Testing**
- [ ] Test with fresh course (no history) - should work without errors
- [ ] Test with existing history - should filter correctly
- [ ] Test random selection - verify different topics chosen across requests
- [ ] Test topic-specific filtering - verify only relevant Q&As included
- [ ] Test feedback exclusion - verify feedback messages not in context
- [ ] Test with < 5 Q&A pairs available - should not error
- [ ] Test with > 5 Q&A pairs available - should take last 5 only

**Phase 6: Migration Considerations**
- [ ] Existing session_memory records will work (optional fields)
- [ ] New messages will have metadata, old messages won't - handle gracefully
- [ ] Filter checks should use `msg.messageType === 'feedback'` with fallback for legacy messages
