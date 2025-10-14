# AI Learning System Architecture

## Overview

LearnFast is an AI-powered adaptive learning platform that transforms user-provided content into personalized, interactive courses. The system uses OpenAI's GPT-4.1 model through the Vercel AI SDK to generate structured curricula and provide intelligent tutoring experiences.

**Core Value Proposition**: Transform any content (text, URLs, descriptions) into structured, interactive learning courses with AI-powered tutoring.

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      Client Layer (Browser)                      │
│                  Next.js 15 App Router Pages                     │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                    API Route Layer                               │
│                  (Next.js API Routes)                            │
│                                                                   │
│  GET    /api/courses          - List user's courses             │
│  POST   /api/courses/generate - Generate new course             │
│  GET    /api/courses/[id]     - Get course details              │
│  DELETE /api/courses/[id]     - Soft delete course              │
│  POST   /api/courses/[id]/learn    - Stream tutor responses     │
│  GET    /api/courses/[id]/progress - Get progress               │
│  PATCH  /api/courses/[id]/progress - Update progress            │
└────────┬───────────────────────┬──────────────────┬─────────────┘
         │                       │                  │
         ▼                       ▼                  ▼
┌─────────────────┐  ┌──────────────────┐  ┌─────────────────┐
│  AI Service     │  │  Supabase Client │  │  Auth Service   │
│  Layer          │  │  (PostgreSQL)    │  │  (Supabase)     │
│                 │  │                  │  │                 │
│  - Course Gen   │  │  Tables:         │  │  - Session      │
│  - Learning     │  │  * courses       │  │  - User Mgmt    │
│    Tutor        │  │  * progress      │  │  - RLS          │
└────────┬────────┘  └──────────────────┘  └─────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Vercel AI SDK v4                              │
│                                                                   │
│  - generateObject() - Structured course generation               │
│  - streamText()     - Streaming tutor responses                  │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                      OpenAI API                                  │
│                   Model: gpt-4.1                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Technology Stack

### Core Technologies
- **Framework**: Next.js 15.5.4 with App Router
- **Runtime**: React 19 Server Components
- **Language**: TypeScript (strict mode)
- **AI SDK**: Vercel AI SDK v4
- **AI Model**: OpenAI GPT-4.1
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth with JWT
- **Validation**: Zod schemas

### Supporting Libraries
- **UI Components**: shadcn/ui (New York style)
- **Styling**: Tailwind CSS v4
- **Build Tool**: Turbopack
- **Environment**: Node.js with server-side AI calls only

## Directory Structure

```
src/
├── app/
│   ├── api/
│   │   └── courses/
│   │       ├── generate/
│   │       │   └── route.ts              # POST - Generate course
│   │       ├── route.ts                  # GET - List courses
│   │       └── [courseId]/
│   │           ├── route.ts              # GET/DELETE - Course CRUD
│   │           ├── learn/
│   │           │   └── route.ts          # POST - Streaming tutor
│   │           └── progress/
│   │               └── route.ts          # GET/PATCH - Progress
│   └── (dashboard)/                      # Protected routes
├── lib/
│   └── ai/
│       ├── course-generator.ts           # Course generation service
│       └── learning-tutor.ts             # Tutoring service
├── ai/
│   └── prompts/
│       └── course-generator.ts           # Prompt templates
├── types/
│   ├── course.ts                         # Course type definitions
│   └── database.types.ts                 # Generated Supabase types
└── utils/
    └── supabase/
        ├── server.ts                     # Server-side client
        ├── client.ts                     # Client-side client
        └── middleware.ts                 # Auth middleware
```

## Service Layer Architecture

### 1. Course Generator Service
**Location**: `src/lib/ai/course-generator.ts`

**Purpose**: Transform raw content into structured, interactive courses using AI.

**Key Functions**:

```typescript
// Generate complete course from content
async function generateCourse({
  content: string,
  preferences: CoursePreferences,
  courseName: string
}): Promise<CourseJSON>

// Calculate total course duration
function estimateCourseHours(course: CourseJSON): number
```

**Implementation Details**:
- **Lines 12-31**: `generateCourse()` - Main course generation function
  - Uses Vercel AI SDK's `generateObject()` for structured output
  - Model: OpenAI GPT-4.1
  - Schema: `CourseJSONSchema` (Zod) enforces structure
  - Returns typed `CourseJSON` object
  - Error handling: Logs error and throws user-friendly message

