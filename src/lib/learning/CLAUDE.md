# src/lib/learning

Interactive learning system implementing spaced repetition and adaptive questioning.

## Architecture

**Pure function library** - All core logic is side-effect free:
- No direct database calls (handled by API layer)
- No UI state management (handled by `learning-reducer.ts` in UI layer)
- Deterministic algorithms for testing

**Phase progression** (`phase-manager.ts`):
- initialization → high-level → concept-learning → memorization → drawing-connections → complete
- Auto-transitions based on mastery thresholds

**Parallel evaluation** (`parallel-evaluator.ts`):
- Dual AI calls: streamText (feedback ~200ms) + generateObject (score ~1-2s)
- Both use identical conversation history and evaluation prompts
- Used by answer endpoint for streaming SSE responses

## Module Responsibilities

| Module | Purpose |
|--------|---------|
| `types.ts` | All type definitions, SM2_CONFIG constants |
| `phase-manager.ts` | Phase transition logic |
| `question-selector.ts` | Next question selection algorithm per phase |
| `parallel-evaluator.ts` | Dual AI calls (feedback stream + score promise) |
| `sm2-scheduler.ts` | Spaced repetition (SM-2) algorithm |
| `progress-tracker.ts` | Progress metrics + auto-save to database |
| `learning-reducer.ts` | UI state machine (loading → question → evaluating → feedback) |
| `test-fixtures.ts` | Shared test data for unit tests |

## Key Constraints

- **SM2_CONFIG** (types.ts:102): Do not modify without updating requirements doc
- **Phase transitions**: Must use `phase-manager.ts`, never manual
- **Evaluation prompts**: Reuse from `@/ai/prompts` (highLevelPrompts, conceptLearningPrompts, flashcardPrompts)
- **Requirements**: All features map to `.docs/requirements/interactive-learning-requirements.md`

## Patterns

- Pure functions (no side effects in core logic)
- Types imported from `./types` only
- Database types from `@/types/course` (ConceptProgressTracking)
