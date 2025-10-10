# Database Security: Row-Level Security (RLS) Policies

## Overview

Row-Level Security (RLS) is a critical defense-in-depth mechanism for multi-tenant applications. While our application implements comprehensive API-level authorization (checking `auth.uid()` matches `user_id` in all API routes), RLS provides an additional security layer at the database level.

### Why RLS is Critical

1. **Defense in Depth**: Even if API authorization has a bug or is bypassed, RLS prevents unauthorized data access
2. **Direct Database Access**: Protects against scenarios where clients use Supabase client libraries directly
3. **Developer Errors**: Guards against mistakes in query construction or authorization logic
4. **Compliance**: Many security frameworks require database-level access controls
5. **Audit Trail**: RLS policies are transparent and auditable at the database level

### Current Security Status

**API-Level Authorization**: ✅ Implemented
- All API routes verify `auth.uid()` matches `user_id`
- Queries filter by `user_id` explicitly
- Authentication checked before any database operations

**Database-Level RLS**: ⚠️ Not Yet Enabled
- Tables do not have RLS enabled
- No policies defined to restrict row access
- Database relies solely on API-level checks

## Tables Requiring RLS

The following tables contain user-specific data and require RLS policies:

### 1. `courses`
- **Owner Column**: `user_id`
- **Sensitivity**: High (contains user-created course content)
- **Current API Protection**: All queries filter by `user_id`

### 2. `course_progress`
- **Owner Column**: `user_id`
- **Sensitivity**: High (contains learning progress and performance data)
- **Current API Protection**: All queries filter by `user_id`
- **Foreign Key**: `course_id` → `courses.id`

## Enabling RLS

### Step 1: Enable RLS on Tables

Execute these SQL statements in the Supabase SQL Editor:

```sql
-- Enable RLS on courses table
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;

-- Enable RLS on course_progress table
ALTER TABLE public.course_progress ENABLE ROW LEVEL SECURITY;
```

**Important**: Once RLS is enabled, all access will be denied by default until policies are created.

### Step 2: Create RLS Policies

#### Policies for `courses` Table

```sql
-- Policy: Users can select their own courses
CREATE POLICY "Users can view own courses"
  ON public.courses
  FOR SELECT
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own courses
CREATE POLICY "Users can create own courses"
  ON public.courses
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own courses
CREATE POLICY "Users can update own courses"
  ON public.courses
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can delete their own courses (soft delete)
CREATE POLICY "Users can delete own courses"
  ON public.courses
  FOR DELETE
  USING (auth.uid() = user_id);
```

#### Policies for `course_progress` Table

```sql
-- Policy: Users can select their own progress
CREATE POLICY "Users can view own progress"
  ON public.course_progress
  FOR SELECT
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own progress
CREATE POLICY "Users can create own progress"
  ON public.course_progress
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own progress
CREATE POLICY "Users can update own progress"
  ON public.course_progress
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can delete their own progress
CREATE POLICY "Users can delete own progress"
  ON public.course_progress
  FOR DELETE
  USING (auth.uid() = user_id);
```

## Policy Explanation

### Policy Components

1. **USING clause**: Determines which existing rows can be accessed (for SELECT, UPDATE, DELETE)
2. **WITH CHECK clause**: Validates new or modified rows (for INSERT, UPDATE)
3. **auth.uid()**: Supabase function returning the authenticated user's ID from JWT token

### Policy Logic

All policies follow the same principle:
```sql
auth.uid() = user_id
```

This ensures:
- Users can only access rows where `user_id` matches their authenticated user ID
- Users cannot insert/update rows with a different `user_id`
- Cross-tenant data access is impossible at the database level

## Applying Policies to Supabase

### Method 1: Supabase Dashboard (Recommended for Production)

1. Navigate to your Supabase project dashboard
2. Go to **Database** → **Tables** → Select table (e.g., `courses`)
3. Click **Add RLS Policy** button
4. Click **Create policy from scratch**
5. Configure each policy:
   - Give it a descriptive name
   - Select the operation (SELECT, INSERT, UPDATE, DELETE)
   - Add the policy definition
6. Click **Review** and **Save policy**
7. Repeat for each table and operation

### Method 2: SQL Editor (Recommended for Development)

1. Go to **SQL Editor** in Supabase dashboard
2. Create a new query
3. Copy and paste all SQL statements from this document
4. Execute the query
5. Verify policies in **Database** → **Tables** → **Policies** tab

### Method 3: Migration File (Recommended for Version Control)

Create a new migration file in your project:

```bash
# If using local Supabase CLI (not applicable for remote-only setup)
supabase migration new enable_rls_policies
```

For remote-only setup, document these SQL statements in version control:

```
/migrations/
  └── 001_enable_rls_policies.sql
```

## Testing RLS Policies

### Pre-Deployment Testing

Before enabling RLS in production, test policies in a development environment:

```sql
-- Test SELECT policy
SELECT * FROM courses WHERE id = 'some-course-id';
-- Should only return rows where user_id = auth.uid()

-- Test INSERT policy
INSERT INTO courses (user_id, name, description, course_data, metadata)
VALUES ('different-user-id', 'Test', 'Test', '{}', '{}');
-- Should fail with permission error

-- Test UPDATE policy
UPDATE courses SET name = 'Hacked' WHERE id = 'someone-elses-course';
-- Should update 0 rows (no permission)
```

