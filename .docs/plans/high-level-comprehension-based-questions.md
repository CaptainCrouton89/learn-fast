# Plan: High-Level Phase Comprehension-Based Question Selection

## Summary

**Goal:** Enable the high-level learning phase to adaptively focus questions on topics with low comprehension scores, matching the intelligent targeting already implemented in concept-learning phase.

**Type:** Enhancement

**Problem:** Currently, high-level phase questions are selected from ALL topics regardless of user comprehension. This means the system may repeatedly ask about topics the user already understands (0.8+ comprehension) while neglecting topics where they struggle (0.0-0.2 comprehension). The concept-learning phase already solves this problem by filtering `unmasteredTopics` (comprehension < 1.0), but high-level phase doesn't use this pattern.

---

## Reasoning

**Why this approach:**

1. **Reuses proven pattern** - concept-learning phase (question-selector.ts:117-123) already implements topic filtering by comprehension score. We extend this exact pattern to high-level phase.

2. **Infrastructure already exists** - TopicProgress tracking (course.ts:197-201), EMA comprehension updates (progress-tracker.ts:163-169), and phase transition thresholds (phase-manager.ts:42-53) all work with topic-level comprehension. We just need to USE this data in question selection.

3. **Minimal code changes** - Only 3 critical files need modification: question-selector.ts (add filtering), progress-tracker.ts (handle high-level question type), and highLevel.ts prompts (accept unmastered topics parameter).

4. **Backward compatible** - Fallback logic handles existing progress records with no high-level topic data by using all topics as default.

5. **AI already identifies topics** - The evaluation system (parallel-evaluator.ts:14-17) returns `targetTopic` in ScoreSchema. We just need to ensure this is populated for high-level questions.

**Alternatives considered:**

- **Alternative 1: Random topic selection** - Rejected because it's inefficient and doesn't leverage the comprehensive topic progress tracking already in place.

- **Alternative 2: Global topic filtering across all phases** - Rejected as overengineering. High-level and concept-learning phases have different goals (broad overview vs deep mastery), so they need different comprehension thresholds (0.7 vs 1.0).

- **Alternative 3: Weight topics by inverse comprehension** - Rejected for MVP. Current binary filter (mastered/unmastered) is simpler and matches existing patterns. Could revisit for advanced features.

---

## Impact Analysis

### ALL Affected Files

**Files requiring changes:** 6 files total

#### Core Logic Changes (3 files - Critical Priority)

**src/lib/learning/question-selector.ts:64-98**
- Add `getUnmasteredHighLevelTopics()` helper function (similar to phase-manager.ts:148-158 pattern)
- Modify `generateHighLevelQuestion()` to filter topics by comprehension < 0.7 (matches phase transition threshold)
- Set `targetTopic` in returned QuestionData for progress tracking
- Fallback to all topics when no progress data exists

**src/lib/learning/progress-tracker.ts:82-94**
- Extend condition from `questionType === 'concept'` to include `questionType === 'high-level'`
- Ensures topic progress is updated for high-level questions (currently only updates for concept-learning)
- Critical for closing the feedback loop: questions → answers → comprehension → filtered questions

**src/ai/prompts/highLevel.ts:1-42, 44-107**
- Optional: Add `unmasteredTopics` parameter to `questionSystem()` and `evaluationSystem()`
- Include unmastered topics in prompt context so AI can emphasize weak areas
- Pattern already exists in conceptLearning.ts:38-96

#### Integration Enhancement (3 files - Medium Priority)

**src/ai/prompts/followUpQuestion.ts:10-54**
- Add `unmasteredTopics` parameter to `highLevel()` function
- Pass filtered topics so follow-up questions stay focused on weak areas
- Already implemented for `conceptLearning()` function (line 59-103)

**src/app/api/courses/[courseId]/learn/answer/route.ts:269-278**
- Calculate `unmasteredHighLevelTopics` before follow-up question generation
- Pass to `followUpQuestionPrompts.highLevel()` call
- Pattern already exists for concept-learning at lines 258-262

**src/lib/learning/parallel-evaluator.ts:139-193**
- Verify `targetTopic` is extracted from AI response for high-level questions
- May need prompt enhancement to ensure AI identifies which topic was addressed
- ScoreSchema already includes optional targetTopic (line 17)

