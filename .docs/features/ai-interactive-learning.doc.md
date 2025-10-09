# AI Interactive Learning System

## Overview
Provides a conversational AI tutor that adapts questioning strategy across four distinct learning phases: high-level understanding, concept deep-dive, memorization, and connection synthesis. The system evaluates comprehension in real-time and adjusts its teaching approach based on user performance, creating a personalized learning path through dynamic Q&A.

## User Perspective
Users engage in natural conversation with an AI tutor that guides them through learning material. The tutor asks exploratory questions, evaluates answers for comprehension, provides targeted feedback, and adapts future questions based on demonstrated understanding. The interaction feels like working with a knowledgeable teacher who adjusts pacing and difficulty in real-time.

## Learning Phases

### Phase 1: High-Level Understanding
**Purpose**: Establish foundational grasp of course overview and prerequisites

**Question Generation**: `GenerationService.generateHighLevelQuestion()`
- Location: `src/ai/generationService.ts:14-66`
- Uses conversation history to avoid repetition
- First question includes 3-paragraph introduction (2-3 sentences each)
- Asks exploratory questions ("How do you think...?" not "What is...?")
- Always includes response length guidance

**Answer Evaluation**: `EvaluationService.generateHighLevelResponse()`
- Location: `src/ai/evaluationService.ts:102-176`
- Scores comprehension for background topics (0-5 scale)
- Tracks progress across multiple topics
- Provides encouraging feedback starting with "✓"
- Teaches immediately when gaps appear
- Asks follow-up targeting topics below 5/5

**Comprehension Scoring**: `EvaluationService.scoreComprehension()`
- Location: `src/ai/evaluationService.ts:20-100`
- Uses AI tool calling with `update_comprehension` tool
- Only scores topics actually addressed in response
- Allows multiple scores per answer across different topics
- Accumulates updates in-memory during tool execution

Reference: `src/ai/prompts/highLevel.ts`

### Phase 2: Concept Deep-Dive
**Purpose**: Build detailed understanding of specific concept topics

**Question Generation**: `GenerationService.generateConceptQuestion()`
- Location: `src/ai/generationService.ts:68-118`
- Focuses on specific aspects of concept's high-level topics
- First question includes concept introduction
- Uses concrete scenarios and thought-provoking questions
- Prioritizes critical thinking over memorization

**Answer Evaluation**: `EvaluationService.generateConceptResponse()`
- Location: `src/ai/evaluationService.ts:178-225`
- Evaluates against concept's high-level topics
- Focuses on unmastered topics passed from orchestration layer
- Explains "why" not just "what"
- Uses analogies relevant to user level

**Structured Evaluation**: `EvaluationService.evaluateConceptAnswer()`
- Location: `src/ai/evaluationService.ts:227-273`
- Returns structured object via `ConceptAnswerEvaluationSchema`
- Provides: comprehension score, response text, target topic addressed
- Enables precise tracking of topic mastery

Reference: `src/ai/prompts/conceptLearning.ts`

### Phase 3: Memorization
**Purpose**: Master specific items through flashcard practice with adaptive support

**Core Flashcard Evaluation**: `EvaluationService.evaluateFlashcardAnswer()`
- Location: `src/ai/evaluationService.ts:275-326`
- Scores 0-5 with adaptive thresholds by user level
- Tracks previous attempts to avoid repetitive feedback
- Uses domain-specific fields from concept definition
- Returns: `{ comprehension: number, response: string }`

**Response Formats** (scaled by comprehension):
- Score 5: "✓ Perfect understanding!"
- Score 4: "✓ Good grasp!" + missing detail
- Score 2-3: Full teaching with memory aids and connections
- Score 0-1: Step-by-step explanation with mnemonics

Reference: `src/ai/prompts/memorization/flashcard.ts:12-47`

**Elaboration Questions**: `GenerationService.generateElaborationQuestion()`
- Location: `src/ai/generationService.ts:169-211`
- Triggered when user struggles with specific item
- Asks deeper questions about application and understanding
- Builds on previous attempts if available
- Evaluation: `EvaluationService.evaluateElaborationAnswer()` (lines 376-407)