- **Lines 33-42**: `estimateCourseHours()` - Duration calculation
  - Sums `estimatedMinutes` across all lessons
  - Converts to hours with 1 decimal precision
  - Used for course metadata

**AI Integration Pattern**:
```typescript
const { object } = await generateObject({
  model: openai("gpt-4.1"),
  schema: CourseJSONSchema,  // Zod schema for type safety
  prompt: getCourseGenerationPrompt(content, preferences, courseName)
});
```

### 2. Learning Tutor Service
**Location**: `src/lib/ai/learning-tutor.ts`

**Purpose**: Provide real-time, conversational AI tutoring that adapts to learner progress.

**Key Functions**:

```typescript
async function streamTutorResponse(
  context: LearningContext,
  userMessage?: string
): Promise<StreamTextResult>
```

**Implementation Details**:
- **Lines 18-47**: `streamTutorResponse()` - Streaming tutor interaction
  - Maintains conversation history from `LearningContext`
  - Appends new user message if provided
  - Generates system prompt with full course context
  - Uses Vercel AI SDK's `streamText()` for real-time responses
  - Returns streaming result compatible with `toDataStreamResponse()`

**Context Management**:
```typescript
interface LearningContext {
  courseData: CourseJSON;        // Full course structure
  currentModule: number;          // Current position
  currentLesson: number;          // Current position
  conversationHistory: TutorMessage[];  // All messages
}
```

**AI Integration Pattern**:
```typescript
const result = streamText({
  model: openai("gpt-4.1"),
  messages: [
    { role: "system", content: systemPrompt },
    ...messages  // User/assistant conversation history
  ]
});
```

### 3. Prompt Engineering
**Location**: `src/ai/prompts/course-generator.ts`

**Purpose**: Centralized prompt templates for consistent AI behavior.

**Key Functions**:

**Course Generation Prompt** (Lines 3-56):
```typescript
function getCourseGenerationPrompt(
  content: string,
  preferences: CoursePreferences,
  courseName: string
): string
```

**Features**:
- **Depth instructions** (Lines 8-12): Maps preferences to generation strategy
  - `overview`: High-level, concise, conceptual
  - `standard`: Comprehensive with examples and exercises
  - `comprehensive`: In-depth with advanced topics

- **Time instructions** (Lines 14-18): Scales content to available time
  - `hours`: 2-4 hours total, essential concepts only
  - `days`: 8-12 hours total, good depth and practice
  - `weeks`: 20+ hours total, advanced topics and extensive practice

- **Requirements** (Lines 32-55):
  - Minimum 3 modules with 2-10 lessons each
  - Each lesson: content, concepts, exercises, time estimate
  - Progressive module structure with prerequisites
  - Interactive exercises with evaluation criteria
  - Conversational tone for AI tutor delivery

**Learning Tutor Prompt** (Lines 58-93):
```typescript
function getLearningTutorPrompt(
  courseData: string,
  currentModule: number,
  currentLesson: number,
  conversationHistory: Array<{ role, content }>
): string
```

**Features**:
- **Role definition** (Lines 64-65): Expert tutor, patient and adaptive
- **Context injection** (Lines 66-75): Course data + current position + history
- **Teaching guidelines** (Lines 83-91):
  - Conversational and friendly tone
  - Break complex topics into digestible pieces
  - Check understanding through questions
  - Provide examples when helpful
  - Give immediate, constructive feedback
  - Encourage struggling students

## API Route Layer

### Course Generation Endpoint
**Route**: `POST /api/courses/generate`
**File**: `src/app/api/courses/generate/route.ts`

**Flow**:
1. **Authentication** (Lines 8-18): Verify user via Supabase
2. **Validation** (Lines 21-29): Parse request with `GenerateCourseRequestSchema`
3. **AI Generation** (Lines 34-38): Call `generateCourse()` service
4. **Duration Calculation** (Line 40): Compute `estimatedHours`
5. **Database Persistence** (Lines 43-60): Insert into `courses` table
   - Stores `course_data` as JSONB
   - Creates `metadata` with source info, depth, estimated hours
6. **Progress Initialization** (Lines 68-75): Create initial `course_progress` record
7. **Response** (Lines 82-89): Return course ID, course data, and estimated hours

**Request Schema**:
```typescript
{
  name: string;              // Course name (1-200 chars)
  contentType: "upload" | "url" | "text" | "description";
  content: string;           // Content to teach
  preferences: {
    depth: "overview" | "standard" | "comprehensive";
    timeAvailable: "hours" | "days" | "weeks";
    priorKnowledge?: string;
  }
}
```

