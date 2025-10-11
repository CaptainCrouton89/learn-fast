# Learning Components

Interactive learning UI components for the adaptive learning system.

## Component Architecture

**Canvas (`learning-canvas.tsx`)**
- Client component using `useState` (no reducer)
- **Data loading**: SWR hooks for initialization data (fixes React Strict Mode double-firing)
  - `useCourseMetadata(courseId)` - Loads course metadata (depth, timeAvailable, topic)
  - `useCourseProgress(courseId)` - Loads progress + session memory
  - Deduplication (2s window) prevents duplicate API calls in development
  - Error handling via SWR's `isError` state
- **Question fetching**: Manual fetch to `/api/courses/[courseId]/learn/question` (GET)
  - NOT using SWR because it has side effects (generates new questions)
  - Server-side deduplication via session_memory (returns unanswered questions)
- Submits answers to `/api/courses/[courseId]/learn/answer` (POST with SSE)
- **Progress updates**: Optional `onProgressUpdate` callback sends `concepts_progress`, `current_concept`, `current_phase` to parent on metadata events
- **Concept tracking**:
  - Uses `questionData.concept` field as source of truth, falls back to `currentConcept` prop
  - Background-knowledge questions: Concept is optional (sends `null` to API)
  - Concept-specific questions: Concept is required (throws if missing on submit)
- **Conversation history**: Backend `session_memory` is the single source of truth
  - Loaded via SWR on mount
  - Messages hydrated from `session_memory.messages` array on initialization
  - Local `isInitialized` flag prevents re-initialization on subsequent renders
  - **Strict validation**: Throws error if session_memory lacks `targetBackgroundTerm` or `targetTopic` metadata (legacy data not supported)

**Stream (`message-stream.tsx`)**
- Displays conversation-style learning interactions
- Auto-scroll on message updates (including streaming chunks)
- Message types: question, answer, feedback, phase-transition
- **Context-aware questioning**: Text selection (3+ chars) triggers context menu popover
  - Multi-turn threaded conversations (tracked in component state as `ActiveContextThread`)
  - Streaming SSE responses via `/api/courses/[courseId]/learn/context-question`
  - Selection positioning with absolute coordinates from Range API
  - Thread state: `{messageId, messageType, fullMessage, highlightedText, position, thread, isStreaming}`
- `isStreaming` flag enables real-time content updates + typing indicators
- All message components accept `onTextSelection` handler for context menu triggering

**Progress Sidebar (`progress-sidebar.tsx`)**
- Session stats: Questions answered today, avg comprehension, streak calculation
- **Background knowledge tracking**: Dedicated section during initialization/background-knowledge phases
  - Shows all terms from `course.backgroundKnowledge` array
  - Individual comprehension progress bars (blue → green gradient as mastery increases)
  - Sorted by comprehension (highest first)
  - Visual states: mastered (≥0.8, green checkmark), in-progress (circle icon), not started (muted)
- Per-concept mastery: Topic comprehension average, due flashcard counting
- Mastery animations: `animate-flash-green`, `animate-mastery-grow` on progress updates
- Phase timeline: initialization → background-knowledge → concept-learning → memorization → connections → complete
- **Phase skipping**: Alert with skip button (except complete phase), calls `onSkipPhase` callback to mark all items complete

**Context Menu (`context-menu.tsx`)**
- Popover for text selection interactions (appears at selection bottom-left)
- Manages thread state: `ThreadItem[]` with user/assistant messages
- Streaming answer accumulation with SSE protocol
- Auto-clears on close (user can re-select text to start new thread)

## SSE Stream Protocol

**POST `/api/courses/[courseId]/learn/answer`** response events:
```
data: {type: "text-delta", content: "chunk"}\n\n
data: {type: "score", score: 0.85}\n\n
data: {type: "question-delta", content: "chunk"}\n\n
data: {type: "metadata", transitioned: true, newPhase: "memorization", updatedProgress: {...}}\n\n
data: [DONE]\n\n
```

**POST `/api/courses/[courseId]/learn/context-question`** response:
```
data: {type: "text-delta", content: "chunk"}\n\n
data: {type: "error", message: "..."}\n\n (optional)
data: [DONE]\n\n
```

**Streaming sequence (answer endpoint)**:
1. Feedback text streams via `text-delta` events
2. Score arrives independently (may be during or after text stream)
3. Question text streams via `question-delta` events
4. Metadata finalizes (phase transitions, progress updates)

**Client handling**:
- Accumulate chunks in local state
- Update message objects by ID
- Finalize `isStreaming: false` when stream completes
- Context threads accumulate in popover component state (separate from main message history)
- All conversation state stored server-side in `session_memory` (no client caching)
