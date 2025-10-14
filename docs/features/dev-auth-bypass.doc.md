# Development Authentication Bypass

## Overview
A development-only feature that allows API testing without Supabase authentication by using a mock user ID and service role credentials when the NEXT_PUBLIC_DISABLE_AUTH environment variable is enabled.

## User Perspective
Developers can test all API endpoints locally without setting up Supabase authentication, logging in, or managing session cookies. All database operations execute as if a valid authenticated user exists.

## Data Flow
1. Developer sets `NEXT_PUBLIC_DISABLE_AUTH=true` in `.env.local` and restarts the dev server
2. API route handler calls `shouldBypassAuth()` to check if bypass is enabled
3. If enabled, `getDevUser()` returns a mock user object with fixed dev user ID
4. Supabase client uses `SUPABASE_SERVICE_ROLE_KEY` to bypass Row Level Security policies
5. All database queries execute using the dev user ID (`6a16bf51-a7d4-4eff-b4a9-04a1cf03e96f`)
6. API responses return as normal without authentication errors

## Implementation

### Key Files
- `src/lib/auth/dev-auth.ts` - Core bypass logic and dev user constants
- `src/utils/supabase/server.ts` - Supabase client initialization with conditional service role key
- `src/app/api/courses/route.ts` - GET courses list endpoint
- `src/app/api/courses/[courseId]/route.ts` - GET and DELETE single course endpoints
- `src/app/api/courses/[courseId]/learn/route.ts` - POST learning interactions (get-question, submit-answer)
- `src/app/api/courses/[courseId]/progress/route.ts` - GET and PATCH progress endpoints
- `src/app/api/courses/generate/route.ts` - POST course generation endpoint

### Authentication Pattern (All API Routes)
Every API route handler follows this pattern:

```typescript
import { shouldBypassAuth, getDevUser } from "@/lib/auth/dev-auth";

let user;

if (shouldBypassAuth()) {
  user = getDevUser();
} else {
  const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();

  if (authError || !authUser) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }
  user = authUser;
}

// Use user.id for all database queries
await supabase
  .from("courses")
  .select("*")
  .eq("user_id", user.id);
```

### Supabase Client Configuration
The server client conditionally uses service role key to bypass RLS:

```typescript
// src/utils/supabase/server.ts
const apiKey = shouldBypassAuth()
  ? process.env.SUPABASE_SERVICE_ROLE_KEY!
  : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

return createServerClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  apiKey,
  { /* cookie configuration */ }
);
```

### Dev User Constants
```typescript
// src/lib/auth/dev-auth.ts
export const DEV_USER_ID = "6a16bf51-a7d4-4eff-b4a9-04a1cf03e96f";

export function shouldBypassAuth(): boolean {
  return process.env.NODE_ENV === "development"
    && process.env.NEXT_PUBLIC_DISABLE_AUTH === "true";
}

export function getDevUser() {
  return {
    id: DEV_USER_ID,
    email: "dev@localhost",
    aud: "authenticated",
    role: "authenticated",
  };
}
```

### Database
- Tables: All user-scoped tables (courses, course_progress, flashcard_attempts, etc.)
- RLS Bypass: Service role key bypasses all Row Level Security policies
- Dev User ID: `6a16bf51-a7d4-4eff-b4a9-04a1cf03e96f` must exist in Supabase auth.users table

## Configuration
- Environment variables:
  - `NEXT_PUBLIC_DISABLE_AUTH=true` - Enables bypass (must restart dev server)
  - `NODE_ENV=development` - Required (bypass only works in development)
  - `SUPABASE_SERVICE_ROLE_KEY` - Required for RLS bypass (do NOT commit to git)
- Feature flags: None (controlled entirely by environment variable)

## Usage Example
```typescript
// .env.local (add this line)
NEXT_PUBLIC_DISABLE_AUTH=true

// Restart dev server
npm run dev

// Test API endpoint
curl http://localhost:3000/api/courses

// Response (no authentication required)
{
  "data": [
    {
      "id": "abc-123",
      "user_id": "6a16bf51-a7d4-4eff-b4a9-04a1cf03e96f",
      "name": "Test Course",
      ...
    }
  ]
}
```

## Testing
- Manual test:
  1. Add `NEXT_PUBLIC_DISABLE_AUTH=true` to `.env.local`
  2. Ensure dev user ID exists in Supabase auth.users table
  3. Restart dev server (`npm run dev`)
  4. Make API requests without auth headers (use `test-api.sh` script)
  5. Verify responses use dev user ID in all database queries
  6. Check that data is scoped to dev user ID

- Expected behavior:
  - No 401 Unauthorized errors
  - All database queries succeed with dev user ID
  - Service role key bypasses RLS policies
  - Production environment always requires real authentication (bypass disabled)

## Security Notes
- **NEVER enable in production** - Only works when `NODE_ENV=development`
- **Service role key required** - Must be kept secret, never committed to git
- **RLS bypass** - Service role key ignores all Row Level Security policies
- **Fixed dev user** - All local testing uses same user ID across developer machines
- **Environment check** - `shouldBypassAuth()` checks both `NODE_ENV` and env variable

## Related Documentation
- Testing Guide: `.docs/api-testing-guide.md`
- API Documentation: `src/app/api/CLAUDE.md`
- Test Script: `test-api.sh`
