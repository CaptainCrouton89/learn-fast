# Interactive Learning System - Implementation Plan

**Reference:** @.docs/requirements/interactive-learning-requirements.md
**Status:** Foundation Complete → Ready for Implementation

---

## ✅ Completed: Foundation & Type System

### Type Definitions
- ✅ Created `@/lib/learning/types.ts` with all core types:
  - `QuestionData`, `EvaluationData`, `ConceptStats`, `ProgressMetrics`
  - `LearningState`, `LearningAction` (state machine types)
  - `SM2Config`, `SM2Update` (spaced repetition)
  - `PhaseTransitionCheck`, `SpecialQuestionTrigger`
  - API request/response types

### Service Layer Stubs
- ✅ `@/lib/learning/phase-manager.ts` - Phase transition logic (stubbed)
- ✅ `@/lib/learning/question-selector.ts` - Question selection algorithms (stubbed)
- ✅ `@/lib/learning/comprehension-evaluator.ts` - AI evaluation with gpt-4.1 (stubbed)
- ✅ `@/lib/learning/sm2-scheduler.ts` - SM-2 spaced repetition (fully implemented)
- ✅ `@/lib/learning/progress-tracker.ts` - Progress calculations (stubbed)
- ✅ `@/lib/learning/learning-reducer.ts` - State machine reducer (complete)
- ✅ `@/lib/learning/index.ts` - Barrel export

### Architecture
- ✅ State machine pattern defined (7 states, 9 actions)
- ✅ SM2_CONFIG constants defined per @.docs/requirements (FR-SR-1)
- ✅ All types match database schema in `@/types/course.ts`

---

## 📋 Phase 1: Core Learning Flow (P0 - MVP)

**Requirements:** FR-LF-1 through FR-LF-5 in @.docs/requirements

### 1.1 Learning State Machine
- [ ] Create `@/components/learning/learning-canvas.tsx`
  - [ ] Set up `useReducer` with `learningReducer` from `@/lib/learning`
  - [ ] Implement question loading state
  - [ ] Wire up answer submission flow
  - [ ] Handle all state transitions (loading → question → evaluating → feedback)
  - [ ] Add error boundaries

### 1.2 Question Generation
- [ ] Implement `generateHighLevelQuestion()` in `@/lib/learning/question-selector.ts`
  - [ ] Use `highLevelPrompts` from `@/ai/prompts`
  - [ ] Generate with `streamText` (Vercel AI SDK 5)
- [ ] Implement `generateConceptQuestion()`
  - [ ] Use `conceptLearningPrompts` from `@/ai/prompts`
  - [ ] Return `targetTopic` for progress tracking
- [ ] Implement `selectFlashcardItem()`
  - [ ] Use SM-2 scheduling from `@/lib/learning/sm2-scheduler`
  - [ ] Filter by `successCount < 2`
- [ ] Implement `generateConnectionScenario()`
  - [ ] Use `connectionPrompts` from `@/ai/prompts`

### 1.3 Answer Evaluation
- [ ] Complete `getEvaluationPrompt()` in `@/lib/learning/comprehension-evaluator.ts`
  - [ ] Import prompts: `highLevelPrompts`, `conceptLearningPrompts`, `flashcardPrompts`, `connectionPrompts`
  - [ ] Map phases to evaluation prompts (per FR-LF-3)
  - [ ] Return 0-1 comprehension scores (not 0-5)
- [ ] Test structured output with Zod schema
- [ ] Verify scoring: 0-0.2 (poor) → 0.8-1.0 (mastery)

### 1.4 Progress Auto-Save
- [ ] Implement `autoSaveProgress()` in `@/lib/learning/progress-tracker.ts`
  - [ ] Load progress from Supabase
  - [ ] Update `concepts_progress` JSONB
  - [ ] Update `performance.comprehension_scores[]`
  - [ ] Update `session_memory.messages` (last 20)
  - [ ] Set `last_accessed_at` timestamp
- [ ] Implement `updateTopicProgress()` helper
- [ ] Test auto-save after each Q&A

### 1.5 API Route
- [ ] Create `@/app/api/courses/[courseId]/learn/route.ts`
- [ ] Implement POST handler:
  - [ ] Action: `get-question` → call `selectNextQuestion()`
  - [ ] Action: `submit-answer` → call `evaluateAnswer()` + `autoSaveProgress()`
  - [ ] Check phase transition after answer
  - [ ] Stream evaluation response

**Success Criteria:**
- ✅ User answers questions and receives AI feedback
- ✅ Progress saves automatically to database
- ✅ Comprehension scores recorded

