# Course Type System Refactoring

## Overview
The course type system was refactored from a traditional module-lesson hierarchical structure to a concept-based learning architecture optimized for adaptive, spaced-repetition learning with AI tutoring. This refactoring fundamentally changed how courses are structured, stored, and progressed through, replacing the old modules/lessons model with concepts containing high-level topics and memorization items.

## User Perspective
Users experience the same high-level course creation workflow, but the underlying structure now supports more granular tracking and adaptive learning:
- **Course Creation**: Same wizard interface, but generated courses now organize content into concepts rather than modules
- **Learning Progress**: Progress tracks concept comprehension and individual item mastery instead of lesson completion
- **Spaced Repetition**: The new structure enables SM-2 algorithm tracking at the item level for optimal retention
- **AI Tutoring**: The tutor can ask targeted questions about specific high-level topics or memorization items within a concept

## Data Flow

### Course Generation Flow
1. User submits course creation request via `create-course-wizard.tsx`
2. Request validated against `GenerateCourseRequestSchema` in `/api/courses/generate`
3. AI generates `CourseJSON` with concept-based structure via `generateCourse()`
4. `CourseJSON` validated against `CourseJSONSchema` before database storage
5. Course saved to `courses` table with typed `course_data` JSONB field
6. Initial `course_progress` record created with concept tracking fields

### Learning Session Flow
1. User accesses course via `/learn/[courseId]/page.tsx`
2. API fetches course and validates `course_data` against `CourseJSONSchema`
3. Progress fetched and `concepts_progress` field parsed into `ConceptProgressTracking` structure
4. Chat interface passes concept context to AI tutor
5. AI asks questions targeting specific high-level topics or memorization items
6. User responses evaluated, comprehension scores recorded in `ConceptAttempt` or `FlashcardAttempt`
7. Progress updated with new attempt data and SM-2 scheduling information

### Progress Update Flow
1. Client sends progress update via `/api/courses/[courseId]/progress`
2. Request validated against `UpdateProgressRequestSchema`
3. Performance data converted from camelCase (API) to snake_case (database)
4. `concepts_progress` updated with new `ConceptProgressTracking` data
5. SM-2 scheduling fields (`easeFactor`, `interval`, `nextDuePosition`) recalculated
6. Updated progress returned to client

## Implementation

### Key Files

#### Type Definitions
- `src/types/course.ts` (215 lines) - Complete type system for concept-based courses
  - Core schemas: `ConceptSchema`, `MemorizeSchema`, `CourseJSONSchema`
  - Progress types: `ConceptProgressTracking`, `ItemProgress`, `TopicProgress`
  - Attempt tracking: `FlashcardAttempt`, `ConceptAttempt`, `SpecialQuestion`
  - SM-2 scheduling: `FlashcardSchedule` with `easeFactor`, `interval`, `duePosition`
  - Database mapping: `Course`, `CourseProgress` with properly typed JSON fields

- `src/types/database.types.ts` (44 lines changed) - Database schema types
  - Added `concepts_progress` JSONB field to `course_progress` table
  - Added `current_concept`, `current_phase` tracking fields
  - Removed legacy module/lesson tracking fields (migrated to concept tracking)

#### AI Generation
- `src/lib/ai/course-generator.ts` - Generates `CourseJSON` with concept structure
  - Uses `generateObject()` with `CourseJSONSchema` for type-safe generation
  - Returns structured concepts with `high-level` and `memorize` fields

- `src/ai/prompts/course-generator.ts` - Detailed prompt engineering for concept generation
  - Time-scaling logic: maps `timeAvailable` to concept/connection counts
  - Domain adaptation: adjusts memorization vs. conceptual balance by subject
  - Field principles: enforces domain-specific fields (not generic "Term/Definition")
  - Connection scenarios: creates synthesis questions requiring multiple concepts

#### API Routes
- `src/app/api/courses/generate/route.ts` - Course creation endpoint
  - Validates `GenerateCourseRequest` with preferences
  - Generates `CourseJSON` via AI
  - Creates initial progress record with concept tracking

- `src/app/api/courses/[courseId]/learn/route.ts` - Learning session endpoint
  - Validates `course_data` against `CourseJSONSchema` on fetch
  - Validates `session_memory` against `SessionMemorySchema`
  - Passes concept context to AI tutor
  - Returns streaming response for chat interface

