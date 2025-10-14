---
created: 2025-10-09T22:16:40.064Z
last_updated: 2025-10-14T19:10:59.442Z
archive: .claude/memory/archive.jsonl
---
## 2025-10-14: reorganized documentation structure from .docs/ to docs/

- moved all documentation from .docs/ to docs/ directory (removed dot prefix)
  - deleted 85 files from .docs/ (31,233 total line deletions)
  - recreated key documentation in docs/ with updated structure
  - added docs/charter.md defining project overview, scope, and objectives
  - added docs/product-requirements.md for feature tracking
- cleaned up extensive investigation and planning documentation
  - removed historical investigation docs (phase-transitions, session-memory bugs, skip-phase analysis)
  - removed implementation summaries and validation reports
  - removed extensive prompt-inspiration examples and TypeScript prompt files
  - streamlined to focus on current active documentation
- updated CLAUDE.md references
  - updated src/ai/prompts/CLAUDE.md to reference new docs/ structure
  - updated src/components/learning/CLAUDE.md with new paths
  - updated src/lib/learning/CLAUDE.md documentation references
- added new database features
  - added streak tracking types in src/types/streak.ts
  - added streak_days column to database schema (src/types/database.types.ts:43)
  - created streak card component (src/components/dashboard/streak-card.tsx)
  - added user API endpoints (src/app/api/user/)
- updated .mcp.json and .env.example with new configuration
  - modified MCP server configuration
  - added NEXT_PUBLIC_ASSEMBLYAI_API_KEY to environment example

## 2025-10-14: implemented streak tracking system for learning app

- added database schema for streak tracking
  - created user_streaks table with current_streak, longest_streak, last_activity_date columns
  - created course_streaks table for per-course streak tracking
  - added UTC timestamp tracking for accurate date-based streak calculations
- updated backend APIs to track streaks on answer submission
  - modified src/app/api/courses/[courseId]/learn/answer/route.ts to update streaks after each answer
  - modified src/app/api/courses/[courseId]/learn/question/route.ts to return streak data
  - implemented logic to increment streaks for consecutive days, reset if missed days
- created streak display UI components
  - added src/components/dashboard/streak-card.tsx with fire emoji visual
  - integrated streak card into dashboard at src/app/(dashboard)/dashboard/page.tsx
  - displays current streak, longest streak, and encouraging messages
- added SWR hooks for client-side streak data fetching
  - created useStreakData hook in src/lib/swr/hooks.ts
  - added streak types to src/types/streak.ts
- updated database types and environment configuration
  - regenerated src/types/database.types.ts with new streak tables
  - documented NEXT_PUBLIC_ASSEMBLYAI_API_KEY in .env.example

## 2025-10-14: reorganized documentation structure

- moved .docs/ → docs/ directory for standard convention
  - migrated all documentation files to new docs/ location
  - removed old .docs/ directory entirely
- updated CLAUDE.md references and cross-references
  - updated src/ai/prompts/CLAUDE.md with new paths
  - updated src/components/learning/CLAUDE.md documentation references
  - updated src/lib/learning/CLAUDE.md with corrected paths
- added docs/charter.md and docs/product-requirements.md
  - created new organizational documentation files
- updated database schema in src/types/database.types.ts
  - added streak tracking types
  - added user profile fields
- enhanced progress tracking features
  - added streak card component in src/components/dashboard/streak-card.tsx
  - added streak types in src/types/streak.ts
  - updated dashboard page with streak display
  - updated progress sidebar with improved topic tracking
- improved learning system features
  - enhanced message stream component with better AI feedback handling
  - improved learning canvas with refined state management
  - updated question selector with better topic tracking logic
  - enhanced course generator prompts for better AI responses
- updated API routes
  - enhanced answer route with improved phase transition handling
  - improved question route with better error handling
  - refined skip-phase route logic
- added SWR hooks in src/lib/swr/hooks.ts for streak data fetching
- updated .env.example with NEXT_PUBLIC_ASSEMBLYAI_API_KEY
- updated .mcp.json configuration

## 2025-10-14: major documentation restructure and feature updates

- restructured documentation from .docs/ to docs/ directory
  - moved all feature docs, plans, investigations, and requirements
  - updated CLAUDE.md references throughout codebase
  - added docs/charter.md and docs/product-requirements.md
- updated learning system components
  - enhanced learning-canvas.tsx with improved state management
  - added streaming support in message-stream.tsx
  - improved progress-sidebar.tsx with better UI feedback
- refined AI prompts and course generation
  - updated course-generator.ts with improved prompt structure
  - enhanced prompts CLAUDE.md with better guidance
