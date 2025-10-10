# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Next.js 15.5.4 application with React 19, TypeScript, and Tailwind CSS v4. Uses Turbopack for faster builds and development. Integrated with Supabase for authentication and database.

## Development Commands

**Development server:**
```bash
npm run dev
```
Runs Next.js with Turbopack at http://localhost:3000

**Production build:**
```bash
npm run build
```
Creates optimized production build with Turbopack

**Production server:**
```bash
npm start
```
Runs production server (requires build first)

**Generate Supabase types:**
```bash
npm run supabase:types
```
Generates TypeScript types from Supabase schema into `src/types/database.types.ts`

**Add shadcn/ui components:**
```bash
npx shadcn@latest add [component-name]
```
Adds individual shadcn/ui components to the project

## Architecture

**Framework:** Next.js 15 App Router architecture
- All routes defined in `src/app/` directory
- `layout.tsx` provides root layout with Geist fonts
- `page.tsx` files define route pages
- Uses React Server Components by default

**Supabase Integration:**
- **IMPORTANT:** This project uses a remote Supabase instance only. Do NOT use local Supabase or `supabase start/stop` commands.
- Three separate client creation patterns for different contexts:
  - `src/utils/supabase/server.ts` - Server Components (uses `cookies()` from `next/headers`)
  - `src/utils/supabase/client.ts` - Client Components (browser-only)
  - `src/utils/supabase/middleware.ts` - Middleware (session refresh and route protection)
- **CRITICAL:** Middleware in `middleware.ts` handles session refresh for ALL routes (except static assets)
- Route protection implemented in `src/utils/supabase/middleware.ts:39-43` - redirects `/private` to `/login` if unauthenticated
- Auth confirmation flow via email OTP handled in `src/app/auth/confirm/route.ts`
- Generated database types stored in `src/types/database.types.ts`
- All database operations and migrations should be managed through the Supabase web dashboard or CLI connected to the remote instance

**TypeScript Configuration:**
- Path alias: `@/*` maps to `./src/*`
- Strict mode enabled
- Target: ES2017

**Styling:**
- Tailwind CSS v4 with PostCSS plugin
- Global styles in `src/app/globals.css`
- Geist Sans and Geist Mono fonts via `next/font/google`

**shadcn/ui:**
- Component library configured with "new-york" style
- All components located in `src/components/ui/`
- Utilities in `src/lib/utils.ts` (uses `cn()` for className merging)
- Icons from Lucide React
- Uses CSS variables for theming (neutral base color)
- Installed components: button, card, input, label, select, textarea, dropdown-menu, dialog, alert, sheet, tabs, badge, avatar, checkbox, radio-group, switch, slider, separator, accordion, alert-dialog, aspect-ratio, calendar, collapsible, command, context-menu, form, hover-card, menubar, navigation-menu, popover, progress, resizable, scroll-area, skeleton, table, sonner (toast), toggle, tooltip, breadcrumb, carousel, chart, drawer, pagination, sidebar
- Form handling via react-hook-form + zod validation

## Environment Variables

Required in `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase anonymous key
- `OPENAI_API_KEY` - OpenAI API key for AI learning system

See `.env.example` for template.

## Key Implementation Patterns

**Authentication:**
- Server-side auth checks via `await createClient()` then `supabase.auth.getUser()`
- Always use the appropriate client for the context (server vs client vs middleware)
- Middleware automatically refreshes sessions and protects routes

**Route Protection:**
- Protected routes use middleware-based redirect (see `/private` route)
- Auth state checked on server before rendering (see `src/app/page.tsx:5-9`)

## Key Files

- `src/app/layout.tsx` - Root layout, metadata, font configuration
- `src/app/page.tsx` - Home page with conditional auth UI
- `middleware.ts` - Session refresh and route protection
- `src/utils/supabase/` - Supabase client factories for different contexts
- `src/components/ui/` - shadcn/ui component library
- `src/lib/utils.ts` - Utility functions (includes `cn()` for className merging)
- `components.json` - shadcn/ui configuration
- `next.config.ts` - Next.js configuration (TypeScript)
- `tsconfig.json` - TypeScript compiler options