Reference: `src/ai/prompts/memorization/elaboration.ts`

**Connection Questions**: `GenerationService.generateConnectionToStruggling()`
- Location: `src/ai/generationService.ts:214-244`
- Triggered after user performs well on one item
- Links well-understood item to struggling item
- Helps build mental bridges between concepts
- Evaluation: `EvaluationService.evaluateConnectionQuestionAnswer()` (lines 409-445)

Reference: `src/ai/prompts/memorization/connectionQuestion.ts`

**High-Level Recall**: `GenerationService.generateHighLevelRecall()`
- Location: `src/ai/generationService.ts:247-294`
- Synthesizes understanding across memorized items
- Incorporates weak topics and struggling items into question
- Asks for application of multiple pieces together
- Evaluation: `EvaluationService.evaluateHighLevelAnswer()` (lines 447-492)

Reference: `src/ai/prompts/memorization/conceptAwareHighLevel.ts`

### Phase 4: Connection Synthesis
**Purpose**: Integrate concepts through scenario-based challenges

**Question Generation**: `GenerationService.generateConnectionQuestion()`
- Location: `src/ai/generationService.ts:120-166`
- Creates practical scenarios requiring multiple concepts
- Scales difficulty to user level (approachable → complex)
- Requires trade-off analysis and prioritization
- Avoids generic "explain how X relates to Y" questions

**Scenario Complexity** (by user level):
- Beginner: Relatable situations, clear context, basic trade-offs
- Intermediate: Realistic problems, multiple constraints, applied knowledge
- Advanced: Professional scenarios, competing factors, strategic thinking

**Answer Evaluation**: `EvaluationService.evaluateConnectionAnswer()`
- Location: `src/ai/evaluationService.ts:328-374`
- Evaluates synthesis quality
- Identifies missing key points
- Provides follow-up question if comprehension low
- Returns: `{ response: string, followUp: string | null }`

Reference: `src/ai/prompts/connection.ts`

## Implementation

### Key Files

**Service Layer**:
- `src/ai/index.ts` - Public AIService interface wrapping all capabilities
- `src/ai/generationService.ts` - Question generation across all phases
- `src/ai/evaluationService.ts` - Answer evaluation and feedback
- `src/ai/courseService.ts` - Course structure generation (see ai-course-generation.doc.md)

**Prompts** (Phase-Specific):
- `src/ai/prompts/highLevel.ts` - Phase 1: Course overview prompts
- `src/ai/prompts/conceptLearning.ts` - Phase 2: Concept deep-dive prompts
- `src/ai/prompts/memorization/flashcard.ts` - Phase 3: Basic flashcard evaluation
- `src/ai/prompts/memorization/elaboration.ts` - Phase 3: Deep understanding questions
- `src/ai/prompts/memorization/connectionQuestion.ts` - Phase 3: Item connection prompts
- `src/ai/prompts/memorization/conceptAwareHighLevel.ts` - Phase 3: Synthesis within concept
- `src/ai/prompts/connection.ts` - Phase 4: Cross-concept scenarios

**Schemas**:
- `src/ai/schemas.ts:3-6` - `FlashcardResponseSchema` (comprehension + response)
- `src/ai/schemas.ts:8-15` - `ConceptAnswerEvaluationSchema` (adds targetTopic)
- `src/ai/schemas.ts:17-31` - `ComprehensionUpdateSchema` (multi-topic scoring)

### Conversation History Management

All generation and evaluation functions accept `conversationHistory`:
```typescript
Array<{ role: string; content: string }>
```

**History Usage Patterns**:
- Generation: Last 10 entries used for context (`slice(-10)`)
- Evaluation: Last 6-10 entries depending on phase
- Messages formatted as proper AI SDK message format with role/content
- System prompts always first message
- History prevents repetitive questions