### Call Sites and Dependencies

**question-selector.ts usage:**
- Called by: `src/app/api/courses/[courseId]/learn/question/route.ts:79-80`
- Impact: None (API contract unchanged, still returns QuestionData)

**progress-tracker.ts usage:**
- Called by: `src/app/api/courses/[courseId]/learn/answer/route.ts:290-314`
- Impact: None (function signature unchanged)

**highLevel.ts prompts usage:**
- Used by: `question-selector.ts:75-79` (questionSystem)
- Used by: `comprehension-evaluator.ts:199-204` (evaluationSystem)
- Impact: Backward compatible (new parameter optional with default)

### Ripple Effects

**Changes that will cascade:**

1. **Topic comprehension now updates during high-level phase**
   - Effect: `concepts_progress.topicProgress` will have data even before concept-learning phase
   - Benefit: More accurate phase transition (avg comprehension calculation has more data points)
   - Files affected: Database records, phase-manager.ts calculations

2. **AI evaluation must identify targetTopic for high-level questions**
   - Effect: Evaluation prompts need explicit instruction to identify which topic was addressed
   - Benefit: More precise progress tracking, better question targeting
   - Files affected: highLevel.ts evaluation prompt, parallel-evaluator.ts score extraction

3. **Follow-up questions become more targeted**
   - Effect: Within same learning session, questions progressively focus on weak areas
   - Benefit: Faster comprehension improvement, less repetition of mastered topics
   - Files affected: answer/route.ts follow-up generation

### Breaking Changes

**None.** All changes are backward compatible:

- New `getUnmasteredHighLevelTopics()` function handles missing progress data by returning all topics
- Progress tracker condition extends existing logic (OR clause, not replacement)
- Prompt parameter additions are optional with sensible defaults
- Existing API contracts remain unchanged

---

## Current System

### Relevant Files

**Question Selection:**
- `src/lib/learning/question-selector.ts:64-98` - Generates high-level questions from ALL topics (no filtering)
- `src/lib/learning/question-selector.ts:103-156` - Concept-learning questions (✅ filters unmasteredTopics)
- `src/lib/learning/phase-manager.ts:148-158` - Helper: `getUnmasteredTopics()` (reusable pattern)

**Progress Tracking:**
- `src/lib/learning/progress-tracker.ts:22-143` - Main `autoSaveProgress()` function
- `src/lib/learning/progress-tracker.ts:82-94` - Question type switch (only handles 'concept')
- `src/lib/learning/progress-tracker.ts:148-170` - `updateTopicProgress()` with EMA algorithm
- `src/types/course.ts:197-201` - TopicProgress interface definition

**Evaluation System:**
- `src/lib/learning/parallel-evaluator.ts:43-91` - Parallel AI evaluation with streaming
- `src/lib/learning/parallel-evaluator.ts:14-17` - ScoreSchema with optional targetTopic
- `src/ai/prompts/highLevel.ts:44-107` - Evaluation system prompt

**Database:**
- `course_progress` table, `concepts_progress` JSONB column
- Stores `Record<string, ConceptProgressTracking>`
- Each ConceptProgressTracking has `topicProgress: Record<string, TopicProgress>`

### Current Flow

```
GET /question
  ↓
selectNextQuestion(progress, course)
  ↓ (phase = 'high-level')
generateHighLevelQuestion(course, _progress)  ← progress unused!
  ↓
allTopics = course.concepts.flatMap(c => c['high-level'])  ← ALL topics
  ↓
highLevelPrompts.questionSystem(course.name, allTopics, userLevel)
  ↓
AI generates question → return QuestionData{question, questionType: 'high-level'}
  ↓
Client displays question

───────────────────────────────────────

POST /answer {userAnswer}
  ↓
evaluateAnswerParallel({phase: 'high-level', ...})
  ↓
Parallel: streamText (feedback) + generateObject (score with targetTopic)
  ↓
autoSaveProgress({phase: 'high-level', comprehension, targetTopic, ...})
  ↓
if (questionType === 'concept' && targetTopic) {  ← 'high-level' fails this!
  updateTopicProgress(...)  ← NEVER CALLED for high-level
}
  ↓
❌ Topic comprehension not updated during high-level phase
```

