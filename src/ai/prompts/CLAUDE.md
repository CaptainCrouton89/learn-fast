# AI Prompts Directory

This directory contains AI prompt templates for course generation and learning interactions.

## Architecture

**Split Evaluation Pattern** (see `.docs/plans/learn-endpoint-refactor.md`):

Learning interactions now use separate prompts for two concurrent AI operations:

1. **Feedback Generation** (`*Prompts.evaluationSystem`) - Streams educational feedback to user
2. **Score Calculation** (parallel `generateObject` call) - Returns structured 0-1 comprehension score

This split eliminates combined "feedback + score" prompts, enabling:
- Faster UI feedback (streaming starts ~200ms)
- Parallel score calculation (~1-2s)
- Cleaner separation of concerns

## Prompt Modules

**Evaluation Prompts** (used by `parallel-evaluator.ts` and `streaming-evaluator.ts`):
- `highLevel.ts` - High-level overview phase evaluation
- `conceptLearning.ts` - Concept-learning phase evaluation
- `memorization/flashcard.ts` - Flashcard memorization evaluation

Each exports:
- `questionSystem()` - System prompt for generating questions
- `evaluationSystem()` - System prompt for evaluating answers (feedback only, no score in text)

**Follow-Up Question Prompts** (used by API routes):
- `followUpQuestion.ts` - Generates next question based on comprehension score and history
  - `highLevel()` - Exploratory questions for course overview
  - `conceptLearning()` - Deep dive questions on specific topics
  - `memorization()` - Flashcard recall questions

**Legacy Combined Prompts** (deprecated, used by older endpoints):
- `combined-feedback-question.ts` - Single prompt generating both feedback and next question
  - Will be removed once API routes fully migrated to split pattern

**Other Modules:**
- `course-generator.ts` - Course generation and tutoring prompts
- `conceptDetail.ts` - Detailed concept learning with time-scaling
- `connection.ts` - Concept relationship prompts
- `course.ts` - Course structure prompts
- `learningGoalSuggestion.ts` - Goal refinement prompts
- `topicRefinement.ts` - Topic breakdown prompts

## Integration with Evaluation Services

**Parallel Evaluator** (`src/lib/learning/parallel-evaluator.ts`):
```typescript
// Uses evaluationSystem prompts for feedback streaming
const textResult = await streamText({
  model: openai('gpt-4.1'),
  messages: [{ role: "system", content: evaluationSystem(...) }, ...]
});

// Parallel score calculation with structured output
const scorePromise = generateObject({
  model: openai('gpt-4.1'),
  schema: ScoreSchema, // { comprehension: number }
  messages: [...] // Same context as feedback
});
```

**Streaming Evaluator** (`src/lib/learning/streaming-evaluator.ts`):
- Similar pattern but returns ReadableStream instead of AsyncIterable
- Used by API routes for SSE streaming

## Prompt Patterns

**Evaluation System Pattern:**
```typescript
export const phasePrompts = {
  evaluationSystem: (params) => `<role>
Expert educator providing feedback.
</role>

<scoring-guidelines>
Score 0.9-1.0: Complete understanding
Score 0.7-0.8: Solid grasp with minor gaps
Score 0.5-0.6: Partial understanding
Score 0.3-0.4: Basic awareness
Score 0.0-0.2: Minimal understanding
</scoring-guidelines>

<response-format>
Provide feedback as flowing paragraphs:
1. Acknowledge their response
2. Teach gaps or add depth
3. Naturally integrate examples
</response-format>`
};
```

**Follow-Up Question Pattern:**
```typescript
export const followUpQuestionPrompts = {
  phase: (contextParams, comprehensionScore, conversationHistory) => `<task>
Generate the next question to continue learning.

Adapt difficulty based on comprehension:
- Score 0.0-0.3: Simpler follow-up, reinforce basics
- Score 0.4-0.6: Different angle, build understanding
- Score 0.7-1.0: Increase complexity, explore edge cases
</task>

Output ONLY the question text, no preamble or metadata.`
};
```

**Key Conventions:**
- Use template literals for multi-line prompts
- Include XML-style tags for structure (`<role>`, `<context>`, `<guidelines>`)
- Scoring guidelines 0-1 based on comprehension level
- Response length guidance in all questions ("In 2-3 sentences...")
- Evaluation prompts focus ONLY on feedback (score calculated separately)

**Time Scaling:**
- `<15 min`: Essentials only (2-3 topics, 3-5 items)
- `15-60 min`: Practical focus (3-4 topics, 5-8 items)
- `1-6 hours`: Balanced coverage (5-7 topics, 10-15 items)
- `6-12 hours`: Detailed patterns (8-10 topics, 15-20 items)
- `12+ hours`: Complete mastery (10-12 topics, 20-30 items)

**Domain Adaptation:**
- Science/Medical: Fewer topics, more memorization
- CS/Engineering: More topics, less memorization
- Philosophy/Theory: Maximum topics, minimal memorization
