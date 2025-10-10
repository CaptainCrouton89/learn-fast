# Streaming Evaluation Feedback

## Overview
Progressive AI feedback delivery for learning interactions that evaluates answers synchronously using structured output, then streams the pre-generated response word-by-word for improved perceived responsiveness. This architecture prioritizes data consistency by completing all AI evaluation and database operations before streaming begins, while maintaining an engaging user experience through progressive disclosure.

## User Perspective
When users submit an answer, they see:
1. Their answer appears immediately in the chat interface
2. A feedback card appears with skeleton loaders and a pulsing AI avatar
3. Feedback text streams in progressively, word by word (30ms delay per word)
4. A typing indicator ("AI is typing...") with animated dots appears below streaming content
5. Once complete, the comprehension score badge (0-100%) and progress bar appear with color-coded styling
6. The next question loads automatically in the same conversational flow

This progressive disclosure reduces perceived latency, creating a responsive feel even though the AI evaluation completes synchronously before streaming begins. The word-by-word reveal gives users time to process feedback naturally.

## Data Flow

1. User submits answer via `LearningCanvas` component
   - User message added to UI immediately
   - Streaming feedback message created with `isStreaming: true` flag
   - POST request sent to `/api/courses/[courseId]/learn` with action `"submit-answer"`

2. API route receives request (`route.ts:93-246`)
   - **Phase 1**: Evaluate answer using `generateObject` from Vercel AI SDK
     - Calls `evaluateAnswer()` which **awaits** complete structured response (lines 110-120)
     - Returns `{ object }` with `comprehension`, `response`, and optional `targetTopic`
     - Score and feedback text are both available immediately for next phases

3. **Phase 2**: All database operations complete synchronously (route.ts:122-197)
   - Saves progress via `autoSaveProgress()` with comprehension score
   - Records SM-2 flashcard attempt if applicable
   - Checks phase transition logic via `checkPhaseTransition()`
   - Updates `current_phase` in database if transition occurs
   - Fetches updated progress data
   - Generates next question with updated context

4. **Phase 3**: Stream pre-generated response to client (route.ts:199-246)
   - Creates ReadableStream with SSE (Server-Sent Events) format
   - Splits evaluation response (already complete) into words
   - Streams each word as `text-delta` event with 30ms delay
   - Sends final `metadata` event with score, nextQuestion, transition info
   - Sends `[DONE]` signal to close stream

5. Frontend consumes stream (`learning-canvas.tsx:249-330`)
   - `ReadableStreamDefaultReader` processes SSE chunks
   - Decodes chunks, parses JSON events
   - Updates streaming message content progressively on each `text-delta`
   - Captures final metadata (score, nextQuestion, phase transition)
   - Finalizes message with `isStreaming: false` and complete data
   - Adds phase transition message if applicable
   - Adds next question to message stream

6. UI updates during streaming (`message-stream.tsx:213-286`)
   - Skeleton loaders shown while `isStreaming: true`
   - Pulsing avatar animation during streaming
   - Typing indicator with animated dots
   - Content updates trigger auto-scroll behavior
   - Score badge and progress bar appear when streaming completes

## Implementation

### Key Files

**Backend: AI Evaluation**
- `src/lib/learning/comprehension-evaluator.ts` (lines 8-61)
  - **Changed from `streamObject` to `generateObject`** for synchronous structured output
  - Returns awaited `{ object }` with complete evaluation data
  - Uses `EvaluationSchema` with Zod descriptions for better AI guidance:
    - `comprehension`: 0-1 score with description "Comprehension score from 0 (no understanding) to 1 (complete mastery)"
    - `response`: Feedback text with description "Detailed feedback for the student explaining their answer quality"
    - `targetTopic`: Optional topic identifier for concept-learning phase
  - Changed from `messages` array to single `prompt` string for simpler API usage
  - Function signature changed from `function` to `async function` to await result