### Data Structure

```typescript
// Database: course_progress.concepts_progress (JSONB)
{
  "Neurobiology": {  // conceptName
    "topicProgress": {
      "Neural communication (synaptic transmission)": {
        "topicName": "...",
        "currentComprehension": 0.0,  // ← Used for filtering!
        "attempts": [...]
      },
      "Excitatory vs inhibitory neurotransmitter balance": {
        "currentComprehension": 0.24,
        "attempts": [...]
      }
    },
    "itemsProgress": {...},
    "globalPositionCounter": 0
  }
}

// Phase transition checks this:
avgComprehension = sum(all topicProgress.currentComprehension) / count
if (avgComprehension >= 0.7) → move to concept-learning
```

---

## New/Modified System Design

### Modified Files

#### 1. question-selector.ts:64-98 (Core Logic)

**Add helper function** (before generateHighLevelQuestion):
```typescript
/**
 * Get high-level topics with comprehension below threshold
 * Aggregates comprehension across all concepts for each topic
 */
function getUnmasteredHighLevelTopics(
  conceptsProgress: Record<string, ConceptProgressTracking>,
  concepts: Concept[],
  threshold: number = 0.7  // Match phase transition threshold
): string[] {
  const allTopics = concepts.flatMap(c => c['high-level']);

  if (Object.keys(conceptsProgress).length === 0) {
    return allTopics;  // No progress data = all topics need work
  }

  const topicScores = new Map<string, number[]>();

  // Collect comprehension scores for each topic across all concepts
  Object.values(conceptsProgress).forEach(conceptProg => {
    allTopics.forEach(topic => {
      const topicProg = conceptProg.topicProgress[topic];
      if (topicProg) {
        if (!topicScores.has(topic)) {
          topicScores.set(topic, []);
        }
        topicScores.get(topic)!.push(topicProg.currentComprehension);
      }
    });
  });

  // Filter topics below threshold (average across concepts)
  const unmasteredTopics = allTopics.filter(topic => {
    const scores = topicScores.get(topic);
    if (!scores || scores.length === 0) return true;  // No data = needs work
    const avg = scores.reduce((sum, s) => sum + s, 0) / scores.length;
    return avg < threshold;
  });

  // Fallback to all topics if everything is mastered (unlikely in high-level)
  return unmasteredTopics.length > 0 ? unmasteredTopics : allTopics;
}
```

**Modify generateHighLevelQuestion**:
```typescript
async function generateHighLevelQuestion(
  course: CourseJSON,
  progress: CourseProgress  // Remove underscore - now used!
): Promise<QuestionData> {
  const allTopics = course.concepts.flatMap((c) => c['high-level']);

  // Filter topics by comprehension
  const unmasteredTopics = getUnmasteredHighLevelTopics(
    progress.concepts_progress || {},
    course.concepts
  );

  const userLevel = 'Some - I know the basics'; // TODO: Get from user profile

  // Use filtered topics for question generation
  const systemPrompt = highLevelPrompts.questionSystem(
    course.name,
    unmasteredTopics,  // ← Changed from allTopics
    userLevel
  );

  const { textStream } = streamText({
    model: openai('gpt-4.1'),
    messages: [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: `Ask me a high-level question about this topic. Focus on: ${unmasteredTopics.join(', ')}`
      },
    ],
  });

  let question = '';
  for await (const chunk of textStream) {
    question += chunk;
  }

  return {
    question: question.trim(),
    questionType: 'high-level',
    targetTopic: unmasteredTopics[0],  // ← Add for progress tracking
  };
}
```

#### 2. progress-tracker.ts:82-94 (Progress Updates)

**Modify autoSaveProgress condition**:
```typescript
// OLD:
if (questionType === 'concept' && targetTopic) {
  updateTopicProgress(conceptProgress, targetTopic, attempt);
}

// NEW:
if ((questionType === 'concept' || questionType === 'high-level') && targetTopic) {
  updateTopicProgress(conceptProgress, targetTopic, attempt);
}
```

