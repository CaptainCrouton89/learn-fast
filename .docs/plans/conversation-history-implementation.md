# Plan: Add Conversation History to AI Evaluation

## Summary

**Goal:** Enable AI agents to see previous conversation context when evaluating answers and generating questions, matching the reference implementation pattern from `learning-ai`.

**Problem:** Current system stores conversation history in `session_memory` but never passes it to AI evaluation, causing:
- AI cannot reference previous questions when user says "I don't know"
- No contextual feedback building on earlier answers
- Repetitive questions without awareness of covered topics
- Critical bug: conversation roles are swapped in database

---

## Reasoning

**Why this approach:**
- **Evidence from investigation**: Reference implementation (`learning-ai/src/services/ai/generationService.ts:38-43`) shows conversation history is critical for coherent tutoring flow
- **Minimal changes**: Leverages existing `session_memory.messages` storage without schema migration
- **Bug fix included**: Corrects role reversal bug discovered in `progress-tracker.ts:115-116`
- **Backward compatible**: Optional parameter - works with existing empty history
- **Matches AI SDK patterns**: Uses `messages` array format expected by `generateObject()`

---

## Current System

### Key Files

**Backend:**
- `src/lib/learning/comprehension-evaluator.ts:32-61` - Evaluation function (missing conversation history)
- `src/lib/learning/progress-tracker.ts:112-122` - Saves session_memory (**BUG: roles swapped**)
- `src/app/api/courses/[courseId]/learn/route.ts:110-118` - evaluateAnswer call site

**Database:**
- `course_progress.session_memory` - JSONB column with structure:
  ```typescript
  {
    messages: Array<{role: "user" | "assistant", content: string}>,
    context: unknown
  }
  ```
- Rolling window: Last 20 messages (older discarded)

**Prompts:**
- `src/ai/prompts/highLevel.ts:44-133` - Has unused `evaluationPrompt()` with history param
- `src/ai/prompts/conceptLearning.ts:33-112` - Has unused `evaluationPrompt()` with history param
- `src/ai/prompts/combined-feedback-question.ts:1-230` - **Entirely unused** (designed for combined flow)

### Current Data Flow

```
Client submits answer → API route.ts:94
  ↓
evaluateAnswer() (NO history passed) → route.ts:110
  ↓
Builds single prompt with just question + answer → evaluator.ts:46-52
  ↓
AI evaluation (no context)
  ↓
autoSaveProgress() saves to session_memory → route.ts:127
  ↓
⚠️ BUG: Saves with roles reversed → progress-tracker.ts:115-116
```

### Critical Issues

1. **No conversation history in evaluation** - AI lacks context
2. **Role swap bug** - Database stores:
   ```typescript
   { role: 'assistant', content: userAnswer }  // ❌ Wrong
   { role: 'user', content: aiResponse }       // ❌ Wrong
   ```
3. **Question text missing** - Only answers/feedback stored
4. **Prompt files have unused history functions** - evaluationPrompt() never called

---

## New System Design

### Modified Files (3 files)

#### 1. **src/lib/learning/comprehension-evaluator.ts**
**Changes:**
- Add `conversationHistory` optional parameter to `evaluateAnswer()`
- Switch from `prompt` to `messages` array for AI SDK
- Build messages array: system → conversation history → current Q&A
- Pattern matches reference: `learning-ai/src/services/ai/generationService.ts:22-65`

**Integration point:** Already called from route.ts:110

#### 2. **src/app/api/courses/[courseId]/learn/route.ts**
**Changes at line 110-118:**
- Extract conversation history from loaded progress data
- Pass to evaluateAnswer as new parameter
- Use last 10 messages (sliding window like reference)

**Additional changes at line 127-138:**
- Pass `questionData.question` to autoSaveProgress
- Update function signature to include question text
- Ensures complete conversation saved to DB

**Data already available:** `progress.session_memory.messages` loaded at line 66-78

#### 3. **src/lib/learning/progress-tracker.ts**
**Critical bug fix at lines 112-122:**
```typescript
// BEFORE (WRONG):
sessionMemory.messages.push(
  { role: 'assistant', content: userAnswer },
  { role: 'user', content: aiResponse }
);

// AFTER (CORRECT):
sessionMemory.messages.push(
  { role: 'assistant', content: question },  // Question from AI
  { role: 'user', content: userAnswer }      // User's answer
);
```

**Additional changes:**
- Add `question: string` to autoSaveProgress parameters (line 22)
- Save question before answer (proper conversation order)
- Keep 20-message rolling window

### New Data Flow

```
Client submits answer → API route.ts:94
  ↓
Extract conversation history from progress.session_memory → route.ts:110
  ↓
evaluateAnswer({
  question,
  userAnswer,
  conversationHistory: messages.slice(-10)  // ← NEW
  ...
}) → route.ts:115
  ↓
Build messages array:
  [system prompt] +
  [...last 10 history] +  // ← NEW
  [assistant: question] +
  [user: answer]
  ↓
AI evaluation WITH CONTEXT
  ↓
autoSaveProgress({
  question,  // ← NEW
  userAnswer,
  aiResponse,
  ...
}) → route.ts:127
  ↓
✅ Save with correct roles:
   assistant: question
   user: answer
```

### Integration Points

1. **AI SDK compatibility** - Uses `messages` array (standard format)
2. **Existing storage** - No schema changes, uses session_memory JSONB
3. **Prompt compatibility** - Works with current evaluationSystem() prompts
4. **Phase-based prompts** - getEvaluationPrompt() selects correct system message
5. **Rolling window** - Matches reference pattern (last 10 for context, last 20 stored)

---

## Testing Strategy

**Verify conversation flow:**
1. Answer question → Check session_memory has correct roles
2. Say "I don't know" → Verify AI references specific question from history
3. Multi-turn conversation → Confirm AI builds on previous answers
4. New session → Verify empty history works (backward compatible)

**Database validation:**
```sql
SELECT session_memory->'messages'
FROM course_progress
WHERE id = '<test_course_id>';

-- Should see:
-- [{"role": "assistant", "content": "What is..."},
--  {"role": "user", "content": "I think..."}]
```

---

## Success Criteria

- ✅ AI can reference previous questions when user says "I don't know"
- ✅ session_memory stores correct message roles
- ✅ Conversation history includes last 10 messages in evaluation
- ✅ Question text preserved in database
- ✅ No breaking changes to existing sessions
- ✅ Matches reference implementation pattern
