# Split Learning Endpoints

## Overview
Separation of question selection and answer evaluation into distinct API endpoints, replacing the monolithic `/learn` endpoint. The GET `/question` endpoint handles question selection logic, while the POST `/answer` endpoint processes answers with Server-Sent Events (SSE) streaming for real-time feedback.

## User Perspective
Users interact with two coordinated endpoints:
1. **Question Loading**: Fetch next question based on current learning state (instant response)
2. **Answer Submission**: Submit answer and receive streaming feedback with progressive disclosure
   - Feedback text streams in word-by-word (~200ms initial latency)
   - Comprehension score appears when available (parallel generation, ~1-2s)
   - Database operations complete during streaming
   - Follow-up question generated with updated context
   - Phase transitions communicated in real-time

This split architecture provides faster initial question loading while enabling sophisticated parallel processing during answer evaluation.

## Data Flow

### Question Endpoint Flow
1. Client requests next question via GET `/api/courses/[courseId]/learn/question`
2. Server authenticates user (dev bypass or Supabase auth)
3. Fetches course data and validates `course_data` schema
4. Retrieves current progress state from `course_progress` table
5. Calls `selectNextQuestion()` algorithm based on:
   - Current phase (initialization, high-level, concept-learning, memorization, drawing-connections)
   - Concept progress and mastery tracking
   - SM-2 spaced repetition scheduling (for flashcards)
6. Returns JSON question object immediately

### Answer Endpoint Flow (6 Phases)
1. **Phase 1: Start Parallel AI Calls** (route.ts:114-123)
   - Client POSTs answer to `/api/courses/[courseId]/learn/answer`
   - Server calls `evaluateAnswerParallel()` which returns:
     - `textStream`: AsyncIterable for immediate feedback streaming
     - `scorePromise`: Promise for parallel comprehension score (0-1)
   - Both AI calls use identical context but different output modes

2. **Phase 2: Stream Feedback Text** (route.ts:138-177)
   - Iterate through `textStream` async generator
   - Send each chunk as SSE `text-delta` event immediately (~200ms first chunk)
   - Accumulate full feedback text for database storage
   - Continue until text stream completes

3. **Phase 3: Send Comprehension Score** (route.ts:142-161)
   - Await `scorePromise` to complete (runs in parallel with text streaming)
   - Send SSE `score` event with comprehension value (0-1 scale)
   - Default to 0.5 if score generation fails

4. **Phase 4: Database Operations** (route.ts:184-253)
   - Wait for both AI calls to complete (text + score)
   - Save progress via `autoSaveProgress()` with comprehension score
   - Record SM-2 flashcard attempt if question type is flashcard
   - Check phase transition logic via `checkPhaseTransition()`
   - Update `current_phase` in database if transition occurs
   - Update `session_memory` with conversation history (server-side source of truth)

5. **Phase 5: Generate Follow-Up Question** (route.ts:254-323)
   - Select appropriate prompt based on current phase
   - Use `followUpQuestionPrompts` with updated conversation history
   - Call `streamText()` for new question generation
   - Stream each chunk as SSE `question-delta` event
   - Adapt difficulty based on comprehension score

6. **Phase 6: Send Completion Metadata** (route.ts:324-346)
   - Send SSE `metadata` event with:
     - `transitioned`: boolean indicating phase change
     - `newPhase`: next phase if transition occurred
     - `transitionReason`: explanation for transition
     - `error`: error message if follow-up generation failed
   - Send `[DONE]` signal to close stream
   - Client finalizes message and prepares for next interaction

## Implementation

### Key Files

**Question Endpoint**
- `src/app/api/courses/[courseId]/learn/question/route.ts` - GET endpoint for question selection
  - Authenticates user (dev bypass or Supabase)
  - Validates course data against `CourseJSONSchema`
  - Calls `selectNextQuestion()` algorithm
  - Returns JSON question object

**Answer Endpoint**
- `src/app/api/courses/[courseId]/learn/answer/route.ts` - POST endpoint with SSE streaming
  - Receives user answer and question context
  - Initiates parallel AI evaluation
  - Streams feedback and score independently
  - Performs database operations after AI completes
  - Generates follow-up question with updated context

**Parallel Evaluation System**
- `src/lib/learning/parallel-evaluator.ts` - Dual AI call orchestration
  - `evaluateAnswerParallel()` starts two independent AI calls:
    - `streamText()` for immediate feedback (starts ~200ms)
    - `generateObject()` for structured score (parallel, ~1-2s)
  - Returns `{ textStream, scorePromise }` for concurrent processing
  - Uses identical conversation context for both calls
  - Prevents score from appearing in feedback text via prompt engineering

