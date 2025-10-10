# AI Interactive Learning

## Overview
The AI Interactive Learning feature provides a conversational, adaptive tutoring experience where an AI guide walks learners through course content step-by-step. The system combines real-time chat with contextual course navigation, tracking progress and conversation history to create a personalized learning journey.

## User Perspective
Users experience learning as a natural conversation with an AI tutor. Upon entering a course, they see:

1. **Split-Screen Interface**: A sidebar displaying the course outline with module/lesson progress, and a main chat interface for interacting with the AI tutor
2. **Conversation Flow**: The AI initiates discussion about the current lesson, explains concepts, presents exercises, and responds to questions
3. **Visual Progress Tracking**: Lessons marked as completed with checkmarks, current lesson highlighted, overall progress bar showing completion percentage
4. **Adaptive Navigation**: Users can jump between lessons or follow the AI's guided progression through the course
5. **Mobile-Responsive**: Sidebar collapses to a sheet drawer on mobile devices for optimal screen real estate

The learning experience feels like having a patient tutor who adapts to the learner's pace, answers questions, and checks understanding through exercises embedded in the conversation.

## Data Flow

1. **User navigates to learning page** - `/learn/[courseId]` loads course data and progress from API
2. **Course data fetched** - GET `/api/courses/[courseId]` retrieves course structure (`course_data` JSON) and user's progress (`course_progress` record)
3. **Progress initialized** - Current module/lesson indices set from `course_progress.current_module` and `course_progress.current_lesson`
4. **User sends message** - Chat interface calls `useChat` hook with message and context (module/lesson indices)
5. **API processes request** - POST `/api/courses/[courseId]/learn` authenticates user, fetches course data and conversation history from `course_progress.session_memory`
6. **AI generates response** - `streamTutorResponse()` creates system prompt with full course context, current position, and conversation history, then streams response from OpenAI gpt-4.1
7. **Stream returned to client** - `result.toDataStreamResponse()` sends streaming text back to chat interface
8. **UI updates in real-time** - Chat messages appear incrementally as AI generates response
9. **Progress updated** - On message completion, `onProgressUpdate` callback triggers PATCH `/api/courses/[courseId]/progress` to update `last_accessed_at` and optionally `session_memory`
10. **User continues conversation** - Cycle repeats with growing conversation history

## Implementation

### Key Files

- `src/app/(dashboard)/learn/[courseId]/page.tsx` - Learning page container
  - Loads course and progress data
  - Manages mobile sidebar state
  - Coordinates between outline and chat components
  - Handles lesson navigation and progress updates

- `src/components/learning/chat-interface.tsx` - Interactive chat UI
  - Uses Vercel AI SDK's `useChat` hook for streaming
  - Auto-scrolls to new messages
  - Handles keyboard shortcuts (Enter to send, Shift+Enter for newline)
  - Displays loading states and errors
  - Triggers progress updates on message completion

- `src/components/learning/course-outline.tsx` - Course navigation sidebar
  - Displays hierarchical module/lesson structure
  - Shows completion status with checkmarks
  - Highlights current lesson
  - Calculates and displays overall progress percentage
  - Allows direct lesson navigation

- `src/app/api/courses/[courseId]/learn/route.ts` - Learning session API endpoint
  - Authenticates user via Supabase
  - Fetches course data and user progress
  - Retrieves conversation history from `session_memory` JSONB field
  - Invokes AI tutor with full context
  - Returns streaming response

- `src/lib/ai/learning-tutor.ts` - AI tutor service layer
  - Defines `LearningContext` interface (course data, position, history)
  - `streamTutorResponse()` function orchestrates AI interaction
  - Appends user message to conversation history
  - Generates contextual system prompt via `getLearningTutorPrompt()`
  - Calls OpenAI gpt-4.1 with system prompt and message history
  - Returns streaming text result

- `src/ai/prompts/course-generator.ts` - Tutor prompt engineering
  - `getLearningTutorPrompt()` creates system prompt for AI tutor
  - Includes full course JSON, current module/lesson indices, conversation history
  - Defines tutor role: patient, encouraging, adaptive, conversational
  - Provides guidelines for teaching style and interaction patterns

- `src/app/api/courses/[courseId]/progress/route.ts` - Progress tracking API
  - PATCH endpoint updates `current_module`, `current_lesson`, `last_accessed_at`
  - Optionally stores `session_memory` (conversation history) and `performance` metrics
  - GET endpoint retrieves current progress state

### Database

- **Tables**:
  - `courses` - Stores course structure in `course_data` JSONB field (modules, lessons, exercises)
  - `course_progress` - Tracks user progress per course
    - `current_module` (integer) - Index of active module
    - `current_lesson` (integer) - Index of active lesson
    - `completed_lessons` (text[]) - Array of completed lesson IDs
    - `session_memory` (JSONB) - Stores conversation history as `{messages: [{role, content}], context: any}`
    - `performance` (JSONB) - Tracks learning metrics (correct answers, total questions, time spent)
    - `last_accessed_at` (timestamp) - Last interaction time

