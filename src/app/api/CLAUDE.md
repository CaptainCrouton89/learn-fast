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

### Learning (Most Complex)

- `POST /api/courses/[courseId]/learn` - Main learning endpoint ([learn/route.ts](./courses/[courseId]/learn/route.ts))
  - `action: "get-question"` → Returns next question
  - `action: "submit-answer"` → Evaluates answer, saves progress, returns streaming feedback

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

### Get Question
```
Client → POST /learn {action: "get-question"}
         ↓
   selectNextQuestion()  [@/lib/learning/question-selector.ts]
         ↓
   Returns question based on:
   - Current phase
   - Concept progress
   - SM-2 spaced repetition
```

### Submit Answer (Streaming)
```
Client → POST /learn {action: "submit-answer", ...}
         ↓
   1. evaluateAnswer() - AI comprehension score  [@/lib/learning/comprehension-evaluator.ts]
         ↓
   2. autoSaveProgress() - Update concepts_progress  [@/lib/learning/progress-tracker.ts]
         ↓
   3. recordFlashcardAttempt() - SM-2 scheduling  [@/lib/learning/sm2-scheduler.ts]
         ↓
   4. checkPhaseTransition() - Progress to next phase?  [@/lib/learning/phase-manager.ts]
         ↓
   5. selectNextQuestion() - Get next question
         ↓
   Stream response as SSE:
   - text-delta chunks (feedback)
   - metadata (score, nextQuestion, phase transition)
   - [DONE]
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
Submit-answer returns SSE stream, not JSON. Must parse `data:` events.

### ❌ Missing questionData
Submit-answer requires the full `questionData` object from get-question response.

## Related Documentation

- **Full Testing Guide**: [@/.docs/api-testing-guide.md](../../../.docs/api-testing-guide.md)
- **Type Definitions**: [@/types/course.ts](../../types/course.ts)
- **Database Schema**: [@/types/database.types.ts](../../types/database.types.ts)
- **Learning Algorithms**: [@/lib/learning/](../../lib/learning/)
- **Dev Auth Bypass**: [@/lib/auth/dev-auth.ts](../../lib/auth/dev-auth.ts)

## Test Script

See [test-api.sh](../../../test-api.sh) for automated endpoint testing.