**Backend: API Route**
- `src/app/api/courses/[courseId]/learn/route.ts` (lines 93-246)
  - **Phase 1** (lines 107-120): `await evaluateAnswer()` gets complete evaluation synchronously
    - Changed from `evaluationStream = evaluateAnswer()` to `evaluationResult = await evaluateAnswer()`
    - Changed from `await evaluationStream.object` to `evaluationResult.object`
    - Evaluation completes before any streaming begins
  - **Phase 2** (lines 122-197): All DB operations use evaluation score/feedback
  - **Phase 3** (lines 199-246): Stream pre-generated response word-by-word
    - `evaluation.response.split(' ')` splits already-complete feedback
    - Each word sent as SSE event with 30ms artificial delay
    - Metadata includes `nextQuestion` generated with updated progress

**Frontend: Stream Consumption**
- `src/components/learning/learning-canvas.tsx`
  - Creates streaming message with `isStreaming: true` (lines 211-226)
  - Processes SSE stream chunks (lines 249-315)
  - Accumulates content progressively (line 289)
  - Finalizes message when stream completes (lines 318-331)
  - Handles stream errors with partial content display (lines 354-373)

**Frontend: Streaming UI**
- `src/components/learning/message-stream.tsx`
  - FeedbackMessage component (lines 213-286)
  - Conditional skeleton loaders during streaming (line 242)
  - Pulsing avatar animation (lines 225-228)
  - TypingIndicator component with animated dots (lines 339-368)
  - Score badge/progress bar only shown when complete (lines 256-266)

**Types**
- `src/lib/learning/types.ts`
  - Message type with `isStreaming?: boolean` flag (line 44)
  - Discriminated union for all message types (lines 21-54)

### Database
- Tables: `course_progress` - updated with phase transitions synchronously before streaming
- Tables: `session_memory` - stores conversation history (updated via `autoSaveProgress`)
- Tables: `flashcard_progress` - SM-2 interval updates (if flashcard question)

### SSE Format
Server sends Server-Sent Events with `data:` prefix:
```typescript
// Text streaming (pre-generated response split into words)
data: {"type":"text-delta","content":"word "}

// Final metadata (includes score and next question)
data: {"type":"metadata","score":0.85,"nextQuestion":{...},"transitioned":false}

// Completion signal
data: [DONE]
```

## Configuration
- Environment variables: `OPENAI_API_KEY` - required for AI evaluation
- Streaming delay: 30ms per word (hardcoded in route.ts:215)
- Model: `gpt-4.1` via OpenAI (comprehension-evaluator.ts:54)

## Usage Example

### Backend: Structured Evaluation + Manual Streaming
```typescript
// Evaluate answer synchronously (returns complete result)
const evaluationResult = await evaluateAnswer({
  question: "What is recursion?",
  userAnswer: "A function that calls itself",
  phase: "concept-learning",
  courseName: "Computer Science",
  conceptName: "Recursion",
  topics: ["Base case", "Recursive case"],
});

const evaluation = evaluationResult.object;
// evaluation = {
//   comprehension: 0.85,
//   response: "Good answer! You've identified the core concept...",
//   targetTopic: "Recursive case"
// }

// Use score for database operations
await autoSaveProgress({ comprehension: evaluation.comprehension, ... });

// Stream pre-generated response to client
const stream = new ReadableStream({
  async start(controller) {
    const words = evaluation.response.split(' ');
    for (const word of words) {
      controller.enqueue(encoder.encode(
        `data: ${JSON.stringify({ type: 'text-delta', content: word + ' ' })}\n\n`
      ));
      await new Promise(resolve => setTimeout(resolve, 30));
    }
    controller.enqueue(encoder.encode(
      `data: ${JSON.stringify({ type: 'metadata', score: evaluation.comprehension })}\n\n`
    ));
    controller.enqueue(encoder.encode('data: [DONE]\n\n'));
    controller.close();
  }
});
```

### Frontend: Stream Consumption
```typescript
const response = await fetch('/api/courses/123/learn', {
  method: 'POST',
  body: JSON.stringify({
    action: 'submit-answer',
    userAnswer: 'A function that calls itself',
    questionData: currentQuestion,
  }),
});

const reader = response.body.getReader();
const decoder = new TextDecoder();
let accumulatedContent = "";

while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  const chunk = decoder.decode(value, { stream: true });
  const lines = chunk.split('\n');

  for (const line of lines) {
    if (!line.startsWith('data: ')) continue;
    const data = line.slice(6);
    if (data === '[DONE]') continue;

    const parsed = JSON.parse(data);
    if (parsed.type === 'text-delta') {
      accumulatedContent += parsed.content;
      // Update UI with new content
    } else if (parsed.type === 'metadata') {
      // Show score badge, next question, etc.
    }
  }
}
```

