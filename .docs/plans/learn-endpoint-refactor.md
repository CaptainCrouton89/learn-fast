# Plan: Refactor /learn Endpoint with Parallel Streaming Architecture

## Summary

**Goal:** Split single `/learn` endpoint into separate endpoints with immediate streaming feedback and parallel comprehension scoring.

**Problem:** Current endpoint uses action-based routing (`action: "get-question" | "submit-answer"`), which mixes concerns and doesn't follow RESTful patterns. Additionally, feedback generation and question generation happen sequentially when they could be separate, focused AI calls.

---

## Reasoning

**Why this approach:**
- **Separation of concerns**: Question retrieval vs answer evaluation are fundamentally different operations
- **Immediate UI feedback**: `streamText()` starts responding ~200ms vs `streamObject()` which waits for structured output
- **Parallel processing**: Score calculation and text feedback happen simultaneously, reducing total wait time
- **Better prompts**: Dedicated follow-up question prompt can focus purely on next question selection based on comprehension, not mixed with feedback
- **RESTful design**: GET for retrieval, POST for mutations aligns with HTTP semantics
- **Conversation context**: Server-side DB pull ensures single source of truth for conversation history

---

## Current System

### Key files:

**Current API Route:**
- `src/app/api/courses/[courseId]/learn/route.ts` - Single endpoint handling both actions
  - Lines 87-91: `action: "get-question"` → calls `selectNextQuestion()`
  - Lines 94-309: `action: "submit-answer"` → streams evaluation with SSE
  - Lines 112: Conversation history from `progress.session_memory?.messages`
  - Lines 114-123: Uses `evaluateAnswerStream()` from comprehension-evaluator
  - Lines 130-300: Custom SSE streaming with text-delta, score, metadata events

**Evaluation Services:**
- `src/lib/learning/comprehension-evaluator.ts` - Current evaluation logic
  - Lines 95-176: `evaluateAnswerStream()` uses `streamObject()` from AI SDK
  - Lines 142-146: Streams using `streamObject()` with EvaluationSchema
  - Lines 149-153: Creates async iterable for text streaming
  - Lines 156-159: Promise for final score
  - Returns: `{ textStream, scorePromise, fullResponsePromise }`

- `src/lib/learning/streaming-evaluator.ts` - Alternative implementation (UNUSED)
  - Lines 45-133: Uses parallel `streamText()` + `generateObject()` calls
  - **This is closer to desired architecture but not currently used**

**Question Selection:**
- `src/lib/learning/question-selector.ts` - Next question algorithm
  - Called by line 88 in current route for `get-question` action
  - Called by line 245 in current route after evaluation for next question

**Progress Tracking:**
- `src/lib/learning/progress-tracker.ts` - Saves comprehension scores
  - Called by line 183 in current route: `autoSaveProgress()`

**AI Prompts:**
- `src/ai/prompts/combined-feedback-question.ts` - Combined feedback + question prompts
  - Lines 1-229: Three system prompts for different phases
  - **Currently used for combined responses, NOT for separate calls**
  - Lines 19-25: Critical instruction enforces TWO-PART response

- `src/ai/prompts/highLevel.ts`, `conceptLearning.ts`, `flashcard.ts` - Phase-specific prompts
  - Used by `getEvaluationPrompt()` at line 181 in comprehension-evaluator.ts

### Current data flow:

**Get Question Flow:**
```
POST /api/courses/[courseId]/learn {action: "get-question"}
  → selectNextQuestion(progress, courseData)
  → Return question JSON
```

**Submit Answer Flow:**
```
POST /api/courses/[courseId]/learn {action: "submit-answer", userAnswer, ...}
  → evaluateAnswerStream() (line 114)
    → streamObject() with EvaluationSchema (comprehension-evaluator.ts:142)
    → Returns textStream + scorePromise + fullResponsePromise
  → Custom SSE stream (lines 130-300):
    → Stream text-delta events from textStream
    → Await fullResponsePromise for score
    → Send score event
    → autoSaveProgress() with score (line 183)
    → recordFlashcardAttempt() if flashcard (line 198)
    → checkPhaseTransition() (line 211)
    → selectNextQuestion() for next question (line 245)
    → Send metadata event with nextQuestion
    → Send [DONE]
```

---

## New System Design

### New Endpoints:

**1. GET /api/courses/[courseId]/learn/question**
- **Purpose**: Retrieve next question based on current progress
- **Method**: GET (idempotent, no body needed per REST conventions)
- **Response**: JSON with question data
- **Implementation**: Extract lines 87-91 from current route.ts

