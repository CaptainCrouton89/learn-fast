# AI-Powered Course Generation

## Overview
Transforms any learning material or topic into a structured, personalized course through AI-powered generation. Users provide content via text, URL, or topic description, configure learning preferences (depth, time, prior knowledge), and the system generates a complete course with modules, lessons, exercises, and progress tracking.

## User Perspective
Users interact with a multi-step wizard dialog that collects:
1. Course name and content type (text/URL/topic description)
2. Learning materials or topic description
3. Learning preferences: depth level (overview/standard/comprehensive), time available (hours/days/weeks), and prior knowledge

After submission, the wizard displays a progress indicator while AI generates the course structure. Upon completion, users are redirected to the course learning interface to begin their personalized learning journey.

## Data Flow
1. User opens CreateCourseWizard dialog and fills form with course details
2. Form validates input against `GenerateCourseRequestSchema` using react-hook-form + zod
3. Client POSTs validated data to `/api/courses/generate` endpoint
4. API authenticates user via Supabase server client
5. API calls `generateCourse()` which sends content + preferences to OpenAI GPT-4.1
6. AI generates structured `CourseJSON` matching `CourseJSONSchema` (modules → lessons → exercises)
7. API calculates estimated hours via `estimateCourseHours()`
8. API saves course to Supabase `courses` table with user_id, course_data, and metadata
9. API creates initial progress record in `course_progress` table
10. Client receives courseId and redirects to `/learn/[courseId]`

## Implementation

### Key Files
- `src/components/courses/create-course-wizard.tsx` - Client UI wizard component with form validation
- `src/app/api/courses/generate/route.ts` - API endpoint handling course generation requests
- `src/lib/ai/course-generator.ts` - Core AI generation logic using Vercel AI SDK
- `src/ai/prompts/course-generator.ts` - Prompt templates for course structure and tutoring
- `src/types/course.ts` - Zod schemas and TypeScript types for all course entities

### Database
- Tables: `courses` - Stores course metadata, JSONB course_data, and generation metadata
- Tables: `course_progress` - Tracks user progress through modules/lessons with session memory
- Schema: `course_data` column contains full `CourseJSON` structure as JSONB
- Schema: `metadata` column contains source_type, sources[], depth, estimated_hours, generated_at

### User Interface Component

**File**: `src/components/courses/create-course-wizard.tsx`

**Component**: `CreateCourseWizard`
- **Props**: `open: boolean`, `onOpenChange: (open: boolean) => void`
- **State**: Three-step flow ("input" → "generating" → "success")
- **Form**: react-hook-form with zodResolver validation
- **Validation**: `GenerateCourseRequestSchema` ensures valid input structure

**Input Step** (lines 136-312):
- Course name field (1-200 chars)
- Content type tabs: Text, URL, or Topic
- Dynamic content input (Textarea for text/topic, Input for URL)
- Preferences: depth (overview/standard/comprehensive) and time (hours/days/weeks)
- Optional prior knowledge textarea
- Form submission triggers POST to API

**Generating Step** (lines 314-326):
- Loading spinner and progress bar
- Simulated progress animation (0% → 90% over 4.5s)
- Sets to 100% when API responds
- Cannot close dialog during generation

**Success Step** (lines 328-342):
- Success indicator with green checkmark
- Auto-redirects to `/learn/[courseId]` after 1.5s
- Closes dialog after navigation

**Error Handling**:
- API errors displayed via toast notification
- Resets to input step on failure
- Preserves form data for retry

### API Endpoint

**File**: `src/app/api/courses/generate/route.ts`

**Endpoint**: `POST /api/courses/generate`

**Authentication** (lines 8-18):
- Creates Supabase server client via `createClient()`
- Calls `supabase.auth.getUser()` to verify session
- Returns 401 Unauthorized if auth fails

**Request Validation** (lines 20-31):
- Parses JSON body from request
- Validates against `GenerateCourseRequestSchema` using Zod
- Returns 400 with validation error details if invalid
- Extracts `name`, `content`, `preferences` from validated data

**AI Generation** (lines 33-40):
- Calls `generateCourse()` with content, preferences, courseName
- Waits for complete `CourseJSON` structure from OpenAI
- Calculates total estimated hours via `estimateCourseHours()`

**Database Persistence** (lines 42-65):
- Inserts course record into `courses` table:
  - `user_id`: Authenticated user ID
  - `name`: User-provided course name
  - `description`: AI-generated course description
  - `directory_path`: Default "/" (unused in current implementation)
  - `course_data`: Complete `CourseJSON` as JSONB
  - `metadata`: Source type, sources, depth, estimated_hours, timestamp
- Uses `.select().single()` to return inserted course
- Throws error if database insert fails

**Progress Initialization** (lines 67-80):
- Creates initial `course_progress` record
- Sets `current_module: 0`, `current_lesson: 0`
- Does NOT fail request if progress creation fails (logged only)
- Allows user to start course even if progress tracking has issues

**Response** (lines 82-89):
```json
{
  "data": {
    "courseId": "uuid",
    "course": CourseJSON,
    "estimatedHours": 8.5
  },
  "message": "Course generated successfully"
}
```

