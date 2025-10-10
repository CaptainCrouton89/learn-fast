# src/app/api

API Route Handlers for Learn-Fast application.

## Testing the API

📖 **[Complete API Testing Guide](@/.docs/api-testing-guide.md)**

**Quick Start**:
```bash
# 1. Enable auth bypass in .env.local
NEXT_PUBLIC_DISABLE_AUTH=true

# 2. Restart dev server

# 3. Run test script
./test-api.sh
```

## Routes

### Courses

- `GET /api/courses` - List user's courses ([route.ts](./courses/route.ts))
- `POST /api/courses/generate` - Generate new course with AI ([generate/route.ts](./courses/generate/route.ts))
- `GET /api/courses/[courseId]` - Get course details ([courseId]/route.ts](./courses/[courseId]/route.ts))
- `DELETE /api/courses/[courseId]` - Soft-delete course ([courseId]/route.ts](./courses/[courseId]/route.ts))

### Progress

- `GET /api/courses/[courseId]/progress` - Get learning progress ([progress/route.ts](./courses/[courseId]/progress/route.ts))
- `PATCH /api/courses/[courseId]/progress` - Update progress ([progress/route.ts](./courses/[courseId]/progress/route.ts))

### Learning (Split Endpoints)

- `GET /api/courses/[courseId]/learn/question` - Get next question ([question/route.ts](./courses/[courseId]/learn/question/route.ts))
- `POST /api/courses/[courseId]/learn/answer` - Submit answer with streaming feedback ([answer/route.ts](./courses/[courseId]/learn/answer/route.ts))

**Migration Note**: Replaces monolithic `POST /learn` endpoint with action-based routing. Old endpoint has been removed.

## Key Schemas

All request/response types defined in [@/types/course.ts](../../types/course.ts):

### Request Schemas
- `GenerateCourseRequestSchema` - Course generation
- `UpdateProgressRequestSchema` - Progress updates
- `LearnRequestSchema` - Learning interactions

### Data Schemas
- `CourseJSONSchema` - Course structure (concepts, memorize items, etc.)
- `CourseMetadataSchema` - Course metadata (depth, sources, etc.)
- `ConceptProgressTracking` - Per-concept learning progress
- `ItemProgress` - SM-2 spaced repetition for flashcards

### Valid Enum Values

**Course Depth**:
```typescript
"overview" | "standard" | "comprehensive"
```

**Time Available**:
```typescript
"15min" | "30min" | "1hour" | "3hours" | "1day" | "3days" | "1week" | "2weeks"
```

**Content Type**:
```typescript
"upload" | "url" | "text" | "description"
```

**Learning Phase**:
```typescript
"concept-learning" | "flashcard-training" | "reinforcement"
```

**Question Type**:
```typescript
"concept" | "flashcard" | "elaboration" | "connection"
```

## Authentication

**Production**: Uses Supabase auth via cookies
**Development**: Can bypass with [@/lib/auth/dev-auth.ts](../../lib/auth/dev-auth.ts)

Set `NEXT_PUBLIC_DISABLE_AUTH=true` to use dev user ID: `00000000-0000-0000-0000-000000000000`

## Learning System Flow

### Get Question Endpoint
```
Client → GET /api/courses/[courseId]/learn/question
         ↓
   1. Authenticate user (dev bypass or Supabase)
         ↓
   2. Load course data + validate CourseJSONSchema
         ↓
   3. Load course_progress
         ↓
   4. selectNextQuestion()  [@/lib/learning/question-selector.ts]
      - Current phase determines algorithm
      - Concept progress (mastered topics)
      - SM-2 spaced repetition (flashcards)
         ↓
   Returns JSON:
   {
     phase: "concept-learning",
     concept: "Variables",
     question: "What is a variable?",
     questionType: "concept",
     targetItem: null
   }
```

### Submit Answer Endpoint (Streaming SSE)
```
Client → POST /api/courses/[courseId]/learn/answer
         { userAnswer, questionData, phase, concept }
         ↓
   1. Authenticate + load course data + progress
         ↓
   2. Extract conversation history from session_memory
         ↓
   ==== PHASE 1: Start parallel AI calls ====
   3. evaluateAnswerParallel()  [@/lib/learning/parallel-evaluator.ts]
      - Starts two parallel AI calls:
        a) Feedback text stream (gpt-4.1-mini)
        b) Comprehension score (gpt-4.1)
         ↓
   ==== PHASE 2-3: Stream feedback & score independently ====
   4. Stream feedback text as available
      → SSE: data: {"type":"text-delta","content":"..."}
         ↓
   5. Send score when ready (in parallel with text)
      → SSE: data: {"type":"score","score":0.85}
         ↓
   ==== PHASE 4: Database operations (after both AI calls) ====
   6. autoSaveProgress()  [@/lib/learning/progress-tracker.ts]
      - Update concepts_progress
      - Update session_memory (conversation history)
         ↓
   7. recordFlashcardAttempt()  [@/lib/learning/sm2-scheduler.ts]
      - SM-2 scheduling (if flashcard question)
         ↓
   8. checkPhaseTransition()  [@/lib/learning/phase-manager.ts]
      - Check if ready for next phase
      - Update current_phase if transitioning
         ↓
   ==== PHASE 5: Generate follow-up question (new AI call) ====
   9. followUpQuestionPrompts()  [@/ai/prompts/followUpQuestion.ts]
      - Phase-specific prompt selection
      - Stream question generation
      → SSE: data: {"type":"question-delta","content":"..."}
         ↓
   ==== PHASE 6: Send completion metadata ====
   10. Send metadata event
       → SSE: data: {"type":"metadata","transitioned":false,"newPhase":null}
         ↓
   11. Send done signal
       → SSE: data: [DONE]
```

