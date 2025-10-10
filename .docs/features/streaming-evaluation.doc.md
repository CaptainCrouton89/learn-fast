# Streaming Evaluation Feedback

## Overview
Progressive AI feedback delivery for learning interactions that streams evaluation responses word-by-word, providing immediate visual feedback while synchronously completing database operations before streaming begins. This creates a responsive user experience without compromising data consistency.

## User Perspective
When users submit an answer, they see:
1. Their answer appears immediately in the chat interface
2. A feedback card appears with skeleton loaders and a pulsing AI avatar
3. Feedback text streams in progressively, word by word (30ms delay per word)
4. A typing indicator ("AI is typing...") with animated dots appears below streaming content
5. Once complete, the comprehension score badge (0-100%) and progress bar appear with color-coded styling
6. The next question loads automatically in the same conversational flow

This progressive disclosure reduces perceived latency compared to waiting for a complete response, even though database operations complete synchronously before streaming begins.

## Data Flow

1. User submits answer via `LearningCanvas` component
   - User message added to UI immediately
   - Streaming feedback message created with `isStreaming: true` flag
   - POST request sent to `/api/courses/[courseId]/learn` with action `"submit-answer"`

2. API route receives request (`route.ts:86-238`)
   - **Phase 1**: Evaluate answer using `streamObject` from Vercel AI SDK
     - Calls `evaluateAnswer()` which returns a stream
     - Awaits `evaluationStream.object` to get complete score before proceeding
     - Score needed for database operations in Phase 2

3. **Phase 2**: All database operations complete synchronously (route.ts:116-190)
   - Saves progress via `autoSaveProgress()` with comprehension score
   - Records SM-2 flashcard attempt if applicable
   - Checks phase transition logic via `checkPhaseTransition()`
   - Updates `current_phase` in database if transition occurs
   - Fetches updated progress data
   - Generates next question with updated context

4. **Phase 3**: Stream response to client (route.ts:192-238)
   - Creates ReadableStream with SSE (Server-Sent Events) format
   - Splits evaluation response into words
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
- `src/lib/learning/comprehension-evaluator.ts` - AI evaluation with `streamObject`
  - Changed from `generateObject` to `streamObject` for progressive response
  - Returns `StreamObjectResult` instead of awaited object
  - Same evaluation schema (comprehension: 0-1, response: string, targetTopic: optional)

- `src/app/api/courses/[courseId]/learn/route.ts` - 3-phase streaming pattern
  - Phase 1 (lines 100-113): Evaluate answer, await complete score
  - Phase 2 (lines 116-190): All DB operations synchronously
  - Phase 3 (lines 192-238): Stream SSE response with text deltas + metadata

- `src/components/learning/learning-canvas.tsx` - ReadableStream consumption
  - Creates streaming message with `isStreaming: true` (lines 211-226)
  - Processes SSE stream chunks (lines 249-315)
  - Accumulates content progressively (line 289)
  - Finalizes message when stream completes (lines 318-331)
  - Handles stream errors with partial content display (lines 354-373)

- `src/components/learning/message-stream.tsx` - Streaming UI indicators
  - FeedbackMessage component (lines 213-286)
  - Conditional skeleton loaders during streaming (line 242)
  - Pulsing avatar animation (lines 225-228)
  - TypingIndicator component with animated dots (lines 339-368)
  - Score badge/progress bar only shown when complete (lines 256-266)

- `src/lib/learning/types.ts` - Type definitions
  - Message type with `isStreaming?: boolean` flag (line 44)
  - Discriminated union for all message types (lines 21-54)

### Database
- Tables: `course_progress` - updated with phase transitions synchronously before streaming
- Tables: `session_memory` - stores conversation history (updated via `autoSaveProgress`)
- Tables: `flashcard_progress` - SM-2 interval updates (if flashcard question)

### SSE Format
Server sends Server-Sent Events with `data:` prefix:
```typescript
// Text streaming
data: {"type":"text-delta","content":"word "}

// Final metadata
data: {"type":"metadata","score":0.85,"nextQuestion":{...},"transitioned":false}

// Completion signal
data: [DONE]
```

## Configuration
- Environment variables: `OPENAI_API_KEY` - required for AI evaluation
- Streaming delay: 30ms per word (hardcoded in route.ts:209)
- Model: `gpt-4.1` via OpenAI (comprehension-evaluator.ts:47)

## Usage Example
```typescript
// Backend: Evaluate and stream response
const evaluationStream = evaluateAnswer({
  question: "What is recursion?",
  userAnswer: "A function that calls itself",
  phase: "concept-learning",
  courseName: "Computer Science",
  conceptName: "Recursion",
  topics: ["Base case", "Recursive case"],
});

// Wait for complete score (needed for DB operations)
const evaluation = await evaluationStream.object;

// Stream response to client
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

```typescript
// Frontend: Consume stream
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

## Related Documentation
- Requirements: `.docs/requirements/interactive-learning-requirements.md` (FR-LF-3: AI evaluation)
- Architecture: `.docs/features/interactive-learning-system.doc.md` (overall system design)
- API: `.docs/features/learn-api-route.doc.md` (endpoint documentation)
- Component: `src/components/learning/progress-sidebar-README.md` (sidebar UI)
