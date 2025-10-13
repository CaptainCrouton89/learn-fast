# AI Prompts Directory

AI prompt templates for course generation and learning interactions.

## Split Evaluation Pattern

Learning interactions use separate prompts for concurrent AI operations:

1. **Feedback Generation** (`*Prompts.evaluationSystem`) - Streams educational feedback
2. **Score Calculation** (parallel `generateObject`) - Returns 0-1 comprehension score

Benefits: ~200ms faster feedback, parallel score calculation (~1-2s), cleaner separation.

## Prompt Modules

**Evaluation Prompts** (used by `parallel-evaluator.ts`):
- `backgroundKnowledge.ts` - Background knowledge phase (vocabulary/foundational concepts before course)
- `conceptLearning.ts` - Concept-learning phase
- `memorization/flashcard.ts` - Flashcard memorization
- `memorization/conceptAwareHighLevel.ts` - Concept-aware high-level questions

Each exports THREE functions:
- `questionSystem()` - Generates initial question prompt
- `evaluationSystem()` - Streams educational feedback (no score)
- `scoringSystem()` - Parallel scoring prompt (0-1 comprehension score)

**Follow-Up Question Prompts** (`followUpQuestion.ts`):
Generates next question based on comprehension score and history:
- `backgroundKnowledge()` - Essential vocabulary/concepts before course content (0.8 mastery threshold)
- `highLevel()` - Exploratory Socratic questions about course overview (tracks unmastered topics)
- `conceptLearning()` - Deep dive questions on specific topics (focuses on unmastered topics)
- `memorization()` - Flashcard recall questions

**Course Generation** (`course-generator.ts`):
- `getCourseGenerationPrompt()` - Generates CourseJSON including:
  - `backgroundKnowledge` array (AI-determined vocabulary + foundational concepts)
    - Two types: `vocabulary` (terms/jargon) and `concept` (prerequisite ideas)
    - AI decides content entirely - no prescriptive counts or scaling
    - Selection criteria: cross-concept relevance, prerequisite necessity, quality over quantity
  - Concepts with high-level topics and memorization items
  - Drawing-connections scenarios
  - Domain-specific memorization fields (NOT "Term/Definition")
- Time scaling: Maps user preference to concept/connection counts
- Depth scaling: overview/standard/comprehensive detail levels

**Other Modules:**
- `conceptDetail.ts` - Detailed concept learning with time-scaling
- `connection.ts` - Concept relationship prompts
- `learningGoalSuggestion.ts` - Goal refinement
- `topicRefinement.ts` - Topic breakdown

## Key Patterns

**Evaluation System:**
```typescript
evaluationSystem: (params) => `<role>Expert educator</role>
<response-format>Feedback as flowing paragraphs</response-format>`
```

**Scoring System:**
```typescript
scoringSystem: (params) => `<role>Evaluator</role>
<scoring-guidelines>0.9-1.0: Complete | 0.7-0.8: Solid | ...</scoring-guidelines>`
```

**Follow-Up Questions:**
```typescript
followUpQuestion: (context, score, history) => `<task>Generate next question
Adapt difficulty: 0.0-0.3 simpler | 0.4-0.6 different angle | 0.7-1.0 harder</task>
Output ONLY question text.`
```

**Conventions:**
- XML-style tags for structure (`<role>`, `<guidelines>`)
- 0-1 scoring based on comprehension
- Always specify response length ("In 2-3 sentences...")
- Evaluation prompts: feedback only (no score mixing)