**Question Selection Algorithm**
- `src/lib/learning/question-selector.ts` - Phase-based question selection
  - `selectNextQuestion()` switches on current phase
  - High-level: Exploratory questions about course overview
  - Concept-learning: Deep dive on unmastered topics
  - Memorization: SM-2 scheduled flashcard items
  - Drawing-connections: Synthesis scenarios (TODO)

**Follow-Up Question Prompts**
- `src/ai/prompts/followUpQuestion.ts` - Phase-specific question generation
  - `highLevel()`: Exploratory Socratic questions
  - `conceptLearning()`: Targeted probing on unmastered topics
  - `memorization()`: Varied recall testing
  - Adapts difficulty based on comprehension score (0.0-0.3 simpler, 0.7-1.0 deeper)
  - Always specifies expected response length

### Database
- Tables: `course_progress`
  - `current_phase`: Learning phase state
  - `current_concept`: Active concept name
  - `concepts_progress`: JSONB with per-concept mastery
  - `session_memory`: JSONB conversation history (server-side only)
- Tables: `courses`
  - `course_data`: JSONB validated against `CourseJSONSchema`
- RPC functions: None (uses direct table access)

### SSE Event Format
Server sends Server-Sent Events with `data:` prefix and JSON payloads:

```typescript
// Feedback text streaming (sent as generated)
data: {"type":"text-delta","content":"Great answer! "}
data: {"type":"text-delta","content":"You've identified "}
// ... continues until feedback complete

// Comprehension score (sent when parallel call completes)
data: {"type":"score","score":0.85}

// Follow-up question streaming (new AI call after DB operations)
data: {"type":"question-delta","content":"Now let's "}
data: {"type":"question-delta","content":"explore why "}
// ... continues until question complete

// Completion metadata (phase transitions, errors)
data: {"type":"metadata","transitioned":true,"newPhase":"memorization","transitionReason":"Mastered all high-level topics"}

// Stream completion signal
data: [DONE]
```

## Configuration
- Environment variables:
  - `OPENAI_API_KEY` - Required for AI evaluation and question generation
  - `NEXT_PUBLIC_DISABLE_AUTH` - Enable dev auth bypass (requires server restart)
  - `SUPABASE_SERVICE_ROLE_KEY` - Required when dev auth enabled
- Models:
  - Feedback/Score: `gpt-4.1` (parallel-evaluator.ts:99, :119)
  - Follow-up questions: `gpt-4.1` (answer/route.ts:307)

## Usage Examples

### Calling the Question Endpoint
```typescript
// GET next question based on current progress
const response = await fetch(`/api/courses/${courseId}/learn/question`, {
  method: 'GET',
  headers: {
    'Content-Type': 'application/json',
  },
});

const questionData = await response.json();
// {
//   question: "What are the key principles of recursion?",
//   questionType: "concept",
//   targetTopic: "Base case"
// }
```

### Consuming the Streaming Answer Endpoint
```typescript
// POST answer and consume SSE stream
const response = await fetch(`/api/courses/${courseId}/learn/answer`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    userAnswer: "A recursive function needs a base case and recursive case",
    questionData: currentQuestion, // From question endpoint
    phase: "concept-learning",
    concept: "Recursion",
  }),
});

// Set up SSE stream reader
const reader = response.body!.getReader();
const decoder = new TextDecoder();
let feedbackText = "";
let score: number | null = null;
let followUpQuestion = "";

while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  const chunk = decoder.decode(value, { stream: true });
  const lines = chunk.split('\n');

  for (const line of lines) {
    if (!line.startsWith('data: ')) continue;
    const data = line.slice(6); // Remove 'data: ' prefix
    if (data === '[DONE]') break;

    const event = JSON.parse(data);

    switch (event.type) {
      case 'text-delta':
        feedbackText += event.content;
        // Update UI with streaming feedback
        break;

      case 'score':
        score = event.score;
        // Display comprehension score (0-1 scale)
        break;

      case 'question-delta':
        followUpQuestion += event.content;
        // Update UI with streaming question
        break;

      case 'metadata':
        if (event.transitioned) {
          console.log(`Transitioned to ${event.newPhase}: ${event.transitionReason}`);
        }
        if (event.error) {
          console.error('Follow-up generation error:', event.error);
        }
        break;
    }
  }
}

// Final state:
// - feedbackText: Complete AI feedback
// - score: Comprehension score (0-1)
// - followUpQuestion: Next question to ask
```

