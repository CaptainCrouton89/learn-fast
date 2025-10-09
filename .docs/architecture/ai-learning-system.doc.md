# AI Learning System Architecture

## Overview
LearnFast is an AI-powered adaptive learning platform that transforms user-provided content into personalized, interactive courses. The system uses OpenAI's language models through the Vercel AI SDK to generate dynamic curricula and provide intelligent tutoring that adapts to each learner's pace, prior knowledge, and time constraints.

**Core Value Proposition**: 40% faster learning than traditional methods while maintaining >85% knowledge retention through AI-driven personalization and adaptive questioning.

## Tech Stack
- **AI Integration**: Vercel AI SDK v4 with OpenAI models
- **Language Models**:
  - `gpt-5` (reasoning-high) - Complex course structure generation
  - `gpt-5-mini` (reasoning-mini) - Concept detail generation
  - `gpt-4.1` (standard) - Interactive teaching and responses
  - `gpt-4.1-mini` (fast) - Quick evaluations and scoring
- **Type Safety**: Zod schemas for structured AI outputs
- **Backend**: Next.js 15 API Routes with TypeScript
- **Database**: Supabase (PostgreSQL)

## Architecture Diagram
```
┌─────────────────────────────────────────────────────────────┐
│                    User Interface Layer                      │
│              (Next.js App Router Components)                 │
└────────────────────┬────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────┐
│                   AIService Facade                           │
│                  (src/ai/index.ts)                           │
│  - Unified interface for all AI operations                   │
│  - Delegates to specialized services                         │
└─────┬───────────────┬───────────────┬──────────────────────┘
      │               │               │
      ▼               ▼               ▼
┌──────────┐   ┌──────────────┐   ┌────────────────┐
│ Course   │   │ Generation   │   │  Evaluation    │
│ Service  │   │   Service    │   │   Service      │
└─────┬────┘   └──────┬───────┘   └────────┬───────┘
      │               │                     │
      │               │                     │
      └───────────────┴─────────────────────┘
                      │
                      ▼
         ┌────────────────────────────┐
         │   Vercel AI SDK            │
         │  - generateObject (Zod)    │
         │  - generateText            │
         │  - tool (function calling) │
         └────────────┬───────────────┘
                      │
                      ▼
         ┌────────────────────────────┐
         │   OpenAI API               │
         │  - gpt-5 (reasoning)       │
         │  - gpt-5-mini              │
         │  - gpt-4.1                 │
         │  - gpt-4.1-mini            │
         └────────────────────────────┘
```

## Core Layers

### Service Layer Architecture
Location: `src/ai/`
Pattern: Facade + Delegation

**AIService (src/ai/index.ts:10-313)**
- **Purpose**: Single entry point for all AI operations
- **Pattern**: Facade that delegates to specialized services
- **Responsibilities**:
  - Method routing to appropriate service
  - Consistent error handling across services
  - Type safety enforcement via exported schemas

**CourseService (src/ai/courseService.ts:12-117)**
- **Purpose**: Course curriculum generation and topic refinement
- **Key Methods**:
  - `analyzeTopic()` (lines 13-40): Validates topic scope and suggests refinements
  - `refineTopic()` (lines 42-58): Iterative topic clarification based on user responses
  - `generateCourseStructure()` (lines 60-116): Two-phase generation using reasoning models
- **Model Usage**:
  - `models.reasoningHigh` for course structure (line 70)
  - `models.reasoningMini` for concept details (line 90)
  - `models.fast` for topic analysis (line 24)
- **Data Flow**: Raw topic → Analysis → Refinement → Course structure → Concept enrichment

