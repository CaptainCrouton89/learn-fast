# answer/route.ts

POST endpoint for submitting answers with streaming SSE feedback.

## Critical Constraints

**Response Format**: Server-Sent Events (SSE), NOT JSON
- Must set `Content-Type: text/event-stream`
- Format: `data: {JSON}\n\n`
- End with: `data: [DONE]\n\n`

**Parallel Evaluation**: Uses `evaluateAnswerParallel()` from `@/lib/learning/parallel-evaluator.ts`
- Starts TWO independent AI calls simultaneously
- Feedback stream (text-delta) and score run in parallel
- Score may arrive before/after/during text streaming

**Phase Validation**: Strict anti-corruption guard (lines 112-147)
- Maps question type to expected phase via `getExpectedPhaseFromQuestion()`
- Special cases:
  - `background-knowledge`: Valid in BOTH `initialization` AND `background-knowledge` phases
  - `synthesis`: Maps to `drawing-connections` phase
- Rejects answers if `questionData.questionType` doesn't match `progress.current_phase`
- Returns `{error, code: "PHASE_MISMATCH"}` 400 status
- Prevents stale question submissions after phase transitions

## 6-Phase Flow

1. **Validate phase** - Reject if question type doesn't match current phase
2. **Start parallel AI calls** - `evaluateAnswerParallel()`
3. **Stream feedback + score** - Send `text-delta` and `score` events independently
4. **Database ops** - `autoSaveProgress()` + `recordFlashcardAttempt()` + phase transition check + streak updates
5. **Generate follow-up** - **ALWAYS** `selectNextQuestion()` THEN stream AI question generation
6. **Send metadata** - `metadata` event with `updatedProgress` + `questionData` + `[DONE]`

## SSE Event Types

```typescript
text-delta: {"type":"text-delta","content":"..."}
score: {"type":"score","score":0.85}
question-delta: {"type":"question-delta","content":"..."}
metadata: {
  "type":"metadata",
  "phase":"concept-learning",
  "transitioned":false,
  "newPhase":null,
  "updatedProgress":{...},
  "questionData":{...}
}
[DONE]: data: [DONE]
```

## Question Type Validation

**Strict required fields per type**:
- `background-knowledge`: `targetBackgroundTerm`, `backgroundType`
- `flashcard`: `targetItem`, `concept`
- `concept/elaboration/connection`: `targetTopic`, `concept`
- `synthesis`: `targetItem` (concept optional, phase: drawing-connections)

Missing fields throw errors (no fallbacks).

## Follow-Up Question Logic

**Two-Step Process (ALL phases)**:
1. `selectNextQuestion()` with fresh DB data + `recentAnswerContext` → returns target (topic/item/term)
2. AI streaming with phase-specific prompt + target from step 1

**Anti-repetition**: Centralized algorithm uses session_memory to avoid repeating questions

**Phase-specific follow-up metadata saved to session_memory**:
- `initialization`/`background-knowledge`: `targetBackgroundTerm`, `backgroundType`
- `high-level`/`concept-learning`: `targetTopic`, `concept`
- `memorization`: `targetItem`, `concept`
- `drawing-connections`: `targetItem` only (synthesis questions, sent as `concept` type in questionData)

## Streak Tracking

**Dual Streak System** (lines 330-389):
- Global streak (`user_streaks` table) - tracks activity across all courses
- Per-course streak (`course_progress.current_course_streak`) - tracks per-course consistency
- Updates on every answer submission
- Uses `calculateStreakUpdate()` from `@/types/streak.ts`
- Non-blocking: errors logged but don't fail answer processing

## Common Mistakes

**❌ Returning JSON**: This is an SSE endpoint
**❌ Awaiting score before streaming**: Both run in parallel
**❌ Not sending [DONE]**: Client waits indefinitely
**❌ Wrong Content-Type**: Must be `text/event-stream`
**❌ Missing required fields**: Throws error, no fallbacks
**❌ Ignoring phase mismatch**: Frontend must refresh on `PHASE_MISMATCH` error
**❌ Manual target selection**: ALWAYS use centralized `selectNextQuestion()` before AI generation
**❌ Synthesis without targetItem**: Drawing-connections phase requires targetItem in questionData
