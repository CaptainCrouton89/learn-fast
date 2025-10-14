# Learning Components

Interactive learning UI components for the adaptive learning system.

## Component Architecture

**Canvas (`learning-canvas.tsx`)**
- Client component using `useState` (no reducer)
- **Data loading**: SWR hooks for initialization data (fixes React Strict Mode double-firing)
  - `useCourseMetadata(courseId)` - Loads course metadata (depth, timeAvailable, topic)
  - `useCourseProgress(courseId)` - Loads progress + session memory
  - `useNextQuestion(courseId, shouldFetch)` - Controlled question fetching (prevents duplicate API calls)
  - Deduplication (2s window) prevents duplicate API calls in development
  - Error handling via SWR's `isError` state
- **Question fetching**: Triggered via `shouldFetchQuestion` state flag (not automatic)
  - Server-side deduplication via session_memory (returns unanswered questions)
- **Concept management**: Server-side only (no currentConcept prop)
  - Question metadata includes concept when relevant
  - Falls back to currentConcept prop from parent (passed from progress state)
- Submits answers to `/api/courses/[courseId]/learn/answer` (POST with SSE)
- **Progress updates**: Optional `onProgressUpdate` callback sends `concepts_progress`, `current_concept`, `current_phase`, `background_knowledge_progress` to parent on metadata events
- **Question data structure**:
  - Background knowledge questions: `{ questionType: 'background-knowledge', targetBackgroundTerm, backgroundType }`
  - Concept questions: `{ questionType: 'concept', concept, targetTopic }`
  - Flashcard questions: `{ questionType: 'flashcard', concept, targetItem, fields }` (memorization phase)
- **Conversation history**: Backend `session_memory` is the single source of truth
  - Loaded via SWR on mount
  - Messages hydrated from `session_memory.messages` array on initialization
  - Local `isInitialized` flag prevents re-initialization on subsequent renders
  - **Strict validation**: Throws error if session_memory lacks `targetBackgroundTerm`, `targetTopic`, or `targetItem` metadata (legacy data not supported)
- **Voice input**: Inline textarea integration (no separate button component)
  - Real-time transcription replaces text from recording start position via `recordingStartPosRef`
  - Mic button positioned inside textarea with start (Mic icon) / stop (Square icon) states
  - Auto-focus on recording start/stop for immediate interaction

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
- Unified header: Course name + current phase badge + overall progress bar (0-100% across all 6 phases)
- **Session stats** (memoized): Questions answered today, average comprehension, current streak
  - Aggregates all attempts from `concepts_progress` (topics + items)
  - Streak calculation: consecutive days with activity (starts from today or yesterday)
- **Background knowledge tracking**: Visible during initialization + background-knowledge phases
  - Scrollable list (max-h-60) of all terms from `course.backgroundKnowledge`
  - **Sorted by comprehension** (highest first)
  - Progress bars with blue → green gradient (color transitions based on mastery)
  - 60% threshold line: green if past, blue if not yet reached
  - Visual states: mastered (≥0.6, green checkmark), in-progress (circle icon), not started (muted)
  - Term count: X/Y mastered (total from course definition, not just progress entries)
- **Phase skipping**: Alert with skip button visible for all phases except complete
  - Calls `onSkipPhase` callback to mark all items complete
  - Warning text: "Skip this phase if you already know the material"
- **Current concept display**:
  - **Concept-learning + drawing-connections phases**: Shows current concept with topics list
    - Circular progress indicator (0-100%) showing overall concept mastery
    - Summary line: "X/Y topics mastered"
    - **Individual topics section**: List showing each topic with:
      - Progress bar background: Blue → green gradient based on comprehension
      - Icons: mastered (≥0.8, green checkmark), in-progress (blue circle), not started (muted circle)
      - Topic name with text wrapping
      - Comprehension percentage on right (10px font)
    - Due flashcards count (items with nextDuePosition ≤ globalPositionCounter)
  - **Memorization phase**: Shows current concept with memorization items
    - Fields display: Badge list of fields to remember (from `memorize.fields`)
    - **Items list** (sorted by comprehension, lowest first):
      - Background progress bar with blue → green gradient (20% opacity)
      - Icons: mastered (≥2 successes, green checkmark), in-progress (blue circle), not started (muted)
      - Item name with comprehension percentage
      - Scrollable container (max-h-60)
    - Mastery calculation: Average comprehension across all items
    - X/Y items mastered counter (mastered = successCount ≥ 2)
    - **Data validation**: Throws error if concept has no memorization items (data integrity issue)
  - **Mastery animations**: `animate-flash-green`, `animate-mastery-grow`, `animate-mastery-bounce` on progress updates
    - Tracked via refs: `previousMasteryRef`, `animatingConceptsRef`
- **Phase timeline**: Visual journey through 6 phases (initialization → background-knowledge → concept-learning → memorization → connections → complete)
  - Past phases: filled circle with checkmark
  - Current phase: outlined circle with phase icon + "In progress" label
  - Future phases: muted circle with phase icon
  - No connector lines between phases
- **Responsive overflow**: All content uses `w-full max-w-full` + `min-w-0` + `break-words` for proper text wrapping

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