- improved phase management
  - updated skip-phase route with better validation
  - enhanced question selector with deterministic selection
  - added phase transition metadata to question route
- database and configuration updates
  - updated database.types.ts with new schema
  - added NEXT_PUBLIC_ASSEMBLYAI_API_KEY to .env.example
  - updated .mcp.json configuration

## 2025-10-14: migrated documentation from .docs/ to docs/ directory

- deleted 44 documentation files from .docs/ (investigations, plans, requirements, validation)
  - removed investigation docs: phase-transitions, evaluation-system, question-generation, session-memory-timing-bug, etc.
  - removed plan docs: speech-to-text-implementation, swr-migration, background-knowledge-refactor, etc.
  - removed requirements: interactive-learning-requirements, speech-to-text-requirements, skip-phase-fix-requirements
- created new docs/charter.md and docs/product-requirements.md (consolidated documentation)
- updated CLAUDE.md files with consolidated guidance
  - src/ai/prompts/CLAUDE.md: updated prompt generation guidance
  - src/components/learning/CLAUDE.md: updated component patterns
  - src/lib/learning/CLAUDE.md: updated learning system patterns
- updated course generator prompts in src/ai/prompts/course-generator.ts
- enhanced learning canvas UI in src/components/learning/learning-canvas.tsx
- improved progress sidebar in src/components/learning/progress-sidebar.tsx
- added message streaming support in src/components/learning/message-stream.tsx
- updated question selector logic in src/lib/learning/question-selector.ts
- improved skip-phase endpoint in src/app/api/courses/[courseId]/skip-phase/route.ts
- added NEXT_PUBLIC_ASSEMBLYAI_API_KEY to .env.example
- updated database types in src/types/database.types.ts
- updated MCP configuration in .mcp.json

## 2025-10-14: cleaned up legacy documentation files

- removed 44 legacy documentation files from .docs/ directory
  - deleted investigation docs (consolidated-findings.md, course-manager.md, evaluation-system.md, phase-transitions.md, question-generation.md, synthesis-evaluation-phases.md, synthesis-questions-state.md, and 15 others)
  - deleted implementation docs (skip-phase-final-validation.md, skip-phase-fix-summary.md)
  - deleted plan docs (background-knowledge-refactor.md, conversation-history-implementation.md, swr-migration-complete.md, and 20 others)
  - deleted requirements docs (interactive-learning-requirements.md, skip-phase-fix-requirements.md, speech-to-text-requirements.md)
  - deleted validation docs (speech-to-text-validation.md)
- updated CLAUDE.md files with current architecture guidance
  - updated src/ai/prompts/CLAUDE.md with prompt engineering patterns
  - updated src/components/learning/CLAUDE.md with component structure
  - updated src/lib/learning/CLAUDE.md with learning system internals
- enhanced course generation and phase management
  - modified src/ai/prompts/course-generator.ts with improved generation logic
  - updated src/app/api/courses/[courseId]/skip-phase/route.ts with better phase transition handling
  - refined src/lib/learning/question-selector.ts for more deterministic selection
- improved UI components
  - enhanced src/components/learning/learning-canvas.tsx with reorganized imports and cleaner structure
  - updated src/components/learning/message-stream.tsx with additional streaming features
  - refined src/components/learning/progress-sidebar.tsx with better progress visualization
- updated configuration and types
  - added NEXT_PUBLIC_ASSEMBLYAI_API_KEY to .env.example
  - updated .mcp.json configuration
  - added new fields to src/types/database.types.ts
  - enhanced src/lib/learning/test-fixtures.ts
- added src/app/api/courses/[courseId]/learn/question/route.ts improvements

## 2025-10-14: improved input focus UX in learning canvas

- added click handler to inner flex div to focus textarea when clicked anywhere inside the input container
  - clicking anywhere in the input area now focuses the text input
  - cursor shows text I-beam throughout the entire clickable area

## 2025-10-14: cleaned up documentation and refined learning system

- removed 45 outdated documentation files from .docs/ (~17,500 lines)
  - deleted implementation notes (skip-phase validation)
  - removed investigation files (phase transitions, evaluation system, question generation, etc.)
  - cleaned up plan documents (SWR migration, speech-to-text, background knowledge refactor)
  - removed requirements and validation docs
- updated AI prompt system in src/ai/prompts/
  - modified CLAUDE.md with new guidance
  - refined course-generator.ts prompts
- enhanced learning components in src/components/learning/
  - updated learning-canvas.tsx with improved interaction
  - added features to message-stream.tsx
  - refined progress-sidebar.tsx display