## Testing
- Manual test: Submit an answer in the learning interface
- Expected behavior:
  1. User message appears instantly
  2. Feedback card appears with skeleton loaders
  3. Text streams in word by word with typing indicator
  4. Score badge and progress bar appear when complete (color: red < 40%, yellow 40-70%, green > 70%)
  5. Next question loads automatically
  6. Phase transition message shown if applicable
  7. All messages persist to localStorage and auto-scroll to bottom

## Architecture Decision: Why generateObject Instead of streamObject?

### The Switch from streamObject to generateObject

**Original Implementation (commit efd25b4)**:
- Used `streamObject()` to stream evaluation as it was generated
- Awaited `evaluationStream.object` to get complete result for DB operations
- Required waiting for full AI response before database writes

**Current Implementation**:
- Uses `generateObject()` to get complete evaluation synchronously
- Simulates streaming by splitting pre-generated response word-by-word
- All data available immediately for consistent database operations

### Why This Pattern?

**1. Data Consistency First**
- Database operations require the complete evaluation score
- Progress tracking, SM-2 scheduling, and phase transitions all depend on the score
- Synchronous evaluation ensures all DB writes use consistent data
- No risk of partial evaluation affecting progress calculations

**2. Simplified Error Handling**
- If AI evaluation fails, entire request fails before streaming
- No partial state where stream starts but evaluation incomplete
- Cleaner error boundaries (evaluation vs. streaming vs. DB)

**3. Predictable Performance**
- `generateObject` completes before response starts
- Total latency is known: evaluation + DB + streaming
- No race conditions between streaming and DB operations

**4. Streaming Still Provides UX Value**
- Word-by-word reveal creates natural reading pace
- Progressive disclosure reduces perceived wait time
- Skeleton loaders and typing indicators engage user during evaluation
- User doesn't notice that response is pre-generated vs. live-streamed

### Trade-offs

**What We Gained**:
- Synchronous evaluation makes DB operations deterministic
- Simpler code flow (no stream management during evaluation)
- Easier to test (no async stream state)
- Error handling is clearer (fail before stream or fail during stream)

**What We Gave Up**:
- True streaming evaluation (response appears as AI generates)
- Slightly longer wait before first word appears (~1-2s for gpt-4.1 evaluation)
- Cannot show partial feedback if evaluation times out

**Why This Trade-off Makes Sense**:
- Database consistency is more important than streaming latency
- 30ms word delay masks the fact that response is pre-generated
- Learning feedback benefits from complete context (full evaluation before DB updates)
- Simpler architecture reduces bugs in critical learning flow

### Alternative Considered: True Streaming with Partial State

Could use `streamObject()` and save partial evaluations:
```typescript
// NOT IMPLEMENTED - shows alternative approach
const stream = streamObject({ ... });
for await (const partialObject of stream.partialObjectStream) {
  if (partialObject.comprehension) {
    // Save partial score to DB
  }
}
```

**Why We Rejected This**:
- Partial scores could change as stream continues (0.6 → 0.8)
- Database updates might use incorrect scores
- SM-2 scheduling depends on final score, not intermediate values
- Added complexity for minimal UX improvement

### Conclusion

The `generateObject` + simulated streaming pattern prioritizes **data correctness** and **code simplicity** over **streaming latency**. The 30ms word-by-word reveal provides sufficient progressive disclosure for good UX, while synchronous evaluation ensures all database operations use consistent, complete evaluation data.

## Related Documentation
- Requirements: `.docs/requirements/interactive-learning-requirements.md` (FR-LF-3: AI evaluation)
- Architecture: `.docs/features/interactive-learning-system.doc.md` (overall system design)
- API: `.docs/features/learn-api-route.doc.md` (endpoint documentation)
- Component: `src/components/learning/progress-sidebar-README.md` (sidebar UI)
- AI SDK: [Vercel AI SDK - generateObject](https://sdk.vercel.ai/docs/reference/ai-sdk-core/generate-object)