---

## 📋 Phase 2: Phase Transitions & SM-2 (P0 - Critical)

**Requirements:** FR-PT-1, FR-PT-2, FR-PT-3, FR-SR-1, FR-SR-2, FR-SR-3 in @.docs/requirements

### 2.1 Phase Transition Logic
- [ ] Implement `calculateAverageComprehension()` in `@/lib/learning/phase-manager.ts`
  - [ ] Get topics from `course.concepts[].high-level`
  - [ ] Average `topicProgress[topic].currentComprehension`
- [ ] Implement `getUnmasteredTopics()`
  - [ ] Filter topics with comprehension < 1.0 (per FR-PT-2)
- [ ] Implement `getUnmasteredItems()`
  - [ ] Filter items with successCount < 2 (per FR-PT-2)
- [ ] Implement `checkConnectionsComplete()`
- [ ] Complete `checkPhaseTransition()` for all phases:
  - [ ] `high-level → concept-learning` at 0.7 avg comprehension
  - [ ] `concept-learning → memorization` at 1.0 all topics
  - [ ] `memorization → next concept` or `drawing-connections`
  - [ ] `drawing-connections → complete`
- [ ] Implement `recordComprehensionAndCheckTransition()`
  - [ ] Auto-update `current_phase` in Supabase

### 2.2 SM-2 Spaced Repetition
- [x] `updateSM2Schedule()` - COMPLETE
- [x] `calculateNewEaseFactor()` - COMPLETE
- [x] `calculateInterval()` - COMPLETE
- [x] `selectNextFlashcardItem()` - COMPLETE
- [ ] Implement `recordFlashcardAttempt()` in `@/lib/learning/sm2-scheduler.ts`
  - [ ] Load progress from Supabase
  - [ ] Increment `globalPositionCounter` (per FR-SR-3)
  - [ ] Call `updateSM2Schedule()`
  - [ ] Append to `itemsProgress[item].attempts[]`
  - [ ] Save updated `concepts_progress`
- [ ] Test position-based scheduling
- [ ] Verify overdue items prioritized

**Success Criteria:**
- ✅ Phases auto-transition at thresholds
- ✅ Flashcards scheduled optimally
- ✅ Items appear in priority order

---

## 📋 Phase 3: Special Questions & UI (P1 - High)

**Requirements:** FR-LF-4, FR-UX-1, FR-UX-2, FR-PR-2 in @.docs/requirements

### 3.1 Special Question Triggers
- [ ] Implement `determineSpecialQuestion()` in `@/lib/learning/question-selector.ts`
  - [ ] Comprehension ≤ 0.4: Elaboration (40%) or High-Level (20%)
  - [ ] Comprehension ≥ 0.8: Connection (30%) or High-Level (20%)
  - [ ] Comprehension 0.4-0.8: High-Level (20%)
- [ ] Implement `getStrugglingItems()` (avg comprehension ≤ 0.4)
- [ ] Implement `generateSpecialQuestion()`
  - [ ] Elaboration: `@/ai/prompts/memorization/elaboration.ts`
  - [ ] Connection: `@/ai/prompts/memorization/connectionQuestion.ts`
  - [ ] High-level: `@/ai/prompts/memorization/conceptAwareHighLevel.ts`

### 3.2 UI Components - Learning Canvas
- [ ] `@/components/learning/learning-canvas.tsx`
  - [ ] Set up useReducer
  - [ ] Render based on `state.status`
  - [ ] Handle loading/error states
- [ ] `@/components/learning/question-card.tsx`
  - [ ] Display question by type
  - [ ] Optional hint section
  - [ ] Phase indicator
- [ ] `@/components/learning/answer-input.tsx`
  - [ ] Textarea with character count
  - [ ] Submit button
  - [ ] Validation (min length)
- [ ] `@/components/learning/evaluation-card.tsx`
  - [ ] Comprehension score (0-100%)
  - [ ] AI feedback streaming
  - [ ] Continue button
- [ ] `@/components/learning/action-bar.tsx`
  - [ ] Submit, Skip, Hint, "I Don't Know" buttons

### 3.3 UI Components - Sidebar & Header
- [ ] `@/components/learning/concept-sidebar.tsx`
  - [ ] Phase badge
  - [ ] Concept list
  - [ ] Session stats
- [ ] `@/components/learning/concept-card.tsx`
  - [ ] Circular progress ring
  - [ ] Topic progress bars
  - [ ] Due flashcards badge
  - [ ] Click to jump