#### 3. highLevel.ts:1-42 (Optional Enhancement)

**Modify questionSystem signature**:
```typescript
questionSystem: (
  courseName: string,
  backgroundTopics: string[],
  existingUnderstanding: string,
  unmasteredTopics?: string[]  // ← Add optional parameter
) => `<role>
Educator introducing "${courseName}" to build understanding, not test knowledge.
</role>

<context>
User Level: ${existingUnderstanding}
Background Topics: ${
  backgroundTopics.length > 0
    ? backgroundTopics.join(", ")
    : "None - user has sufficient background"
}
${unmasteredTopics && unmasteredTopics.length > 0
  ? `Topics needing focus: ${unmasteredTopics.join(", ")}`
  : ''
}
</context>
...
```

#### 4. followUpQuestion.ts:10-54 (Follow-up Targeting)

**Add unmasteredTopics parameter**:
```typescript
highLevel: (
  courseName: string,
  allTopics: string[],
  comprehension: number,
  existingUnderstanding: string,
  conversationHistory: Array<{ role: string; content: string }>,
  unmasteredTopics?: string[]  // ← Add parameter
) => {
  const topicsToFocus = unmasteredTopics && unmasteredTopics.length > 0
    ? unmasteredTopics
    : allTopics;

  return `...ask a follow-up question focusing on: ${topicsToFocus.join(', ')}...`;
}
```

#### 5. answer/route.ts:269-278 (API Integration)

**Calculate and pass unmastered topics**:
```typescript
case 'high-level': {
  // Calculate unmastered topics for follow-up
  const unmasteredHighLevel = getUnmasteredHighLevelTopics(
    progress.concepts_progress || {},
    courseData.concepts
  );

  questionSystemPrompt = followUpQuestionPrompts.highLevel(
    course.name,
    currentConcept?.["high-level"] || [],
    comprehension,
    userLevel,
    updatedMessages,
    unmasteredHighLevel  // ← Pass to focus follow-ups
  );
  break;
}
```

**Note:** Need to import/define `getUnmasteredHighLevelTopics` - could extract to shared utility file.

#### 6. parallel-evaluator.ts:139-193 (Ensure targetTopic Extraction)

**Enhance evaluation prompt** (in getEvaluationPrompt for high-level):
```typescript
case 'high-level':
  return highLevelPrompts.evaluationSystem(
    courseName,
    topics || [],
    userLevel
  ) + `\n\n<topic-identification>
When evaluating, identify which specific topic from the list this answer primarily addresses.
Choose the most relevant topic from: ${topics?.join(', ')}
Return this as 'targetTopic' in your response.
</topic-identification>`;
```

### Integration Points

1. **Question Generation** (question/route.ts:79) → selectNextQuestion() → generateHighLevelQuestion()
   - No changes to API contract
   - Internally uses filtered topics

2. **Progress Storage** (answer/route.ts:290) → autoSaveProgress() → updateTopicProgress()
   - Now updates topic comprehension for high-level questions
   - Enables filtering in next question generation

3. **Phase Transition** (answer/route.ts:316) → checkPhaseTransition()
   - No changes needed
   - Benefits from more comprehensive topic data

### New Flow

```
GET /question
  ↓
selectNextQuestion(progress, course)
  ↓ (phase = 'high-level')
generateHighLevelQuestion(course, progress)  ← Now uses progress!
  ↓
unmasteredTopics = getUnmasteredHighLevelTopics(
  progress.concepts_progress,
  course.concepts
)  ← Filters topics with comprehension < 0.7
  ↓
highLevelPrompts.questionSystem(
  course.name,
  unmasteredTopics,  ← Only weak topics!
  userLevel
)
  ↓
AI generates targeted question → return QuestionData{
  question,
  questionType: 'high-level',
  targetTopic: unmasteredTopics[0]  ← Track which topic
}
  ↓
Client displays focused question

───────────────────────────────────────

POST /answer {userAnswer}
  ↓
evaluateAnswerParallel({phase: 'high-level', targetTopic, ...})
  ↓
Parallel: streamText + generateObject (extracts targetTopic from answer)
  ↓
