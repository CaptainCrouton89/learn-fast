---
created: 2025-10-09T22:16:40.064Z
last_updated: 2025-10-10T06:30:18.595Z
---
## 2025-10-10: Investigated high-level phase comprehension scoring system

- Analyzed whether high-level phase uses topic comprehension scores for question selection
  - Found high-level phase currently selects questions from ALL topics regardless of comprehension (question-selector.ts:64-98)
  - Confirmed concept-learning phase DOES filter by comprehension < 1.0 (question-selector.ts:119-123)
  - Discovered existing plan document detailing exact implementation approach (.docs/plans/high-level-comprehension-based-questions.md)
  - Verified topic progress tracking infrastructure exists but is not used during high-level phase
- Mapped complete data flow from questions to comprehension storage
  - Question generation: generateHighLevelQuestion() ignores progress parameter (question-selector.ts:64-98)
  - Answer evaluation: parallel-evaluator.ts extracts comprehension score (0-1) and optional targetTopic
  - Progress storage: autoSaveProgress() ONLY updates topicProgress for 'concept' questions, NOT 'high-level' (progress-tracker.ts:83-94)
  - Topic comprehension: updateTopicProgress() uses EMA algorithm (30% new, 70% old) but never called for high-level phase
  - Phase transition: checkPhaseTransition() calculates average comprehension from topicProgress (phase-manager.ts:42-53)
- Identified critical gap: high-level phase doesn't update or use topic comprehension
  - High-level questions generated from all topics without filtering (no comprehension awareness)
  - Topic comprehension NOT saved during high-level phase due to questionType check (progress-tracker.ts:83)
  - Results in repetitive questions on mastered topics and insufficient focus on weak areas
  - Concept-learning phase already solves this with unmasteredTopics filtering pattern

## 2025-10-10: refactored learning API from monolithic to split endpoint architecture

- split learning API into separate endpoints
  - created src/app/api/courses/[courseId]/learn/question/route.ts for GET next question
  - created src/app/api/courses/[courseId]/learn/answer/route.ts for POST answer with streaming
  - deleted monolithic src/app/api/courses/[courseId]/learn/route.ts (264 lines)
  - implemented 6-phase streaming flow: parallel AI calls → feedback stream → score → DB ops → follow-up question → metadata
- enhanced AI prompting system with best practices
  - updated src/ai/prompts/CLAUDE.md with comprehensive prompting guidelines
  - refactored src/ai/prompts/conceptLearning.ts with role-based prompting and XML structure
  - refactored src/ai/prompts/highLevel.ts with explicit instructions and context
  - refactored src/ai/prompts/memorization/flashcard.ts with positive framing
  - created src/ai/prompts/combined-feedback-question.ts and followUpQuestion.ts for new split architecture
- improved learning evaluation and progress tracking
  - enhanced src/lib/learning/comprehension-evaluator.ts with parallel AI evaluation
  - created src/lib/learning/parallel-evaluator.ts for concurrent feedback/scoring
  - created src/lib/learning/streaming-evaluator.ts for SSE response handling
  - updated src/lib/learning/progress-tracker.ts for split endpoint compatibility
- updated frontend learning interface
  - refactored src/components/learning/learning-canvas.tsx to consume split endpoints
  - enhanced src/components/learning/message-stream.tsx with improved SSE handling
  - added support for streaming feedback, scores, and follow-up questions
- updated project documentation
  - expanded CLAUDE.md with split API architecture details and SSE format specs
  - added API testing guide in .docs/api-testing-guide.md
  - documented 6-phase answer endpoint flow and server-side conversation history pattern
- removed deprecated files
  - deleted src/lib/ai/course-generator.ts (46 lines)
  - deleted src/lib/ai/learning-tutor.ts (37 lines)

## 2025-10-10: identified learning assistant rendering and prompt labeling issues

- User reported two issues with assistant responses in course chat:
  - Markdown not rendering properly in real-world connection explanations
  - Unwanted 'Real-world connection:' label appearing in responses (prompting issue)
- Affected files include:
  - src/ai/prompts/conceptLearning.ts (prompt structure)
  - src/components/learning/message-stream.tsx (markdown rendering)
  - src/components/learning/learning-canvas.tsx (UI updates)

## 2025-10-10: implemented comprehension score gradient visualization

- added gradient color system for comprehension scores in assistant responses
  - configured blue (low) to green (high) gradient with 10% intervals
  - updated message-stream.tsx with gradient styling logic
  - modified learning-canvas.tsx to display comprehension feedback