**2. POST /api/courses/[courseId]/learn/answer**
- **Purpose**: Submit answer and receive streaming feedback + follow-up question
- **Method**: POST (mutates progress state)
- **Request Body**: `{ userAnswer, questionData, phase, concept }`
- **Response**: SSE stream with three phases:
  1. **Immediate streaming feedback** (text-delta events) - starts ~200ms
  2. **Comprehension score** (score event) - arrives independently ~1-2s
  3. **Follow-up question** (question event) - new AI call after both complete

### New Files:

**New API Routes:**
- `src/app/api/courses/[courseId]/learn/question/route.ts` - GET question endpoint
  - Extract authentication logic (current lines 28-42)
  - Extract course fetching (current lines 45-63)
  - Extract progress fetching (current lines 66-78)
  - Call `selectNextQuestion()` (current line 88)
  - Return JSON response

- `src/app/api/courses/[courseId]/learn/answer/route.ts` - POST answer endpoint
  - Authentication, course, progress fetching (same as question endpoint)
  - Pull conversation history from `progress.session_memory?.messages` (server-side)
  - Phase 1: Start parallel AI calls
    - Call 1: `streamText()` for immediate feedback
    - Call 2: `generateObject()` for comprehension score
  - Phase 2: Stream feedback text via SSE (text-delta events)
  - Phase 3: Send score when available (score event)
  - Phase 4: After both complete, database operations
    - `autoSaveProgress()` with score
    - `recordFlashcardAttempt()` if flashcard
    - `checkPhaseTransition()`
    - Update conversation history in `session_memory.messages`
  - Phase 5: Generate follow-up question (new AI call)
    - `streamText()` with follow-up question prompt
    - Stream question text via SSE (question-delta events)
  - Send metadata event, then [DONE]

**New Evaluation Service:**
- `src/lib/learning/parallel-evaluator.ts` - New evaluation service
  - Function: `evaluateAnswerParallel()` - replaces `evaluateAnswerStream()`
  - Uses TWO separate AI calls (not streamObject):
    1. `streamText()` for feedback (immediate streaming)
    2. `generateObject()` for score (parallel structured output)
  - Both use same conversation context and system prompt
  - Returns: `{ textStream: AsyncIterable<string>, scorePromise: Promise<number> }`
  - **Pattern reference**: streaming-evaluator.ts lines 92-127 (similar approach)

**New Prompt File:**
- `src/ai/prompts/followUpQuestion.ts` - Follow-up question generation
  - System prompts for each phase: high-level, concept-learning, memorization
  - Focus: Generate next question based on comprehension score and conversation history
  - Input context: previous Q&A, comprehension score (0-1), unmastered topics
  - Output: Single probing question with clear response length expectation
  - Should NOT include feedback (purely question generation)

### Modified Files:

**Update current route:**
- `src/app/api/courses/[courseId]/learn/route.ts` - DELETE entire file
  - Logic split between new question/route.ts and answer/route.ts
  - No more action-based routing

**Update prompts index:**
- `src/ai/prompts/index.ts` - Export new `followUpQuestionPrompts`
  - Add: `export { followUpQuestionPrompts } from './followUpQuestion';`

**Optional updates:**
- `src/lib/learning/comprehension-evaluator.ts` - Could deprecate `evaluateAnswerStream()`
  - Keep `evaluateAnswer()` for non-streaming use cases
  - Mark `evaluateAnswerStream()` as deprecated in favor of parallel-evaluator

- `src/lib/learning/streaming-evaluator.ts` - Could be removed or repurposed
  - Currently unused (see .docs/plans/ if exists)
  - Similar pattern to what we're building but not integrated

### Integration Points:

1. **Database (Supabase)**
   - Read: `course_progress.session_memory.messages` for conversation history
   - Write: Update `session_memory.messages` after each answer submission
   - Write: `autoSaveProgress()` updates comprehension scores

2. **AI SDK (Vercel)**
   - `streamText()` for feedback streaming (answer endpoint, phase 2)
   - `generateObject()` for score calculation (answer endpoint, phase 3)
   - `streamText()` for follow-up question (answer endpoint, phase 5)
   - All use `openai('gpt-4.1')` model

3. **Question Selection**
   - `selectNextQuestion()` called by question endpoint
   - NOT called by answer endpoint (follow-up question uses new AI call instead)

4. **Progress Tracking**
   - `autoSaveProgress()` called after score available (answer endpoint, phase 4)
   - `recordFlashcardAttempt()` if questionType === "flashcard"
   - `checkPhaseTransition()` for phase advancement

### New Data Flow:

**Get Question:**
```
GET /api/courses/[courseId]/learn/question
  → Auth check
  → Fetch course + progress from DB
  → selectNextQuestion(progress, courseData)
  → Return JSON: { question, questionType, targetItem, ... }
```