**GenerationService (src/ai/generationService.ts:13-295)**
- **Purpose**: Dynamic question generation for all learning phases
- **Key Methods**:
  - `generateHighLevelQuestion()` (lines 14-66): Overview phase probing questions
  - `generateConceptQuestion()` (lines 68-118): Focused concept exploration
  - `generateConnectionQuestion()` (lines 120-166): Multi-concept synthesis scenarios
  - `generateElaborationQuestion()` (lines 169-211): Deeper dive on struggling topics
  - `generateConnectionToStruggling()` (lines 214-244): Bridge known ↔ unknown items
  - `generateHighLevelRecall()` (lines 247-294): Synthesis after memorization
- **Pattern**: Conversation history management (last 10 messages for context)
- **Model Usage**: Exclusively `models.standard` for natural teaching flow

**EvaluationService (src/ai/evaluationService.ts:19-493)**
- **Purpose**: Answer comprehension assessment and intelligent feedback
- **Key Methods**:
  - `scoreComprehension()` (lines 20-100): Multi-topic scoring via function calling
  - `generateHighLevelResponse()` (lines 102-176): Adaptive responses with progress tracking
  - `generateConceptResponse()` (lines 178-225): Concept-specific feedback
  - `evaluateConceptAnswer()` (lines 227-273): Structured concept comprehension scoring
  - `evaluateFlashcardAnswer()` (lines 275-326): Memorization item evaluation
  - `evaluateConnectionAnswer()` (lines 328-374): Synthesis question evaluation
  - `evaluateElaborationAnswer()` (lines 376-407): Deep understanding assessment
  - `evaluateHighLevelAnswer()` (lines 447-492): Post-memorization recall evaluation
- **Pattern**: Function calling for structured comprehension updates (lines 73-96)
- **Model Usage**: Primarily `models.fast` for quick evaluation turnaround

### Prompt Engineering Layer
Location: `src/ai/prompts/`
Pattern: Centralized prompt templates

**Prompt Organization**:
- `course.ts` - Course generation system prompts with time/subject adaptations
- `topicRefinement.ts` - Topic analysis and clarification prompts
- `conceptDetail.ts` - Concept expansion prompts
- `highLevel.ts` - Overview phase teaching prompts
- `conceptLearning.ts` - Concept phase teaching prompts
- `connection.ts` - Multi-concept synthesis prompts
- `memorization/flashcard.ts` - Memorization evaluation prompts
- `memorization/elaboration.ts` - Deep dive prompts for struggling items
- `memorization/connectionQuestion.ts` - Bridge-building prompts
- `memorization/conceptAwareHighLevel.ts` - Post-memorization synthesis prompts

**Prompt Characteristics**:
- Role-based system prompts with explicit constraints
- Context-aware user prompts with structured templates
- Response length guidance embedded in questions
- Adaptive difficulty based on `existingUnderstanding` level

### Schema Layer
Location: `src/ai/schemas.ts`
Pattern: Zod schemas for type-safe AI responses

**Key Schemas**:
- `CourseGenerationSchema` (lines 33-44): Course structure with concepts and connections
- `ConceptDetailSchema` (lines 46-66): High-level topics + memorization items with fields
- `FlashcardResponseSchema` (lines 3-6): Comprehension score (0-5) + feedback
- `ConceptAnswerEvaluationSchema` (lines 8-15): Comprehension + response + target topic
- `ComprehensionUpdateSchema` (lines 17-31): Multi-topic progress updates
- `LearningGoalSuggestionsSchema` (lines 68-70): Four tailored learning goals

**Pattern**: Factory functions for dynamic enum constraints based on available topics

## Data Flow Patterns

### Course Generation Flow
1. **User Input** → Topic description + preferences (time, understanding level, learning goals)
2. **Topic Analysis** (`CourseService.analyzeTopic` - line 13)
   - Validates topic scope against time constraints
   - Suggests refinements for overly broad/narrow topics
   - Generates clarifying questions
   - Uses `models.fast` for quick turnaround
3. **Topic Refinement** (`CourseService.refineTopic` - line 42)
   - Iterative Q&A to narrow scope
   - User responses inform final topic formulation
