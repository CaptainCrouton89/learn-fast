---
created: 2025-10-09T22:16:40.064Z
last_updated: 2025-10-11T21:14:10.601Z
---
## 2025-10-11: fixed concept-topic tracking bug in answer scoring

- investigated and fixed critical bug where all answers were incorrectly updating diffusion concept scores instead of the actual question's target concept
  - root cause: answer/route.ts was using hardcoded 'diffusion' concept instead of extracting actual target from question metadata
  - impacted SM-2 scheduling and progress tracking across all learning phases
  - question/route.ts correctly tracked lastAskedQuestions with proper concept/topic data
  - answer/route.ts failed to use this metadata when updating progress
- implemented comprehensive fix across scoring and progress tracking system
  - updated src/app/api/courses/[courseId]/learn/answer/route.ts to extract concept/topic from question metadata
  - enhanced src/lib/learning/progress-tracker.ts with explicit concept/topic parameters in updateProgress()
  - added validation to ensure concept/topic are always provided from question context
  - maintained backward compatibility for drawing-connections phase (uses 'diffusion' concept)
- improved question selection and metadata tracking
  - updated src/lib/learning/question-selector.ts to include concept/topic in all question metadata
  - enhanced src/app/api/courses/[courseId]/learn/question/route.ts with better lastAskedQuestions tracking
  - added concept/topic fields to QuestionMetadata type in src/lib/learning/types.ts
  - ensured all phases (high-level, concept-learning, memorization) properly track target concept/topic
- enhanced progress sidebar and UI components
  - updated src/components/learning/progress-sidebar.tsx to display per-concept mastery progress
  - improved concept list UI with better visual hierarchy and progress indicators
  - added topic-level progress tracking within each concept section
  - enhanced learning canvas to handle new metadata structure

## 2025-10-11: debugged and fixed learning system question fetching and topic selection issues

- fixed double question fetch on course load by implementing SWR for question endpoint
  - migrated from direct fetch to useCourseQuestion hook in src/lib/swr/hooks.ts
  - updated src/components/learning/learning-canvas.tsx to use SWR pattern
  - prevented duplicate fetches through SWR's built-in deduplication
- fixed foundational phase topic selection algorithm in src/lib/learning/question-selector.ts
  - identified issue: topic selection was scoring by earliest_next_review (SM-2) instead of mastery level
  - updated selectFoundationalTopic to prioritize topics with lowest accuracy scores
  - added fallback to least-recently-asked topic when all topics have similar mastery
  - ensured diverse topic coverage by tracking last_asked timestamps
- enhanced question selection logging and diagnostics
  - added detailed console logging for topic scores and selection rationale
  - implemented server-side debugging in src/app/api/courses/[courseId]/learn/question/route.ts
  - added progress tracking validation in question endpoint
- updated API endpoints to follow Next.js 15 best practices
  - ensured proper async/await patterns in route handlers
  - maintained streaming SSE response format for answer endpoint
  - verified progress tracker integration with phase manager
- verified database schema and RLS policies
  - confirmed course_progress table structure supports concept-level tracking
  - validated concepts_progress JSONB format with mastery scores and SM-2 state
  - checked session_memory conversation history storage

## 2025-10-11: refactor: enhance learning system with topic-level progress tracking and improved question selection

- Enhanced progress tracking system with topic-level granularity
  - Updated progress-tracker.ts with topic mastery tracking (correct/incorrect counts per topic)
  - Modified course_progress.concepts_progress schema to include topic-level data
  - Added functions to calculate topic mastery percentages and readiness
- Improved question selection algorithm
  - Updated question-selector.ts to prioritize least-mastered topics within concepts
  - Added topic-aware question selection for high-level and concept-learning phases
  - Implemented fallback logic when no unmastered topics remain
- Enhanced API endpoints with topic tracking
  - Modified answer/route.ts to track topic correctness in database
  - Updated question/route.ts to include current topic in question metadata
  - Added topic information to SSE response events
- Updated UI components to display topic progress
  - Enhanced progress-sidebar.tsx to show per-topic mastery percentages
  - Added topic breakdown visualization in learning interface
  - Updated dashboard/page.tsx with folder organization support
- Added folder organization system
  - Created folder-related UI components (folder-sidebar.tsx, folder-breadcrumb.tsx, etc.)
  - Added folder API endpoints for CRUD operations
  - Updated course-card.tsx with move and delete functionality
- Improved SWR data fetching hooks
  - Added useCourses, useCourse, useProgress hooks in lib/swr/hooks.ts
  - Implemented mutation helpers for course operations
  - Enhanced type safety with proper TypeScript types
- Updated documentation
  - Added folder-organization-spec.md feature specification
  - Created fix-concept-topic-tracking.md and fix-phase-transition-threshold.md plans
  - Updated CLAUDE.md files in learning components

## 2025-10-11: debugged foundational phase question selection and duplicate API calls

- fixed duplicate question fetching on course load
  - identified React StrictMode double-mounting causing two API calls
  - added request deduplication via in-memory cache with 100ms window in src/app/api/courses/[courseId]/learn/question/route.ts
  - implemented cache cleanup to prevent memory leaks
