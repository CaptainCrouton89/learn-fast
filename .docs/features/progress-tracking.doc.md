# Progress Tracking System

## Overview
The progress tracking system monitors and persists user learning progress across courses, including completion percentage, performance metrics, time spent, current position, and session memory. It enables users to pause and resume courses while maintaining context and provides visual feedback on their learning journey.

## User Perspective
Users see their progress represented in multiple ways throughout the application:
- Dashboard course cards display completion percentage (based on performance metrics) and current lesson position
- Progress bars visually indicate performance on active courses
- "Active" timestamp shows when they last accessed a course
- "Completed" badge appears when a course is finished
- In the learning interface, the header shows current module and lesson number
- The course outline sidebar highlights the current lesson and marks completed lessons

## Data Flow

1. User starts or continues a course from the dashboard
2. Learn page loads course data and current progress from database
3. User interacts with AI tutor in chat interface
4. Chat interface triggers progress update callback after each AI response
5. Progress update API (PATCH) persists current module, lesson, session memory, and performance
6. Database updates course_progress table with RLS policy enforcement
7. UI reflects updated progress when user returns to dashboard
8. Dashboard fetches courses with joined progress data for display

## Implementation

### Key Files
- `src/app/api/courses/[courseId]/progress/route.ts` - REST API for getting and updating progress (GET and PATCH endpoints)
- `src/app/(dashboard)/learn/[courseId]/page.tsx` - Learning interface that manages local progress state and triggers updates
- `src/components/learning/chat-interface.tsx` - Chat component that calls onProgressUpdate after AI responses
- `src/components/dashboard/course-card.tsx` - Visual display of progress metrics (percentage, lesson number, timestamps)
- `src/app/(dashboard)/dashboard/page.tsx` - Dashboard that fetches and displays all courses with progress
- `supabase/migrations/20250109000001_create_courses_and_progress.sql` - Database schema and RLS policies
- `src/types/database.types.ts` - Auto-generated TypeScript types from Supabase schema
- `src/types/course.ts` - Domain-specific types for course and progress data

### Database

Tables:
- `course_progress` - Stores all progress tracking data for user-course combinations
  - `id` (UUID) - Primary key
  - `user_id` (UUID) - Foreign key to auth.users (cascade delete)
  - `course_id` (UUID) - Foreign key to courses (cascade delete)
  - `current_module` (INTEGER) - Zero-based index of current module (default: 0)
  - `current_lesson` (INTEGER) - Zero-based index of current lesson (default: 0)
  - `completed_modules` (INTEGER[]) - Array of completed module indices
  - `completed_lessons` (TEXT[]) - Array of completed lesson IDs
  - `session_memory` (JSONB) - Stores conversation history and context
    - Default: `{"messages": [], "context": null}`
    - Contains: `{ messages: Array<{ role: "user" | "assistant", content: string }>, context: any }`
  - `performance` (JSONB) - Tracks learning performance metrics
    - Default: `{"correct_answers": 0, "total_questions": 0, "time_spent": 0}`
    - Contains: `{ correct_answers: number, total_questions: number, time_spent: number }`
  - `last_accessed_at` (TIMESTAMPTZ) - Timestamp of last access (default: NOW())
  - `started_at` (TIMESTAMPTZ) - Timestamp when user first started course (default: NOW())
  - `completed_at` (TIMESTAMPTZ) - Timestamp when course was completed (nullable)
  - Unique constraint on (user_id, course_id)

Indexes:
- `idx_course_progress_user_id` - Fast lookups by user
- `idx_course_progress_course_id` - Fast lookups by course
- `idx_course_progress_last_accessed` - Sort by recent activity (DESC)

RLS Policies:
All policies enforce `auth.uid() = user_id` to ensure users can only access their own progress:
- "Users can view their own progress" (SELECT)
- "Users can create their own progress" (INSERT)
- "Users can update their own progress" (UPDATE)
- "Users can delete their own progress" (DELETE)

### Progress Metrics Tracked

**Position Tracking:**
- `current_module` - Zero-based module index (updated when user navigates lessons)
- `current_lesson` - Zero-based lesson index (updated when user navigates lessons)
- `completed_modules` - Array of completed module indices (future use)
- `completed_lessons` - Array of completed lesson identifiers (displayed in sidebar)

