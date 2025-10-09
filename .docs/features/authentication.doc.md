# Supabase Authentication System

## Overview
Multi-context authentication system using Supabase Auth with three distinct client creation patterns optimized for Next.js 15 App Router architecture. Handles user sign-up, email verification, sign-in, session management, and route protection across server components, client components, and middleware contexts.

## User Perspective
Users interact with a streamlined authentication flow:
- Sign up with email/password, receive email confirmation link
- Click confirmation link to verify email and activate account
- Sign in with verified credentials to access protected content
- Session persists automatically across page navigation
- Sign out removes session and redirects to login

## Data Flow

### Sign Up Flow
1. User submits email/password on `/login` page (Client Component)
2. `supabase.auth.signUp()` called via browser client (`src/utils/supabase/client.ts`)
3. Supabase sends confirmation email with OTP token to user's inbox
4. Email contains link to `/auth/confirm?token_hash={hash}&type=signup`
5. Route handler (`src/app/auth/confirm/route.ts`) verifies OTP via server client
6. User redirected to home page with active session
7. Middleware refreshes session cookies on next request

### Sign In Flow
1. User submits email/password on `/login` page (Client Component)
2. `supabase.auth.signInWithPassword()` called via browser client
3. Supabase validates credentials and returns session
4. Browser client sets session cookies automatically
5. Router navigates to `/private` and calls `router.refresh()`
6. Middleware intercepts request, refreshes session cookies
7. Server Component fetches user via `supabase.auth.getUser()`
8. Protected page renders with user data

### Session Management Flow
1. Every request (except static assets) intercepted by middleware (`middleware.ts`)
2. Middleware creates server client with cookie handlers (`src/utils/supabase/middleware.ts`)
3. `supabase.auth.getUser()` called - triggers automatic session refresh if needed
4. Updated session cookies written to both request and response objects
5. Request continues with fresh session data
6. Server Components can now safely call `getUser()` without re-authentication

### Route Protection Flow
1. Middleware checks authentication status via `supabase.auth.getUser()`
2. If user is null and route starts with `/private`, redirect to `/login`
3. If user exists, allow request to proceed
4. Protected Server Component performs secondary auth check
5. If middleware was bypassed somehow, Server Component redirects to `/login`

### Sign Out Flow
1. User clicks "Sign out" button (Client Component)
2. `supabase.auth.signOut()` called via browser client
3. Supabase clears session cookies
4. Router navigates to `/login` and calls `router.refresh()`
5. Middleware confirms no valid session on next request

## Implementation

### Key Files

**Client Creation Patterns:**
- `src/utils/supabase/server.ts` - Server Component client factory (uses `cookies()` from `next/headers`)
- `src/utils/supabase/client.ts` - Client Component browser client factory (uses `createBrowserClient`)
- `src/utils/supabase/middleware.ts` - Middleware client factory (uses `NextRequest.cookies` and `NextResponse.cookies`)

**Middleware:**
- `middleware.ts` - Entry point, delegates to `updateSession()` for all non-static routes
- `src/utils/supabase/middleware.ts` - Session refresh logic and route protection (lines 39-43 protect `/private`)

**Route Handlers:**
- `src/app/auth/confirm/route.ts` - Email confirmation OTP verification handler

**Pages:**
- `src/app/login/page.tsx` - Client Component login/signup form (uses browser client)
- `src/app/private/page.tsx` - Server Component protected page (uses server client)
- `src/app/page.tsx` - Server Component home page with conditional auth UI

**Components:**
- `src/components/LogoutButton.tsx` - Client Component logout button (uses browser client)

### Critical Context Distinctions

**Server Context (`src/utils/supabase/server.ts`):**
```typescript
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Ignored - middleware handles cookie writes
          }
        },
      },
    }
  );
}
```
- Used in Server Components, Server Actions, and Route Handlers
- Accesses `cookies()` from `next/headers` - async in Next.js 15
- Cookie writes may fail silently - middleware handles actual writes
- Must `await createClient()` before use

**Client Context (`src/utils/supabase/client.ts`):**
```typescript
import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```
- Used in Client Components (components with `'use client'` directive)
- Browser-only, no server-side access
- Handles cookie management automatically via browser APIs
- Synchronous function, returns client immediately
- Perfect for interactive auth operations (login, logout, signup)

