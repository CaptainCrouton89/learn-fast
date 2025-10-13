# src/lib/learning

Pure function library for interactive learning with spaced repetition. No side effects - all database calls handled by API layer.

## Phase Progression

6-phase state machine (managed by `phase-manager.ts`):
- initialization → background-knowledge → concept-learning → memorization → drawing-connections → complete
- Background-knowledge: Requires 0.6 comprehension on all terms before advancing
- Concept-learning: Requires 0.8 comprehension on all topics before advancing to memorization
- Memorization: Requires 2 successful recalls per item before moving to next concept

## Question Types

**Background knowledge** (no `conceptName`):
- `background-knowledge` type with `targetBackgroundTerm` + `backgroundType` (vocabulary|concept)
- Course-level tracking in `background_knowledge_progress` field
- Asked during initialization and background-knowledge phases

**Concept-scoped** (require `conceptName`):
- `concept`, `flashcard`, `elaboration`, `connection`, `synthesis`
- Per-concept tracking in `concepts_progress[conceptName]`
- Topics/items must be initialized before selection (strict validation)

## Question Selection

**Background-knowledge phase** (`question-selector.ts`):
- Prioritizes unstarted items over low-scoring started items
- Anti-repetition: Filters last asked term when alternatives exist
- Selects random item from worst 3 available

**Concept-learning phase** (`question-selector.ts`):
- Deterministic: Always picks weakest unmastered topic (< 0.8 comprehension)
- Anti-repetition: Filters last 3 topics when alternatives exist
- Throws error if topics uninitialized or all mastered

**Memorization phase**:
- SM-2 scheduling based on `nextDuePosition` vs `globalPositionCounter`
- Prioritizes most overdue items first

## Core Modules

| Module | Purpose |
|--------|---------|
| `types.ts` | All types, SM2_CONFIG constants, QuestionType enum |
| `phase-manager.ts` | Phase transition logic with mastery thresholds |
| `question-selector.ts` | Deterministic question selection per phase |
| `parallel-evaluator.ts` | Dual AI calls with separate prompts (feedback stream + score promise) |
| `sm2-scheduler.ts` | Spaced repetition (SM-2) algorithm |
| `progress-tracker.ts` | Progress updates + initialization functions for topics/items/background |

## Critical Rules

- **Separate prompts**: `parallel-evaluator.ts` uses different prompts for feedback streaming vs scoring
- **Strict validation**: `autoSaveProgress()` throws on missing required fields (no fallbacks)
- **Session memory**: Must have `messages` array with `targetTopic`/`targetBackgroundTerm`/`targetItem` metadata
- **Topic initialization**: Call `initializeConceptTopics()` when transitioning to concept-learning
- **Item initialization**: Call `initializeConceptItems()` when transitioning to memorization
- **No SM2_CONFIG changes** without updating requirements doc
- **Phase transitions** via `phase-manager.ts` only (never manual)
