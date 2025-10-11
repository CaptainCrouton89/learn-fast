# Plan: Background Knowledge Phase Refactor

## Summary

**Goal:** Refactor the learning system to introduce a dedicated background knowledge phase with vocabulary and foundational concepts, replacing the generic "high-level" phase.

**Type:** Major Refactor + Feature Enhancement

**Problem:** The current "high-level" phase aggregates topics from ALL concepts, which doesn't align with the intended user experience. Users should first learn essential vocabulary and foundational concepts (background knowledge) before diving into concept-specific learning.

**Key Design Principles:**
- Background knowledge is an **isolated introductory phase** - not integrated with other mechanics
- **Course-level, not concept-level** - shared vocabulary/concepts for the entire course
- **No SM-2 scheduling** - simple comprehension-based progress tracking (0.8 threshold)
- **AI decides entirely** what background knowledge to include (no prescriptive guidance on counts)
- Phase completes when all items reach 0.8 comprehension, then transitions to concept-learning
- Background knowledge items are **never revisited** after the intro phase

---

## Impact Analysis

### ALL Affected Files

**Total:** 30+ files (7 schema/types, 5 core logic, 2 API, 3 prompts, 2 UI, 11+ tests/docs)

### Course Generation Layer (2 files)

**1. `src/types/course.ts:22-31`** - Schema Definition
- **Current:**
  ```typescript
  export const CourseJSONSchema = z.object({
    name: z.string(),
    concepts: z.array(ConceptSchema),
    "drawing-connections": z.array(z.string()),
    metadata: z.object({...}),
  });
  ```
- **Changes:**
  - Add `backgroundKnowledge` field as unified array (required field - breaking change)
  ```typescript
  backgroundKnowledge: z.array(z.object({
    term: z.string(),
    type: z.enum(['vocabulary', 'concept']),
  })),
  ```
- **Call sites:** All API endpoints loading course data (3 locations)

**2. `src/ai/prompts/course-generator.ts:116-138`** - Prompt Template
- **Changes:**
  - Add backgroundKnowledge to output schema documentation
  - Add new `<background-knowledge-requirements>` section (after line 218)
  - AI decides entirely what background knowledge to include (no prescriptive guidance on counts or scaling)
- **Note:** Course generator and API automatically handle new field via schema validation

### Progress Tracking Layer (4 files)

**3. Database Schema** - `course_progress` table
- **Changes:** Add `background_knowledge_progress` JSONB column at course level
  ```sql
  ALTER TABLE course_progress
  ADD COLUMN background_knowledge_progress JSONB DEFAULT '{}'::jsonb;
  ```
- **Note:** Stored alongside `concepts_progress`, NOT within it

**4. `src/types/course.ts`** - Progress Type Definitions
- **New interfaces required:**
  ```typescript
  interface BackgroundKnowledgeProgress {
    term: string;
    type: 'vocabulary' | 'concept';
    currentComprehension: number;
    attempts: BackgroundKnowledgeAttempt[];
  }

  interface BackgroundKnowledgeAttempt {
    question: string;
    userAnswer: string;
    aiResponse: { comprehension: number; response: string };
    timestamp: Date;
  }
  ```
- **Note:** ConceptProgressTracking interface UNCHANGED - background knowledge is course-level

**5. `src/lib/learning/progress-tracker.ts:72-86`** - Initialize Progress
- **Changes:** Initialize course-level backgroundKnowledgeProgress from course.backgroundKnowledge
  ```typescript
  // Initialize course-level background knowledge progress
  const backgroundKnowledgeProgress: Record<string, BackgroundKnowledgeProgress> = {};
  for (const item of course.backgroundKnowledge) {
    backgroundKnowledgeProgress[item.term] = {
      term: item.term,
      type: item.type,
      currentComprehension: 0,
      attempts: [],
    };
  }
  // Store in database at course level, not within concepts_progress
  ```

**6. `src/lib/learning/progress-tracker.ts:88-100`** - Update Progress
- **Changes:** Add handler for background-knowledge question type (accesses course-level progress)
  ```typescript
  if (questionType === 'background-knowledge' && targetBackgroundTerm) {
    updateBackgroundKnowledgeProgress(progressData, targetBackgroundTerm, {...});
  }
  ```
- **New functions required:**
  - `updateBackgroundKnowledgeProgress()` - updates course-level field, not concept-level

**7. `src/lib/learning/phase-manager.ts:79-99`** - Phase Transitions
- **Changes:** Background knowledge phase must complete before concept-learning phase
  ```typescript
  case 'background-knowledge': {
    const unmasteredBackground = getUnmasteredBackgroundKnowledge(...);

    if (unmasteredBackground.length === 0) {
      return { shouldTransition: true, nextPhase: 'concept-learning' };
    }
  }
  ```
- **Note:** Background knowledge is isolated to initialization phase only

### Question Selection & Evaluation (4 files)

**9. `src/lib/learning/types.ts:12-18`** - Question Types
- **Changes:**
  ```typescript
  export type QuestionType =
    | 'background-knowledge'   // Renamed from 'high-level'
    | 'concept'
    | 'flashcard'
    | 'elaboration'
    | 'connection'
    | 'synthesis';
  ```

**10. `src/lib/learning/types.ts:20-28`** - QuestionData
- **Changes:**
  ```typescript
  export interface QuestionData {
    question: string;
    questionType: QuestionType;
    concept?: string;
    targetTopic?: string;
    targetItem?: string;
    targetBackgroundTerm?: string;  // NEW - for background-knowledge questions
    backgroundType?: 'vocabulary' | 'concept';  // NEW - specifies which type
    hint?: string;
    fields?: string[];
  }
  ```

