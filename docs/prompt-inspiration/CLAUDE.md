# AI Prompt Templates

Structured prompt builders for the adaptive learning system.

## Structure

Each file exports a prompts object with system/user prompt builders:

- `highLevel.ts` - Question generation & evaluation for conceptual understanding
- `conceptLearning.ts` - Deep-dive concept teaching prompts
- `conceptDetail.ts` - Detailed concept explanation prompts
- `connection.ts` - Cross-topic relationship prompts
- `course.ts` - Course outline & structure generation
- `learningGoalSuggestion.ts` - Learning goal recommendations
- `topicRefinement.ts` - Topic detail extraction

## Pattern

```ts
export const fooPrompts = {
  system: (context: Context) => `<role>...</role><guidelines>...</guidelines>`,
  user: (input: Input) => `<task>...</task><context>...</context>`
};
```

All prompts accept course context (name, user level, background topics) and use structured XML tags for clarity.

## User Level Values

- `"None - Complete beginner"`
- `"Some - I know the basics"`
- `"Advanced - Deep understanding"`

Prompts adapt complexity, examples, and scoring based on this level.