- enhanced AI prompt system for learning interactions
  - refactored conceptLearning.ts with improved prompting logic
  - updated highLevel.ts and flashcard.ts prompt structures
  - added new prompt files: combined-feedback-question.ts and followUpQuestion.ts
- restructured learning API endpoints
  - removed monolithic src/app/api/courses/[courseId]/learn/route.ts
  - created separate answer/ and question/ endpoint directories
  - implemented parallel-evaluator.ts and streaming-evaluator.ts for better evaluation flow
- improved comprehension evaluation system
  - enhanced src/lib/learning/comprehension-evaluator.ts with 133+ line changes
  - updated progress-tracker.ts and related tests
  - refined evaluation scoring logic
- dependency updates
  - added 2 new packages to package.json
  - updated pnpm-lock.yaml with 724 new lines

## 2025-10-10: refactored /learn endpoint architecture and planned parallel AI processing

- planned refactor of /learn endpoint from action-based payload to separate endpoints
  - separate endpoints for different learning actions instead of single endpoint with action discriminator
  - implement parallel AI processing: streamText for response + generateObject for comprehension scoring
  - add follow-up question generation using new streamText call with specialized system prompt
  - conversation history to be fetched server-side from database
- reviewed existing code changes in working tree
  - deleted src/app/api/courses/[courseId]/learn/route.ts (264 lines removed)
  - updated src/components/learning/learning-canvas.tsx with significant enhancements
  - modified comprehension evaluator in src/lib/learning/comprehension-evaluator.ts
  - updated AI prompts across multiple files (conceptLearning.ts, highLevel.ts, flashcard.ts)
  - deleted legacy AI utilities (course-generator.ts, learning-tutor.ts)

## 2025-10-10: refactored learning prompt system and API route architecture

- restructured AI prompts in src/ai/prompts/
  - updated CLAUDE.md with refined prompt engineering guidelines
  - refactored conceptLearning.ts and highLevel.ts prompts
  - modified flashcard.ts memorization prompts
  - added index.ts for centralized prompt exports
- overhauled learn API route in src/app/api/courses/[courseId]/learn/route.ts
  - expanded from ~140 to ~273 lines with enhanced logic
  - improved request handling and response streaming
- enhanced comprehension evaluation in src/lib/learning/comprehension-evaluator.ts
  - added ~133 lines of new evaluation logic
  - improved assessment capabilities
- updated learning UI in src/components/learning/learning-canvas.tsx
- refined progress tracking in src/lib/learning/progress-tracker.ts and tests
- removed deprecated AI modules
  - deleted src/lib/ai/course-generator.ts
  - deleted src/lib/ai/learning-tutor.ts
- updated CLAUDE.md project instructions

## 2025-10-10: refactored AI prompts and learning evaluation system

- restructured AI prompt system in src/ai/prompts/
  - updated conceptLearning.ts with improved prompts
  - revised highLevel.ts prompt structure
  - modified flashcard.ts memorization prompts
  - added documentation in CLAUDE.md
- enhanced learning API route in src/app/api/courses/[courseId]/learn/route.ts
  - improved streaming evaluation logic
  - better error handling and response formatting
- improved comprehension evaluator in src/lib/learning/comprehension-evaluator.ts
  - added more robust evaluation methods
  - enhanced feedback generation
- updated progress tracking in src/lib/learning/progress-tracker.ts
  - refined tracking logic
  - added tests in progress-tracker.test.ts
- cleaned up unused AI utilities
  - removed src/lib/ai/course-generator.ts
  - removed src/lib/ai/learning-tutor.ts
- updated learning canvas UI in src/components/learning/learning-canvas.tsx

## 2025-10-10: refactor: implement streaming evaluation for faster UI feedback

- refactored comprehension evaluator to support streaming responses
  - added evaluateAnswerStream() function that returns textStream and scorePromise
  - enables immediate UI feedback while score calculation happens in parallel
  - integrated conversation history context (last 10 messages) into evaluation
  - switched from prompt-based to messages-based AI SDK pattern
- redesigned learning API route for streaming architecture
  - refactored POST /api/courses/[courseId]/learn/route.ts to use streaming evaluation
  - separated streaming response (Phase 1) from database operations (Phase 2)
  - extracted conversation history from session_memory for context-aware evaluations
  - ensures all DB writes complete before streaming starts
- updated UI components to handle streaming responses
  - modified learning-canvas.tsx to process streamed evaluation feedback
  - added support for progressive response rendering
- refactored AI prompts for improved evaluation quality
  - restructured conceptLearning.ts prompts for clearer evaluation criteria
  - updated highLevel.ts prompts with better context handling
  - improved flashcard.ts prompts for more accurate memorization assessment
  - added combined-feedback-question.ts for unified question generation