**Response Schema**:
```typescript
{
  data: {
    courseId: UUID;
    course: CourseJSON;
    estimatedHours: number;
  },
  message: string;
}
```

### Learning Session Endpoint
**Route**: `POST /api/courses/[courseId]/learn`
**File**: `src/app/api/courses/[courseId]/learn/route.ts`

**Flow**:
1. **Authentication** (Lines 11-22): Verify user and extract courseId
2. **Course Retrieval** (Lines 25-37): Fetch course data from database
3. **Progress Retrieval** (Lines 40-52): Fetch current progress state
4. **Request Parsing** (Lines 55-56): Extract user message and context
5. **AI Streaming** (Lines 59-67): Call `streamTutorResponse()` with context
   - Passes `course_data` as `courseData`
   - Uses progress `session_memory.messages` for conversation history
   - Includes current module/lesson indices
6. **Stream Response** (Line 70): Return `toDataStreamResponse()` for SSE

**Request Schema**:
```typescript
{
  userMessage?: string;
  context: {
    moduleIndex: number;
    lessonIndex: number;
  };
}
```

**Response**: Server-Sent Events (SSE) stream with incremental text chunks

### Progress Management Endpoints
**Routes**:
- `GET /api/courses/[courseId]/progress`
- `PATCH /api/courses/[courseId]/progress`

**File**: `src/app/api/courses/[courseId]/progress/route.ts`

**GET Flow** (Lines 88-140):
1. Authenticate user
2. Query `course_progress` by courseId and userId
3. Return progress record

**PATCH Flow** (Lines 17-86):
1. Authenticate user
2. Parse update request
3. Build update object with:
   - `current_module` and `current_lesson`
   - `last_accessed_at` timestamp
   - Optional `session_memory` (conversation history)
   - Optional `performance` (quiz scores)
4. Update `course_progress` record
5. Return updated progress

**Update Request Schema**:
```typescript
{
  currentModule: number;
  currentLesson: number;
  sessionMemory?: {
    messages: Array<{ role: "user" | "assistant"; content: string }>;
    context: unknown;
  };
  performance?: {
    correctAnswers: number;
    totalQuestions: number;
  };
}
```

### Course List Endpoint
**Route**: `GET /api/courses`
**File**: `src/app/api/courses/route.ts`

**Flow**:
1. **Authentication** (Lines 6-16): Verify user
2. **Query Parameters** (Lines 19-20): Extract optional `directory` filter
3. **Database Query** (Lines 23-48):
   - Select courses with joined progress data
   - Filter by `user_id` and `deleted_at IS NULL`
   - Optional filter by `directory_path`
   - Order by `created_at DESC`
4. **Response** (Lines 56-58): Return courses array

**Response Schema**:
```typescript
{
  data: Array<{
    id: UUID;
    name: string;
    description: string;
    directory_path: string;
    metadata: object;
    created_at: string;
    updated_at: string;
    course_progress: Array<{
      current_module: number;
      current_lesson: number;
      performance: object;
      last_accessed_at: string;
      completed_at: string | null;
    }>;
  }>;
}
```

### Course Detail Endpoint
**Routes**:
- `GET /api/courses/[courseId]`
- `DELETE /api/courses/[courseId]`

**File**: `src/app/api/courses/[courseId]/route.ts`

**GET Flow** (Lines 4-60):
1. Authenticate user
2. Query course with joined progress
3. Filter by `deleted_at IS NULL`
4. Return course with full `course_data` JSONB

**DELETE Flow** (Lines 62-111):
1. Authenticate user
2. Soft delete: Update `deleted_at` timestamp
3. Return success message

## Database Architecture

### Schema Design
**Migration**: `supabase/migrations/20250109000001_create_courses_and_progress.sql`

### Tables

#### courses
**Purpose**: Store generated course structures and metadata

```sql
CREATE TABLE courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  directory_path VARCHAR(500) DEFAULT '/',
  course_data JSONB NOT NULL,      -- Full CourseJSON structure
  metadata JSONB NOT NULL,          -- Generation metadata
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ            -- Soft delete
);
```

**Key Fields**:
- `course_data`: Full structured course (modules, lessons, exercises)
- `metadata`: Source type, depth, estimated hours, generation timestamp
- `deleted_at`: Enables soft delete pattern

