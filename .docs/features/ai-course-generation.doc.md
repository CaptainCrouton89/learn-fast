# AI-Powered Adaptive Course Generation

## Overview
Transforms any learning topic into a structured, time-optimized course through intelligent analysis, topic refinement, and parallel content generation. The system evaluates topic appropriateness, guides users through clarification, and generates comprehensive course structures with detailed concepts tailored to available time and existing knowledge.

## User Perspective
Users provide a broad topic (e.g., "machine learning"), specify time availability (15 minutes to 12+ hours), and indicate their background knowledge. The system analyzes whether the topic is appropriately scoped, asks clarifying questions to refine focus, then generates a complete course structure with concepts, prerequisite knowledge, and cross-concept connections.

## Data Flow
1. User initiates with topic, time availability, and existing understanding
2. AI analyzes topic appropriateness and generates clarifying questions via `analyzeTopic()`
3. User responds to clarification questions
4. AI refines topic to optimal scope via `refineTopic()`
5. AI generates base course structure with concepts via `generateCourseStructure()`
6. System generates detailed concept information in parallel using `Promise.all()`
7. Complete course object returned with all concepts fully populated

## Implementation

### Key Files
- `src/ai/courseService.ts` - Core course generation logic
- `src/ai/index.ts` - Public AIService interface exposing course methods
- `src/ai/prompts/course.ts` - System prompt for course structure generation
- `src/ai/prompts/topicRefinement.ts` - Prompts for topic analysis and refinement
- `src/ai/prompts/conceptDetail.ts` - Prompt for detailed concept expansion
- `src/ai/schemas.ts` - Zod schemas for structured AI output validation

### Topic Analysis Phase

**Function**: `CourseService.analyzeTopic()`
**Location**: `src/ai/courseService.ts:13-40`

Uses `generateObject()` with fast model to evaluate:
- Whether topic is appropriately scoped for available time
- Why topic may be too broad/narrow
- Suggested topic refinements
- Clarifying questions to guide user toward better scope

**Input Schema**:
```typescript
z.object({
  is_appropriate: z.boolean(),
  reason: z.string(),
  suggested_refinements: z.array(z.string()),
  clarifying_questions: z.array(z.string()),
})
```

**Prompt Strategy**: Uses time-complexity guidelines to recommend scope
- 15 min: Single focused aspect
- 30 min: Narrow topic (2-3 facets)
- 1 hour: Moderate breadth
- 2+ hours: Complex deep-dive

Reference: `src/ai/prompts/topicRefinement.ts:17-22`

### Topic Refinement Phase

**Function**: `CourseService.refineTopic()`
**Location**: `src/ai/courseService.ts:42-58`

Takes user's response to clarifying questions and generates refined topic string suitable for course generation. Uses `generateText()` to synthesize:
- User's specific interests from clarification responses
- Appropriate scope for time available
- Clear learning outcomes
- Focused boundaries

Returns single refined topic string ready for course structure generation.

### Course Structure Generation

**Function**: `CourseService.generateCourseStructure()`
**Location**: `src/ai/courseService.ts:60-117`

Two-phase generation process:

**Phase 1: Base Structure** (lines 69-85)
- Uses reasoning model with medium effort (`models.reasoningHigh`)
- Leverages `CourseGenerationSchema` for structured output
- Generates:
  - Course name with time indication
  - Background knowledge prerequisites (scaled by user level)
  - List of concept names only
  - Cross-concept connection scenarios

**Schema**: `CourseGenerationSchema` (`src/ai/schemas.ts:33-44`)
```typescript
{
  name: string,
  backgroundKnowledge: string[] | undefined,
  concepts: Array<{ name: string }>,
  "drawing-connections": string[]
}
```

**Phase 2: Parallel Concept Expansion** (lines 87-108)
- Uses `Promise.all()` to generate all concepts simultaneously
- Each concept processed via `generateObject()` with `ConceptDetailSchema`
- Uses mini reasoning model (`models.reasoningMini`) for efficiency
- Generates for each concept:
  - High-level topics to understand
  - Memorization structure (fields + items)
  - Domain-specific field headers (not generic "Definition")

