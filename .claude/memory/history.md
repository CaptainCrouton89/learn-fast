---
created: 2025-10-09T22:16:40.064Z
last_updated: 2025-10-13T02:27:27.512Z
---
## 2025-10-13: fixed phase transition bugs causing PHASE_MISMATCH and session_memory validation errors

- fixed question-selector.ts to handle phase transitions properly
  - added logic to clear/reset question metadata when transitioning to new phase
  - improved session_memory validation to be more lenient with historical messages
  - ensured new phase starts with fresh topic selection instead of relying on previous phase's topic
- updated answer route to handle phase transitions and question generation
  - improved flow when phase changes during answer processing
  - added better error handling for phase mismatches
  - ensured follow-up question generation accounts for phase transitions
- enhanced progress-tracker.ts phase transition logic
  - improved phase change detection and handling
  - better synchronization between phase state and question selection
  - added safeguards for edge cases during transitions
- updated learning-canvas.tsx and CLAUDE.md with phase transition behavior notes

## 2025-10-13: fixed text input behavior after answer submission

- modified src/components/learning/learning-canvas.tsx to keep text input focused and enabled during answer processing
  - removed disabled state from textarea during streaming
  - only submit button is disabled, not the text entry field
- updated src/lib/learning/progress-tracker.ts with improved progress tracking logic
  - enhanced SM-2 state management
  - refined phase transition handling

## 2025-10-13: fixed progress tracker to start at actual score instead of zero

- modified updateConceptProgress in src/lib/learning/progress-tracker.ts to start at first score instead of exponential moving average from zero
  - changed logic to set initial_mastery = score when no progress exists yet
  - prevents requiring multiple perfect answers to test out on first question
  - maintains exponential moving average for subsequent questions
- updated learning-canvas.tsx to use modified progress tracking behavior

## 2025-10-13: updated learning canvas UI: removed phase badges and changed message icons

- removed phase/question type badges from learning canvas questions
  - updated src/components/learning/learning-canvas.tsx to remove badge display
  - cleaned up UI to show only question content without type indicators
- changed message source icons in learning interface
  - replaced chat bubble icon with question mark icon for questions
  - replaced sparkle icon with explanation-appropriate icon for comprehension scores/feedback
  - updated src/components/learning/message-stream.tsx with new icon components
- enhanced learning system architecture across multiple files
  - improved parallel evaluation in src/lib/learning/parallel-evaluator.ts
  - enhanced phase management and transitions in src/lib/learning/phase-manager.ts
  - updated progress tracking in src/lib/learning/progress-tracker.ts
  - refined question selection logic in src/lib/learning/question-selector.ts
- improved API endpoints for learning flow
  - enhanced answer streaming in src/app/api/courses/[courseId]/learn/answer/route.ts
  - updated question endpoint in src/app/api/courses/[courseId]/learn/question/route.ts
  - improved skip-phase functionality in src/app/api/courses/[courseId]/skip-phase/route.ts
- refined AI prompts for better learning experience
  - updated background knowledge prompts in src/ai/prompts/backgroundKnowledge.ts
  - enhanced concept learning prompts in src/ai/prompts/conceptLearning.ts
  - improved flashcard prompts in src/ai/prompts/memorization/flashcard.ts
  - removed combined-feedback-question.ts (prompt architecture change)
- updated dashboard and course UI components
  - refined course card display in src/components/dashboard/course-card.tsx
  - updated progress sidebar in src/components/learning/progress-sidebar.tsx
  - improved dashboard page layout in src/app/(dashboard)/dashboard/page.tsx
- added AssemblyAI speech-to-text integration
  - added NEXT_PUBLIC_ASSEMBLYAI_API_KEY to .env.example
  - updated package.json with new dependency
  - documented speech-to-text setup in CLAUDE.md

## 2025-10-13: implemented real-time speech-to-text streaming with continuous transcription display

- enhanced speech-to-text to show partial transcripts in real-time
  - added partial_transcript handling in src/hooks/useSpeechToText.tsx to show transcripts before turn completion
  - configured AssemblyAI client to emit partial results continuously
  - implemented transcript accumulation across multiple recording sessions without replacing previous content
- refactored learning system API endpoints and prompts
  - separated scoring prompts from feedback generation in src/ai/prompts/
  - removed combined-feedback-question.ts in favor of split prompt architecture
  - enhanced parallel evaluation in src/lib/learning/parallel-evaluator.ts for concurrent AI calls
  - updated answer route to use SSE streaming with parallel score and feedback generation