### Type Definitions

Key types from `src/types/course.ts`:

```typescript
// AI tutor message format
interface TutorMessage {
  role: "user" | "assistant";
  content: string;
}

// Context passed to AI tutor
interface LearningContext {
  courseData: CourseJSON;           // Full course structure
  currentModule: number;            // Current module index
  currentLesson: number;            // Current lesson index
  conversationHistory: TutorMessage[]; // Chat history
}

// Session memory stored in database
session_memory: {
  messages: Array<{role: "user" | "assistant"; content: string}>;
  context: unknown;
} | null;

// Performance metrics
performance: {
  correct_answers: number;
  total_questions: number;
  time_spent: number; // Minutes
} | null;
```

## Configuration

- **Environment variables**:
  - `OPENAI_API_KEY` - Required for AI tutor responses via OpenAI gpt-4.1
  - `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL for database access
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase anonymous key for auth/data

- **AI Model**: Uses `gpt-4.1` (configured in `src/lib/ai/learning-tutor.ts:39`)

- **Streaming**: Leverages Vercel AI SDK for streaming responses to reduce perceived latency

## Learning Flow Patterns

### Tutor Behavior
The AI tutor follows these interaction patterns (defined in prompt):

1. **Conversational Teaching** - Explains lesson content naturally, breaking complex topics into digestible pieces
2. **Comprehension Checking** - Asks questions to verify understanding before progressing
3. **Adaptive Explanations** - Adjusts detail level based on student responses and confusion signals
4. **Exercise Facilitation** - Presents exercises from lesson structure, evaluates answers, provides feedback
5. **Encouragement** - Offers positive reinforcement and constructive guidance when students struggle
6. **Pacing Control** - Allows students to move at their own speed, revisit concepts, or skip ahead

### Conversation History Management
- **Appended per message** - Each user message and AI response added to history array
- **Included in all requests** - Full conversation history sent with each API call for context continuity
- **Persisted on completion** - Can be saved to `session_memory` JSONB field for session recovery
- **Currently in-memory** - History resets between page loads (session persistence not yet implemented in progress updates)

### Progress Tracking
- **Current position** - `current_module` and `current_lesson` updated when user navigates
- **Completed lessons** - `completed_lessons` array tracks finished lesson IDs (checked in outline UI)
- **Last access time** - `last_accessed_at` timestamp updated on every progress save
- **Performance metrics** - Optionally track `correct_answers`, `total_questions`, `time_spent`

## Usage Example

```typescript
// Initialize learning session
import { ChatInterface } from "@/components/learning/chat-interface";
import { CourseOutline } from "@/components/learning/course-outline";

// In learning page component
<ChatInterface
  courseId={courseId}
  moduleIndex={progress.current_module}
  lessonIndex={progress.current_lesson}
  onProgressUpdate={updateProgress}
/>

// Update progress after interaction
async function updateProgress() {
  await fetch(`/api/courses/${courseId}/progress`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      currentModule: progress.current_module,
      currentLesson: progress.current_lesson,
    }),
  });
}

// Navigate between lessons
function handleSelectLesson(moduleIndex: number, lessonIndex: number) {
  setProgress({
    ...progress,
    current_module: moduleIndex,
    current_lesson: lessonIndex,
  });
}
```

## Testing

### Manual Testing
1. **Navigate to course** - Click "Learn" from dashboard on any generated course
2. **Verify initial load** - Course outline appears on left, chat interface on right with welcome message
3. **Send message** - Type question or "start lesson" and press Enter
4. **Check AI response** - Streaming text appears in chat, formatted as assistant message
5. **Test navigation** - Click different lessons in outline, verify chat context updates
6. **Verify progress** - Complete lesson activities, check that progress bar and checkmarks update
7. **Test mobile** - Resize to mobile width, verify sidebar becomes sheet drawer with menu button
8. **Test persistence** - Navigate away and return, verify current lesson position persisted

### Expected Behavior
- **First message delay** - Initial AI response takes 2-5 seconds, then streams in real-time
- **Context awareness** - AI references specific lesson content and previous conversation
- **Progress updates** - Lesson navigation triggers progress save, updated timestamp visible in DB
- **Error handling** - Network errors display error card in chat, auth failures redirect to login
- **Scroll behavior** - Chat auto-scrolls to bottom as new messages arrive
- **Keyboard shortcuts** - Enter sends message, Shift+Enter adds line break

## Related Documentation
- Architecture: `.docs/architecture/ai-learning-system.md` - Overall AI system design and component relationships
- Product: `.docs/prd.md` - Product requirements for adaptive learning features
- External: `.docs/external/vercel-ai-sdk.md` - Vercel AI SDK integration patterns
- API: `src/app/api/courses/[courseId]/learn/route.ts` - Learning session endpoint implementation
- Types: `src/types/course.ts` - Course structure and learning session type definitions
