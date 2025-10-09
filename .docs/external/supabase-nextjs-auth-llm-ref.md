# Supabase Next.js Auth LLM Reference

## Critical: PKCE Flow vs Implicit Flow

**Server-Side Rendering (Next.js App Router) ALWAYS uses PKCE flow.**

PKCE flow requires:
- Auth code exchange via `exchangeCodeForSession()`
- Code verifier created and stored when auth flow initiates
- **Must complete on same browser/device** where flow started
- Code valid for **5 minutes only**
- Code can be exchanged **once only** (single-use)

## Email Confirmation: URL Parameters

**Modern PKCE Flow (Required for SSR):**
```
{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email
```

**Legacy Implicit Flow (NOT for SSR):**
```
{{ .ConfirmationURL }}
// Expands to: https://project-ref.supabase.co/auth/v1/verify?token=...
```

**Critical Difference:**
- `token_hash`: Used with `verifyOtp()` - for server-side
- `token`: Used with direct auth verification - for client-side implicit flow

## Email Template Variables

```html
{{ .SiteURL }}        <!-- Your app base URL -->
{{ .TokenHash }}      <!-- Hashed token for PKCE flow -->
{{ .Token }}          <!-- 6-digit OTP (alternative to link) -->
{{ .ConfirmationURL }} <!-- Legacy full URL (implicit flow) -->
```

**Confirm Signup Template (PKCE):**
```html
<h2>Confirm your signup</h2>
<p>Follow this link to confirm your user:</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">Confirm your email</a></p>
```

**OTP Alternative (prevents email prefetch issues):**
```html
<p>Your confirmation code: {{ .Token }}</p>
```

## Route Handler: /auth/confirm

**File:** `app/auth/confirm/route.ts`

```typescript
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { cookies } from 'next/headers'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const token_hash = searchParams.get('token_hash')
  const type = searchParams.get('type')

  if (token_hash && type) {
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          },
        },
      }
    )

    const { error } = await supabase.auth.verifyOtp({
      type: type as 'email' | 'signup',
      token_hash,
    })

    if (!error) {
      return NextResponse.redirect(new URL('/', request.url))
    }
  }

  return NextResponse.redirect(new URL('/auth/error', request.url))
}
```

## Route Handler: /auth/callback (for OAuth/Code Exchange)

**File:** `app/auth/callback/route.ts`

```typescript
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { cookies } from 'next/headers'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/'

  if (code) {
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          },
        },
      }
    )
    await supabase.auth.exchangeCodeForSession(code)
  }

  return NextResponse.redirect(`${origin}${next}`)
}
```

## Function Signatures

### verifyOtp()

```typescript
supabase.auth.verifyOtp({
  type: 'email' | 'sms' | 'phone_change' | 'recovery' | 'invite' | 'email_change',
  token_hash?: string,  // For server-side PKCE flow
  token?: string,       // For 6-digit OTP
  email?: string,       // Required with token (not token_hash)
  phone?: string        // Required with token (not token_hash)
}): Promise<{
  data: { user: User; session: Session } | { user: null; session: null },
  error: AuthError | null
}>
```

**Critical:**
- Use `token_hash` for email confirmation links (server-side)
- Use `token` with `email` for 6-digit OTP codes
- `type: 'signup'` is deprecated, use `type: 'email'`

### exchangeCodeForSession()

```typescript
supabase.auth.exchangeCodeForSession(
  authCode: string
): Promise<{
  data: { user: User; session: Session },
  error: AuthError | null
}>
```

**Critical:**
- Code valid for 5 minutes
- Single-use only
- Must be called on same device/browser where flow initiated
- Only available when `flowType: 'pkce'` in client config

## createServerClient Cookie Configuration

**Next.js 15 REQUIRES async cookies():**

```typescript
import { cookies } from 'next/headers'

// CORRECT (Next.js 15)
const cookieStore = await cookies()

// WRONG (Next.js 14)
const cookieStore = cookies()
```

**Cookie Methods:**
```typescript
{
  cookies: {
    getAll(): CookieOption[] {
      return cookieStore.getAll()
    },
    setAll(cookiesToSet: CookieOption[]) {
      cookiesToSet.forEach(({ name, value, options }) =>
        cookieStore.set(name, value, options)
      )
    }
  }
}
```

**NEVER use (deprecated):**
- `get()` - Use `getAll()` instead
- `set()` - Use `setAll()` instead
- `remove()` - Use `setAll()` instead

## Middleware Configuration

**File:** `middleware.ts`

```typescript
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value)
          })
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Refresh session if expired
  await supabase.auth.getUser()

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
```

**Critical Middleware Behavior:**
- Must update BOTH `request.cookies` AND `supabaseResponse.cookies`
- `getUser()` triggers automatic token refresh
- Response object must be recreated after setting cookies

## Non-Obvious Behaviors

### Email Prefetch Issues

**Problem:** Email providers (Gmail, Outlook) prefetch links for security scanning
**Result:** Confirmation URL consumed instantly, user sees "Token expired"

**Solution 1 - Use OTP:**
```html
<p>Your confirmation code: {{ .Token }}</p>
```

**Solution 2 - Redirect to non-prefetched page:**
```typescript
// After sign-in, redirect to a page that won't be prefetched
return NextResponse.redirect('/dashboard')
```

### Server Component setAll() Error

When `setAll()` is called from Server Component (not Route Handler):
```typescript
setAll(cookiesToSet) {
  try {
    cookiesToSet.forEach(({ name, value, options }) =>
      cookieStore.set(name, value, options)
    )
  } catch {
    // Server Component context - ignore if middleware handles refresh
  }
}
```

**Why:** Server Components are read-only for cookies. Middleware should handle session refresh.

### PKCE Code Verifier Storage

**Critical:** Code verifier stored in localStorage/cookies when auth flow initiates
**Implication:** User must complete flow on same device/browser
**Error if different device:** "Invalid code verifier"

### Email Confirmation Config

**Dashboard Location:** Auth > Email Templates > "Confirm signup"

**Default behavior:**
- Email confirmation enabled by default
- Can disable: Auth Settings > "Enable email confirmations" = OFF
- **PKCE flow does NOT work** with autoconfirm enabled

## Environment Variables

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

**Critical:**
- Use ANON key (public), NOT service role key
- Must be `NEXT_PUBLIC_` prefixed for client-side access
- URL format: `https://*.supabase.co` (no trailing slash)

## Package Requirements

```json
{
  "dependencies": {
    "@supabase/ssr": "latest",
    "@supabase/supabase-js": "latest"
  }
}
```

**DO NOT use (deprecated):**
- `@supabase/auth-helpers-nextjs`
- `@supabase/auth-helpers-react`

## Version: January 2025

Based on:
- @supabase/ssr (modern SSR package)
- @supabase/supabase-js v2
- Next.js 15.5.4 with App Router
- PKCE flow (default since auth-helpers v0.7.0)