**Indexes** (Lines 33-35):
- `idx_courses_user_id` - User's course list queries
- `idx_courses_deleted_at` - Filter non-deleted courses
- `idx_courses_created_at` - Ordered course lists

**Triggers** (Lines 50-53):
- `update_courses_updated_at` - Auto-update `updated_at` on changes

#### course_progress
**Purpose**: Track learner progress and conversation state

```sql
CREATE TABLE course_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  current_module INTEGER NOT NULL DEFAULT 0,
  current_lesson INTEGER NOT NULL DEFAULT 0,
  completed_modules INTEGER[] DEFAULT '{}',
  completed_lessons TEXT[] DEFAULT '{}',
  session_memory JSONB DEFAULT '{"messages": [], "context": null}'::jsonb,
  performance JSONB DEFAULT '{"correct_answers": 0, "total_questions": 0, "time_spent": 0}'::jsonb,
  last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  UNIQUE(user_id, course_id)
);
```

**Key Fields**:
- `current_module`, `current_lesson`: Current position in course
- `completed_modules`, `completed_lessons`: Completion tracking
- `session_memory`: Full conversation history with AI tutor
- `performance`: Quiz scores and time spent
- Unique constraint: One progress record per user per course

**Indexes** (Lines 36-38):
- `idx_course_progress_user_id` - User's progress queries
- `idx_course_progress_course_id` - Course-specific progress
- `idx_course_progress_last_accessed` - Recently accessed courses

### Row Level Security (RLS)

**Enabled** (Lines 56-57): Both tables use RLS

**courses Policies** (Lines 60-75):
- `SELECT`: Users see only their own courses (`auth.uid() = user_id`)
- `INSERT`: Users can only create courses for themselves
- `UPDATE`: Users can only update their own courses
- `DELETE`: Users can only delete their own courses

**course_progress Policies** (Lines 77-93):
- `SELECT`: Users see only their own progress
- `INSERT`: Users can only create progress for themselves
- `UPDATE`: Users can only update their own progress
- `DELETE`: Users can only delete their own progress

**Security Model**: All database access enforces user isolation at the database level, preventing data leakage even if application code has bugs.

## Type System

### Course Type Definitions
**Location**: `src/types/course.ts`

**Type Hierarchy**:

```typescript
Exercise (Lines 5-12)
  ├─ id: string
  ├─ type: "question" | "exercise" | "reflection"
  ├─ prompt: string
  ├─ possibleAnswers?: string[]
  └─ evaluationCriteria: string

Lesson (Lines 16-23)
  ├─ id: string
  ├─ title: string
  ├─ content: string
  ├─ concepts: string[]
  ├─ exercises: Exercise[]
  └─ estimatedMinutes: number

Module (Lines 28-34)
  ├─ id: string
  ├─ title: string
  ├─ description: string
  ├─ lessons: Lesson[]
  └─ prerequisites?: string[]

CourseJSON (Lines 39-48)
  ├─ title: string
  ├─ description: string
  ├─ modules: Module[]
  └─ metadata:
      ├─ version: string
      ├─ generatedBy: string
      └─ totalEstimatedHours: number

CoursePreferences (Lines 53-57)
  ├─ depth: "overview" | "standard" | "comprehensive"
  ├─ timeAvailable: "hours" | "days" | "weeks"
  └─ priorKnowledge?: string
```

### Database Type Integration

**Pattern**: Zod schemas + TypeScript types + Supabase generated types

**Zod Schemas** (Lines 5-67):
- Runtime validation of API requests
- Type inference for TypeScript
- AI output structure enforcement

**Database Types** (Lines 72-78):
- Generated from Supabase schema via `npm run supabase:types`
- Imported from `./database.types`
- Used for raw database operations

**Application Types** (Lines 81-105):
- Extend database types with properly typed JSONB fields
- `Course`: Adds typed `course_data` and `metadata`
- `CourseProgress`: Adds typed `session_memory` and `performance`

**Type Safety Flow**:
1. User request → Zod validation → Type-safe object
2. AI generation → Zod schema → Type-safe `CourseJSON`
3. Database insert → Typed `DbCourseInsert`
4. Database query → Typed `DbCourse` → Cast to `Course` (typed JSONB)

## Data Flow Patterns

### Course Generation Flow