- `src/app/api/courses/[courseId]/progress/route.ts` - Progress update endpoint
  - Validates `UpdateProgressRequest` with performance data
  - Transforms camelCase to snake_case for database
  - Updates `concepts_progress` with attempt and scheduling data

#### Components
- `src/components/courses/create-course-wizard.tsx` - Course creation UI
  - Uses `GenerateCourseRequestSchema` for form validation
  - Submits to `/api/courses/generate`
  - No changes to UI, but generates concept-based courses

- `src/components/learning/chat-interface.tsx` - Currently disabled (AI SDK 5 migration)
  - Previously used `useChat` hook with concept context
  - Passed `moduleIndex`/`lessonIndex` (legacy naming, now maps to concept indices)
  - Will be re-implemented with AI SDK 5 compatible approach

- `src/components/learning/course-outline.tsx` - Currently disabled
  - Needs refactoring to display concepts instead of modules/lessons
  - Will show concept tree with high-level topics and memorization progress

### Database

#### Tables
- `courses` table:
  - `course_data` (JSONB): Stores `CourseJSON` with `concepts` array
  - `metadata` (JSONB): Stores `CourseMetadata` with generation details
  - Structure: `{ name, concepts: [{ name, high-level, memorize }], drawing-connections, metadata }`

- `course_progress` table:
  - `current_concept` (text): Name of current concept being learned
  - `current_phase` (text): Learning phase (e.g., "memorization", "high-level", "synthesis")
  - `concepts_progress` (JSONB): Stores `ConceptProgressTracking` with attempt history
  - `performance` (JSONB): SM-2 scheduling data (`comprehension_scores`, `flashcard_accuracy`, `time_spent`)
  - `session_memory` (JSONB): Conversation history for AI tutor context

#### RPC Functions
- `get_concept_count(data: Json)`: Returns count of concepts in `CourseJSON`
- `get_concept_comprehension(concept_name: string, concepts_progress_data: Json)`: Returns 0-1 comprehension score for a concept
- `get_course_progress_percentage(concepts_progress_data: Json, total_concepts: number)`: Calculates overall course progress
- `get_due_flashcard_items(concept_name: string, concepts_progress_data: Json, current_position: number)`: Returns items due for review based on SM-2 scheduling

## Configuration
No environment variables or feature flags specific to this refactoring. Uses existing:
- `OPENAI_API_KEY` - For AI course generation
- Supabase connection for database access

## Type System Details

### CourseJSON Structure (Concept-Based)

```typescript
{
  name: string,                    // "Quick 15-Minute Guide to Wine Basics"
  concepts: [
    {
      name: string,                // "Wine Classification"
      "high-level": string[],      // ["Types by color", "Sugar levels", "Body characteristics"]
      memorize: {
        fields: string[],          // ["Residual Sugar (g/L)", "Food Pairings", "Common Regions"]
        items: string[]            // ["Riesling", "Chardonnay", "Cabernet Sauvignon"]
      }
    }
  ],
  "drawing-connections": string[], // Synthesis scenarios requiring multiple concepts
  metadata: {
    version: string,
    generatedBy: string,
    totalEstimatedHours: number
  }
}
```

### Key Type Changes

#### Old Structure (Module/Lesson)
```typescript
// DEPRECATED
{
  modules: [
    {
      id: string,
      title: string,
      lessons: [
        {
          id: string,
          title: string,
          content: string,
          exercises: Exercise[]
        }
      ]
    }
  ]
}
```

#### New Structure (Concept-Based)
```typescript
// CURRENT
{
  concepts: [
    {
      name: string,                // Concept name (no ID, name is unique)
      "high-level": string[],      // High-level topics within concept
      memorize: {
        fields: string[],          // Domain-specific fields (NOT "Term", "Definition")
        items: string[]            // Items to memorize
      }
    }
  ]
}
```

### Progress Tracking Types

#### ConceptProgressTracking
```typescript
{
  conceptName: string,
  itemsProgress: Record<string, ItemProgress>,        // Map → Record for JSON
  topicProgress: Record<string, TopicProgress>,       // Map → Record for JSON
  specialQuestionsAsked: SpecialQuestion[],
  globalPositionCounter: number                       // For spaced repetition scheduling
}
```

**Map to Record Conversion**: Originally used `Map<string, ItemProgress>` but changed to `Record<string, ItemProgress>` for Supabase JSONB compatibility. PostgreSQL JSON fields require plain objects, not ES6 Maps.