- improved course progress tracking and phase management
  - added phase skip functionality in src/app/api/courses/[courseId]/skip-phase/route.ts
  - enhanced progress tracking in src/lib/learning/progress-tracker.ts with topic mastery calculations
  - refined question selection algorithm in src/lib/learning/question-selector.ts
  - updated phase transition logic in src/lib/learning/phase-manager.ts
- enhanced UI components for learning interface
  - improved message streaming display in src/components/learning/message-stream.tsx
  - updated learning canvas in src/components/learning/learning-canvas.tsx with better voice input integration
  - refined progress sidebar in src/components/learning/progress-sidebar.tsx with phase indicators
  - improved course card layout in src/components/dashboard/course-card.tsx
- updated documentation and configuration
  - added AssemblyAI API key to .env.example and CLAUDE.md
  - created implementation plans in .docs/ for speech-to-text and prompt separation
  - documented investigation findings for skip-phase flow and toast system
  - updated CLAUDE.md files across multiple directories with architecture guidance

## 2025-10-13: implemented speech-to-text buffer handling for uncommitted transcripts

- analyzed AssemblyAI WebSocket streaming behavior for handling uncommitted text when user stops recording
  - identified that AssemblyAI buffers partial transcripts until turn confidence threshold is met
  - determined that stopping WebSocket before turn completion loses buffered text
  - proposed solution to delay WebSocket closure to allow final transcript delivery
- implemented delayed WebSocket termination in src/hooks/useSpeechToText.tsx
  - added 500ms delay before sending Terminate message to allow final transcript chunks
  - increased delay to 1500ms after testing showed last words still being cut off
  - implemented Option 2: send explicit Terminate message then wait for SessionTerminated response
  - added state tracking for graceful shutdown sequence
  - ensured WebSocket waits for server acknowledgment before closing connection
- updated voice recording UI component src/components/learning/voice-recording-button.tsx
  - integrated new termination handling with recording button stop logic
  - maintained existing UI state management during shutdown sequence
- documented AssemblyAI streaming behavior and solution approach
  - explained turn-based transcription vs immediate closure trade-offs
  - recommended server acknowledgment pattern for reliable transcript capture

## 2025-10-13: improved learning interface UX with enter-to-send and input availability

- modified input box behavior in learning canvas
  - changed Enter key to send message directly (removed Cmd+Enter requirement)
  - added Shift+Enter for new line input
  - kept input box enabled during answer processing (only disabled submit button)
  - removed pointer/cursor removal from input box on submit
  - allows user to continue typing while waiting for response
- updated src/components/learning/learning-canvas.tsx with new keyboard handling

## 2025-10-13: fixed first question loading indicator timing gap

- fixed loading indicator race condition in LearningCanvas (src/components/learning/learning-canvas.tsx:929)
  - changed isLoading condition to include shouldFetchQuestion flag
  - ensures skeleton shows immediately when fetch triggers, not just when SWR loading state updates
  - eliminates blank screen gap between initialization and question fetch
- enhanced textarea UX during question loading (src/components/learning/learning-canvas.tsx:945-947)
  - added disabled state when no current question
  - updated placeholder to show 'Loading question...' during fetch
  - provides clear visual feedback that system is working

## 2025-10-13: investigated first question loading UX issue

- identified missing loading indicator when starting new course
  - user sees blank screen after initialization while first question loads
  - race condition between setIsInitialized(true) and SWR fetch starting
  - LoadingIndicator exists but isLoadingQuestion state not properly tracked

## 2025-10-13: completed refactor: server-side current concept management for skip phase transitions

- removed client-side currentConcept from learning canvas state management
  - eliminated optional currentConcept prop from LearningCanvas component (src/components/learning/learning-canvas.tsx)
  - removed currentConcept state from learn page component (src/app/(dashboard)/learn/[courseId]/page.tsx)
  - updated all API calls to rely on server-side concept determination
- enhanced skip-phase endpoint with automatic concept selection fallback
  - added logic to select first concept when entering deep learning phase without current concept (src/app/api/courses/[courseId]/skip-phase/route.ts:89-107)
  - implemented proper concept progression on subsequent skips during concept learning phases
  - ensured memorization phase skip correctly advances to next concept
- updated question and answer endpoints to handle server-determined concepts
  - modified question endpoint to fetch current concept from progress tracker (src/app/api/courses/[courseId]/learn/question/route.ts)
  - updated answer endpoint to use server-side concept context (src/app/api/courses/[courseId]/learn/answer/route.ts)
- cleaned up unused code and documentation
  - deleted combined-feedback-question.ts prompt file
  - updated CLAUDE.md files to reflect server-side concept management pattern
  - removed client-side concept tracking from progress sidebar component

## 2025-10-13: fixed drawing-connections phase skip validation bug