**Example** (`src/ai/generationService.ts:22-43`):
```typescript
const messages = [
  { role: "system", content: systemPrompt },
  ...conversationHistory.slice(-10).map(entry => ({
    role: entry.role === "user" ? "user" : "assistant",
    content: entry.content
  })),
  { role: "user", content: triggerPrompt }
];
```

### Comprehension Tracking Approaches

**Tool-Based Scoring** (High-level phase):
- Uses AI SDK `tool()` for structured comprehension updates
- AI calls `update_comprehension` tool for each topic addressed
- Accumulates scores in mutable array during tool execution
- Returns array of `{ topic: string, comprehension: number }`

Reference: `src/ai/evaluationService.ts:70-97`

**Structured Object Scoring** (Concept phase):
- Uses `generateObject()` with Zod schema
- Returns single structured evaluation
- Includes comprehension, response, and target topic
- More efficient for focused single-topic evaluation

Reference: `src/ai/evaluationService.ts:266-272`

### Response Length Guidance

All prompts enforce response length guidance in questions:
- "In a few words..." - for definitions/naming
- "In 2-3 sentences..." - for brief explanations
- "In a short paragraph..." - for detailed responses
- "Take your time to explain..." - for complex topics

Implemented in system prompts as critical instruction:
```
ALWAYS specify expected response length in questions
```

Reference: `src/ai/prompts/highLevel.ts:36-41`, `conceptLearning.ts:26-30`

### User Level Adaptation

All prompts adapt to `existingUnderstanding`:
- "None - Complete beginner": Simple language, define terms, everyday examples
- "Some - I know the basics": Build on foundation, intermediate concepts
- "Advanced - I'm experienced": Edge cases, current debates, expert techniques

**Implementation** (via template literals in prompts):
```typescript
${existingUnderstanding === "None - Complete beginner"
  ? "- Define concepts clearly with relatable examples"
  : existingUnderstanding === "Some - I know the basics"
  ? "- Focus on connections and applications"
  : "- Explore advanced context and current debates"}
```

Reference: `src/ai/prompts/highLevel.ts:20-29`

## Key Flows

### High-Level Question Flow
```
generateHighLevelQuestion()
  ├─ Build messages with system prompt
  ├─ Add last 10 conversation entries
  ├─ Add trigger (first question gets intro)
  └─ generateText() → question with length guidance
```

### High-Level Evaluation Flow
```
generateHighLevelResponse()
  ├─ Build messages with progress-aware system
  ├─ Add last 10 conversation entries
  ├─ Add user's answer
  └─ generateText() → feedback + follow-up

scoreComprehension() [parallel call]
  ├─ Build messages with scoring system
  ├─ Add last 6 conversation entries
  ├─ Add user's answer
  ├─ generateText() with update_comprehension tool
  └─ Return accumulated topic scores
```

### Concept Learning Flow
```
generateConceptQuestion()
  ├─ Build messages with concept-focused system
  ├─ Add last 10 conversation entries
  └─ generateText() → focused question

evaluateConceptAnswer()
  ├─ Build messages with evaluation system
  ├─ Add last 10 conversation entries
  ├─ Add user's answer
  └─ generateObject(ConceptAnswerEvaluationSchema)
    → { comprehension, response, targetTopic }
```

### Memorization Flow (Adaptive)
```
evaluateFlashcardAnswer()
  ├─ Build messages with flashcard system
  ├─ Add previous attempts as history
  ├─ Add current answer
  └─ generateObject(FlashcardResponseSchema)
    → { comprehension, response }

[If comprehension < 3]
  → generateElaborationQuestion()
    → evaluateElaborationAnswer()

[If comprehension >= 4 after easy item + struggling items exist]
  → generateConnectionToStruggling()
    → evaluateConnectionQuestionAnswer()

[Periodically during memorization]
  → generateHighLevelRecall()
    → evaluateHighLevelAnswer()
```

