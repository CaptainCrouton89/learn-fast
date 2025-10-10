# Learning Components

Interactive learning UI components for the adaptive learning system.

## Component Architecture

**Canvas (`learning-canvas.tsx`)**
- Client component using `useState` (no reducer)
- Fetches questions from `/api/courses/[courseId]/learn/question` (GET)
- Submits answers to `/api/courses/[courseId]/learn/answer` (POST with SSE)
- **Progress updates**: Optional `onProgressUpdate` callback sends `concepts_progress`, `current_concept`, `current_phase` to parent on metadata events
- **Course metadata**: Fetches course data on init (depth, timeAvailable, topic) for context question generation
- **Concept tracking**: Uses `questionData.concept` field as source of truth (throws if missing on submit)
- Three-layer conversation history:
  - `localStorage`: Last 50 messages (client cache)
  - `sessionStorage`: Next question from previous answer (optimization)
  - Backend `session_memory`: Source of truth, hydrated on initialization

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
- Per-concept mastery: Topic comprehension average, due flashcard counting
- Mastery animations: `animate-flash-green`, `animate-mastery-grow` on progress updates
- Phase timeline with visual progression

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
- Cache next question to sessionStorage for instant re-initialization
- Context threads accumulate in popover component state (separate from main message history)