4. **Course Structure Generation** (`CourseService.generateCourseStructure` - line 60)
   - Phase 1: `models.reasoningHigh` generates base structure (line 69)
     - Course name with time context
     - Background knowledge prerequisites (scaled by user level)
     - Concept list (limited by time constraints)
     - Connection scenarios for synthesis phase
   - Phase 2: Parallel concept enrichment via `models.reasoningMini` (lines 87-108)
     - High-level topics per concept
     - Memorization items with field structure
5. **Persistence** → Structured `Course` object saved to database

### Interactive Learning Flow - High-Level Phase
**Purpose**: Establish foundational understanding of course-level concepts

1. **Question Generation** (`GenerationService.generateHighLevelQuestion` - line 14)
   - First question includes 3-paragraph course introduction (lines 46-48)
   - Probes background knowledge topics
   - Maintains conversation context (last 10 messages - line 38)
   - Uses `models.standard` for natural teaching style
2. **User Response** → Natural language answer
3. **Comprehension Scoring** (`EvaluationService.scoreComprehension` - line 20)
   - Identifies which topics user addressed
   - Scores each on 0-5 scale via function calling (lines 73-96)
   - Uses `models.fast` for quick scoring
4. **Adaptive Response** (`EvaluationService.generateHighLevelResponse` - line 102)
   - Acknowledges correct understanding
   - Corrects misconceptions
   - Provides elaboration on weak areas
   - Generates follow-up question targeting gaps
   - Progress summary informs next question focus (lines 118-135)
5. **Progress Tracking** → Comprehension map updated per topic
6. **Repeat** until all background topics ≥ 5/5 (mastered)

### Interactive Learning Flow - Concept Phase
**Purpose**: Deep understanding of individual concepts

1. **Question Generation** (`GenerationService.generateConceptQuestion` - line 68)
   - First question includes 3-paragraph concept introduction (lines 99-101)
   - Explores specific high-level topics within concept
   - Context-aware based on conversation history (lines 90-94)
   - Includes response length guidance
2. **User Response** → Answer demonstrating understanding
3. **Structured Evaluation** (`EvaluationService.evaluateConceptAnswer` - line 227)
   - Returns: `{ comprehension: 0-5, response: string, targetTopic: string }`
   - Identifies which high-level topic was addressed (line 12-14)
   - Uses `ConceptAnswerEvaluationSchema` for type safety (line 266)
4. **Adaptive Response** (`EvaluationService.generateConceptResponse` - line 178)
   - Focuses on unmastered topics (line 183)
   - Adapts difficulty to user's existing understanding (line 182)
   - Provides corrective feedback or asks deeper questions
5. **Progress Tracking** → Per-topic comprehension scores
6. **Repeat** until all high-level topics ≥ 5/5 (mastered)

### Interactive Learning Flow - Memorization Phase
**Purpose**: Retain key facts, terms, and details

**Phase Structure**: Each concept has memorization items with multiple fields
- Example: Concept "Cell Biology" → Items: "Mitochondria", "Ribosome", etc.
- Fields: ["Name", "Function", "Location"] - defined in `ConceptDetailSchema` (lines 52-56)

**Flow**:
1. **Item Presentation** → System asks about random item + field
   - Example: "What is the function of the Mitochondria?"
2. **User Response** → Answer attempt
3. **Flashcard Evaluation** (`EvaluationService.evaluateFlashcardAnswer` - line 275)
   - Comprehension score 0-5
   - Contextual feedback
   - Previous attempts inform evaluation (lines 302-311)
4. **Adaptive Interventions** (triggered by performance):
   - **Low comprehension (< 3)**: `generateElaborationQuestion()` (line 169)
     - Deeper conceptual question about the item
     - Helps build understanding before re-attempting memorization
   - **Mastered item + struggling item exists**: `generateConnectionToStruggling()` (line 214)
     - Bridge question connecting strong → weak item
     - Example: "How does X (mastered) relate to Y (struggling)?"
   - **After covering all items**: `generateHighLevelRecall()` (line 247)
     - Synthesis question across memorized items
     - Focuses on weak topics and struggling items (lines 273-279)
     - Validates retention and application
