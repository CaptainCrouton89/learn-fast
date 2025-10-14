# src/lib/learning

Pure function library for interactive learning with spaced repetition. No side effects - all database calls handled by API layer.

## Phase Progression

5-phase state machine (managed by `phase-manager.ts`):
- initialization → high-level → concept-learning → memorization → drawing-connections → complete
- Background-knowledge: Requires 0.8 comprehension on all terms before advancing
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

**Flashcard questions** (memorization phase):
- Template-based with field hints from `concept.memorize.fields`
- Format: "What can you tell me about X? Focus on: field1, field2, ..."
- Falls back to generic question if no fields defined

## Question Selection

**Background-knowledge phase** (`question-selector.ts`):
- PRIORITY: Unstarted items always take precedence over low-scoring started items
- Selects random item from worst 3 available
- Anti-repetition: Filters last asked term when alternatives exist

**Concept-learning phase** (`question-selector.ts`):
- Deterministic: Always picks weakest unmastered topic (< 0.8 comprehension)
- Anti-repetition: Filters last 3 topics when alternatives exist
- Throws error if topics uninitialized or all mastered

**Memorization phase** (`question-selector.ts`):
- SM-2 scheduling based on `nextDuePosition` vs `globalPositionCounter`
- Prioritizes most overdue items first
- Validates items are initialized (throws if not)
- Special questions (elaboration/connection/integration) when triggered by performance

## Core Modules

| Module | Purpose |
|--------|---------|
| `types.ts` | All types, SM2_CONFIG constants, QuestionType enum |
| `phase-manager.ts` | Phase transition logic with mastery thresholds |
| `question-selector.ts` | Question selection per phase with anti-repetition + template-based flashcards |
| `parallel-evaluator.ts` | Dual AI calls with separate prompts (feedback stream + score promise) |
| `sm2-scheduler.ts` | Spaced repetition (SM-2) algorithm |
| `progress-tracker.ts` | Progress updates + initialization functions for topics/items/background |

## Critical Rules

- **Anti-repetition**: Background uses last 1 term, concept-learning uses last 3 topics
- **Priority logic**: Unstarted background items always selected before low-scoring started items
- **Separate prompts**: `parallel-evaluator.ts` uses different prompts for feedback streaming vs scoring
- **Strict validation**: `autoSaveProgress()` throws on missing required fields (no fallbacks)
- **Item validation**: Memorization throws error if items uninitialized
- **Session memory**: Must have `messages` array with `targetTopic`/`targetBackgroundTerm`/`targetItem` metadata
- **Topic initialization**: Call `initializeConceptTopics()` when transitioning to concept-learning
- **Item initialization**: Call `initializeConceptItems()` when transitioning to memorization
- **No SM2_CONFIG changes** without updating requirements doc
- **Phase transitions** via `phase-manager.ts` only (never manual)