**Performance Tracking:**
- `correct_answers` - Number of correct answers given
- `total_questions` - Total questions attempted
- Completion percentage calculated as: `(correct_answers / max(total_questions, 1)) * 100`

**Time Tracking:**
- `last_accessed_at` - Updated on every progress update (displays "Active X ago")
- `started_at` - Set when progress record is created (immutable)
- `completed_at` - Set when course is finished (displays "Completed" badge)
- `time_spent` - Stored in performance JSON (not currently displayed)

**Session Context:**
- `session_memory.messages` - Full conversation history with AI tutor
- `session_memory.context` - Additional context data (extensible)

## API Endpoints

### GET /api/courses/[courseId]/progress
Returns current progress for authenticated user and specified course.

Response:
```typescript
{
  data: {
    id: string;
    user_id: string;
    course_id: string;
    current_module: number;
    current_lesson: number;
    completed_modules: number[];
    completed_lessons: string[];
    session_memory: {
      messages: Array<{ role: "user" | "assistant"; content: string }>;
      context: any;
    };
    performance: {
      correct_answers: number;
      total_questions: number;
      time_spent: number;
    };
    last_accessed_at: string;
    started_at: string;
    completed_at: string | null;
  }
}
```

### PATCH /api/courses/[courseId]/progress
Updates progress for authenticated user and specified course.

Request:
```typescript
{
  currentModule: number;
  currentLesson: number;
  sessionMemory?: {
    messages: Array<{ role: "user" | "assistant"; content: string }>;
    context: any;
  };
  performance?: {
    correctAnswers: number;
    totalQuestions: number;
  };
}
```

Response:
```typescript
{
  data: CourseProgress; // Updated progress record
  message: "Progress updated successfully"
}
```

Note: `last_accessed_at` is automatically updated to current timestamp on every PATCH.

## UI Components

### CourseCard
Displays progress in three contexts:

**Not Started:**
- No progress bar shown
- "Start" button displayed
- Shows "Created X ago" timestamp

**In Progress:**
- Progress bar with percentage (from performance metrics)
- Current lesson number displayed with book icon
- "Continue" button displayed
- Shows "Active X ago" timestamp

**Completed:**
- "Completed" badge displayed
- No progress bar (100% implied)
- "Continue" button still available (for review)
- Shows "Active X ago" if accessed after completion

Progress calculation (lines 52-58):
```typescript
const progressPercent = progress?.performance
  ? Math.round(
      (progress.performance.correct_answers /
        Math.max(progress.performance.total_questions, 1)) *
        100
    )
  : 0;
```

### Learn Page
Manages progress state and updates:

**State Management:**
- Loads course and progress on mount (lines 36-52)
- Maintains local progress state for immediate UI updates (line 27)
- Updates database asynchronously without blocking UI (lines 54-69)

