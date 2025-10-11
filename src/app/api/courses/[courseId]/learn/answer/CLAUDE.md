# answer/route.ts

POST endpoint for submitting answers with streaming SSE feedback.

## Critical Constraints

**Response Format**: Server-Sent Events (SSE), NOT JSON
- Must set `Content-Type: text/event-stream`
- Format: `data: {JSON}\n\n`
- End with: `data: [DONE]\n\n`

**Parallel Evaluation**: Uses `evaluateAnswerParallel()` from `@/lib/learning/parallel-evaluator.ts`
- Starts TWO independent AI calls simultaneously
- Feedback stream (text-delta) and score run in parallel
- Score may arrive before/after/during text streaming

## 6-Phase Flow

1. **Start parallel AI calls** - `evaluateAnswerParallel()`
2. **Stream feedback** - Send `text-delta` events as available
3. **Send score** - Send `score` event when ready (independent timing)
4. **Database ops** - `autoSaveProgress()` + `recordFlashcardAttempt()` + phase transition check
5. **Generate follow-up** - Stream `question-delta` events with anti-repetition logic
6. **Send metadata** - `metadata` event with `updatedProgress` + `questionData` + `[DONE]`

## SSE Event Types

```typescript
text-delta: {"type":"text-delta","content":"..."}
score: {"type":"score","score":0.85}
question-delta: {"type":"question-delta","content":"..."}
metadata: {
  "type":"metadata",
  "transitioned":false,
  "newPhase":null,
  "updatedProgress":{...},      // Real-time DB state
  "questionData":{...}          // Complete QuestionData object
}
[DONE]: data: [DONE]
```

## Question Type Validation

**Strict required fields per type**:
- `background-knowledge`: `targetBackgroundTerm`, `backgroundType`
- `flashcard`: `targetItem`, `concept`
- `concept/elaboration/connection`: `targetTopic`, `concept`

Missing fields throw errors (no fallbacks).

## Follow-Up Question Logic

**Anti-repetition** (concept-learning):
- Filters last 3 topics from session history
- Selects weakest unmastered topic not in recent questions
- Updates `targetTopic` for next question

**Phase-specific prompts**:
- `initialization/background-knowledge` → background term follow-up
- `high-level` → unmastered high-level topics
- `concept-learning` → weakest unmastered concept topic (with anti-repetition)
- `memorization` → flashcard review

**Session memory persistence**:
- All follow-up questions saved to `session_memory.messages`
- Phase-specific metadata: `targetBackgroundTerm`, `targetItem`, or `targetTopic`

## Common Mistakes

**❌ Returning JSON**: This is an SSE endpoint
**❌ Awaiting score before streaming text**: Both run in parallel
**❌ Not sending [DONE]**: Client waits indefinitely
**❌ Wrong Content-Type**: Must be `text/event-stream`
**❌ Missing required fields**: Throws error, no fallbacks