5. **Progress Tracking** → Per-item comprehension averages
6. **Repeat** until item averages ≥ 4/5 across all fields

### Interactive Learning Flow - Connections Phase
**Purpose**: Synthesize understanding across multiple concepts

1. **Connection Selection** → System selects connection scenario from course (line 121)
   - Scenarios defined during course generation
   - Example: "When to use microservices vs monolith?"
2. **Question Generation** (`GenerationService.generateConnectionQuestion` - line 120)
   - Scenario-based practical questions
   - Requires applying knowledge from multiple concepts
   - Previous questions tracked to avoid repetition (lines 143-152)
3. **User Response** → Synthesis answer demonstrating cross-concept understanding
4. **Evaluation** (`EvaluationService.evaluateConnectionAnswer` - line 328)
   - Validates application of concepts
   - Returns feedback + optional follow-up question (lines 361-371)
5. **Repeat** for all connection scenarios

## Integration Points

### Vercel AI SDK Integration
**Primary Functions**:

1. **`generateObject`** (used in CourseService, EvaluationService)
   - **Purpose**: Structured data generation with type safety
   - **Pattern**: Zod schema → JSON object
   - **Examples**:
     - Course structure generation (courseService.ts:69)
     - Concept detail generation (courseService.ts:89)
     - Comprehension scoring (evaluationService.ts:266)
     - Flashcard evaluation (evaluationService.ts:319)
   - **Provider Options**: `reasoning_effort: "medium"` for gpt-5 models (courseService.ts:73-76)

2. **`generateText`** (used in all services)
   - **Purpose**: Natural language responses
   - **Pattern**: Message array → text response
   - **Message Format**: `{ role: "system" | "user" | "assistant", content: string }`
   - **Context Window**: Last 10 messages for generation (generationService.ts:38)
   - **Context Window**: Last 6 messages for evaluation (evaluationService.ts:57)

3. **`tool`** (used in EvaluationService)
   - **Purpose**: Function calling for structured comprehension updates
   - **Pattern**: Tool definition → AI decides when to call → Execute function
   - **Example**: `update_comprehension` tool (evaluationService.ts:74-96)
     - AI scores topics mentioned in user answer
     - Updates comprehension map via function execution
     - Returns confirmation message

**Model Selection Strategy**:
- **Reasoning-high (`gpt-5`)**: Complex structural decisions (course generation)
- **Reasoning-mini (`gpt-5-mini`)**: Focused reasoning tasks (concept details)
- **Standard (`gpt-4.1`)**: Interactive teaching, natural conversation
- **Fast (`gpt-4.1-mini`)**: Quick evaluations, scoring, feedback

### OpenAI Model Configuration
Location: `@/config/models` (imported in index.ts:2, courseService.ts:3, generationService.ts:2)

**Expected Model Exports**:
```typescript
{
  reasoningHigh: openai('gpt-5'),
  reasoningMini: openai('gpt-5-mini'),
  standard: openai('gpt-4.1'),
  fast: openai('gpt-4.1-mini')
}
```

**Model Characteristics**:
- **gpt-5**: Deep reasoning, slower, higher cost - for critical decisions
- **gpt-5-mini**: Focused reasoning, moderate speed - for detailed planning
- **gpt-4.1**: Fast, conversational, reliable - for teaching
- **gpt-4.1-mini**: Fastest, cheapest - for simple evaluations

### Type System Integration
Location: `@/types/course` (imported in index.ts:3, courseService.ts:4, generationService.ts:3, evaluationService.ts:4)

**Expected Course Type**:
```typescript
interface Course {
  name: string;
  backgroundKnowledge?: string[];
  concepts: Concept[];
  "drawing-connections": string[];
}

interface Concept {
  name: string;
  "high-level": string[];
  memorize: {
    fields: string[];
    items: string[];
  };
}
```