**Error Responses**:
- 401: Authentication failed
- 400: Invalid request schema
- 500: AI generation or database error

### AI Generation Service

**File**: `src/lib/ai/course-generator.ts`

**Function**: `generateCourse()`
**Parameters**:
```typescript
{
  content: string,        // Learning material or topic
  preferences: {
    depth: "overview" | "standard" | "comprehensive",
    timeAvailable: "hours" | "days" | "weeks",
    priorKnowledge?: string
  },
  courseName: string
}
```

**Process** (lines 12-31):
1. Builds prompt via `getCourseGenerationPrompt(content, preferences, courseName)`
2. Calls `generateObject()` from Vercel AI SDK:
   - Model: `openai("gpt-4.1")` - Advanced reasoning model
   - Schema: `CourseJSONSchema` - Zod schema for structured output
   - Prompt: Complete instructions with content, preferences, requirements
3. Returns validated `CourseJSON` object
4. Throws error with user-friendly message if generation fails

**Function**: `estimateCourseHours()`
**Purpose**: Calculate total course duration from lesson estimates
**Process** (lines 33-42):
- Iterates through all modules
- Sums `estimatedMinutes` from all lessons
- Converts to hours and rounds to 1 decimal place
- Returns total as number (e.g., 8.5)

### Prompt Engineering

**File**: `src/ai/prompts/course-generator.ts`

**Function**: `getCourseGenerationPrompt()`

**Depth Instructions** (lines 8-12):
- **overview**: High-level, concise, conceptual focus
- **standard**: Comprehensive with examples and practice, balanced depth
- **comprehensive**: In-depth with advanced topics and extensive practice

**Time Instructions** (lines 14-18):
- **hours**: 2-4h total, essential concepts only
- **days**: 8-12h total, good depth and practice
- **weeks**: 20+ hours, advanced topics, extensive practice

**Prompt Structure** (lines 20-55):
1. Role definition: "expert course designer"
2. Context: Course name and content to teach
3. Learning preferences with depth/time guidance
4. Optional prior knowledge context
5. Structured requirements:
   - Minimum 3 modules with 2-10 lessons each
   - Lesson requirements: content, concepts list, exercises, time estimate
   - Module requirements: progressive building, titles, descriptions, prerequisites
   - Exercise requirements: understanding tests, evaluation criteria, appropriate complexity
   - Course requirements: match depth/time, engaging tone, practical focus
6. Output instruction: Complete structured course for conversation-based AI tutoring

**Key Characteristics**:
- Conversational, engaging tone
- Practical understanding over pure theory
- Interactive exercises designed for AI tutor evaluation
- Progressive difficulty across modules
- Realistic time estimates per lesson

### Type System

**File**: `src/types/course.ts`

**Core Schemas**:

**Exercise** (lines 5-11):
```typescript
{
  id: string,
  type: "question" | "exercise" | "reflection",
  prompt: string,
  possibleAnswers?: string[],
  evaluationCriteria: string
}
```

**Lesson** (lines 16-23):
```typescript
{
  id: string,
  title: string,
  content: string,                  // Full lesson text
  concepts: string[],               // Key concepts taught
  exercises: Exercise[],
  estimatedMinutes: number
}
```

**Module** (lines 28-34):
```typescript
{
  id: string,
  title: string,
  description: string,
  lessons: Lesson[],
  prerequisites?: string[]
}
```

**CourseJSON** (lines 39-48):
```typescript
{
  title: string,
  description: string,
  modules: Module[],
  metadata: {
    version: string,
    generatedBy: string,
    totalEstimatedHours: number
  }
}
```

**CoursePreferences** (lines 53-57):
```typescript
{
  depth: "overview" | "standard" | "comprehensive",
  timeAvailable: "hours" | "days" | "weeks",
  priorKnowledge?: string
}
```

**GenerateCourseRequest** (lines 62-67):
```typescript
{
  name: string,                     // 1-200 chars
  contentType: "upload" | "url" | "text" | "description",
  content: string,
  preferences: CoursePreferences
}
```

**Database Types** (lines 72-105):
- `DbCourse`: Generated Supabase type for courses table
- `Course`: Application type with properly typed course_data and metadata JSON
- `DbCourseProgress`: Generated Supabase type for progress tracking
- `CourseProgress`: Application type with typed session_memory and performance JSON

### Complete Flow Example

