# CLAUDE.md

Next.js 15.5.4 + React 19 + TypeScript + Tailwind v4 + Turbopack. Supabase (remote only).

## Commands

- `npm run supabase:types` - Generate types → `src/types/database.types.ts`
- `npx shadcn@latest add [component]`

## Constraints

**Supabase:**
- Remote instance ONLY (never `supabase start/stop`)
- Client patterns (never mix):
  - `server.ts` - Server Components (`cookies()`)
  - `client.ts` - Client Components
  - `middleware.ts` - Session refresh, route protection

**TypeScript:**
- Path alias: `@/*` → `./src/*`
- Never use `any` type

**shadcn/ui:**
- Style: "new-york" | Location: `src/components/ui/`
- Forms: react-hook-form + zod

## Environment

`.env.local`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `OPENAI_API_KEY`