**Submit Answer (Streaming):**
```
POST /api/courses/[courseId]/learn/answer
  { userAnswer, questionData, phase, concept }

  → Auth check
  → Fetch course + progress from DB
  → Extract conversationHistory from progress.session_memory.messages (server-side)

  → PARALLEL AI CALLS (Phase 1):
    Call 1: streamText() with evaluation prompt + conversation context
    Call 2: generateObject() with same prompt + context, ScoreSchema

  → SSE Stream begins:

    Phase 2: Stream feedback text
      for await (chunk of textStream):
        Send: data: {type: 'text-delta', content: chunk}

    Phase 3: Send score (independent timing)
      score = await scorePromise
      Send: data: {type: 'score', score: 0.85}

    Phase 4: Database operations (after both AI calls complete)
      - autoSaveProgress({ comprehension: score, ... })
      - recordFlashcardAttempt() if flashcard
      - checkPhaseTransition()
      - Append to session_memory.messages in DB

    Phase 5: Generate follow-up question (new AI call)
      result = streamText({
        system: followUpQuestionPrompts[phase](comprehension, topics, ...),
        messages: [...conversationHistory, latest Q&A]
      })

      for await (chunk of result.textStream):
        Send: data: {type: 'question-delta', content: chunk}

    Phase 6: Send completion
      Send: data: {type: 'metadata', transitioned: bool, newPhase: ...}
      Send: data: [DONE]
```

### SSE Event Types (Answer Endpoint):

```typescript
// Phase 2: Feedback streaming
{ type: 'text-delta', content: string }

// Phase 3: Score (when available)
{ type: 'score', score: number }

// Phase 5: Follow-up question streaming
{ type: 'question-delta', content: string }

// Phase 6: Metadata
{
  type: 'metadata',
  transitioned: boolean,
  newPhase?: string,
  transitionReason?: string
}

// End signal
'[DONE]'
```

---

## Implementation Notes

### Key Decisions:

1. **GET vs POST for question endpoint**: Use GET per REST conventions - retrieving next question is idempotent
2. **Conversation history**: Pull from DB server-side (`progress.session_memory.messages`) - single source of truth
3. **Follow-up question prompt**: New dedicated prompt system, NOT reusing combined-feedback-question (separation of concerns)
4. **Three AI calls total**:
   - Call 1 & 2 in parallel: feedback stream + score generation
   - Call 3 sequential: follow-up question after DB operations complete

### Prompt Strategy:

**Evaluation Prompts** (existing - reuse):
- Use existing `getEvaluationPrompt()` logic from comprehension-evaluator.ts:181
- Selects appropriate prompt based on phase (highLevel, conceptLearning, flashcard)
- These prompts focus on: "Evaluate this answer, provide feedback, score 0-1"

**Follow-Up Question Prompts** (new):
- Create `followUpQuestionPrompts` in new file
- Focus: "Given comprehension score X and conversation history, ask next probing question"
- Input: comprehension score, conversation history, unmastered topics, user level
- Output: Single question with response length guidance
- Should adapt difficulty based on score:
  - 0.0-0.3: Simpler follow-up, reinforce basics
  - 0.4-0.6: Similar difficulty, different angle
  - 0.7-1.0: Increase complexity, explore edge cases

### Migration Path:

1. Create new files first (question/route.ts, answer/route.ts, parallel-evaluator.ts, followUpQuestion.ts)
2. Test new endpoints alongside old endpoint (don't delete old yet)
3. Update frontend to use new endpoints
4. Verify streaming behavior and DB updates work correctly
5. Delete old route.ts after confirming new system works

### Error Handling:

- If `streamText()` fails: Send error event, continue with score if available
- If `generateObject()` fails: Throw error per CLAUDE.md (no fallbacks)
- If follow-up question generation fails: Send metadata with error flag, don't fail entire request
- Always send [DONE] even on partial failures to close stream

### Testing Strategy:

1. **Unit test** `parallel-evaluator.ts` - mock AI SDK calls
2. **Unit test** follow-up question prompt selection
3. **Integration test** answer endpoint - verify SSE event order
4. **Manual test** with dev auth bypass (`NEXT_PUBLIC_DISABLE_AUTH=true`)
5. **Verify** conversation history persistence in DB after submissions

---

## Related Documentation

- **Current Implementation**: `src/app/api/courses/[courseId]/learn/route.ts`
- **Evaluation Logic**: `src/lib/learning/comprehension-evaluator.ts`
- **Unused Reference**: `src/lib/learning/streaming-evaluator.ts` (similar parallel pattern)
- **AI SDK Docs**: `.docs/external/vercel-ai-sdk.md` (streamText, generateObject patterns)
- **Prompts Guide**: `src/ai/prompts/CLAUDE.md`
- **Learning System**: `src/lib/learning/CLAUDE.md`