**Type Safety Pattern**:
1. Zod schema defines AI output structure
2. Schema infers TypeScript type
3. `generateObject` returns typed object
4. Application code uses typed data with full IntelliSense

## Service Patterns

### Conversation History Management
**Pattern**: Sliding window context

**Implementation**:
- Store conversation as `Array<{ role: string; content: string }>`
- Take last N entries before sending to AI (N=10 for generation, N=6 for evaluation)
- Format as proper message objects: `{ role: "system" | "user" | "assistant", content: string }`
- Prepend system prompt, append user prompt

**Example** (generationService.ts:36-58):
```typescript
const messages = [
  { role: "system", content: systemPrompt },
  ...conversationHistory.slice(-10).map(entry => ({
    role: entry.role === "user" ? "user" : "assistant",
    content: entry.content
  })),
  { role: "user", content: currentPrompt }
];
```

### Progress Tracking Pattern
**High-Level Phase**:
- `Map<string, number>` - topic → comprehension score (0-5)
- Updated via function calling (`scoreComprehension` - evaluationService.ts:20)
- Progress summary guides next question focus (evaluationService.ts:116-135)

**Concept Phase**:
- Per-topic comprehension within concept
- Structured evaluation returns target topic + score (evaluationService.ts:227-273)
- Tracks which high-level topics have been mastered

**Memorization Phase**:
- Per-item comprehension averages across attempts
- Identifies struggling items (comprehension < 3)
- Triggers interventions (elaboration, connections)

### Prompt Engineering Patterns

1. **Role-Based System Prompts**
   - Define AI's expertise and teaching style
   - Set explicit constraints (time limits, subject adaptations)
   - Example: `coursePrompts.system` (prompts/course.ts:2-35)

2. **Context Injection**
   - User level: "Beginner", "Intermediate", "Advanced"
   - Time available: Scales content volume
   - Learning goals: Focuses curriculum
   - Example: `coursePrompts.userPrompt()` (prompts/course.ts:37-69)

3. **Response Length Guidance**
   - Embedded in questions to control answer scope
   - Examples: "In 2-3 sentences...", "In a paragraph...", "In a few words..."
   - Prevents overwhelming novices or under-challenging experts
   - Added to all questions (generationService.ts:49, 101)

4. **Structured Output Instructions**
   - Clear format expectations in prompts
   - Zod schemas enforce structure
   - Example: Connection evaluation returns `response` + optional `followUp` (evaluationService.ts:361-371)

## Critical Implementation Details

### Two-Phase Course Generation
**Rationale**: Balance quality with performance

**Phase 1: Course Structure** (courseService.ts:69-85)
- Uses `models.reasoningHigh` with `reasoning_effort: "medium"`
- Generates: name, background knowledge, concept list, connection scenarios
- Time limits: Strict concept/connection counts based on available time (prompts/course.ts:6-12)
- Subject adaptations: Adjust memorization vs conceptual balance (prompts/course.ts:14-20)

**Phase 2: Concept Enrichment** (courseService.ts:87-108)
- Parallel `generateObject` calls for each concept
- Uses `models.reasoningMini` for focused reasoning
- Generates: high-level topics, memorization structure (fields + items)
- Each concept enriched independently for speed

### Adaptive Learning Mechanics
**Multi-Phase Progression**:
1. **High-Level**: Overview understanding → Gate to deep dive
2. **Concepts**: Per-concept mastery → Sequential or parallel
3. **Memorization**: Fact retention with adaptive interventions
4. **Connections**: Synthesis across concepts

**Adaptive Elements**:
- Question difficulty scales to `existingUnderstanding` level
- Weak topics receive extra focus (evaluationService.ts:129-135)
- Struggling items trigger elaboration questions (generationService.ts:169)
- Mastered items used to teach struggling ones (generationService.ts:214)
- Response length guidance matches complexity