#### ItemProgress (Memorization Item)
```typescript
{
  itemName: string,              // "Riesling"
  attempts: FlashcardAttempt[],
  successCount: number,
  easeFactor: number,            // SM-2: Quality of recall (starts at 2.5)
  interval: number,              // SM-2: Days until next review
  lastReviewPosition: number,    // Position in global sequence when last reviewed
  nextDuePosition: number        // Position when item should be reviewed next
}
```

#### TopicProgress (High-Level Topic)
```typescript
{
  topicName: string,             // "Types by color"
  currentComprehension: number,  // 0-1 score
  attempts: ConceptAttempt[]
}
```

#### Attempt Types
```typescript
// FlashcardAttempt - Memorization item practice
{
  question: string,
  userAnswer: string,
  aiResponse: {
    comprehension: number,       // 0-1 score from AI evaluation
    response: string
  },
  timestamp: Date
}

// ConceptAttempt - High-level topic understanding
{
  question: string,
  userAnswer: string,
  aiResponse: {
    comprehension: number,
    response: string,
    targetTopic: string          // Which high-level topic was targeted
  },
  timestamp: Date
}

// SpecialQuestion - Deeper learning beyond basic memorization
{
  type: 'elaboration' | 'connection' | 'high-level',
  question: string,
  answer: string,
  targetItem?: string,           // For elaboration tied to specific item
  connectedItem?: string,        // For connection between items/concepts
  timestamp: Date
}
```

### Database Field Mapping

The `CourseProgress` type maps database snake_case to TypeScript types:

```typescript
interface CourseProgress extends Omit<DbCourseProgress, "session_memory" | "performance"> {
  session_memory: {
    messages: Array<{ role: "user" | "assistant"; content: string }>;
    context: unknown;
  } | null;

  performance: {
    // SM-2 spaced repetition fields
    comprehension_scores: number[];     // 0-1 scores for SM-2 algorithm
    flashcard_accuracy: number;         // Overall accuracy (0-100)
    time_spent: number;                 // Minutes spent learning

    // Legacy fields (backward compatibility)
    correct_answers?: number;           // Derived from comprehension_scores
    total_questions?: number;           // Total comprehension_scores.length
  } | null;
}
```

API requests use camelCase, converted to snake_case for database:

```typescript
// API request (camelCase)
{
  performance: {
    comprehensionScores: number[],
    flashcardAccuracy: number,
    timeSpent: number
  }
}

// Database storage (snake_case)
{
  performance: {
    comprehension_scores: number[],
    flashcard_accuracy: number,
    time_spent: number
  }
}
```

## Component Adaptation

### create-course-wizard.tsx
- **No UI changes**: Form fields remain the same (name, content, preferences)
- **Schema validation**: Uses `GenerateCourseRequestSchema` for type safety
- **API contract**: Posts to `/api/courses/generate` with same structure
- **Generated output**: Receives `CourseJSON` with concepts instead of modules

### chat-interface.tsx (Disabled - Requires Migration)
- **Old implementation** (in `.bak` file):
  - Used `useChat` from `@ai-sdk/react` (AI SDK 4)
  - Custom fetch wrapper to add concept context
  - Passed `moduleIndex`/`lessonIndex` in body (legacy naming)
  - Auto-scrolling chat with loading states

- **Migration requirements**:
  - AI SDK 5 changed `useChat` API significantly
  - Need to create custom fetch wrapper or use different pattern
  - Context passing mechanism may need adjustment
  - Type alignment with new `LearnRequest` schema

### course-outline.tsx (Disabled - Requires Refactoring)
- **Old implementation** (in `.bak` file):
  - Displayed module/lesson tree structure
  - Progress bar based on completed lessons count
  - Lesson selection with completion indicators
  - Module-level grouping with lesson counts

- **Refactoring requirements**:
  - Display concepts instead of modules
  - Show high-level topics within each concept
  - Display memorization items with SM-2 scheduling status
  - Progress calculation based on concept comprehension
  - Highlight items due for review (spaced repetition)

## Schema Design Principles

### Domain-Specific Memorization Fields
The `memorize.fields` array must contain domain-specific field names, NOT generic labels:

```typescript
// ❌ AVOID - Generic fields
fields: ["Term", "Definition", "Example"]

// ✅ CORRECT - Domain-specific fields
fields: ["Residual Sugar (g/L)", "Food Pairings", "Common Regions"]  // Wine
fields: ["Time Complexity", "Space Complexity", "Ideal Use Cases"]    // Algorithms
fields: ["Atomic Number", "Electron Configuration", "Industrial Uses"] // Chemistry
```