### Parallel Evaluation Pattern
```typescript
import { evaluateAnswerParallel } from '@/lib/learning/parallel-evaluator';

// Start both AI calls simultaneously
const { textStream, scorePromise } = await evaluateAnswerParallel({
  question: "What is recursion?",
  userAnswer: "A function that calls itself",
  phase: "concept-learning",
  courseName: "Computer Science",
  conceptName: "Recursion",
  topics: ["Base case", "Recursive case"],
  conversationHistory: [
    { role: "assistant", content: "Let's discuss recursion..." },
    { role: "user", content: "It's when functions repeat..." },
  ],
});

// Process text stream immediately (starts ~200ms)
for await (const chunk of textStream) {
  console.log('Feedback chunk:', chunk);
  // Stream to client via SSE
}

// Await score in parallel (completes ~1-2s)
const { comprehension, targetTopic } = await scorePromise;
console.log('Score:', comprehension); // 0.0-1.0
console.log('Target topic:', targetTopic); // "Recursive case"
```

## Testing

### Manual Test: Question Endpoint
1. Enable dev auth: `NEXT_PUBLIC_DISABLE_AUTH=true` in `.env.local`
2. Restart dev server (required for env change)
3. Create a course or use existing course ID
4. Call: `GET /api/courses/[courseId]/learn/question`
5. Expected: JSON question object with type and content

### Manual Test: Answer Endpoint with Streaming
1. Use dev auth and course from question test
2. Get question from question endpoint
3. Call: `POST /api/courses/[courseId]/learn/answer` with:
   ```json
   {
     "userAnswer": "Your answer here",
     "questionData": {...}, // From question endpoint
     "phase": "high-level",
     "concept": "ConceptName"
   }
   ```
4. Expected SSE stream:
   - `text-delta` events stream feedback (~200ms first chunk)
   - `score` event appears (0-1 value, ~1-2s)
   - `question-delta` events stream follow-up question
   - `metadata` event with transition info
   - `[DONE]` signal closes stream

### Expected Behavior
- **Question endpoint**: Returns instantly (<100ms) with phase-appropriate question
- **Answer endpoint**:
  - Feedback starts streaming within 200ms
  - Score appears within 1-2s (parallel)
  - Database updates complete before follow-up generation
  - Follow-up question streams after DB operations
  - Phase transitions reflected in metadata
  - All events in correct order (text → score → question → metadata → [DONE])

## Architecture Decision: Why Split the Endpoints?

### Original Monolithic Design
The previous `/learn` endpoint handled both question selection and answer evaluation in a single POST endpoint with an `action` parameter:
- `action: "get-question"` → Return next question
- `action: "submit-answer"` → Evaluate answer and stream response

### Problems with Monolithic Approach
1. **Semantic confusion**: GET-like operation (question fetching) inside POST request
2. **Mixed responsibilities**: Single endpoint doing two fundamentally different jobs
3. **Inconsistent response formats**: JSON for questions, SSE stream for answers
4. **Harder to cache**: POST requests not cache-friendly for question fetching
5. **Unclear API contract**: Clients need to know action parameter semantics

### Benefits of Split Architecture

**1. Clear Separation of Concerns**
- `/question` endpoint: Pure question selection logic
- `/answer` endpoint: Answer evaluation and progress tracking
- Each endpoint has single, well-defined purpose

**2. Semantic HTTP Methods**
- GET `/question`: Idempotent question fetching (no side effects)
- POST `/answer`: Answer submission with state changes
- Follows REST conventions naturally

**3. Independent Optimization**
- Question endpoint can be cached/memoized
- Answer endpoint optimized for streaming
- Different rate limits possible
- Separate error handling strategies

**4. Parallel Evaluation Unlocked**
- Answer endpoint can start dual AI calls immediately
- Feedback streaming + score generation run concurrently
- Database operations wait for both, then generate follow-up
- Total latency reduced by parallelizing AI work

**5. Simpler Client Integration**
- GET for questions: Simple JSON fetch
- POST for answers: SSE stream handling
- Clear data flow: fetch question → show question → submit answer → consume stream
- No action parameter complexity

**6. Better Testing**
- Test question selection independently
- Test streaming evaluation separately
- Mock boundaries clearer
- Integration tests simpler

### Migration Path from Old Endpoint