```
User Input (content + preferences)
         ↓
API Route: /api/courses/generate
         ↓
[1] Authentication Check (Supabase Auth)
         ↓
[2] Request Validation (Zod Schema)
         ↓
[3] AI Service: generateCourse()
    ├─ Build prompt with preferences
    ├─ Call OpenAI via Vercel AI SDK
    ├─ Enforce CourseJSONSchema
    └─ Return structured CourseJSON
         ↓
[4] Calculate estimatedHours
         ↓
[5] Database Insert (courses table)
    ├─ Store course_data as JSONB
    ├─ Store metadata (source, depth, hours)
    └─ Return course.id
         ↓
[6] Initialize Progress (course_progress table)
    ├─ current_module = 0
    ├─ current_lesson = 0
    └─ Empty session_memory
         ↓
[7] Response: { courseId, course, estimatedHours }
```

**Timing**: Target < 30 seconds for course generation

**Error Handling**:
- Auth failure → 401 Unauthorized
- Validation failure → 400 Bad Request with error details
- AI failure → 500 with user-friendly message
- Database failure → 500 with error logged

### Learning Interaction Flow

```
User Message + Context (module, lesson)
         ↓
API Route: /api/courses/[id]/learn
         ↓
[1] Authentication Check
         ↓
[2] Fetch Course Data (courses.course_data)
         ↓
[3] Fetch Progress (course_progress)
    ├─ current_module, current_lesson
    └─ session_memory.messages
         ↓
[4] Build Learning Context
    ├─ courseData: CourseJSON
    ├─ currentModule: number
    ├─ currentLesson: number
    └─ conversationHistory: TutorMessage[]
         ↓
[5] AI Service: streamTutorResponse()
    ├─ Append user message to history
    ├─ Build system prompt with course context
    ├─ Call OpenAI streaming via Vercel AI SDK
    └─ Return streaming result
         ↓
[6] Stream Response (SSE)
    ├─ Incremental text chunks
    └─ Client renders in real-time
         ↓
[Client] Update Progress (PATCH /progress)
    ├─ Append messages to session_memory
    ├─ Update current_module/lesson if changed
    └─ Update last_accessed_at
```

**Timing**: Target < 3 seconds for first token, continuous streaming thereafter

**Conversation Persistence**:
- All messages stored in `session_memory.messages`
- No window limit on storage (all history preserved)
- Client responsible for updating progress after each exchange

### Progress Tracking Flow

```
User Action (complete lesson, answer exercise)
         ↓
Client State Update
         ↓
API Route: PATCH /api/courses/[id]/progress
         ↓
[1] Authentication Check
         ↓
[2] Parse Update Request
    ├─ currentModule (required)
    ├─ currentLesson (required)
    ├─ sessionMemory (optional)
    └─ performance (optional)
         ↓
[3] Build Update Object
    ├─ current_module
    ├─ current_lesson
    ├─ last_accessed_at = NOW()
    ├─ session_memory (if provided)
    └─ performance (if provided)
         ↓
[4] Database Update (course_progress)
    ├─ Filter: course_id + user_id
    └─ Return updated record
         ↓
[5] Response: Updated progress data
```

**Update Frequency**: Every user interaction (message, navigation, quiz)

**Concurrency**: Last write wins (no optimistic locking currently)

## AI/LLM Integration Patterns

### Vercel AI SDK Usage

**Primary Functions**:

1. **`generateObject()`** - Structured course generation
   ```typescript
   const { object } = await generateObject({
     model: openai("gpt-4.1"),
     schema: CourseJSONSchema,  // Zod schema
     prompt: string
   });
   ```

   **Use Case**: Course generation (course-generator.ts:20-24)

   **Benefits**:
   - Type-safe output via Zod schema
   - Automatic retries on schema violations
   - Validates structure before returning

   **Return Type**: Inferred from Zod schema (e.g., `CourseJSON`)

2. **`streamText()`** - Streaming tutor responses
   ```typescript
   const result = streamText({
     model: openai("gpt-4.1"),
     messages: Array<{ role, content }>
   });

   return result.toDataStreamResponse();
   ```

   **Use Case**: Learning tutor (learning-tutor.ts:38-46)

   **Benefits**:
   - Real-time response streaming
   - Lower perceived latency
   - Progressive rendering in UI

   **Return Type**: `StreamTextResult` → converts to Next.js Response

### Model Selection

**Single Model Strategy**: OpenAI GPT-4.1 for all operations

