# API Testing Guide

Complete guide for testing the Learn-Fast API endpoints, particularly the learning system.

## Prerequisites

### 1. Environment Setup

Ensure `.env.local` has the auth bypass enabled for local testing:

```bash
NEXT_PUBLIC_DISABLE_AUTH=true
```

**Important**: Restart the dev server after changing this variable.

### 2. Test Data Requirements

The learning endpoints require an existing course with progress. You must:

1. Create a course through the UI **OR** via the generate endpoint
2. Ensure the course has valid `course_data` matching the `CourseJSONSchema`
3. Ensure a `course_progress` record exists for the user/course

## API Endpoints

### 1. List Courses

```bash
GET /api/courses?directory=/
```

**Response**:
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "Course Name",
      "description": "...",
      "course_progress": [...]
    }
  ]
}
```

### 2. Generate Course

```bash
POST /api/courses/generate
Content-Type: application/json

{
  "name": "JavaScript Basics",
  "contentType": "text",
  "content": "JavaScript is a programming language...",
  "preferences": {
    "depth": "standard",
    "timeAvailable": "1hour"
  }
}
```

**Valid Values** (see [@/types/course.ts](../src/types/course.ts)):
- `contentType`: `"upload" | "url" | "text" | "description"`
- `depth`: `"overview" | "standard" | "comprehensive"`
- `timeAvailable`: `"15min" | "30min" | "1hour" | "3hours" | "1day" | "3days" | "1week" | "2weeks"`

**Common Mistakes**:
- ❌ Using `"moderate"` for depth → ✅ Use `"standard"`
- ❌ Using `timeCommitment: 2` → ✅ Use `timeAvailable: "1hour"`
- ❌ Missing `OPENAI_API_KEY` → Course generation will fail

**Response**:
```json
{
  "data": {
    "courseId": "uuid",
    "course": { /* CourseJSON */ },
    "estimatedHours": 1.5
  }
}
```

### 3. Get Course by ID

```bash
GET /api/courses/{courseId}
```

### 4. Get Course Progress

```bash
GET /api/courses/{courseId}/progress
```

**Response**:
```json
{
  "data": {
    "current_module": 0,
    "current_lesson": 0,
    "current_phase": "concept-learning",
    "performance": {
      "comprehension_scores": [0.8, 0.9],
      "flashcard_accuracy": 85,
      "time_spent": 30
    },
    "concepts_progress": { /* ConceptProgressTracking */ },
    "session_memory": null
  }
}
```

### 5. Update Progress

```bash
PATCH /api/courses/{courseId}/progress
Content-Type: application/json

{
  "currentModule": 0,
  "currentLesson": 1,
  "performance": {
    "comprehensionScores": [0.8, 0.9, 0.85],
    "flashcardAccuracy": 87,
    "timeSpent": 35
  }
}
```

**Note**: API uses camelCase, but database stores as snake_case. The endpoint handles conversion.

### 6. Learning Endpoint - Get Question

```bash
POST /api/courses/{courseId}/learn
Content-Type: application/json

{
  "action": "get-question"
}
```

**Response**:
```json
{
  "phase": "concept-learning",
  "concept": "Variables",
  "question": "What is a variable?",
  "questionType": "concept",
  "targetItem": null
}
```

**Question Types**:
- `"concept"` - High-level understanding questions
- `"flashcard"` - Memorization questions for specific items
- `"elaboration"` - Deeper dive on a specific item
- `"connection"` - Synthesizing multiple concepts

### 7. Learning Endpoint - Submit Answer (Streaming)

```bash
POST /api/courses/{courseId}/learn
Content-Type: application/json

{
  "action": "submit-answer",
  "phase": "concept-learning",
  "concept": "Variables",
  "userAnswer": "A variable stores data",
  "questionData": {
    "question": "What is a variable?",
    "questionType": "concept",
    "targetItem": null
  }
}
```

**Response**: Server-Sent Events (SSE) stream

```
data: {"type":"text-delta","content":"Great "}
data: {"type":"text-delta","content":"answer! "}
data: {"type":"metadata","score":0.85,"nextQuestion":{...},"transitioned":false}
data: [DONE]
```

**What Happens**:
1. ✅ Answer evaluated by AI → comprehension score (0-1)
2. ✅ Progress auto-saved to `concepts_progress`
3. ✅ If flashcard → SM-2 scheduler updates item progress
4. ✅ Phase transition checked (concept-learning → flashcard-training → reinforcement)
5. ✅ Next question generated and returned in metadata
6. ✅ Response streamed word-by-word to client

**Common Mistakes**:
- ❌ Missing `questionData` → 400 error
- ❌ Wrong `phase` value → Questions might not match context
- ❌ Not handling SSE stream → Client won't see feedback
- ❌ Concept doesn't exist in course → May cause issues

### 8. Delete Course

```bash
DELETE /api/courses/{courseId}
```

Soft-deletes the course (sets `deleted_at` timestamp).

## Testing Script

Use the included test script:

```bash
./test-api.sh
```

**What it does**:
1. Lists all courses
2. Uses the first course ID found
3. Gets course details
4. Gets progress
5. Gets a question
6. Submits an answer (with streaming output)

**Important**: You must create a course first (through UI or via generate endpoint).

## Troubleshooting

### "Unauthorized" Error
- Check `NEXT_PUBLIC_DISABLE_AUTH=true` in `.env.local`
- Restart dev server after adding the variable
- Dev user ID is hardcoded to `00000000-0000-0000-0000-000000000000`

### "Course not found"
- Ensure course exists and `deleted_at IS NULL`
- Ensure `user_id` matches dev user ID
- Check that course was created with auth bypass enabled

### "Course data is corrupted"
- The `course_data` JSONB doesn't match `CourseJSONSchema`
- Regenerate the course or check schema validation

### "Progress not found"
- A `course_progress` record must exist for the course
- Should be auto-created when generating a course
- Can be created manually with default values

### Generate Course Fails
- Check `OPENAI_API_KEY` is set in `.env.local`
- Verify preferences values match schema enums
- Check server logs for AI generation errors

## Key Files

- **Type definitions**: [@/types/course.ts](../src/types/course.ts)
- **Learning logic**: [@/lib/learning/](../src/lib/learning/)
- **API routes**: [@/app/api/courses/](../src/app/api/courses/)
- **Dev auth bypass**: [@/lib/auth/dev-auth.ts](../src/lib/auth/dev-auth.ts)

## Learning System Architecture

### Phases
1. **concept-learning**: Understanding high-level topics
2. **flashcard-training**: Memorizing specific items/facts
3. **reinforcement**: Spaced repetition and synthesis

### Question Selection Algorithm
See [@/lib/learning/question-selector.ts](../src/lib/learning/question-selector.ts)

### Comprehension Evaluation
See [@/lib/learning/comprehension-evaluator.ts](../src/lib/learning/comprehension-evaluator.ts)

### Progress Tracking
See [@/lib/learning/progress-tracker.ts](../src/lib/learning/progress-tracker.ts)

### Phase Transitions
See [@/lib/learning/phase-manager.ts](../src/lib/learning/phase-manager.ts)