- [ ] `@/components/learning/learning-header.tsx`
  - [ ] Course title
  - [ ] Phase indicator
  - [ ] Progress bar
  - [ ] Back button

### 3.4 Progress Visualization
- [ ] Implement `calculateConceptMastery()` in `@/lib/learning/progress-tracker.ts`
- [ ] Implement `countDueFlashcards()`
- [ ] Implement `calculateOverallProgress()`
- [ ] Add circular progress component (shadcn or custom)
- [ ] Phase transition celebration modal

**Success Criteria:**
- ✅ Special questions trigger strategically
- ✅ UI polished and responsive
- ✅ Progress clearly visible

---

## 📋 Phase 4: Navigation & Controls (P1 - High)

**Requirements:** FR-LF-5 in @.docs/requirements

### 4.1 Skip Functionality
- [ ] Implement skip logic in `@/lib/learning/learning-reducer.ts`
  - [ ] Update `nextDuePosition = currentPosition + 2`
  - [ ] Save to database
- [ ] Implement skip concept
  - [ ] Mark all items skipped
  - [ ] Add to review queue

### 4.2 "I Don't Know" Feature
- [ ] Implement handler
  - [ ] Show explanation immediately
  - [ ] Record comprehension = 0
  - [ ] Update SM-2 with interval = 1
- [ ] Create explanation modal/card

### 4.3 Hint System
- [ ] Generate hints per question type
- [ ] Display in question-card
- [ ] Track in session memory

### 4.4 Concept Navigation
- [ ] Implement concept jump
  - [ ] Update `current_concept` in database
  - [ ] Load new questions
- [ ] Optional: Prerequisite locks

**Success Criteria:**
- ✅ Skip and navigate freely
- ✅ Skipped items return in review
- ✅ "I don't know" helpful

---

## 📋 Phase 5: Mobile & Accessibility (P2)

**Requirements:** FR-UX-3, FR-UX-4 in @.docs/requirements

### 5.1 Responsive Design
- [ ] Mobile: Bottom drawer sidebar
- [ ] Tablet: Slide-out sidebar
- [ ] Touch targets ≥ 48px
- [ ] Test: iPhone, Android, iPad

### 5.2 Accessibility
- [ ] Keyboard nav:
  - [ ] Enter: Submit/Continue
  - [ ] Ctrl+Enter: Submit from textarea
  - [ ] Escape: Close modals
  - [ ] Ctrl+H: Hint
  - [ ] Ctrl+S: Skip
- [ ] Screen reader announcements
- [ ] Focus management
- [ ] WCAG AA (4.5:1 contrast)
- [ ] Skip links
- [ ] Reduced motion

**Success Criteria:**
- ✅ Works all device sizes
- ✅ Fully keyboard accessible
- ✅ Lighthouse audit passes

---

## 🔧 Technical Debt & Testing

### Database
- [ ] Verify `concepts_progress` structure matches types
- [ ] Add index on `course_progress.course_id`
- [ ] Test large JSONB performance

### AI Prompts
- [ ] Review all 13 files in `@/ai/prompts/`
- [ ] Ensure 0-1 scoring (not 0-5)
- [ ] Test with various user levels

### Error Handling
- [ ] Try/catch in all async functions
- [ ] Error boundary components
- [ ] Retry logic for API failures

### Testing
- [ ] Unit: SM-2, phase logic, state reducer
- [ ] Integration: Question flow, evaluation, auto-save
- [ ] E2E: Full learning session, skip/resume, navigation

---

## 📁 Reference Files

**Created:**
- `@/lib/learning/types.ts` - All type definitions
- `@/lib/learning/learning-reducer.ts` - State machine
- `@/lib/learning/phase-manager.ts` - Phase transitions
- `@/lib/learning/question-selector.ts` - Question algorithms
- `@/lib/learning/comprehension-evaluator.ts` - AI evaluation
- `@/lib/learning/sm2-scheduler.ts` - Spaced repetition
- `@/lib/learning/progress-tracker.ts` - Metrics
- `@/lib/learning/index.ts` - Exports

**Existing:**
- `@/types/course.ts` - Course & progress types
- `@/ai/prompts/` - 13 AI prompt files
- `@/app/(dashboard)/learn/[courseId]/page.tsx` - Learn page
- `@.docs/requirements/interactive-learning-requirements.md` - Full spec

**Reference Implementation:**
- `/Users/silasrhyneer/Code/learning-ai/src/services/` - Proven patterns
- `/Users/silasrhyneer/Code/learning-ai/src/phases/` - Phase logic
