# src/app

Next.js 15 App Router directory.

## Structure

```
app/
├── (dashboard)/       # Route group - shared layout, no URL segment
├── api/              # API routes (Route Handlers)
├── auth/             # Auth-related pages
├── login/            # Login page
├── private/          # Protected routes
├── page.tsx          # Root page (/)
├── layout.tsx        # Root layout
├── globals.css       # Global styles (Tailwind)
└── favicon.ico
```

## Conventions

**Route Groups**: `(dashboard)` - shared layout without affecting URL structure

**API Routes** (`api/`):
- Use Route Handlers (GET, POST, etc.)
- Return `Response` or `NextResponse`
- Server-side only - use `createClient` from `@/lib/supabase/server`

**Pages/Layouts**:
- `page.tsx` - Server Component by default
- `layout.tsx` - Wraps children, persists across navigation
- Client Components: Add `"use client"` directive

**Auth**:
- Protected routes should check session via `createClient().auth.getUser()`
- Redirect unauthenticated users to `/login`
- Middleware handles session refresh (see `src/middleware.ts`)

## Patterns

**Server Components** (default):
```tsx
import { createClient } from '@/lib/supabase/server'

export default async function Page() {
  const supabase = await createClient()
  const { data } = await supabase.from('table').select()
  return <div>{/* render */}</div>
}
```

**Client Components**:
```tsx
'use client'
import { createClient } from '@/lib/supabase/client'
```