### Comprehension Scoring via Function Calling
**Pattern**: AI decides which topics to score based on user answer

**Implementation** (evaluationService.ts:73-96):
```typescript
tools: {
  update_comprehension: tool({
    description: "Update comprehension score for a specific topic",
    inputSchema: z.object({
      topic: z.enum(topics),
      comprehension: z.number().min(0).max(5)
    }),
    execute: async ({ topic, comprehension }) => {
      // Update comprehension map
      // Keep highest score if multiple updates
    }
  })
}
```

**Benefits**:
- AI only scores topics actually addressed in answer
- Avoids penalizing topics not yet discussed
- Supports multi-topic answers
- Type-safe via Zod enum constraint

### Conversation Context Windowing
**Challenge**: Token limits + cost management + context relevance

**Solution**: Sliding window approach
- Generation: Last 10 messages (generationService.ts:38, 90)
- Evaluation: Last 6 messages (evaluationService.ts:57)
- Always include: System prompt + current user message

**Rationale**:
- 10 messages ≈ 5 Q&A exchanges - enough for coherent teaching
- 6 messages ≈ 3 Q&A exchanges - enough for evaluation context
- Prevents token bloat on long learning sessions
- Maintains recent context for adaptive responses

### Error Handling Strategy
**Not Implemented Yet** - Current services assume success

**Recommended Patterns**:
- Retry with exponential backoff for transient API failures
- Fallback to faster models if reasoning models timeout
- Schema validation errors → Re-prompt with constraints
- Rate limit errors → Queue and notify user of delay

## Performance Considerations

### Latency Targets
- **Course Generation**: < 30 seconds (PRD line 852)
- **Question Generation**: < 3 seconds (PRD line 853)
- **Answer Evaluation**: < 2 seconds (PRD line 451)

### Optimization Strategies

1. **Parallel Concept Enrichment** (courseService.ts:87-108)
   - All concepts enriched simultaneously via `Promise.all`
   - Reduces total generation time vs sequential

2. **Model Selection by Task**
   - Reasoning models only for structural decisions
   - Fast models for simple evaluations
   - Saves cost and reduces latency

3. **Conversation History Pruning**
   - Limit context window to recent messages
   - Reduces tokens per request
   - Lowers cost and latency

4. **Structured Output via Zod**
   - Type-safe parsing without retry loops
   - Vercel AI SDK handles schema enforcement
   - Eliminates manual JSON parsing errors

### Scalability Considerations
**Current Architecture**: Stateless service layer

**Scaling Vectors**:
- Horizontal: Multiple Next.js instances behind load balancer
- Vertical: Increase API route instance limits
- Caching: React Query on client for course data (PRD line 774)
- Rate Limiting: 10 course generations/hour per user (PRD line 643)

**Bottlenecks**:
- OpenAI API rate limits (org-level)
- Course generation reasoning models (slower)
- Database writes for progress tracking (high frequency)

## Security Architecture

### API Key Management
- OpenAI API key in environment variables (PRD line 703)
- Never exposed to client
- All AI calls server-side only

### Data Privacy
- User answers and conversation history stored server-side
- No PII in course content (PRD line 596)
- Course data exportable as JSON (PRD line 596)

### Input Validation
- Zod schemas validate AI responses
- User inputs sanitized before inclusion in prompts
- Content limits enforced (100k chars text, 50MB PDFs - PRD lines 382-387)

## Key Design Decisions

### 1. Facade Pattern for AIService
**Context**: Multiple specialized AI operations needed

**Decision**: Single `AIService` class that delegates to specialized services

**Rationale**:
- Simplifies API route imports (single import vs. three)
- Consistent error handling and logging entry point
- Easy to add cross-cutting concerns (auth, rate limiting)
- Clear separation of concerns (course vs. generation vs. evaluation)

**Trade-offs**:
- Extra indirection layer
- All methods proxied through facade

**Implementation**: index.ts:10-313