**Middleware Context (`src/utils/supabase/middleware.ts`):**
```typescript
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && request.nextUrl.pathname.startsWith('/private')) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
```
- Used exclusively in `middleware.ts`
- Runs on every request before route handlers/components
- MUST return the `supabaseResponse` object to preserve session cookies
- Updates both request cookies (for downstream handlers) and response cookies (for browser)
- Critical for session refresh - prevents random logouts

### Database
- Supabase Auth tables (managed by Supabase):
  - `auth.users` - User accounts and metadata
  - `auth.sessions` - Active user sessions
  - `auth.identities` - Authentication provider identities
- No custom database tables required for basic authentication

## Configuration

**Environment Variables:**
- `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL (e.g., `https://xxxxx.supabase.co`)
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase anonymous/public API key

**Middleware Configuration:**
```typescript
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
```
- Runs on all routes except static assets and images
- Essential for automatic session refresh

**Route Protection:**
- Protected routes defined in `src/utils/supabase/middleware.ts:39-43`
- Currently protects all routes starting with `/private`
- Add additional patterns to protect more routes

## Usage Examples

### Server Component Auth Check
```typescript
import { createClient } from '@/utils/supabase/server';
import { redirect } from 'next/navigation';

export default async function ProtectedPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return <div>Welcome {user.email}</div>;
}
```

### Client Component Login
```typescript
'use client';

import { createClient } from '@/utils/supabase/client';
import { useRouter } from 'next/navigation';

export default function LoginForm() {
  const router = useRouter();
  const supabase = createClient();

  const handleLogin = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;

    router.push('/private');
    router.refresh();
  };

  // Render form...
}
```

### Client Component Logout
```typescript
'use client';

import { createClient } from '@/utils/supabase/client';
import { useRouter } from 'next/navigation';

export function LogoutButton() {
  const router = useRouter();
  const supabase = createClient();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return <button onClick={handleLogout}>Sign out</button>;
}
```

### Route Handler Email Confirmation
```typescript
import { createClient } from '@/utils/supabase/server';
import { type EmailOtpType } from '@supabase/supabase-js';
import { type NextRequest } from 'next/server';
import { redirect } from 'next/navigation';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token_hash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;

  if (token_hash && type) {
    const supabase = await createClient();

    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash,
    });

    if (!error) {
      redirect('/');
    }
  }

  redirect('/auth/auth-code-error');
}
```

## Testing

### Manual Test: Sign Up Flow
1. Navigate to `http://localhost:3000/login`
2. Toggle to "Create an account" mode
3. Enter email and password, submit form
4. Verify success message: "Check your email for the confirmation link!"
5. Check local Inbucket at `http://localhost:54324`
6. Open confirmation email, click confirmation link
7. Verify redirect to home page
8. Verify "Signed in as {email}" message appears
9. Click "Go to Private Page"
10. Verify user information displayed correctly

### Manual Test: Sign In Flow
1. Navigate to `http://localhost:3000/login`
2. Enter verified email and password, submit form
3. Verify automatic redirect to `/private`
4. Verify user information displayed
5. Navigate to home page
6. Verify authenticated state persists

### Manual Test: Route Protection
1. Sign out if authenticated
2. Attempt to navigate to `http://localhost:3000/private`
3. Verify automatic redirect to `/login`
4. Sign in successfully
5. Verify redirect to `/private` works
6. Navigate to `/private` directly while authenticated
7. Verify page loads without redirect

### Manual Test: Session Persistence
1. Sign in successfully
2. Navigate to different pages (`/`, `/private`)
3. Verify session persists without re-authentication
4. Refresh browser
5. Verify session still active (no redirect to login)

### Manual Test: Sign Out Flow
1. Sign in successfully
2. Navigate to `/private`
3. Click "Sign out" button
4. Verify redirect to `/login`
5. Attempt to navigate to `/private`
6. Verify redirect back to `/login` (session cleared)

### Expected Behavior
- Sign up sends confirmation email (check Inbucket locally)
- Email confirmation activates account and creates session
- Sign in with unverified email fails
- Protected routes redirect to login when unauthenticated
- Sessions persist across navigation and page refreshes
- Sign out clears session and prevents access to protected routes
- Middleware runs on every request (except static assets)
- No random logouts occur during normal navigation

## Related Documentation
- Next.js App Router: https://nextjs.org/docs/app
- Supabase Auth: https://supabase.com/docs/guides/auth
- Supabase SSR Guide: https://supabase.com/docs/guides/auth/server-side/nextjs
- `@supabase/ssr` package: https://github.com/supabase/auth-helpers