```typescript
// 1. User fills form in CreateCourseWizard
const formData = {
  name: "Introduction to React Hooks",
  contentType: "description",
  content: "I want to learn React hooks from scratch, focusing on useState and useEffect",
  preferences: {
    depth: "standard",
    timeAvailable: "days",
    priorKnowledge: "I know JavaScript and basic React components"
  }
}

// 2. Client POSTs to API
const response = await fetch("/api/courses/generate", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(formData)
})

// 3. API validates and generates
const validationResult = GenerateCourseRequestSchema.safeParse(body)
const courseData = await generateCourse({
  content: validationResult.data.content,
  preferences: validationResult.data.preferences,
  courseName: validationResult.data.name
})

// 4. AI returns structured course
{
  title: "Introduction to React Hooks",
  description: "Learn React hooks from fundamentals to practical applications",
  modules: [
    {
      id: "1",
      title: "Hook Fundamentals",
      description: "Understanding the basics of React hooks",
      lessons: [
        {
          id: "1-1",
          title: "What are Hooks?",
          content: "React hooks are functions that let you...",
          concepts: ["hooks overview", "rules of hooks"],
          exercises: [{
            id: "ex-1",
            type: "question",
            prompt: "Why can't we call hooks inside conditionals?",
            evaluationCriteria: "Should mention consistent hook call order"
          }],
          estimatedMinutes: 15
        }
      ]
    }
  ],
  metadata: {
    version: "1.0",
    generatedBy: "gpt-4.1",
    totalEstimatedHours: 10.5
  }
}

// 5. API saves to database
await supabase.from("courses").insert({
  user_id: user.id,
  name: "Introduction to React Hooks",
  description: courseData.description,
  directory_path: "/",
  course_data: courseData,
  metadata: {
    source_type: "description",
    sources: ["I want to learn React hooks..."],
    depth: "standard",
    estimated_hours: 10.5,
    generated_at: "2025-10-09T16:30:00Z"
  }
})

// 6. Client redirects to learning interface
router.push(`/learn/${course.id}`)
```

## Configuration

**Environment Variables**:
- `OPENAI_API_KEY` - Required for AI course generation via OpenAI GPT-4.1
- `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL for database operations
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase anonymous key for authenticated requests

**AI Model Configuration**:
- Model: `openai("gpt-4.1")` - OpenAI's latest reasoning model
- SDK: Vercel AI SDK (`generateObject` from `ai` package)
- Schema Validation: Zod schemas ensure type-safe structured output

**Content Limits**:
- Course name: 1-200 characters
- Text content: Up to 100,000 characters (displayed in UI)
- No explicit URL content size limit

## Usage Example

**Creating a course from text content**:
```typescript
// User provides learning material
const courseRequest = {
  name: "TypeScript Generics Deep Dive",
  contentType: "text",
  content: `
    Generic types in TypeScript allow you to write reusable code...
    [paste entire article or documentation]
  `,
  preferences: {
    depth: "comprehensive",
    timeAvailable: "weeks",
    priorKnowledge: "I'm familiar with TypeScript basics"
  }
}

// POST to API endpoint
const response = await fetch("/api/courses/generate", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(courseRequest)
})

const { data } = await response.json()
// Returns: { courseId, course, estimatedHours }
```

**Creating a course from topic description**:
```typescript
const courseRequest = {
  name: "Machine Learning Fundamentals",
  contentType: "description",
  content: "Teach me supervised learning algorithms including linear regression, decision trees, and neural networks",
  preferences: {
    depth: "standard",
    timeAvailable: "days",
    priorKnowledge: "I have a statistics background"
  }
}
```

**Using the wizard component**:
```typescript
import { CreateCourseWizard } from "@/components/courses/create-course-wizard"

function Dashboard() {
  const [wizardOpen, setWizardOpen] = useState(false)

  return (
    <>
      <button onClick={() => setWizardOpen(true)}>
        Create New Course
      </button>

      <CreateCourseWizard
        open={wizardOpen}
        onOpenChange={setWizardOpen}
      />
    </>
  )
}
```

## Testing

**Manual test flow**:
1. Open application and trigger CreateCourseWizard dialog
2. Enter course name: "React State Management"
3. Select content type: "Topic"
4. Enter topic: "Learn Redux and Context API for state management"
5. Set preferences: depth=standard, time=days, prior="I know React basics"
6. Click "Generate Course"
7. Observe progress indicator during generation
8. Verify success state and automatic redirect to course page

**Expected behavior**:
- Form validation prevents submission with missing required fields
- Course name must be 1-200 characters
- Content field required and appropriate for selected type
- API returns 401 if user not authenticated
- Generation takes 5-15 seconds depending on content complexity
- Progress record created with initial module=0, lesson=0
- User redirected to `/learn/[courseId]` on success
- Toast notification shows success message
- Errors display user-friendly messages via toast

**Validation checks**:
- Course saved to database with correct user_id
- course_data JSONB contains valid CourseJSON structure
- metadata includes source_type, estimated_hours, timestamp
- course_progress record exists with matching course_id and user_id
- Estimated hours calculation matches sum of lesson minutes

**Edge cases**:
- Very short content (< 100 chars) should still generate valid course
- URLs should be validated as proper URLs
- Prior knowledge is optional and doesn't break generation
- Dialog cannot be closed during generation step
- Failed API calls reset wizard to input step with error toast

## Related Documentation
- Architecture: `.docs/prd.md` - Full product requirements and learning system design
- API: `src/app/api/courses/generate/route.ts` - Complete endpoint implementation
- Types: `src/types/course.ts` - All course-related schemas and interfaces
- Interactive Learning: `.docs/features/ai-interactive-learning.doc.md` - How generated courses are consumed
- Database: `src/types/database.types.ts` - Generated Supabase schema types