autoSaveProgress({
  phase: 'high-level',
  comprehension,
  targetTopic,  ← From question or AI evaluation
  ...
})
  ↓
if ((questionType === 'concept' || questionType === 'high-level') && targetTopic) {
  updateTopicProgress(conceptProgress, targetTopic, {
    comprehension,
    userAnswer,
    aiResponse
  })
  ↓
  // EMA update: 30% new score, 70% old score
  topicProgress.currentComprehension =
    0.3 * comprehension + 0.7 * topicProgress.currentComprehension
}
  ↓
✅ Topic comprehension updated!
  ↓
Next question generation uses updated scores → focuses on remaining weak topics
```

---

## Implementation Checklist

- [ ] All affected files identified (6 files across core logic, prompts, API)
- [ ] Pattern reuse validated (matches concept-learning implementation)
- [ ] Backward compatibility ensured (fallback logic for missing progress data)
- [ ] Phase transition logic remains unchanged (still uses 0.7 threshold)
- [ ] Topic comprehension updates enabled for high-level phase
- [ ] Follow-up questions leverage unmastered topics
- [ ] AI evaluation extracts targetTopic consistently
- [ ] EMA algorithm continues to smooth comprehension scores
- [ ] Multi-concept topic handling (same topic name in different concepts)
- [ ] Test cases cover: no progress data, partial progress, all topics mastered
- [ ] Integration with existing question/answer API endpoints validated
- [ ] Database schema compatibility confirmed (no migrations needed)

---

## Testing Strategy

### Unit Tests

1. **getUnmasteredHighLevelTopics()** (question-selector.test.ts)
   - Empty progress → returns all topics
   - All topics below 0.7 → returns all
   - Mixed scores → returns only low-scoring topics
   - All topics above 0.7 → returns all (fallback)
   - Multi-concept same topic → aggregates scores correctly

2. **Progress Tracker** (progress-tracker.test.ts)
   - high-level question updates topic progress
   - concept question still updates (no regression)
   - Missing targetTopic skips update gracefully

### Integration Tests

1. **High-Level Phase Flow**
   - Start course → receives question from all topics
   - Answer with low score → next question still from all topics (builds history)
   - Answer with high score → topic excluded from next questions
   - Reach 70% avg → transitions to concept-learning

2. **Backward Compatibility**
   - Load progress with no high-level topic data → questions work
   - Legacy progress records migrate smoothly

### Manual Testing Scenarios

**Scenario 1: Progressive Focusing**
```
Q1: Ask about "Neural communication" → Answer poorly (score 0.1)
Q2: Should still include "Neural communication" in topic pool
Q3: Ask about "Neurotransmitter balance" → Answer well (score 0.8)
Q4: Should exclude "Neurotransmitter balance", focus on others
Result: Questions adapt to user's weak areas
```

**Scenario 2: Multi-Concept Topics**
```
Topic "Neural Networks" appears in:
- Concept "Deep Learning" (comprehension: 0.2)
- Concept "Computer Vision" (comprehension: 0.9)

Expected: Average = (0.2 + 0.9) / 2 = 0.55 < 0.7
Result: Topic still included in high-level questions
```

---

## Success Criteria

1. ✅ High-level questions preferentially target topics with comprehension < 0.7
2. ✅ Topic progress updates during high-level phase (closes feedback loop)
3. ✅ Phase transition threshold (0.7 avg) still works correctly
4. ✅ Backward compatible with existing progress records
5. ✅ Follow-up questions within session focus on weak topics
6. ✅ No breaking changes to API contracts
7. ✅ Code follows existing patterns (concept-learning implementation)
8. ✅ User experience: fewer repetitive questions on mastered topics

---

## Future Enhancements (Out of Scope)

1. **Weighted Random Selection** - Instead of binary filter, weight topics by inverse comprehension
2. **Spaced Repetition for Topics** - Apply SM-2 algorithm to high-level topics, not just flashcard items
3. **Dynamic Threshold** - Adjust 0.7 threshold based on user performance trends
4. **Topic Dependency Graphs** - Some topics prerequisite for others; enforce ordering
5. **Multi-Topic Questions** - Generate questions that span multiple weak topics