**Progress Updates:**
- Triggered by ChatInterface after each AI response
- Updates only current module and lesson (minimal payload)
- Silently fails if update errors (logs to console, doesn't disrupt learning)

**Lesson Navigation:**
- User can click lessons in sidebar to jump around
- Updates local state immediately for responsive UI
- Server update happens on next chat interaction

### Dashboard
Fetches and displays progress:

**Data Loading (lines 44-57):**
- Fetches all courses with joined progress data from `/api/courses`
- Progress data comes as array: `course_progress?: Array<CourseProgress>`
- Uses first element: `course.course_progress?.[0]`

**Course Filtering (lines 85-90):**
- Active courses: No `completed_at` timestamp
- Completed courses: Has `completed_at` timestamp
- Both filtered by search query on course name

**Progress Display:**
- Passes progress to CourseCard component
- CourseCard handles all visual representation
- Reactive to progress state (active/completed)

## Configuration
No environment variables required. Progress tracking uses existing Supabase configuration:
- `NEXT_PUBLIC_SUPABASE_URL` - For database access
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - For authenticated requests

## Usage Examples

### Creating Initial Progress
When a course is created, a corresponding progress record is automatically created via the `/api/courses` POST endpoint (not shown in provided files, but referenced by foreign key constraint).

### Updating Progress During Learning
```typescript
// In chat-interface.tsx (lines 27-38)
const { messages, isLoading, error, append } = useChat({
  api: `/api/courses/${courseId}/learn`,
  body: {
    context: {
      moduleIndex,
      lessonIndex,
    },
  },
  onFinish: () => {
    onProgressUpdate?.(); // Triggers progress update
  },
});

// In learn/[courseId]/page.tsx (lines 54-69)
async function updateProgress() {
  if (!progress) return;

  try {
    await fetch(`/api/courses/${courseId}/progress`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentModule: progress.current_module,
        currentLesson: progress.current_lesson,
      }),
    });
  } catch (err) {
    console.error("Failed to update progress:", err);
  }
}
```

### Navigating Between Lessons
```typescript
// In learn/[courseId]/page.tsx (lines 71-80)
function handleSelectLesson(moduleIndex: number, lessonIndex: number) {
  if (progress) {
    setProgress({
      ...progress,
      current_module: moduleIndex,
      current_lesson: lessonIndex,
    });
    setSidebarOpen(false);
  }
}
```

### Displaying Progress on Dashboard
```typescript
// In dashboard/page.tsx (lines 162-174)
{activeCourses.map((course) => (
  <CourseCard
    key={course.id}
    id={course.id}
    name={course.name}
    description={course.description}
    metadata={course.metadata}
    progress={course.course_progress?.[0]} // First progress record
    createdAt={course.created_at}
    onStart={() => handleStart(course.id)}
    onDelete={() => handleDelete(course.id)}
  />
))}
```

## Testing

### Manual Test: Progress Persistence
1. Log in to the application
2. Navigate to Dashboard
3. Create or select a course
4. Click "Start" or "Continue" to enter learning interface
5. Send a message to the AI tutor and receive response
6. Navigate back to Dashboard
7. Expected behavior:
   - Course card shows "Active X seconds ago"
   - If performance data exists, progress bar shows percentage
   - Current lesson number is displayed
   - Clicking "Continue" returns to same lesson

### Manual Test: Lesson Navigation
1. In learning interface, click different lessons in sidebar
2. Observe header updates to show current module/lesson
3. Interact with AI tutor
4. Expected behavior:
   - Header shows correct module and lesson
   - Progress persists to database
   - Returning to dashboard shows updated lesson number

### Manual Test: Completion Status
1. Complete a course (set `completed_at` manually in database or through completion flow)
2. Navigate to Dashboard
3. Expected behavior:
   - Course appears in "Completed" section
   - Shows "Completed" badge
   - No progress bar displayed
   - "Continue" button still available for review

### Manual Test: Multi-Device Sync
1. Start a course on one device/browser
2. Progress to lesson 3
3. Open same course on different device/browser
4. Expected behavior:
   - Progress loads from database
   - Shows correct current lesson
   - Session memory persists (conversation continues)

## Data Flow Diagram

```
User Action (Dashboard) → Click "Start/Continue"
                         ↓
                   Load Course + Progress
                         ↓
                    Learning Interface
                         ↓
            User sends message to AI tutor
                         ↓
                   AI responds (streaming)
                         ↓
               Chat onFinish callback fires
                         ↓
              updateProgress() function called
                         ↓
         PATCH /api/courses/[id]/progress
                         ↓
              Supabase RLS policy checks
                         ↓
              Update course_progress table
                         ↓
              Set last_accessed_at = NOW()
                         ↓
                    Return success
                         ↓
         User returns to Dashboard later
                         ↓
            GET /api/courses (with progress)
                         ↓
              CourseCard displays progress
                (percentage, lesson, timestamp)
```

## Related Documentation
- Architecture: `.docs/architecture/database-schema.md` (database structure)
- AI Learning: `.docs/features/ai-interactive-learning.doc.md` (how AI tutor integrates with progress)
- Authentication: `.docs/features/authentication.doc.md` (RLS policy context)
- Course Generation: `.docs/features/ai-course-generation.doc.md` (initial course creation)

## Future Enhancements
Based on database schema, the following features are planned but not yet implemented:
- `completed_modules` array tracking (currently defaults to empty array)
- `completed_lessons` tracking (displayed in UI but not updated)
- `time_spent` tracking (stored but not incremented)
- Detailed performance analytics (beyond simple correct/total ratio)
- Learning streaks and achievements
- Progress export and backup
- Course reset functionality
