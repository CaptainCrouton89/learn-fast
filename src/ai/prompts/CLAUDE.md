# AI Prompts Directory

This directory contains AI prompt templates for course generation and learning interactions.

## Structure

**Prompt Modules:**
- `course-generator.ts` - Course generation and tutoring prompts
- `conceptDetail.ts` - Detailed concept learning with time-scaling
- `conceptLearning.ts` - Concept-focused learning interactions
- `connection.ts` - Concept relationship prompts
- `course.ts` - Course structure prompts
- `highLevel.ts` - High-level overview and questioning
- `learningGoalSuggestion.ts` - Goal refinement prompts
- `topicRefinement.ts` - Topic breakdown prompts
- `memorization/` - Memorization-specific prompts

**Exports:**
- `index.ts` - Central export for all prompt modules

## Patterns

**Prompt Object Pattern:**
```typescript
export const promptName = {
  system: `...`,
  userPrompt: (params) => `...`,
  evaluationSystem: (params) => `...`
};
```

**Function Pattern:**
```typescript
export function getPromptName(params): string {
  return `...`;
}
```

**Key Conventions:**
- Use template literals for multi-line prompts
- Include XML-style tags for structure (`<role>`, `<context>`, `<guidelines>`)
- Time-scaling guidelines for educational content
- Domain-specific field generation (avoid generic "Term", "Definition")
- Response length guidance in all questions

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