### SSE Event Types

**text-delta**: Feedback text chunks
```json
{"type":"text-delta","content":"Great answer! "}
```

**score**: Comprehension score (0-1)
```json
{"type":"score","score":0.85}
```

**question-delta**: Follow-up question chunks
```json
{"type":"question-delta","content":"What is "}
```

**metadata**: Completion data
```json
{
  "type":"metadata",
  "transitioned":false,
  "newPhase":null,
  "transitionReason":null,
  "error":null
}
```

**[DONE]**: Stream completion signal
```
data: [DONE]
```

## Usage Examples

### Get Next Question

```bash
curl http://localhost:3000/api/courses/[courseId]/learn/question
```

**Response**:
```json
{
  "phase": "concept-learning",
  "concept": "Variables",
  "question": "What is a variable in JavaScript?",
  "questionType": "concept",
  "targetItem": null
}
```

### Submit Answer (SSE Stream)

```bash
curl -X POST http://localhost:3000/api/courses/[courseId]/learn/answer \
  -H "Content-Type: application/json" \
  -d '{
    "userAnswer": "A variable is a container for storing data values",
    "questionData": {
      "question": "What is a variable in JavaScript?",
      "questionType": "concept",
      "targetItem": null
    },
    "phase": "concept-learning",
    "concept": "Variables"
  }'
```

**Response Stream**:
```
data: {"type":"text-delta","content":"Great "}
data: {"type":"text-delta","content":"answer! "}
data: {"type":"text-delta","content":"You've "}
data: {"type":"text-delta","content":"correctly "}
data: {"type":"score","score":0.85}
data: {"type":"text-delta","content":"identified "}
data: {"type":"question-delta","content":"Let's "}
data: {"type":"question-delta","content":"explore "}
data: {"type":"question-delta","content":"further. "}
data: {"type":"question-delta","content":"How "}
data: {"type":"metadata","transitioned":false,"newPhase":null,"transitionReason":null}
data: [DONE]
```

### Client-Side SSE Handling

```typescript
const response = await fetch(`/api/courses/${courseId}/learn/answer`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    userAnswer,
    questionData,
    phase,
    concept,
  }),
});

const reader = response.body!.getReader();
const decoder = new TextDecoder();

let feedbackText = '';
let questionText = '';
let score = 0;
let metadata = null;

while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  const chunk = decoder.decode(value);
  const lines = chunk.split('\n');

  for (const line of lines) {
    if (line.startsWith('data: ')) {
      const data = line.slice(6);
      if (data === '[DONE]') break;

      const event = JSON.parse(data);

      switch (event.type) {
        case 'text-delta':
          feedbackText += event.content;
          break;
        case 'score':
          score = event.score;
          break;
        case 'question-delta':
          questionText += event.content;
          break;
        case 'metadata':
          metadata = event;
          break;
      }
    }
  }
}
```

## Common Mistakes (Lessons Learned)

### ❌ Wrong Schema Values
```typescript
// Bad
{ depth: "moderate", timeCommitment: 2 }

// Good
{ depth: "standard", timeAvailable: "1hour" }
```

### ❌ Forgetting Auth Bypass Setup
Must set env var AND restart server.

### ❌ Testing Without Course Data
Learning endpoints need:
1. Existing course with valid `course_data`
2. Existing `course_progress` record
3. Matching user_id (dev user or real user)

### ❌ Not Handling SSE Stream
Answer endpoint returns SSE stream, not JSON. Must parse `data:` events with proper SSE parsing.

### ❌ Missing questionData
Answer endpoint requires the full `questionData` object from question endpoint response.

### ❌ Using Old Endpoint
The monolithic `POST /learn` with `action` parameter has been removed. Use separate endpoints:
- `GET /learn/question` for questions
- `POST /learn/answer` for answers

### ❌ Not Waiting for Score
Score event arrives independently from text stream. Client must handle both event types in parallel.

## Related Documentation

- **Full Testing Guide**: [@/.docs/api-testing-guide.md](../../../.docs/api-testing-guide.md)
- **Type Definitions**: [@/types/course.ts](../../types/course.ts)
- **Database Schema**: [@/types/database.types.ts](../../types/database.types.ts)
- **Learning Algorithms**: [@/lib/learning/](../../lib/learning/)
- **Dev Auth Bypass**: [@/lib/auth/dev-auth.ts](../../lib/auth/dev-auth.ts)

## Test Script

See [test-api.sh](../../../test-api.sh) for automated endpoint testing.