### Connection Synthesis Flow
```
generateConnectionQuestion()
  ├─ Build messages with scenario-generation system
  ├─ Add previous questions as context
  ├─ Add prompt with connections to explore
  └─ generateText() → scenario question

evaluateConnectionAnswer()
  ├─ Build messages with synthesis evaluation
  ├─ Add question and answer
  └─ generateText() → feedback + optional follow-up
```

## Configuration

**AI Models** (via `@/config/models`):
- `models.fast` - All evaluation and scoring operations
- `models.standard` - Question generation and teaching responses

**No streaming**: All operations use non-streaming API calls for structured output

## Usage Example

```typescript
import { AIService } from '@/ai';
import { Course, Concept } from '@/types/course';

const aiService = new AIService();
const conversationHistory: Array<{ role: string; content: string }> = [];

// Phase 1: High-Level Understanding
const question = await aiService.generateHighLevelQuestion(
  course,
  conversationHistory,
  "Some - I know the basics",
  true // isFirstQuestion
);

conversationHistory.push({ role: "assistant", content: question });

// User answers
const userAnswer = "Wine acidity affects freshness and pairing...";
conversationHistory.push({ role: "user", content: userAnswer });

// Evaluate and score
const [response, scores] = await Promise.all([
  aiService.generateHighLevelResponse(
    userAnswer,
    course,
    conversationHistory,
    "Some - I know the basics",
    comprehensionProgress
  ),
  aiService.scoreComprehension(
    userAnswer,
    course.backgroundKnowledge || [],
    conversationHistory,
    "Some - I know the basics",
    "high-level"
  )
]);

conversationHistory.push({ role: "assistant", content: response });

// Phase 2: Concept Deep-Dive
const concept: Concept = course.concepts[0];
const conceptQuestion = await aiService.generateConceptQuestion(
  concept,
  conceptHistory,
  "Some - I know the basics",
  true
);

// Phase 3: Memorization
const flashcardResult = await aiService.evaluateFlashcardAnswer(
  "Brut",
  ["Residual Sugar (g/L)", "Food Pairings"],
  "Less than 12 g/L, pairs with oysters",
  concept,
  ["Sec", "Demi-Sec"],
  previousAttempts,
  "Some - I know the basics"
);

if (flashcardResult.comprehension < 3) {
  // Trigger elaboration
  const elaboration = await aiService.generateElaborationQuestion(
    "Brut",
    ["Residual Sugar (g/L)", "Food Pairings"],
    concept,
    "Less than 12 g/L, pairs with oysters",
    flashcardResult.response
  );
}

// Phase 4: Connection Synthesis
const connectionQ = await aiService.generateConnectionQuestion(
  ["Wine Structure", "Food Pairing Principles"],
  course,
  previousQuestions,
  "Some - I know the basics"
);

const connectionEval = await aiService.evaluateConnectionAnswer(
  connectionQ,
  userAnswer,
  course,
  "Some - I know the basics"
);
```

## Testing

**Manual test**:
1. Generate high-level question for beginner user
2. Verify question includes introduction and length guidance
3. Provide partial answer mentioning only one background topic
4. Verify `scoreComprehension()` only scores mentioned topic
5. Verify response teaches missing information and asks follow-up
6. Test concept question with "no idea" response
7. Verify AI teaches the specific mechanism asked about
8. Test flashcard with score 2 answer
9. Verify receives full teaching with memory aids
10. Test connection question
11. Verify scenario-based with real constraints

**Expected behavior**:
- Questions always include response length guidance
- First questions include introductions (3 paragraphs, 2-3 sentences each)
- Evaluation starts with "✓" for positive reinforcement
- "No idea" responses trigger teaching of exact question asked
- Scoring only updates topics actually addressed in answer
- Conversation history prevents repetitive questions
- Language complexity adapts to user level
- Memorization phase provides adaptive support (elaboration, connections)
- Connection questions are scenario-based, not generic "explain relationship"

## Related Documentation
- Types: `src/types/course.ts` - Course and Concept interfaces
- Course Generation: `.docs/features/ai-course-generation.doc.md`
- Architecture: `.docs/prd.md` - Overall learning system design