This is enforced in the course generation prompt with extensive examples and validation.

### Concept Ordering
Concepts are ordered by dependency and progressive complexity:
1. **Foundational concepts**: Prerequisites for understanding later concepts
2. **Core concepts**: Main subject matter
3. **Advanced/synthesis concepts**: Build on earlier concepts

The AI prompt instructs the model to consider:
- Logical dependencies between concepts
- Progressive complexity flow
- User's prior knowledge (if provided)

### Time Scaling
The system maps `timeAvailable` preferences to concept/item counts:

| Time Available | Concepts | Connections | Items per Concept |
|---------------|----------|-------------|-------------------|
| 15min         | 1-2      | 2-3         | 3-5 (essentials)  |
| 30min         | 2-3      | 3-4         | 3-5               |
| 1hour         | 2-3      | 3-4         | 5-8               |
| 3hours        | 3-4      | 4-5         | 5-8               |
| 1day          | 3-4      | 4-5         | 8-12              |
| 3days         | 4-5      | 5-6         | 8-12              |
| 1week         | 4-5      | 5-6         | 8-12              |
| 2weeks        | 5-7      | 6-8         | 8-12              |

Enforced in `getCourseGenerationPrompt()` with strict limits.

### Domain Adaptation
The prompt instructs different memorization/conceptual balances by domain:

- **Science/Medical**: 60-70% memorization (terminology, classifications)
- **Engineering/CS**: 70-80% conceptual (patterns, trade-offs)
- **Philosophy/Theory**: 80-90% conceptual (arguments, frameworks)
- **History/Languages**: 50-50 balanced (facts + context)
- **Applied Skills**: Adaptive based on procedural vs. analytical nature

## Spaced Repetition Integration

### SM-2 Algorithm Fields
The type system includes SM-2 spaced repetition algorithm tracking:

```typescript
interface ItemProgress {
  easeFactor: number;        // Quality of recall (2.5 default, 1.3 min)
  interval: number;          // Days until next review
  lastReviewPosition: number; // When last reviewed
  nextDuePosition: number;   // When due for review
}
```

### Global Position Counter
Each `ConceptProgressTracking` has a `globalPositionCounter` that increments with each learning interaction. This provides a monotonic sequence for scheduling:
- Item reviewed at position 100 with interval 5 → due at position 105
- Enables position-based scheduling independent of wall-clock time
- Allows flexible pacing (user controls when to advance position)

### Comprehension Scoring
Both `FlashcardAttempt` and `ConceptAttempt` include AI-evaluated comprehension scores (0-1):
- **0.0-0.3**: Poor understanding, needs immediate review
- **0.4-0.6**: Partial understanding, review soon
- **0.7-0.8**: Good understanding, standard interval
- **0.9-1.0**: Excellent understanding, longer interval

These scores feed into the SM-2 algorithm to adjust `easeFactor` and `interval`.

## Migration Path

### Existing Courses
Old module/lesson courses in the database remain functional but are deprecated:
- `course_data` with `modules` array will parse successfully (no schema enforcement at runtime)
- Components gracefully degrade or show "not supported" messages
- No automatic migration tool (users re-generate courses with new structure)

### New Courses
All newly generated courses use concept-based structure:
- Validated against `CourseJSONSchema` before storage
- Components check schema version and render appropriately
- Database RPC functions work with both old and new formats (defensive programming)

### Component Migration Status
- ✅ **create-course-wizard.tsx**: Fully compatible, generates concept-based courses
- ✅ **API routes**: Validate schemas, support concept-based learning
- ❌ **chat-interface.tsx**: Disabled, requires AI SDK 5 migration
- ❌ **course-outline.tsx**: Disabled, requires concept-tree UI implementation

## Usage Example

### Creating a Concept-Based Course
```typescript
import { generateCourse } from "@/lib/ai/course-generator";
import { CoursePreferences } from "@/types/course";

const preferences: CoursePreferences = {
  depth: "standard",
  timeAvailable: "1day",
  priorKnowledge: "Familiar with basic wine terminology"
};

const courseJSON = await generateCourse({
  content: "Introduction to wine tasting and classification...",
  preferences,
  courseName: "Wine Fundamentals"
});

// courseJSON.concepts[0]:
// {
//   name: "Wine Classification",
//   "high-level": [
//     "Types by color and production method",
//     "Sugar levels and sweetness scales",
//     "Body characteristics and tannin structure"
//   ],
//   memorize: {
//     fields: ["Residual Sugar (g/L)", "Food Pairings", "Common Regions"],
//     items: ["Riesling", "Chardonnay", "Pinot Noir", "Cabernet Sauvignon"]
//   }
// }
```