- identified root cause: skip-phase endpoint incorrectly validated connections phase questions
  - connections phase uses targetConnection field from course_data.drawing-connections[]
  - validation logic incorrectly checked for targetBackgroundTerm/targetTopic (used by other phases)
  - investigation confirmed connections phase implementation exists but skip validation was broken
- fixed skip-phase validation in src/app/api/courses/[courseId]/skip-phase/route.ts
  - added proper validation for drawing-connections phase using targetConnection
  - preserved existing validation for high-level, concept-learning, and memorization phases
  - updated to handle all 5 phase types correctly
- refactored AI prompt architecture for cleaner separation
  - removed combined-feedback-question.ts (was duplicating feedback/question logic)
  - updated answer/route.ts to use separate feedback and question prompt functions
  - improved streaming flow with parallel AI evaluation
- enhanced progress tracking and UI components
  - added getNextPhase() helper in progress-tracker.ts for phase transition logic
  - updated course-card.tsx and progress-sidebar.tsx with better phase display
  - improved learning-canvas.tsx streaming response handling

## 2025-10-12: Enhanced progress sidebar with visual threshold indicators

- Modified progress-sidebar.tsx to add 60% threshold visualization
  - Added individual threshold lines to each background knowledge progress bar
  - Implemented color-coded indicators: green when progress exceeds 60%, blue when below
  - Extended threshold lines slightly above and below each bar for better visibility
- Updated prompt system documentation and improvements
  - Enhanced AI prompts in backgroundKnowledge.ts, conceptLearning.ts, and flashcard.ts
  - Updated CLAUDE.md in prompts directory with improved guidance
  - Removed deprecated combined-feedback-question.ts prompt
- Improved answer route SSE streaming implementation
  - Added parallel evaluation for feedback and scoring in answer/route.ts
  - Enhanced parallel-evaluator.ts with better error handling
  - Updated CLAUDE.md documentation for answer endpoint flow
- Fixed skip-phase functionality
  - Added proper phase transition logic in skip-phase/route.ts
  - Integrated with phase-manager.ts for state machine compliance
- UI/UX refinements across dashboard components
  - Updated course-card.tsx with improved styling and layout
  - Enhanced dashboard page.tsx with better data handling
  - Improved learn page routing and state management

## 2025-10-12: separated AI prompts for parallel evaluation and removed combined feedback

- removed combined-feedback-question.ts prompt (no longer needed)
  - deleted 235-line combined prompt file
  - removed import from src/ai/prompts/index.ts
- separated scoring and feedback into distinct parallel AI requests
  - enhanced parallel-evaluator.ts to use separate prompts for feedback stream vs score object
  - updated answer route to handle split evaluation flow
  - applied prompting best practices (role definition, explicit instructions, positive framing)
- improved background knowledge prompt in backgroundKnowledge.ts
  - restructured with clear role definition and XML tags
  - added explicit scoring criteria and behavioral expectations
  - removed 'do not include next question' instruction (was causing confusion)
- refined concept learning and flashcard prompts
  - applied consistent prompting patterns across conceptLearning.ts
  - enhanced flashcard.ts with clearer structure
  - added context and motivation to instructions
- enhanced UI components for course progress tracking
  - improved course-card.tsx with better progress visualization
  - updated progress-sidebar.tsx with clearer phase indicators
  - refined dashboard page layout

## 2025-10-12: refactored AI prompts and learning system architecture

- removed combined-feedback-question prompt in favor of split architecture
  - deleted src/ai/prompts/combined-feedback-question.ts (235 lines)
  - updated src/ai/prompts/index.ts to remove combined prompt export
- refactored AI prompt modules for clarity
  - updated src/ai/prompts/backgroundKnowledge.ts (51 line changes)
  - updated src/ai/prompts/conceptLearning.ts (25 line changes)
  - updated src/ai/prompts/memorization/flashcard.ts (16 line changes)
  - removed CLAUDE.md from src/ai/prompts/
- enhanced parallel evaluation system
  - added 73 lines to src/lib/learning/parallel-evaluator.ts
  - improved streaming feedback and scoring logic
  - updated src/app/api/courses/[courseId]/learn/answer/route.ts (37 line changes)
  - updated answer endpoint CLAUDE.md documentation
- improved skip-phase functionality
  - added 7 lines to src/app/api/courses/[courseId]/skip-phase/route.ts
  - updated src/lib/learning/phase-manager.ts (6 line changes)
- updated UI components
  - refactored src/components/dashboard/course-card.tsx (140 line changes)
  - updated src/components/learning/progress-sidebar.tsx (71 line changes)
  - updated src/app/(dashboard)/dashboard/page.tsx (4 line changes)
  - updated src/app/(dashboard)/learn/[courseId]/page.tsx (9 line changes)
- updated documentation