- enhanced progress tracking system
  - updated progress-tracker.ts to handle streaming evaluation results
  - added test cases in progress-tracker.test.ts for new patterns
  - improved session memory structure for conversation history
- cleaned up deprecated code
  - removed src/lib/ai/course-generator.ts (46 lines)
  - removed src/lib/ai/learning-tutor.ts (37 lines)
  - consolidated AI logic into prompt modules
- updated documentation
  - revised CLAUDE.md with streaming architecture notes
  - updated src/ai/prompts/CLAUDE.md with new prompt patterns

## 2025-10-10: implemented parallel streaming evaluation with immediate feedback

- Created streaming evaluation system for instant AI feedback
  - Added streaming-evaluator.ts with evaluateAnswerStream() function
  - Implemented parallel streamText() for feedback and generateObject() for scoring
  - Both AI calls use same conversation context and prompt selection logic
  - Returns ReadableStream for text + Promise for score to enable independent timing
- Refactored API route to support SSE streaming with parallel operations
  - Modified submit-answer action in src/app/api/courses/[courseId]/learn/route.ts
  - Stream starts immediately (~200ms) sending text-delta events as AI generates
  - Score arrives independently (1-2s) via separate score event
  - Database operations and next question generation occur after both AI calls complete
  - Added structured SSE event types: text-delta, score, metadata, [DONE]
- Enhanced client-side learning canvas for streaming display
  - Updated src/components/learning/learning-canvas.tsx to handle SSE events
  - Text feedback displays incrementally as stream arrives
  - Score updates independently when available
  - Next question loads only after all operations complete
- Improved AI prompt system architecture
  - Refactored src/ai/prompts/conceptLearning.ts with clearer structure
  - Enhanced src/ai/prompts/highLevel.ts with better role definitions
  - Updated src/ai/prompts/memorization/flashcard.ts for consistency
  - Added documentation to src/ai/prompts/CLAUDE.md
- Updated comprehension evaluator with better error handling
  - Enhanced src/lib/learning/comprehension-evaluator.ts
  - Added fallback score (0.5) for failed score generation
  - Improved error messages and logging
- Cleaned up obsolete AI service files
  - Removed src/lib/ai/course-generator.ts (unused)
  - Removed src/lib/ai/learning-tutor.ts (replaced by new system)

## 2025-10-10: refactored AI prompts and learning system architecture

- reorganized AI prompt system
  - combined feedback/question prompts into single file (combined-feedback-question.ts)
  - updated conceptLearning.ts, highLevel.ts, and flashcard.ts prompt structures
  - updated CLAUDE.md with new AI interaction guidelines
- removed deprecated AI modules
  - deleted src/lib/ai/course-generator.ts
  - deleted src/lib/ai/learning-tutor.ts
- enhanced learning evaluation and progress tracking
  - updated comprehension-evaluator.ts with improved evaluation logic
  - enhanced progress-tracker.ts and added tests
  - updated learn route to integrate new prompt system
- identified conversation history storage issue
  - discovered messages stored in browser localStorage (key: 'messages-{courseId}')
  - database session_memory only used as fallback
  - clearing database doesn't clear browser cache

## 2025-10-10: implemented conversation history context for learning evaluations

- added conversation_history field to course_progress table
  - stores array of {role, content, timestamp} messages in JSONB column
  - enables AI to use full conversation context when evaluating answers
  - migration added default empty array for existing records
- updated comprehension-evaluator.ts to accept and use conversation history
  - added conversationHistory parameter to evaluateAnswer()
  - formats history as 'User: ...' / 'AI: ...' messages in prompt
  - provides context for follow-up questions and progressive difficulty
- modified progress-tracker.ts to manage conversation history
  - saveProgress() now accepts and saves conversation_history array
  - loads conversation history when fetching progress
  - maintains message history across learning sessions
- updated learning API route to pass conversation history through evaluation flow
  - extracts conversationHistory from request body in /api/courses/[courseId]/learn/route.ts
  - passes history to evaluateAnswer() for context-aware evaluation
  - saves updated history back to database via progress-tracker
- refactored AI prompts to use conversation history context
  - updated conceptLearning.ts, highLevel.ts, and flashcard.ts prompts
  - added conversation history section to all evaluation prompts
  - enables AI to reference previous interactions when generating feedback
- removed deprecated AI utility files
  - deleted src/lib/ai/course-generator.ts (unused)
  - deleted src/lib/ai/learning-tutor.ts (consolidated into prompts)

## 2025-10-10: refactored AI prompt system for consistent feedback patterns