### Tracking Concept Progress
```typescript
import { ConceptProgressTracking, FlashcardAttempt } from "@/types/course";

const conceptProgress: ConceptProgressTracking = {
  conceptName: "Wine Classification",
  itemsProgress: {
    "Riesling": {
      itemName: "Riesling",
      attempts: [
        {
          question: "What is the typical residual sugar range for Riesling?",
          userAnswer: "15-45 g/L",
          aiResponse: {
            comprehension: 0.9,
            response: "Excellent! Riesling ranges from dry (15 g/L) to sweet (45+ g/L)."
          },
          timestamp: new Date()
        }
      ],
      successCount: 1,
      easeFactor: 2.6,
      interval: 3,
      lastReviewPosition: 42,
      nextDuePosition: 45
    }
  },
  topicProgress: {
    "Types by color and production method": {
      topicName: "Types by color and production method",
      currentComprehension: 0.75,
      attempts: [...]
    }
  },
  specialQuestionsAsked: [],
  globalPositionCounter: 42
};

// Store in database
await supabase
  .from("course_progress")
  .update({
    concepts_progress: { "Wine Classification": conceptProgress }
  })
  .eq("course_id", courseId);
```

### Querying Due Items (Spaced Repetition)
```typescript
// Using Supabase RPC function
const { data: dueItems } = await supabase.rpc("get_due_flashcard_items", {
  concept_name: "Wine Classification",
  concepts_progress_data: progress.concepts_progress,
  current_position: 50  // Current global position
});

// Returns items where nextDuePosition <= 50
// Example: ["Riesling", "Chardonnay"]
```

## Testing

### Manual Test - Course Generation
1. Open application and click "Create New Course"
2. Enter course details with preferences (e.g., "Wine Basics", 1 day, standard depth)
3. Submit and wait for generation
4. Verify generated course has `concepts` array (not `modules`)
5. Check concept structure: `name`, `high-level` array, `memorize` object
6. Verify `memorize.fields` are domain-specific (not "Term", "Definition")
7. Check `drawing-connections` array has synthesis scenarios

### Manual Test - Progress Tracking
1. Create a course and navigate to learning interface
2. Interact with AI tutor (once chat-interface is re-enabled)
3. Answer questions about high-level topics
4. Practice memorization items
5. Check database `concepts_progress` field:
   - Verify `ConceptProgressTracking` structure
   - Check `itemsProgress` has attempt history
   - Verify SM-2 fields (`easeFactor`, `interval`, `nextDuePosition`)
6. Advance global position and verify due items update

### Expected Behavior
- **Course Generation**: Returns `CourseJSON` with 1-7 concepts based on time preference
- **Schema Validation**: API routes reject invalid schemas with clear error messages
- **Progress Updates**: `concepts_progress` accumulates attempt data correctly
- **SM-2 Scheduling**: Items marked due when `globalPositionCounter >= nextDuePosition`
- **Database Storage**: JSONB fields serialize/deserialize without data loss
- **Type Safety**: TypeScript compiler enforces schema compliance throughout stack

## Known Issues

### Components Temporarily Disabled
- `chat-interface.tsx`: Requires AI SDK 5 migration
- `course-outline.tsx`: Requires concept-tree UI implementation

Both components have `.bak` files with old implementations for reference.

### Legacy Field Names
API routes still use legacy field names in context:
```typescript
// In /api/courses/[courseId]/learn
context: {
  moduleIndex: number,  // Actually concept index
  lessonIndex: number   // Actually topic/item index
}
```

This will be renamed in future iteration to avoid confusion.

### Migration Strategy for Existing Data
No automatic migration tool for existing module/lesson courses. Users must:
1. Re-generate courses with new structure
2. Or manually construct `CourseJSON` with concepts array
3. Or continue using old courses (components gracefully degrade)

## Related Documentation
- Architecture: `.docs/architecture/ai-learning-system.md` - Overall system design
- Features: `.docs/features/ai-course-generation.doc.md` - AI generation details
- Features: `.docs/features/progress-tracking.doc.md` - Progress tracking implementation
- Prompts: `src/ai/prompts/CLAUDE.md` - Prompt engineering patterns
- PRD: `.docs/prd.md` - Product requirements and vision
