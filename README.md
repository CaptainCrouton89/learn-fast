# LearnFast

AI-powered adaptive learning platform that transforms any content into personalized, interactive courses.

## Features

- **🤖 AI Course Generation**: Upload PDFs, paste text, provide URLs, or describe a topic - AI creates structured courses instantly
- **💬 Interactive AI Tutor**: Conversational learning with real-time feedback and adaptive explanations
- **📊 Progress Tracking**: Track completion, performance, and time spent across all courses
- **⚡ Personalized Learning**: Adjust course depth (overview/standard/comprehensive) and timeframe
- **🎯 Adaptive Exercises**: Interactive questions and exercises tailored to your understanding

## Tech Stack

- **Frontend**: Next.js 15.5.4, React 19, TypeScript, Tailwind CSS v4
- **UI Components**: shadcn/ui
- **Backend**: Next.js API Routes
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth
- **AI**: Vercel AI SDK with OpenAI GPT-4.1
- **State Management**: React Query (TanStack Query)

## Prerequisites

- Node.js 20+ or pnpm
- Supabase account ([supabase.com](https://supabase.com))
- OpenAI API key ([platform.openai.com](https://platform.openai.com))

## Setup Instructions

### 1. Clone and Install

```bash
# Clone the repository
git clone <your-repo-url>
cd learn-fast

# Install dependencies
pnpm install
```

### 2. Set Up Supabase

1. Create a new Supabase project at [supabase.com](https://supabase.com)
2. Get your project URL and anon key from Settings > API
3. Run the database migration:

```bash
# Link to your Supabase project
supabase link --project-ref your-project-ref

# Run migrations
supabase db push
```

The migration will create:
- `courses` table - stores generated courses and metadata
- `course_progress` table - tracks user progress through courses
- Row-Level Security (RLS) policies for data protection
- Indexes for optimized queries

### 3. Configure Environment Variables

Create a `.env.local` file in the root directory:

```bash
cp .env.example .env.local
```

Add your credentials:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

# OpenAI API Configuration
OPENAI_API_KEY=your_openai_api_key
```

### 4. Run Development Server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to see the application.

## Usage

### Creating a Course

1. **Sign Up/Login**: Create an account or sign in
2. **Navigate to Dashboard**: Click "New Course"
3. **Choose Content Type**:
   - **Text**: Paste learning materials directly
   - **URL**: Provide a link to extract content from
   - **Topic**: Describe what you want to learn
4. **Set Preferences**:
   - **Depth**: Overview (quick), Standard (balanced), or Comprehensive (in-depth)
   - **Time**: Hours (2-4h), Days (8-12h), or Weeks (20+h)
   - **Prior Knowledge**: Optional description of what you already know
5. **Generate**: AI creates your personalized course in ~30 seconds

### Learning with the AI Tutor

1. **Start Course**: Click "Start" or "Continue" on any course
2. **Interactive Learning**:
   - AI tutor presents material conversationally
   - Ask questions anytime
   - Complete exercises to verify understanding
   - Receive immediate feedback
3. **Track Progress**: See completion status in the sidebar
4. **Navigate**: Jump to any module or lesson

## Project Structure

```
learn-fast/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── (dashboard)/       # Protected dashboard routes
│   │   │   ├── dashboard/     # Main dashboard
│   │   │   └── learn/         # Learning interface
│   │   ├── api/               # API routes
│   │   │   └── courses/       # Course management endpoints
│   │   └── page.tsx           # Landing page
│   ├── components/            # React components
│   │   ├── ui/               # shadcn/ui components
│   │   ├── courses/          # Course-specific components
│   │   ├── learning/         # Learning interface components
│   │   └── dashboard/        # Dashboard components
│   ├── lib/                   # Core logic
│   │   └── ai/               # AI service layer
│   ├── ai/                    # AI prompts and config
│   │   └── prompts/          # Prompt templates
│   ├── types/                 # TypeScript types
│   └── utils/                 # Utility functions
├── supabase/
│   └── migrations/           # Database migrations
└── public/                    # Static assets
```

## API Endpoints

### Course Generation

```
POST /api/courses/generate
```

Creates a new AI-generated course.

**Request**:
```typescript
{
  name: string;
  contentType: "text" | "url" | "description";
  content: string;
  preferences: {
    depth: "overview" | "standard" | "comprehensive";
    timeAvailable: "hours" | "days" | "weeks";
    priorKnowledge?: string;
  };
}
```

### Learning Session

```
POST /api/courses/:courseId/learn
```

Stream AI tutor responses during learning.

### Progress Management

```
GET /api/courses/:courseId/progress
PATCH /api/courses/:courseId/progress
```

Retrieve and update course progress.

### Course Management

```
GET /api/courses                    # List all courses
GET /api/courses/:courseId          # Get single course
DELETE /api/courses/:courseId       # Soft delete course
```

## Database Schema

### courses

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| user_id | UUID | Reference to auth.users |
| name | VARCHAR(200) | Course name |
| description | TEXT | Course description |
| directory_path | VARCHAR(500) | Organization path |
| course_data | JSONB | Complete course structure |
| metadata | JSONB | Generation metadata |
| created_at | TIMESTAMPTZ | Creation timestamp |
| updated_at | TIMESTAMPTZ | Last update timestamp |
| deleted_at | TIMESTAMPTZ | Soft delete timestamp |

### course_progress

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| user_id | UUID | Reference to auth.users |
| course_id | UUID | Reference to courses |
| current_module | INTEGER | Current module index |
| current_lesson | INTEGER | Current lesson index |
| completed_modules | INTEGER[] | Completed module indices |
| completed_lessons | TEXT[] | Completed lesson IDs |
| session_memory | JSONB | AI conversation context |
| performance | JSONB | Quiz/exercise performance |
| last_accessed_at | TIMESTAMPTZ | Last access time |
| started_at | TIMESTAMPTZ | Start timestamp |
| completed_at | TIMESTAMPTZ | Completion timestamp |

## Development

### Adding New shadcn/ui Components

```bash
npx shadcn@latest add [component-name]
```

### Generating Supabase Types

```bash
pnpm run supabase:types
```

This generates TypeScript types from your Supabase schema into `src/types/database.types.ts`.

### Running Migrations

```bash
# Create new migration
supabase migration new migration_name

# Apply migrations
supabase db push

# Reset database (CAUTION: deletes all data)
supabase db reset
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

MIT

## Support

For issues and questions, please open an issue on GitHub.