**Rationale**:
- **Consistency**: Same model quality across all features
- **Simplicity**: No model switching logic
- **Performance**: GPT-4.1 balances speed and quality
- **Cost**: Reasonable pricing for conversational AI

**Alternative Consideration**: Could use GPT-4.1-mini for simple evaluations if cost becomes an issue

### Prompt Engineering Strategy

**Principles**:

1. **Role-Based System Prompts**
   - Define AI's expertise ("expert course designer", "expert AI tutor")
   - Set tone and teaching style
   - Establish constraints and requirements

2. **Context Injection**
   - User preferences (depth, time, prior knowledge)
   - Current course structure
   - Current position (module, lesson)
   - Conversation history

3. **Structured Requirements**
   - Explicit output format (e.g., "minimum 3 modules")
   - Quality criteria (e.g., "engaging and conversational")
   - Content guidelines (e.g., "practical understanding, not just theory")

4. **Adaptive Difficulty**
   - Prior knowledge level informs complexity
   - Time constraints scale content volume
   - Depth preference controls detail level

**Example - Course Generation Prompt** (course-generator.ts:20-55):
```
You are an expert course designer. Generate a structured, comprehensive course...

COURSE NAME: [name]

CONTENT TO TEACH:
[content]

LEARNING PREFERENCES:
- Depth Level: [depth] - [depth instructions]
- Time Available: [timeAvailable] - [time instructions]
- Prior Knowledge: [priorKnowledge]

REQUIREMENTS:
1. Create a minimum of 3 modules...
2. Each lesson should have...
3. Modules should...
...
```

**Example - Learning Tutor Prompt** (course-generator.ts:58-92):
```
You are an expert AI tutor... patient, encouraging, and adapt...

COURSE CONTEXT:
[full course JSON]

CURRENT POSITION:
- Module: [currentModule]
- Lesson: [currentLesson]

CONVERSATION HISTORY:
[formatted history]

YOUR ROLE:
1. Teach the current lesson content conversationally
2. Check understanding through exercises
...

GUIDELINES:
- Be conversational and friendly
- Break complex topics into digestible pieces
...
```

### Error Handling Pattern

**AI Service Layer** (course-generator.ts:27-30):
```typescript
try {
  const { object } = await generateObject({ ... });
  return object;
} catch (error) {
  console.error("Course generation failed:", error);
  throw new Error("Failed to generate course. Please try again.");
}
```

**Strategy**:
- Log detailed error for debugging
- Throw user-friendly message
- API route catches and returns 500

**Missing**: Retry logic, fallback strategies, schema validation error handling

## Performance Considerations

### Latency Optimization

**Course Generation**:
- **Current**: Single GPT-4.1 call for full course structure
- **Bottleneck**: Model inference time (~10-30 seconds)
- **Target**: < 30 seconds total
- **Optimization Opportunities**:
  - Cache common course templates
  - Progressive generation (outline first, then details)
  - Parallel module generation

**Learning Tutor**:
- **Current**: Streaming response with `streamText()`
- **First Token**: Target < 3 seconds
- **Full Response**: Streaming eliminates wait time
- **Advantage**: User sees response as it's generated

**Progress Updates**:
- **Current**: Synchronous database write
- **Timing**: < 100ms typical
- **Optimization**: Could batch updates or use optimistic UI

### Conversation History Management

**Current Pattern**:
- All messages stored in `session_memory.messages`
- Full history passed to AI on every call
- No window/pruning in AI service layer

**Scalability Considerations**:
- Long sessions → Large message arrays
- Full history in every API call → Higher token usage
- JSONB storage → Grows with usage

**Potential Optimizations**:
- Implement sliding window (last N messages)
- Summarize older conversation context
- Separate long-term memory from active context

### Database Performance

**Query Patterns**:

1. **Course List**: Simple user_id filter with index
   - `idx_courses_user_id` ensures fast lookups
   - Joined progress adds minimal overhead

2. **Course Detail**: UUID primary key lookup
   - Highly efficient
   - Full JSONB returned (could be large)

3. **Progress Updates**: UUID + user_id lookup
   - Unique constraint on (user_id, course_id)
   - Frequent updates (every interaction)

**JSONB Considerations**:
- `course_data`: Large documents (5-50KB typical)
- `session_memory`: Grows with conversation length
- PostgreSQL JSONB is efficient, but full document rewrites on update

**Optimization Opportunities**:
- Partial JSONB updates for session_memory
- Consider separate `messages` table for conversation history
- Add JSONB indexes if querying specific fields