**11. `src/lib/learning/question-selector.ts:17-63`** - Question Selection
- **Lines 28-31:** Update initialization phase to use background knowledge
  ```typescript
  case 'initialization':
    return generateBackgroundKnowledgeQuestion(course, progress, ...);
  ```
- **Lines 33-34:** Rename high-level case to background-knowledge
  ```typescript
  case 'background-knowledge':  // Was 'high-level'
    return generateBackgroundKnowledgeQuestion(course, progress, ...);
  ```
- **New functions required:**
  - `generateBackgroundKnowledgeQuestion()` (replaces generateHighLevelQuestion)
  - `getUnmasteredBackgroundKnowledge()` - returns unmastered items
  - `selectBackgroundKnowledgeQuestion()` - handles both vocabulary and concept types
- **Note:** Background knowledge phase is isolated - not revisited in memorization

**12. `src/lib/learning/parallel-evaluator.ts:173-186`** - Evaluation Prompts
- **Changes:** Update case statements and prompts
  ```typescript
  case 'initialization':
  case 'background-knowledge':  // Was 'high-level'
    return backgroundKnowledgePrompts.evaluationSystem(...);
  ```

### API Endpoints (2 files)

**13. `src/app/api/courses/[courseId]/learn/question/route.ts`**
- **No direct changes** - Uses selectNextQuestion() which handles phases
- **Impact:** Will automatically route to new background knowledge logic

**14. `src/app/api/courses/[courseId]/learn/answer/route.ts:220-231`** - Record Attempts
- **Changes:** Handle background-knowledge question type
  ```typescript
  if (questionData.questionType === "flashcard" && questionData.targetItem) {
    await recordFlashcardAttempt({...});
  } else if (questionData.questionType === "background-knowledge" && questionData.targetBackgroundTerm) {
    await recordBackgroundKnowledgeAttempt({
      ...params,
      term: questionData.targetBackgroundTerm,
      type: questionData.backgroundType!,
    });
  }
  ```
- **Lines 291-306:** Update follow-up question generation
  ```typescript
  case 'background-knowledge':  // Was 'high-level'
    systemPrompt = followUpQuestionPrompts.backgroundKnowledge(...);
  ```

### Prompt System (3 NEW files + 2 updates)

**15. `src/ai/prompts/backgroundKnowledge.ts`** - NEW FILE
- **Purpose:** Replace highLevel.ts with conversational background knowledge prompts
- **Exports:**
  - `questionSystem(term, type)` - Adapts based on type='vocabulary' or 'concept'
  - `evaluationSystem(term, type)` - Open-ended feedback, adapts to type
- **Key features:**
  - More conversational tone ("What are your thoughts on X?")
  - For vocabulary: "In a few words, how would you describe..."
  - For concepts: Exploratory understanding checks (not testing)
  - Single unified prompt that adapts based on type

**16. `src/ai/prompts/followUpQuestion.ts:8-73`** - UPDATE
- **Changes:** Rename case
  ```typescript
  export const followUpQuestionPrompts = {
    backgroundKnowledge: (...) => `...`,  // Renamed from highLevel
    // ... existing: conceptLearning, memorization, connection
  };
  ```

**17. `src/ai/prompts/index.ts`** - UPDATE
- **Changes:** Export new prompt module
  ```typescript
  export * from './backgroundKnowledge';
  ```

### UI Components (2 files)

**18. `src/components/learning/progress-sidebar.tsx:204-210`** - Due Count
- **Changes:** Count background knowledge items due from course-level progress (during background-knowledge phase only)
  ```typescript
  Object.values(courseProgress.backgroundKnowledgeProgress || {}).forEach((bg) => {
    if (bg.currentComprehension < 0.8) {
      dueBackground++;
    }
  });
  ```
- **Note:** Accesses course-level field, not concept-level

**19. `src/components/learning/progress-sidebar.tsx:176-228`** - Mastery Display
- **Changes:** Show background knowledge stats from course-level progress (simple comprehension-based display)
  ```typescript
  let backgroundMastered = 0;
  let totalBackground = Object.keys(courseProgress.backgroundKnowledgeProgress || {}).length;
  Object.values(courseProgress.backgroundKnowledgeProgress || {}).forEach(bg => {
    if (bg.currentComprehension >= 0.8) backgroundMastered++;
  });
  ```
- **Note:** Displays course-level stats, not concept-specific

### Session Memory Validation (1 file)

**20. `src/lib/learning/progress-tracker.ts:131-139`** - Validation
- **Changes:** Make targetTopic conditional
  ```typescript
  if (!targetTopic && questionType !== 'background-knowledge') {
    throw new Error('targetTopic is required for progress tracking (except background-knowledge).');
  }
  ```
- **Session memory storage:**
  ```typescript
  if (questionType === 'background-knowledge') {
    sessionMemory.messages.push(
      { role: 'assistant', content: question, targetBackgroundTerm, backgroundType, messageType: 'question' },
      { role: 'user', content: userAnswer, targetBackgroundTerm, backgroundType, messageType: 'answer' }
    );
  }
  ```

## Current System

### Relevant Files

**Course Schema:**
- `src/types/course.ts:22-33` - CourseJSONSchema definition
- `src/types/course.ts:13-19` - ConceptSchema definition

**Question Selection:**
- `src/lib/learning/question-selector.ts:119-212` - generateHighLevelQuestion()
- `src/lib/learning/question-selector.ts:70-114` - getUnmasteredHighLevelTopics()

**Progress Tracking:**
- `src/types/course.ts:218-224` - ConceptProgressTracking interface
- `src/lib/learning/progress-tracker.ts:72-100` - Progress initialization and updates

**Prompts:**
- `src/ai/prompts/highLevel.ts` - Current high-level prompts
- `src/ai/prompts/course-generator.ts:116-262` - Course generation template

