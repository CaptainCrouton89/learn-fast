# Progress Tracker Bug Fix: Undefined comprehension_scores

## Overview
Fixed a critical TypeError in the progress tracking system where `comprehension_scores` array was undefined, causing the application to crash during answer submission in the learning flow.

## User Perspective
Users submitting answers during learning sessions experienced a server error (500) with the message "Cannot read properties of undefined (reading 'push')". This completely blocked their ability to continue learning and make progress on courses.

## Data Flow
1. User submits answer via POST /api/courses/[courseId]/learn
2. Server evaluates answer and gets comprehension score
3. autoSaveProgress() loads existing progress from database
4. **BUG OCCURRED HERE**: performanceMetrics.comprehension_scores was undefined
5. Code attempted to push() to undefined array → TypeError
6. Request failed with 500 error, no progress saved

## Implementation

### Key Files
- `src/lib/learning/progress-tracker.ts` - Fixed undefined array initialization (lines 102-105)
- `src/app/api/courses/[courseId]/learn/route.ts` - Calls autoSaveProgress() at line 127

### Root Cause Analysis

**The Bug (Line 102)**:
```typescript
performanceMetrics.comprehension_scores.push(comprehension);
// TypeError: Cannot read properties of undefined (reading 'push')
```

**Why It Occurred**:
The `performance` field in the database is typed as `Json | null` and has the following issues:

1. **Database allows null**: The `performance` field can be `null` in the database schema
2. **Default object structure**: Code provides default at line 96-100:
   ```typescript
   const performanceMetrics = typedProgress.performance || {
     comprehension_scores: [],
     flashcard_accuracy: 0,
     time_spent: 0,
   };
   ```
3. **Partial objects in DB**: Existing records may have been created with incomplete `performance` objects missing the `comprehension_scores` array
4. **Legacy data**: Old progress records created before the SM-2 spaced repetition refactor may have the old schema structure

**The Fix (Lines 102-105)**:
```typescript
// Ensure comprehension_scores array exists (handle legacy/incorrect DB defaults)
if (!performanceMetrics.comprehension_scores) {
  performanceMetrics.comprehension_scores = [];
}
```

### Database
- Tables: `course_progress` - stores learning progress including performance metrics
- Schema Issue: `performance` field (JSONB) allowed incomplete/legacy objects
- Type Definition (CourseProgress interface):
  ```typescript
  performance: {
    comprehension_scores: number[];     // Required but could be missing in DB
    flashcard_accuracy: number;
    time_spent: number;
  } | null;
  ```

## Configuration
- No environment variables involved
- No feature flags

## Usage Example
```typescript
// Auto-save progress after answer evaluation
await autoSaveProgress({
  userId: user.id,
  courseId,
  phase: 'concept-learning',
  conceptName: 'Introduction',
  comprehension: 0.85,
  targetTopic: 'Key Concepts',
  targetItem: null,
  userAnswer: 'User response here...',
  aiResponse: 'AI feedback here...',
  questionType: 'concept',
});

// Now safely handles:
// 1. Null performance field
// 2. Missing comprehension_scores array
// 3. Legacy data structures
```

## Testing
- **Manual test**:
  1. Start learning session on any course
  2. Submit answer to any question
  3. Verify progress saves without errors
  4. Check browser network tab shows 200 response (not 500)

- **Expected behavior**:
  - No TypeError in server logs
  - Answer submission succeeds with streaming response
  - Progress updates in database with comprehension score appended to array
  - User continues to next question seamlessly

## Related Documentation
- Architecture: `.docs/features/progress-tracking.doc.md` - Full progress tracking system
- Architecture: `.docs/features/interactive-learning-system.doc.md` - Learning flow overview
- API: `.docs/features/learn-api-route.doc.md` - Answer submission endpoint
- Code: `src/lib/learning/CLAUDE.md` - Learning module architecture
- Types: `src/types/course.ts` - CourseProgress interface (line 145-155)