**Schema**: `ConceptDetailSchema` (`src/ai/schemas.ts:46-66`)
```typescript
{
  "high-level": string[],
  memorize: {
    fields: string[],
    items: string[]
  }
}
```

**Time-Based Scaling**: System adjusts content volume based on available time
- <15 min: 2-3 topics, 3-5 items (essentials only)
- 15-60 min: 3-4 topics, 5-8 items (practical focus)
- 1-6 hours: 5-7 topics, 10-15 items (balanced)
- 6-12 hours: 8-10 topics, 15-20 items (detailed)
- 12+ hours: 10-12 topics, 20-30 items (mastery)

Reference: `src/ai/prompts/conceptDetail.ts:6-12`

**Domain Adaptation**: Adjusts memorization vs conceptual balance
- Science/Medical: -30% topics, +50% memorization
- CS/Engineering: +30% topics, minimal memorization
- Philosophy/Theory: Maximize topics, minimal memorization

Reference: `src/ai/prompts/conceptDetail.ts:14-19`

### Key Flows

**Complete Course Generation Flow**:
```
analyzeTopic()
  ↓ [returns appropriateness + questions]
[User responds to clarifying questions]
  ↓
refineTopic()
  ↓ [returns refined topic string]
generateCourseStructure()
  ├─ Phase 1: Base structure (1 API call)
  └─ Phase 2: Concept details (N parallel calls)
  ↓ [returns complete Course object]
```

**Concept Detail Generation** (parallel execution):
```
For each concept in concepts:
  generateObject({
    model: reasoningMini,
    schema: ConceptDetailSchema,
    prompt: conceptDetailPrompts.userPrompt(
      courseName,
      conceptName,
      otherConceptNames,
      timeAvailable,
      existingUnderstanding
    )
  })
```

Reference: `src/ai/courseService.ts:87-108`

## Configuration

**AI Models** (via `@/config/models`):
- `models.fast` - Topic analysis and refinement
- `models.reasoningHigh` - Base course structure (with medium reasoning effort)
- `models.reasoningMini` - Parallel concept detail generation

**Provider Options**:
- OpenAI reasoning effort: "medium" for course structure generation

Reference: `src/ai/courseService.ts:73-76`

## Usage Example

```typescript
import { AIService } from '@/ai';

const aiService = new AIService();

// Step 1: Analyze topic
const analysis = await aiService.analyzeTopic(
  "machine learning",
  "30min",
  "Some - I know the basics"
);

if (!analysis.is_appropriate) {
  // Show clarifying questions to user
  console.log(analysis.clarifying_questions);
}

// Step 2: Refine topic based on user response
const refinedTopic = await aiService.refineTopic(
  "machine learning",
  "I want to understand neural networks",
  "30min"
);

// Step 3: Generate complete course
const course = await aiService.generateCourseStructure(
  refinedTopic,
  null, // or documentContent string
  "30min",
  "Some - I know the basics",
  "Understand neural network fundamentals"
);

// Course structure ready with:
// - course.name
// - course.backgroundKnowledge (prerequisites to teach)
// - course.concepts (array with high-level topics + memorization structure)
// - course["drawing-connections"] (scenarios for synthesis)
```

## Testing

**Manual test**:
1. Call `analyzeTopic()` with broad topic like "wine" and 15min time
2. Verify system suggests narrowing (e.g., to sweetness levels)
3. Provide clarification response
4. Call `refineTopic()` and verify focused topic string
5. Call `generateCourseStructure()` with refined topic
6. Verify course has appropriate number of concepts for time (1-2 for 15min)
7. Verify concepts have domain-specific fields (not generic "Definition")
8. Verify background knowledge appropriate for user level

**Expected behavior**:
- Topic analysis completes in <2 seconds with fast model
- Refined topic is specific and time-appropriate
- Course generation completes in 10-20 seconds (parallel concept generation)
- Concepts scaled correctly to available time
- Field headers are domain-specific (e.g., "Residual Sugar (g/L)" not "Definition")
- Background knowledge empty for expert users, populated for beginners

## Related Documentation
- Types: `src/types/course.ts` - Course and Concept interfaces
- Prompts: `src/ai/prompts/` - All system prompts for course generation
- Architecture: `.docs/prd.md` - Learning phases and system design