- resolved foundational phase topic repetition bug
  - discovered selectFoundationalQuestion() was using lowest concept score instead of lowest topic score within concepts
  - refactored to track per-topic scores within each concept's topics_progress in src/lib/learning/question-selector.ts
  - updated progress tracking to store topic-level SM-2 state in concepts_progress JSONB
  - modified answer endpoint to update topic scores after each answer in src/app/api/courses/[courseId]/learn/answer/route.ts
- enhanced progress tracking system
  - added getTopicProgress() and updateTopicProgress() functions to src/lib/learning/progress-tracker.ts
  - implemented topic-level mastery tracking within concepts
  - updated CourseProgress type to include topics_progress structure in src/types/course.ts
- improved debugging workflow
  - used parallel agent execution to investigate codebase while setting up browser tools
  - leveraged SQL tools to inspect course_progress database state
  - validated fix by checking organelles topic scoring behavior

## 2025-10-11: debugged duplicate question fetching and topic selection issues

- identified and investigated two critical bugs in learning system
  - duplicate question fetching when course first loads (frontend making 2 requests)
  - questions focusing on highest-scored topic instead of lowest-scored topics
- conducted parallel investigation using multiple specialized agents
  - agent_012268: investigated backend question API race conditions and session_memory concurrency issues
  - agent_807373: analyzed frontend SWR hooks and duplicate request patterns
  - agent_345816: searched for missing SWR hooks for question fetching
  - agent_063955: investigated topic selection algorithm in question-selector.ts
- root cause analysis findings
  - duplicate fetching: missing useQuestion SWR hook causing manual fetch calls without deduplication
  - topic selection bug: question-selector.ts using MAX score instead of MIN for foundational phase (src/lib/learning/question-selector.ts:73)
  - race condition: concurrent requests modifying session_memory without optimistic locking (question/route.ts:250-265)
  - placeholder handling gap: window between placeholder creation and replacement allows duplicate generation
- implemented fixes for topic selection algorithm
  - corrected foundational phase to select MIN scored topics instead of MAX
  - enhanced logging in question-selector.ts for debugging topic selection
  - updated progress-tracker.ts to improve topic mastery calculations
- enhanced SWR hooks system in src/lib/swr/hooks.ts
  - added useQuestion hook with SWR deduplication for GET /api/courses/[courseId]/learn/question
  - improved error handling and type safety across all hooks
  - documented missing hooks for answer submission (SSE streaming incompatible with SWR)
- improved question and answer API endpoints
  - enhanced request logging with correlation tracking in question/route.ts
  - improved session_memory handling and phase transition logic
  - updated SSE streaming in answer/route.ts with better error handling
- updated progress tracking and phase management
  - refined concept progress calculations in src/lib/learning/progress-tracker.ts
  - improved phase transition thresholds in src/lib/learning/phase-manager.ts
  - enhanced topic mastery scoring for better question selection
- documentation updates
  - updated src/components/learning/CLAUDE.md with debugging findings
  - updated src/lib/learning/CLAUDE.md with algorithm fixes
  - enhanced .docs/api-testing-guide.md with testing procedures

## 2025-10-11: refactor learning system to track topics and concepts separately

- Enhanced progress tracking to distinguish between concepts and topics
  - Modified src/lib/learning/progress-tracker.ts to track topic-level mastery within concepts
  - Updated question selector in src/lib/learning/question-selector.ts to use topic-based selection
  - Added topic tracking to concepts_progress JSONB structure in course_progress table
- Improved API endpoints for learning flow
  - Enhanced src/app/api/courses/[courseId]/learn/question/route.ts with topic-aware question generation
  - Updated src/app/api/courses/[courseId]/learn/answer/route.ts to handle topic progress updates
  - Modified src/app/api/courses/[courseId]/skip-phase/route.ts to properly handle phase transitions
- Updated UI components for better progress visualization
  - Refactored src/components/learning/progress-sidebar.tsx to display topic-level progress
  - Enhanced src/app/(dashboard)/dashboard/page.tsx with improved course listing
  - Updated src/components/dashboard/course-card.tsx for better course status display
- Refined phase management and parallel evaluation
  - Updated src/lib/learning/phase-manager.ts with topic-aware phase transitions
  - Modified src/lib/learning/parallel-evaluator.ts for improved scoring
  - Added SWR hooks in src/lib/swr/hooks.ts for client-side data fetching
- Updated type definitions and documentation
  - Enhanced src/types/course.ts with topic-related types
  - Updated CLAUDE.md files in src/lib/learning/ and src/components/learning/ with new patterns
  - Added testing documentation to .docs/api-testing-guide.md

## 2025-10-11: refactored learning system with concept/topic-level progress tracking

- Enhanced progress tracking with concept and topic-level granularity
  - Added topic_mastery map to concepts_progress in src/lib/learning/progress-tracker.ts
  - Implemented updateTopicMastery() for SM-2 state per topic in src/lib/learning/progress-tracker.ts:150
  - Enhanced getNextQuestion() to use topic-level data in src/lib/learning/question-selector.ts