### 2. Separate Service Classes by Responsibility
**Context**: Distinct phases of AI interaction (generation, evaluation, course creation)

**Decision**: Three services - CourseService, GenerationService, EvaluationService

**Rationale**:
- CourseService: Structural decisions (course/concept generation)
- GenerationService: Question creation for all phases
- EvaluationService: Answer assessment and feedback
- Each service uses appropriate models for its tasks
- Clear boundaries prevent method sprawl

**Trade-offs**:
- More files to navigate
- Some conceptual overlap (e.g., high-level vs. concept questions)

**Implementation**:
- courseService.ts (117 lines)
- generationService.ts (295 lines)
- evaluationService.ts (493 lines)

### 3. Centralized Prompt Management
**Context**: Prompts are complex, multi-part, and reused

**Decision**: Separate `prompts/` directory with dedicated files per learning phase

**Rationale**:
- Prompts are first-class artifacts, not strings scattered in code
- Easy to iterate and test prompts independently
- Version control tracks prompt changes clearly
- Supports A/B testing different prompt strategies

**Trade-offs**:
- Extra files to maintain
- Need to import from multiple locations

**Implementation**: src/ai/prompts/ (11 files)

### 4. Zod Schemas for Type Safety
**Context**: AI responses must match expected structure

**Decision**: Define all AI output structures as Zod schemas

**Rationale**:
- Runtime validation ensures AI returns correct shape
- TypeScript types inferred from schemas (single source of truth)
- Vercel AI SDK `generateObject` uses schemas natively
- Catches schema violations immediately vs. runtime errors later

**Trade-offs**:
- Schema definition overhead
- Some schemas are trivial (e.g., FlashcardResponseSchema - 2 fields)

**Implementation**: schemas.ts (70 lines)

### 5. Function Calling for Comprehension Scoring
**Context**: Need to score multiple topics from single user answer

**Decision**: Use `tool` function calling vs. structured output

**Rationale**:
- AI decides which topics user actually addressed
- Avoids scoring topics not yet discussed
- Supports variable number of updates (1-N topics)
- More accurate than forced structured output with nulls

**Trade-offs**:
- More complex than simple `generateObject`
- Tool execution overhead

**Implementation**: evaluationService.ts:73-96

### 6. Conversation History Sliding Window
**Context**: Long learning sessions generate extensive conversation history

**Decision**: Keep last 10 messages (generation) or 6 messages (evaluation)

**Rationale**:
- Recent context most relevant for next question/response
- Limits token usage and cost
- Prevents context window overflow
- 5-6 Q&A exchanges provide sufficient coherence

**Trade-offs**:
- Loses older context (could forget user struggles from earlier)
- Magic numbers (10, 6) not configurable

**Implementation**:
- generationService.ts:38, 90
- evaluationService.ts:57, 206

### 7. Model Stratification by Task Complexity
**Context**: OpenAI offers models with different speed/cost/capability trade-offs

**Decision**:
- `gpt-5` (reasoning-high) → Course structure generation
- `gpt-5-mini` (reasoning-mini) → Concept detail generation
- `gpt-4.1` (standard) → Interactive teaching and questions
- `gpt-4.1-mini` (fast) → Quick evaluations and scoring

**Rationale**:
- GPT-5 reasoning models excel at structural planning (curriculum design)
- GPT-4.1 models better for natural conversation (teaching)
- Mini variants sufficient for simple evaluations (scoring)
- Optimizes cost vs. quality vs. latency

**Trade-offs**:
- Complexity managing multiple models
- Potential quality variance across phases

**Implementation**:
- courseService.ts:24, 70, 90
- generationService.ts:60, 112, 160, etc.
- evaluationService.ts:70, 170, 219, etc.

## Further Documentation
- Product Requirements: `.docs/prd.md`
- Features: `.docs/features/`
- API Endpoints: To be documented
- Setup Instructions: `CLAUDE.md`