**Old Pattern** (monolithic):
```typescript
// Get question
const questionRes = await fetch('/api/courses/123/learn', {
  method: 'POST',
  body: JSON.stringify({ action: 'get-question' })
});

// Submit answer
const answerRes = await fetch('/api/courses/123/learn', {
  method: 'POST',
  body: JSON.stringify({
    action: 'submit-answer',
    userAnswer: '...',
    questionData: {...}
  })
});
```

**New Pattern** (split):
```typescript
// Get question
const questionRes = await fetch('/api/courses/123/learn/question');

// Submit answer
const answerRes = await fetch('/api/courses/123/learn/answer', {
  method: 'POST',
  body: JSON.stringify({
    userAnswer: '...',
    questionData: {...},
    phase: '...',
    concept: '...'
  })
});
```

**Migration Steps**:
1. Deploy split endpoints alongside old monolithic endpoint
2. Update frontend to use new endpoints
3. Test parallel evaluation and SSE streaming
4. Remove old monolithic endpoint
5. Update API documentation

## Parallel Evaluation Deep Dive

### Why Parallel AI Calls?

**Problem**: Sequential AI calls add latency
- Feedback generation: ~1-2s
- Score calculation: ~1-2s
- Total sequential: ~2-4s before any response

**Solution**: Run both simultaneously
- Start both calls with identical context
- Stream feedback immediately as it generates
- Calculate score in parallel
- Wait for both before database operations
- Total latency: max(feedback, score) ≈ 1-2s

### Implementation Pattern

**Dual Call Setup** (parallel-evaluator.ts:89-132):
```typescript
// Both calls use same messages array
const messages = [
  { role: "system", content: systemPrompt },
  ...conversationHistory,
  { role: "assistant", content: question },
  { role: "user", content: userAnswer }
];

// Call 1: Stream feedback (no score in output)
const feedbackPrompt = `${systemPrompt}

<critical-instruction>
Provide ONLY feedback text. DO NOT include comprehension score.
</critical-instruction>`;

const textResult = streamText({
  model: openai('gpt-4.1'),
  messages: [...], // Modified system prompt
});

// Call 2: Generate score (structured output)
const scorePromise = generateObject({
  model: openai('gpt-4.1'),
  schema: ScoreSchema, // { comprehension: number, targetTopic?: string }
  messages, // Original messages
});

return {
  textStream: textResult.textStream,
  scorePromise
};
```

**Prompt Engineering** (parallel-evaluator.ts:92-96):
- Feedback call gets modified prompt: "DO NOT include score"
- Score call gets original prompt with structured schema
- Prevents score from appearing in feedback text
- Ensures clean separation of concerns

**Stream Orchestration** (answer/route.ts:138-180):
```typescript
// Start score task (non-blocking)
const scoreTask = (async () => {
  const result = await scorePromise;
  controller.enqueue(encoder.encode(
    `data: ${JSON.stringify({ type: 'score', score: result.comprehension })}\n\n`
  ));
})();

// Stream text (blocking until complete)
for await (const chunk of textStream) {
  controller.enqueue(encoder.encode(
    `data: ${JSON.stringify({ type: 'text-delta', content: chunk })}\n\n`
  ));
}

// Wait for score before DB operations
await scoreTask;
```

### Scoring Scale and SM-2 Integration

**Comprehension Score Mapping** (parallel-evaluator.ts:34-39):
- 0.0-0.2: No understanding → Reset SM-2 interval to 1
- 0.2-0.4: Minimal grasp → Short interval, ease × 0.8
- 0.4-0.6: Partial understanding → Repeat at current interval
- 0.6-0.8: Good understanding → Increase interval, ease × 3
- 0.8-1.0: Strong mastery → Long interval, ease × 5

**Score Used In** (answer/route.ts:189-215):
- `autoSaveProgress()`: Updates topic comprehension tracking
- `recordFlashcardAttempt()`: SM-2 scheduling calculation
- `checkPhaseTransition()`: Determines if ready for next phase
- Follow-up question generation: Adapts difficulty

## Related Documentation
- Architecture: `.docs/requirements/interactive-learning-requirements.md` - Learning system requirements
- API Testing: `.docs/api-testing-guide.md` - How to test endpoints
- Parallel Evaluation: `src/lib/learning/parallel-evaluator.ts` - Dual AI call implementation
- Question Selection: `src/lib/learning/question-selector.ts` - Algorithm documentation
- Phase Management: `src/lib/learning/phase-manager.ts` - Transition logic
- Previous Implementation: `.docs/features/learn-api-route.doc.md` - Monolithic endpoint docs
- Streaming Evaluation: `.docs/features/streaming-evaluation.doc.md` - Previous streaming approach