- Improved question/answer API endpoints with topic tracking
  - Updated question endpoint to include conceptName and topicIdentifier in src/app/api/courses/[courseId]/learn/question/route.ts
  - Modified answer endpoint to track concept and topic in progress updates in src/app/api/courses/[courseId]/learn/answer/route.ts
- Updated UI components with concept/topic awareness
  - Enhanced progress sidebar to display concept and topic information in src/components/learning/progress-sidebar.tsx
  - Added concept/topic fields to LearningSession type in src/types/course.ts
- Added SWR mutation hooks for data fetching
  - Implemented useCourses, useCreateCourse, useDeleteCourse hooks in src/lib/swr/hooks.ts
  - Updated dashboard page to use SWR hooks in src/app/(dashboard)/dashboard/page.tsx

## 2025-10-11: debugged duplicate question loading and organelle question repetition

- identified and fixed duplicate network calls causing questions to load twice on page load
  - modified src/app/api/courses/[courseId]/learn/question/route.ts to prevent duplicate question generation
  - added deduplication logic in question endpoint
- diagnosed issue with highest-scored foundational concept (organelles) being repeatedly selected
  - used SQL queries to investigate course_progress.concepts_progress JSONB data
  - analyzed question-selector.ts logic for concept selection
  - identified that high scores were not properly excluding concepts from selection pool
- updated question selection algorithm in src/lib/learning/question-selector.ts
  - modified concept filtering to properly exclude mastered concepts
  - adjusted scoring logic to prevent repetition of high-performing concepts
- enhanced progress tracking in src/lib/learning/progress-tracker.ts
  - improved concept mastery state updates
  - refined SM-2 scheduling integration with concept selection
- used browser tools with Chrome debugging to analyze network traffic
  - monitored API calls to /learn/question endpoint
  - confirmed duplicate request pattern on initial page load

## 2025-10-11: fixed folder selector dropdown selection bug

- identified root cause: CommandItem's onSelect receives normalized lowercase value instead of original path
  - shadcn/ui Command component normalizes values for matching
  - caused selected folder path to not match actual folder paths
- updated folder-selector.tsx:135 to use option.path directly instead of selectedValue parameter

## 2025-10-11: implemented complete folder organization system for dashboard

- Backend Implementation
  - created src/types/folder.ts with folder types and validation schemas
  - implemented GET /api/folders returning hierarchical folder tree
  - implemented POST /api/folders with validation (max 50 folders, max depth 3)
  - implemented DELETE /api/folders with cascading delete of courses within
  - implemented PATCH /api/courses/[courseId]/move for moving courses between folders
  - updated src/app/api/courses/generate/route.ts to accept directoryPath parameter
  - added SWR hooks in src/lib/swr/hooks.ts: useFolders(), useCreateFolder(), useDeleteFolder(), useMoveCourse()
- Frontend UI Components
  - created src/components/dashboard/folder-sidebar.tsx with tree view and expand/collapse
  - created src/components/dashboard/folder-breadcrumb.tsx for navigation path display
  - created src/components/dashboard/create-folder-dialog.tsx with validation
  - created src/components/dashboard/delete-folder-dialog.tsx with cascade warning
  - created src/components/dashboard/folder-selector.tsx dropdown component
  - created src/components/dashboard/move-course-dialog.tsx for moving courses
- Dashboard Integration
  - integrated folder sidebar into src/app/(dashboard)/dashboard/page.tsx
  - added breadcrumb navigation above search bar
  - implemented folder-based course filtering
  - updated course-card.tsx with 'Move to Folder' option
  - updated create-course-wizard.tsx to pre-select current folder
- Bug Fixes and Type Safety
  - fixed Next.js 15 async params compatibility across API routes
  - fixed TutorMessage schema in src/types/course.ts to include all required fields
  - fixed null path handling in folders API
  - fixed missing lastReviewPosition field in src/lib/learning/progress-tracker.ts
- Known Issues
  - duplicate key error with '/' path - root folder appearing twice in sidebar
  - new folders not appearing in sidebar after creation despite success message
  - folder counter not updating correctly after folder creation

## 2025-10-11: refactor learning system with concept/topic tracking and fixed phase transitions

- Enhanced progress tracking with granular concept/topic state management
  - Updated src/lib/learning/progress-tracker.ts with separate concept-level and topic-level progress tracking
  - Added topic mastery thresholds (0.7 for high-level, 0.8 for memorization)
  - Implemented proper SM-2 state initialization per topic
  - Added concept completion logic based on all topics reaching mastery
- Fixed phase transition logic and thresholds
  - Updated src/lib/learning/phase-manager.ts with correct phase transition thresholds
  - Fixed concept-learning phase to require 80% concept completion (was checking topics incorrectly)
  - Fixed memorization phase to require 70% memorization mastery (not 80%)
  - Corrected drawing-connections phase to check actual questions answered vs total