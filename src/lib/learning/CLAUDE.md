# src/lib/learning

Interactive learning system implementing spaced repetition and adaptive questioning.

## Architecture

**State machine pattern** (`learning-reducer.ts`):
- Single source of truth for learning UI state
- Transitions: loading → question → evaluating → feedback → loading

**Phase progression** (`phase-manager.ts`):
- initialization → high-level → concept-learning → memorization → drawing-connections → complete
- Auto-transitions based on mastery thresholds

## Module Responsibilities

| Module | Purpose |
|--------|---------|
| `types.ts` | All type definitions, SM2_CONFIG constants |
| `learning-reducer.ts` | State machine reducer + actions |
| `phase-manager.ts` | Phase transition logic |
| `question-selector.ts` | Next question selection algorithm |
| `comprehension-evaluator.ts` | Answer evaluation + scoring |
| `sm2-scheduler.ts` | Spaced repetition (SM-2) algorithm |
| `progress-tracker.ts` | Metrics calculation |

## Key Constraints

- **SM2_CONFIG** (types.ts:101): Do not modify without updating requirements doc
- **LearningState** discriminated union: All states must have `status` field
- **Phase transitions**: Must use `phase-manager.ts`, never manual
- **Requirements**: All features map to `.docs/requirements/interactive-learning-requirements.md`

## Patterns

- Pure functions (no side effects in core logic)
- Types imported from `./types` only
- Database types from `@/types/course` (ConceptProgressTracking)
