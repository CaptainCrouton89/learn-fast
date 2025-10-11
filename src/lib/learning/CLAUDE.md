# src/lib/learning

Interactive learning system implementing spaced repetition and adaptive questioning.

## Architecture

**Pure function library** - All core logic is side-effect free:
- No direct database calls (handled by API layer)
- No UI state management (handled by `learning-reducer.ts` in UI layer)
- Deterministic algorithms for testing

**Phase progression** (`phase-manager.ts`):
- initialization → background-knowledge → concept-learning → memorization → drawing-connections → complete
- Background-knowledge requires 0.8 comprehension threshold on all items
- Concept-learning requires 1.0 (100%) mastery on all topics
- Auto-transitions based on mastery thresholds

**Parallel evaluation** (`parallel-evaluator.ts`):
- Dual AI calls: streamText (feedback ~200ms) + generateObject (score ~1-2s)
- Both use identical conversation history and evaluation prompts
- Used by answer endpoint for streaming SSE responses

## Question Types

Two distinct question categories with different validation rules:

**Concept-scoped questions** (require `conceptName`):
- `concept`, `flashcard`, `elaboration`, `connection`, `synthesis`
- Progress tracked per-concept in `concepts_progress[conceptName]`

**Background knowledge questions** (no `conceptName`):
- `background-knowledge` type with `targetBackgroundTerm` + `backgroundType` (vocabulary|concept)
- Course-level tracking in `background_knowledge_progress` field

## Module Responsibilities

| Module | Purpose |
|--------|---------|
| `types.ts` | All type definitions, SM2_CONFIG constants, QuestionType enum |
| `phase-manager.ts` | Phase transition logic (background-knowledge requires 0.8 comprehension threshold) |
| `question-selector.ts` | Next question selection algorithm per phase |
| `parallel-evaluator.ts` | Dual AI calls (feedback stream + score promise) |
| `sm2-scheduler.ts` | Spaced repetition (SM-2) algorithm |
| `progress-tracker.ts` | Progress metrics + auto-save (validates question type, throws on missing fields) |
| `learning-reducer.ts` | UI state machine (loading → question → evaluating → feedback) |
| `test-fixtures.ts` | Shared test data for unit tests |

## Key Constraints

- **SM2_CONFIG** (types.ts:104): Do not modify without updating requirements doc
- **Phase transitions**: Must use `phase-manager.ts`, never manual
- **Evaluation prompts**: Reuse from `@/ai/prompts` (backgroundKnowledgePrompts, conceptLearningPrompts, flashcardPrompts)
- **Progress validation**: `autoSaveProgress()` throws on missing required fields (no fallbacks)
- **Session memory validation**: Must have `messages` array with `targetTopic`/`targetBackgroundTerm` metadata (strict validation)
- **Requirements**: All features map to `.docs/requirements/interactive-learning-requirements.md`

## Patterns

- Pure functions (no side effects in core logic)
- Types imported from `./types` only
- Database types from `@/types/course` (ConceptProgressTracking, BackgroundKnowledgeProgress)
- Strict validation with early errors (no `any`, no fallbacks)
