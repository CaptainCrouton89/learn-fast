# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Next.js 15.5.4 + React 19 + TypeScript + Tailwind v4 + Turbopack. Supabase (remote only).

## Commands

- `pnpm dev` - Dev server with Turbopack
- `pnpm build` - Production build with Turbopack
- `pnpm run supabase:types` - Generate types → `src/types/database.types.ts`
- `npx shadcn@latest add [component]` - Add UI component

## Critical Constraints

**Supabase:**
- Remote instance ONLY (never `supabase start/stop`)
- DB operations: Use SQL MCP tools (`mcp__sql__*`), never postgres CLI or Supabase CLI
- Three distinct client patterns (never mix):
  - `@/utils/supabase/server.ts` - Server Components (uses `cookies()`)
  - `@/utils/supabase/client.ts` - Client Components only
  - `@/utils/supabase/middleware.ts` - Session refresh via middleware
- Middleware at root handles ALL session refresh (never replicate this logic)
- Dev auth bypass: Set `NEXT_PUBLIC_DISABLE_AUTH=true` + restart server to use `SUPABASE_SERVICE_ROLE_KEY`

**TypeScript:**
- Path alias: `@/*` → `./src/*`
- Never use `any` type (enforced globally)
- Database types from `@/types/database.types.ts` (generated via `pnpm run supabase:types`)
- API schemas from `@/types/course.ts` (zod validation)
- Learning system types from `@/lib/learning/types.ts`

**shadcn/ui:**
- Style: "new-york" | Location: `src/components/ui/`
- Forms: react-hook-form + zod

## Architecture Patterns

**Data Fetching:**
- SWR for client-side data fetching and mutations
- Hooks in `src/lib/swr/` (see `.docs/plans/swr-mutation-hooks.md` for migration guide)

**Learning System** (`src/lib/learning/`):
- 5-phase state machine: initialization → high-level → concept-learning → memorization → drawing-connections → complete
- Phase transitions managed exclusively via `phase-manager.ts` (never manual)
- SM-2 spaced repetition via `sm2-scheduler.ts` (constants in `types.ts:101`)
- All core logic is pure functions
- Requirements map to `.docs/requirements/interactive-learning-requirements.md`

**API Learning Endpoints** (`src/app/api/courses/[courseId]/learn/`):
- Split architecture (NOT single `/learn` endpoint):
  - `question/route.ts` - GET next question
  - `answer/route.ts` - POST answer with streaming SSE response
- Answer endpoint flow (6 phases):
  1. Start parallel AI calls (feedback stream + score)
  2. Stream feedback text (text-delta events)
  3. Send score (score event)
  4. Database operations (progress, SM-2, phase transitions)
  5. Generate follow-up question (question-delta events)
  6. Send metadata (transitioned, newPhase, etc.)
- SSE format: `data: {type, ...}\n\n` + `data: [DONE]\n\n`
- Server-side conversation history in `session_memory` (source of truth)

**Speech-to-Text:**
- AssemblyAI integration for voice input
- Client-side hooks in `src/hooks/useSpeechToText.tsx`
- Real-time transcription via WebSocket streaming
- UI components in `src/components/learning/voice-recording-button.tsx`

**Course Structure** (`@/types/course.ts`):
```typescript
CourseJSON {
  concepts: [{
    name,
    "high-level": string[],
    memorize: { fields: string[], items: string[] }
  }],
  "drawing-connections": string[]
}
```

**Progress Tracking** (`course_progress` table):
- `concepts_progress` JSONB: Per-concept SM-2 state + topic mastery
- `session_memory` JSONB: Conversation history (server-side only)
- `current_phase` determines question selection algorithm

## Environment Variables

`.env.local`:
```bash
# Required
NEXT_PUBLIC_SUPABASE_URL=         # From Supabase project settings
NEXT_PUBLIC_SUPABASE_ANON_KEY=    # From Supabase project settings
OPENAI_API_KEY=                   # From platform.openai.com
NEXT_PUBLIC_ASSEMBLYAI_API_KEY=   # From assemblyai.com/app/account

# Development only (bypasses auth, uses service role to bypass RLS)
NEXT_PUBLIC_DISABLE_AUTH=true     # Enables dev auth in @/lib/auth/dev-auth.ts
SUPABASE_SERVICE_ROLE_KEY=        # Required when auth bypass enabled
```

## Testing APIs

See `.docs/api-testing-guide.md` for complete guide.

Quick start:
1. Set `NEXT_PUBLIC_DISABLE_AUTH=true` in `.env.local`
2. Restart dev server (required for env change)
3. Use dev user ID: `6a16bf51-a7d4-4eff-b4a9-04a1cf03e96f`

## Common Pitfalls

**Invalid schema values** - Use exact enums:
- Depth: `"overview" | "standard" | "comprehensive"`
- Time: `"15min" | "30min" | "1hour" | "3hours" | "1day" | "3days" | "1week" | "2weeks"`

**Breaking course data** - `course_data` JSONB must match `CourseJSONSchema` exactly

**Mixing Supabase clients** - Never import wrong client for component type

**Modifying SM2_CONFIG** - Constants in `src/lib/learning/types.ts:101` require requirements update

## Advice

- If a conversation has just started and the request is ambiguous, check .claude/memory/history.md for recent changes