### Caching Strategy

**Current**: No caching implemented

**Opportunities**:

1. **Course Data**:
   - Rarely changes after generation
   - Could cache in client (React Query)
   - Could cache in Redis for faster API responses

2. **User's Course List**:
   - Changes only when courses added/deleted
   - Good candidate for short TTL cache

3. **AI Responses**:
   - Generally not cacheable (personalized, conversational)
   - Could cache common course structures/templates

## Security Architecture

### Authentication Flow

**Pattern**: Supabase Auth with JWT tokens

**Implementation**:
1. Client authenticates via Supabase Auth
2. JWT token stored in HTTP-only cookie
3. Server creates Supabase client with cookie
4. Every API route calls `supabase.auth.getUser()`
5. RLS policies enforce user isolation at database level

**Example** (All API routes follow this pattern):
```typescript
const supabase = await createClient();
const { data: { user }, error: authError } = await supabase.auth.getUser();

if (authError || !user) {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}
```

### Data Isolation

**Database Level**: Row Level Security (RLS)
- Every query automatically filtered by `auth.uid() = user_id`
- Prevents data leakage even with application bugs
- Enforced at PostgreSQL level

**Application Level**: User ID filtering
- All queries include `user_id` filter
- Double layer of protection with RLS

**API Key Security**:
- OpenAI API key in environment variables
- Never exposed to client
- All AI calls server-side only

### Input Validation

**Request Validation**: Zod schemas
```typescript
const validationResult = GenerateCourseRequestSchema.safeParse(body);

if (!validationResult.success) {
  return NextResponse.json(
    { error: "Invalid request", details: validationResult.error.errors },
    { status: 400 }
  );
}
```

**AI Output Validation**: Zod schemas with `generateObject()`
- Ensures AI responses match expected structure
- Prevents malformed data from entering database

**Content Limits**: Handled by Zod schema constraints
- Course name: 1-200 characters
- Additional limits could be added for content size

### Soft Delete Pattern

**Implementation** (courses table):
- `deleted_at TIMESTAMPTZ` column
- NULL = active course
- Non-NULL = soft deleted

**Benefits**:
- Data recovery capability
- Audit trail preservation
- Prevents accidental data loss

**Queries**: Always filter `deleted_at IS NULL`
```sql
WHERE user_id = ? AND deleted_at IS NULL
```

## Key Design Decisions

### 1. Structured Output via Zod Schemas

**Context**: AI must generate consistent, parseable course structures

**Decision**: Use Vercel AI SDK's `generateObject()` with Zod schemas

**Rationale**:
- Runtime validation catches AI output errors
- TypeScript types inferred from schemas (single source of truth)
- Automatic retry on schema violations
- Eliminates manual JSON parsing

**Trade-offs**:
- Schema definition overhead
- More rigid than freeform text
- **Benefit**: Guaranteed structure, type safety

**Implementation**: course-generator.ts:20-24, types/course.ts

### 2. Streaming Tutor Responses

**Context**: AI responses can take several seconds, poor UX to wait

**Decision**: Use `streamText()` with SSE for real-time streaming

**Rationale**:
- Lower perceived latency (first token in ~3 seconds)
- Progressive rendering improves UX
- User can start reading while response generates
- Standard pattern for conversational AI

**Trade-offs**:
- More complex client handling (SSE parsing)
- Can't edit response after streaming starts
- **Benefit**: Much better UX than blocking wait

**Implementation**: learning-tutor.ts:38-46, learn/route.ts:70

### 3. JSONB for Course Data Storage

**Context**: Course structures are complex, nested objects

**Decision**: Store full `CourseJSON` as JSONB in PostgreSQL

**Rationale**:
- Preserves AI-generated structure without normalization
- Easy to retrieve full course in single query
- Supports flexible schemas (different course structures)
- PostgreSQL JSONB is efficient and queryable

**Trade-offs**:
- Large documents (5-50KB per course)
- Full rewrites on updates (not an issue, rarely updated)
- Harder to query specific lessons vs. normalized tables
- **Benefit**: Simplicity, flexibility, performance for read-heavy workload

**Implementation**: supabase/migrations:8 (course_data JSONB)

### 4. Conversation History in Progress Table

**Context**: Tutor needs full conversation context for coherent teaching

**Decision**: Store all messages in `course_progress.session_memory` JSONB