### Validation Checklist

- [ ] Enable RLS on `courses` table
- [ ] Enable RLS on `course_progress` table
- [ ] Create all 4 policies for `courses` (SELECT, INSERT, UPDATE, DELETE)
- [ ] Create all 4 policies for `course_progress` (SELECT, INSERT, UPDATE, DELETE)
- [ ] Test that authenticated users can access their own data
- [ ] Test that users cannot access other users' data
- [ ] Test that unauthenticated requests are denied
- [ ] Verify existing application functionality still works

## Impact on Application

### No Code Changes Required

Since our API routes already filter by `user_id`, enabling RLS should be transparent to the application. The policies enforce the same restrictions already in place at the API level.

### Performance Considerations

RLS policies add minimal overhead:
- Policies are evaluated at query execution time
- Simple `user_id` comparison is highly efficient
- Indexes on `user_id` columns optimize policy checks

### Recommended Indexes

Ensure indexes exist for efficient policy evaluation:

```sql
-- Check if indexes exist
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename IN ('courses', 'course_progress')
  AND indexdef LIKE '%user_id%';

-- Create indexes if they don't exist
CREATE INDEX IF NOT EXISTS idx_courses_user_id ON public.courses(user_id);
CREATE INDEX IF NOT EXISTS idx_course_progress_user_id ON public.course_progress(user_id);
```

## Troubleshooting

### Issue: "Permission denied for table" errors

**Cause**: RLS is enabled but policies are not created or incorrect

**Solution**:
1. Verify policies exist: Check **Database** → **Policies** tab
2. Verify policy syntax: Ensure `auth.uid() = user_id` is correct
3. Check authentication: Ensure `auth.uid()` returns a valid user ID

### Issue: Users can't access their own data

**Cause**: JWT token not properly passed or policies too restrictive

**Solution**:
1. Verify Supabase client is using authenticated session
2. Check that `auth.uid()` matches expected `user_id`
3. Test query in SQL Editor with proper JWT context

### Issue: No rows returned after enabling RLS

**Cause**: Service role key bypasses RLS; anon/authenticated key respects RLS

**Solution**:
- In production, use anon key for client-side queries
- Service role should only be used in secure backend contexts
- Our Next.js API routes use proper authentication context

## Defense-in-Depth Architecture

```
┌─────────────────────────────────────────────┐
│          Client Request                      │
└────────────────┬────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────┐
│   1. Middleware: Session Refresh            │ ✅ Implemented
│      - Validates JWT token                   │
│      - Refreshes expired sessions            │
└────────────────┬────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────┐
│   2. API Route: Authentication Check        │ ✅ Implemented
│      - Verifies auth.getUser()              │
│      - Returns 401 if unauthorized          │
└────────────────┬────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────┐
│   3. API Route: Authorization Filter        │ ✅ Implemented
│      - Adds .eq('user_id', user.id)         │
│      - Ensures query scoped to user         │
└────────────────┬────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────┐
│   4. Database: RLS Policies                 │ ⚠️ Not Yet Enabled
│      - Enforces auth.uid() = user_id        │ ← This Document
│      - Final security checkpoint            │
└─────────────────────────────────────────────┘
```

## Maintenance

### When Adding New Tables

Any new table with user-specific data should:

1. Include a `user_id` column (UUID, references `auth.users(id)`)
2. Have RLS enabled immediately
3. Have all 4 policies created (SELECT, INSERT, UPDATE, DELETE)
4. Include `user_id` index for performance
5. Update this documentation

### Policy Template for New Tables

```sql
-- Enable RLS
ALTER TABLE public.your_table_name ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view own your_table_name"
  ON public.your_table_name FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own your_table_name"
  ON public.your_table_name FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own your_table_name"
  ON public.your_table_name FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own your_table_name"
  ON public.your_table_name FOR DELETE
  USING (auth.uid() = user_id);

-- Create index
CREATE INDEX idx_your_table_name_user_id ON public.your_table_name(user_id);
```

## Compliance and Auditing

### Regulatory Requirements

RLS helps meet compliance requirements for:
- **SOC 2**: Access control at multiple levels
- **GDPR**: Data isolation between users
- **HIPAA**: Technical safeguards for data protection
- **ISO 27001**: Defense-in-depth security architecture

### Audit Queries

Check which policies are active:

```sql
-- List all RLS policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- Check if RLS is enabled on tables
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('courses', 'course_progress');
```

## References

- [Supabase RLS Documentation](https://supabase.com/docs/guides/auth/row-level-security)
- [PostgreSQL RLS Policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
- [Supabase Auth Helpers](https://supabase.com/docs/guides/auth/auth-helpers/nextjs)

## Next Steps

1. **Review this document** with your team
2. **Test policies in development** environment first
3. **Schedule maintenance window** for production deployment
4. **Execute SQL statements** in order (enable RLS, then create policies)
5. **Validate application** continues to function correctly
6. **Monitor logs** for any permission denied errors
7. **Update runbooks** to include RLS verification steps

---

**Document Version**: 1.0
**Last Updated**: 2025-10-09
**Maintained By**: Engineering Team
**Review Cycle**: Quarterly or when new tables are added