- improved phase management and question selection
  - updated skip-phase/route.ts endpoint logic
  - refined question-selector.ts algorithm in src/lib/learning/
  - added test fixtures and updated CLAUDE.md guidance
- updated database types in src/types/database.types.ts
  - added 10 new lines of type definitions
- added new environment variable to .env.example
- updated .mcp.json configuration

## 2025-10-14: massive documentation cleanup and codebase reorganization

- deleted 45 documentation files totaling ~17,000 lines (investigations, plans, requirements, validations)
  - removed obsolete investigation docs (phase-transitions.md, synthesis-evaluation-phases.md, question-selection-flow.md, etc.)
  - removed completed implementation plans (speech-to-text, SWR migration, skip-phase fixes, etc.)
  - removed outdated requirements docs (interactive-learning, speech-to-text, skip-phase-fix)
- updated CLAUDE.md files for improved guidance
  - src/ai/prompts/CLAUDE.md: updated AI prompt engineering guidelines
  - src/components/learning/CLAUDE.md: refreshed learning UI component guidelines
  - src/lib/learning/CLAUDE.md: updated core learning system guidelines
- refactored course generation and phase management
  - src/ai/prompts/course-generator.ts: improved course generation logic (71 line changes)
  - src/app/api/courses/[courseId]/skip-phase/route.ts: enhanced skip-phase handling (74 line changes)
  - src/app/api/courses/[courseId]/learn/question/route.ts: minor question route improvements
- improved learning UI components
  - src/components/learning/learning-canvas.tsx: reorganized imports and code structure (153 line changes)
  - src/components/learning/progress-sidebar.tsx: enhanced progress display (147 line changes)
- updated learning system core logic
  - src/lib/learning/question-selector.ts: improved question selection algorithm (45 line changes)
  - src/lib/learning/test-fixtures.ts: added test fixture
- database and configuration updates
  - src/types/database.types.ts: added 10 lines of new type definitions
  - .env.example: added new environment variable
  - .mcp.json: updated MCP configuration
- cleaned up .claude/memory/history.md with 486 line changes

## 2025-10-14: cleaned up documentation directory and consolidated learning system context

- deleted 44 obsolete documentation files from .docs/ (investigations, plans, requirements, validations)
  - removed completed implementation plans (speech-to-text, SWR migration, phase transitions)
  - removed investigation files (phase transitions, question generation, evaluation system)
  - removed validation files (speech-to-text validation)
  - removed requirements files (interactive learning, skip-phase, speech-to-text)
- updated CLAUDE.md files to reflect current system state
  - updated src/ai/prompts/CLAUDE.md with current prompt documentation
  - updated src/components/learning/CLAUDE.md with current UI component patterns
  - updated src/lib/learning/CLAUDE.md with current learning system architecture
- updated database schema in src/types/database.types.ts (10 lines)
  - added new fields to support template-based flashcard questions
- refactored learning system components
  - updated src/components/learning/learning-canvas.tsx (153 lines changed)
  - updated src/components/learning/progress-sidebar.tsx (147 lines changed)
  - updated src/lib/learning/question-selector.ts (45 lines changed)
  - updated src/app/api/courses/[courseId]/learn/question/route.ts (8 lines)
  - updated src/app/api/courses/[courseId]/skip-phase/route.ts (74 lines)
- updated course generation system in src/ai/prompts/course-generator.ts (71 lines changed)
- added NEXT_PUBLIC_ASSEMBLYAI_API_KEY to .env.example for speech-to-text support
- updated .mcp.json configuration (2 lines changed)

## 2025-10-14: massive documentation cleanup and codebase refinements

- deleted 44 documentation files from .docs/ (investigation, plans, requirements, validation, implementation subdirectories)
  - removed completed implementation plans and investigations
  - removed completed validation reports
  - removed obsolete architecture documentation
- updated CLAUDE.md files across multiple directories
  - src/ai/prompts/CLAUDE.md - updated AI prompting guidelines
  - src/components/learning/CLAUDE.md - updated learning component patterns
  - src/lib/learning/CLAUDE.md - updated learning system documentation
- enhanced course generation and phase management
  - src/ai/prompts/course-generator.ts - improved course generation logic
  - src/app/api/courses/[courseId]/skip-phase/route.ts - enhanced skip phase handling
  - src/app/api/courses/[courseId]/learn/question/route.ts - improved question generation
- refined learning UI components
  - src/components/learning/learning-canvas.tsx - reorganized imports and improved structure
  - src/components/learning/progress-sidebar.tsx - enhanced progress tracking display