**Rationale**:
- One-to-one relationship (progress:conversation)
- JSONB supports variable message counts
- Easy to retrieve with progress data
- No need for separate messages table

**Trade-offs**:
- JSONB grows with conversation length
- Full document rewrite on each message
- Could become large (100+ messages = 10KB+)
- **Benefit**: Simplicity, atomic progress updates

**Implementation**: supabase/migrations:24, progress/route.ts:44-46

### 5. Single Model (GPT-4.1) for All Operations

**Context**: Different tasks (generation, tutoring) have different requirements

**Decision**: Use GPT-4.1 for both course generation and tutoring

**Rationale**:
- Consistency: Same quality across all features
- Simplicity: No model selection logic
- Performance: GPT-4.1 is fast enough for both use cases
- Cost: Single model pricing tier

**Trade-offs**:
- Could use cheaper model for simple tasks
- Could use better model for complex generation
- **Benefit**: Simpler architecture, consistent behavior

**Implementation**: course-generator.ts:21, learning-tutor.ts:39

### 6. Preference-Based Generation

**Context**: Users have different learning goals and time constraints

**Decision**: Accept preferences (depth, time, prior knowledge) in generation request

**Rationale**:
- Tailors course to user's specific needs
- Depth controls detail level (overview → comprehensive)
- Time scales content volume (hours → weeks)
- Prior knowledge adapts complexity
- All preferences passed to prompt for AI consideration

**Trade-offs**:
- More complex prompt engineering
- Harder to validate quality across all preference combinations
- **Benefit**: Personalized learning experiences

**Implementation**: types/course.ts:53-57, prompts/course-generator.ts:8-30

### 7. Soft Delete for Courses

**Context**: Users may accidentally delete courses, need recovery option

**Decision**: Use `deleted_at` timestamp for soft deletes

**Rationale**:
- Enables "undo" functionality
- Preserves audit trail
- Simple implementation (add timestamp column)
- All queries filter `deleted_at IS NULL`

**Trade-offs**:
- Slightly more complex queries
- Data accumulation (deleted courses remain in database)
- **Benefit**: Better UX, data safety

**Implementation**: supabase/migrations:12, [courseId]/route.ts:81-85

### 8. Server-Only AI Calls

**Context**: OpenAI API key must remain secret

**Decision**: All AI calls via Next.js API routes (server-side)

**Rationale**:
- API key never exposed to client
- Centralized error handling
- Easier to implement rate limiting
- Standard pattern for AI integrations

**Trade-offs**:
- Extra network hop (client → API route → OpenAI)
- Cannot call AI directly from client components
- **Benefit**: Security, control

**Implementation**: All routes in src/app/api/courses/

## Future Optimization Opportunities

### Performance
1. **Parallel Module Generation**: Generate modules independently, merge results
2. **Conversation History Windowing**: Limit messages passed to AI (e.g., last 20)
3. **Redis Caching**: Cache course data, reduce database load
4. **Separate Messages Table**: Normalize conversation history for efficient updates
5. **Partial JSONB Updates**: Update specific fields without full document rewrite

### Features
1. **Progress Analytics**: Track time per lesson, comprehension scores over time
2. **Adaptive Difficulty**: Adjust lesson complexity based on quiz performance
3. **Multi-Source Courses**: Combine multiple content sources (URL + text + upload)
4. **Course Templates**: Pre-built structures for common subjects
5. **Collaborative Learning**: Share courses, compare progress with peers

### AI/LLM
1. **Model Stratification**: Use cheaper models for simple tasks (GPT-4.1-mini for quizzes)
2. **Prompt Versioning**: A/B test different prompts, track quality metrics
3. **Function Calling**: Structured exercise evaluation, automatic grading
4. **Embeddings**: Semantic search for similar courses, recommend content
5. **RAG Integration**: Pull from external knowledge bases for richer content

### Reliability
1. **Retry Logic**: Exponential backoff on AI API failures
2. **Fallback Strategies**: Use cached template if generation fails
3. **Schema Migration**: Versioning for `course_data` structure changes
4. **Error Monitoring**: Structured logging, alerting on failure patterns
5. **Rate Limiting**: Per-user limits on course generation, API calls

## Related Documentation

- **Product Requirements**: `.docs/prd.md`
- **Features**: `.docs/features/`
- **Project Setup**: `CLAUDE.md`
- **Database Migrations**: `supabase/migrations/`
- **Type Definitions**: `src/types/course.ts`, `src/types/database.types.ts`
