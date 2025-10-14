# Requirements: Template-Based Flashcard Questions

## Overview
Replace AI-generated flashcard questions in the memorization phase with template-based questions that include field context, eliminating AI generation cost and latency while maintaining conversational flow.

## Feature Type
**Enhancement** - Improving existing memorization phase question generation

## Problem Statement
Currently, flashcard questions in the memorization phase use generic AI generation (`"What can you tell me about ${itemName}?"`) which:
- Costs money for AI generation on every flashcard
- Adds unnecessary latency (~100-500ms per question)
- Provides no structure or guidance about what fields to recall
- Is inconsistent with the structured nature of flashcard data in `concept.memorize.fields`

## User Flow

### Happy Path
1. User completes a concept-learning question
2. System transitions to memorization phase or selects next flashcard via SM-2
3. System generates template-based question: `"What can you tell me about ${itemName}? Focus on: ${fields.join(', ')}"`
4. User sees question instantly (no AI generation delay)
5. User provides answer covering the specified fields
6. AI evaluates answer against field expectations (existing scoring system unchanged)
7. SM-2 scheduling updates based on comprehension score

### Edge Cases
- **No fields defined**: Fallback to simple question `"What can you tell me about ${itemName}?"`
- **Special questions triggered**: Continue using AI generation for elaboration/connection/integration questions
- **Empty concept.memorize**: Should not occur (validation at course creation), but throw error if encountered

### Performance
- **Question generation**: Instant (<1ms) - string template operation
- **Question display**: Immediate - no streaming required
- **Answer evaluation**: Unchanged (existing AI scoring system ~500-1000ms)

## Technical Requirements

### Data Model
No changes required. Uses existing:
```typescript
interface Concept {
  name: string;
  'high-level': string[];
  memorize: {
    fields: string[];      // e.g., ["Function", "Location", "Components"]
    items: string[];       // e.g., ["Mitochondria", "Ribosome", ...]
  };
}

interface QuestionData {
  question: string;        // Template-generated string
  questionType: 'flashcard';
  concept: string;
  targetItem: string;
  fields: string[];        // From concept.memorize.fields
}
```

### Affected Components

**Backend:**
- `src/lib/learning/question-selector.ts:695-759` - `selectFlashcardItem()` function
- `src/lib/learning/question-selector.ts:481-543` - `determineSpecialQuestion()` (unchanged - still AI)

**Prompts:**
- `src/ai/prompts/memorization/flashcard.ts` - Evaluation/scoring prompts (unchanged)

**No frontend changes** - question display logic remains identical

### Implementation Notes

**Question Generation Logic:**
```typescript
function generateFlashcardQuestion(
  itemName: string,
  fields: string[]
): string {
  if (fields.length === 0) {
    return `What can you tell me about ${itemName}?`;
  }
  return `What can you tell me about ${itemName}? Focus on: ${fields.join(', ')}`;
}
```

**Special Questions (AI-Generated):**
- Elaboration questions (struggling items, comprehension ≤ 0.4)
- Connection questions (linking 2+ mastered items)
- Integration questions (mid-range items 0.4-0.8)

These remain AI-generated since they require conceptual creativity.

**Field Retrieval:**
- Access from `course.concepts.find(c => c.name === conceptName).memorize.fields`
- Pass fields array in QuestionData for scoring prompt context

### Security
No security implications - this is a display/generation optimization.

### Error Handling
- **Missing concept**: Throw error (same as current behavior)
- **Missing fields**: Use empty array → fallback question format
- **Missing items**: Throw error (validation should prevent this at course creation)

## Out of Scope

### Not Included in This Change
- UI redesign for flashcard display (keep current conversational format)
- Changes to answer evaluation/scoring system
- Modifications to SM-2 scheduling algorithm
- Changes to special question generation (elaboration/connection/integration)
- Course validation improvements (separate concern)

### Future Considerations
- A/B testing different question templates
- User preference for flashcard vs. conversational format
- Field-specific prompting (e.g., "Describe the function of Mitochondria")

## Success Criteria

### Functional
- [ ] Regular flashcard questions use template generation (no AI calls)
- [ ] Fields are displayed in question text when available
- [ ] Special questions continue using AI generation
- [ ] Answer evaluation system unchanged
- [ ] SM-2 scheduling continues working correctly

### Performance
- [ ] Question generation latency reduced from ~100-500ms to <1ms
- [ ] Zero AI cost for regular flashcard question generation
- [ ] No regression in answer evaluation quality

### Testing
- [ ] Unit tests verify correct question format with/without fields
- [ ] Integration tests confirm special questions still trigger appropriately
- [ ] End-to-end test validates full flashcard flow with template questions

## Technical Inferences

### [INFER-HIGH] - Explicit Design Decision
- Template format: `"What can you tell me about X? Focus on: A, B, C"` (agreed in discussion)
- Fields from `concept.memorize.fields` (explicit course structure)
- Special questions remain AI-generated (conceptual, benefit from variety)

### [INFER-MEDIUM] - Implementation Detail
- Pass fields array in QuestionData for evaluation prompt access
- Find concept from course JSON on each call (low cost, keeps code simple)
- Empty fields array triggers fallback question format

### [INFER-LOW] - Testing Strategy
- Unit test coverage for edge cases (no fields, missing concept)
- Manual testing sufficient for integration (low risk change)

## Clarification Needed
None - requirements are clear and implementation is straightforward.
