# AI Prompts Directory

AI prompt templates for course generation and learning interactions.

## Split Evaluation Pattern

Learning interactions use separate prompts for concurrent AI operations:
1. **Feedback Generation** (`evaluationSystem`) - Streams educational feedback
2. **Score Calculation** (parallel `scoringSystem`) - Returns 0-1 comprehension score

Benefits: ~200ms faster feedback, parallel scoring (~1-2s), cleaner separation.

## Prompt Module Structure

**Evaluation Prompts** (`parallel-evaluator.ts` consumers):
- `backgroundKnowledge.ts`, `conceptLearning.ts`, `memorization/*.ts`

Each exports THREE functions:
- `questionSystem()` - Initial question prompt
- `evaluationSystem()` - Streams feedback only (no score)
- `scoringSystem()` - Parallel 0-1 comprehension score

**Follow-Up Prompts** (`followUpQuestion.ts`):
- `backgroundKnowledge()` - Vocabulary/concepts before course (0.8 mastery threshold)
- `highLevel()` - Exploratory questions tracking unmastered topics
- `conceptLearning()` - Deep dive on specific unmastered topics
- `memorization()` - Flashcard recall

## Course Generation (`course-generator.ts`)

**backgroundKnowledge** array:
- Two types: `vocabulary` (terms/jargon) and `concept` (prerequisite ideas)
- AI determines content entirely - no prescriptive counts
- Selection: cross-concept relevance, prerequisite necessity, quality over quantity

**Memorization structure** (table-based):
```
fields: ["Atomic Number", "Uses"]         ← Column headers (properties)
items: ["Carbon", "Oxygen"]               ← Row names (entity names only)
```

**Core principle:** Fields describe properties that ALL items share.

Think of it as a table:
- Fields = column headers (properties/attributes)
- Items = row names (entities with those properties)
- AI doesn't generate field values during generation - they're provided dynamically during learning

**✓ Valid examples:**
- Elements: fields `["Atomic Number", "Uses"]`, items `["Carbon", "Oxygen"]`
- Algorithms: fields `["Time Complexity", "Use Cases"]`, items `["Quicksort", "Binary Search"]`
- Substances: fields `["Mechanism", "Duration"]`, items `["Psilocybin", "LSD"]`

**❌ Invalid:**
- Items are descriptions instead of entity names
- Items can't share the same fields (mixing categories)
- Fields are questions ("What does it do?") instead of properties

## Prompt Conventions

- XML-style tags: `<role>`, `<guidelines>`, `<task>`
- 0-1 scoring: 0.0-0.3 (weak) → 0.4-0.6 (partial) → 0.7-0.8 (solid) → 0.9-1.0 (complete)
- Response length specified: "In 2-3 sentences..."
- Evaluation prompts: feedback only (no score mixing)
- Follow-up prompts: adapt difficulty based on score, output ONLY question text
