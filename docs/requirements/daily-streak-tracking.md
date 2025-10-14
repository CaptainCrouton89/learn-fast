# Requirements: Daily Streak Tracking

## Overview
**Purpose:** Track user engagement through daily learning streaks to encourage consistent learning habits
**User Benefit:** Visual motivation through streak counts incentivizes daily practice and builds learning routines
**Problem:** Users lack visible progress metrics that encourage consistent daily engagement with the learning platform

**Related Documentation:**
- `docs/product-requirements.md` - Product context and goals (F-13 Daily Streak Tracking)
- `docs/features/progress-tracking.doc.md` - Existing progress tracking implementation
- `src/types/database.types.ts` - Database schema types
- `src/app/api/courses/[courseId]/learn/answer/route.ts` - Answer endpoint where streak updates occur

## User Flow

### Happy Path
1. User answers a question in any course
2. System checks last activity date (UTC) and updates streak:
   - If answered yesterday: increment streak by 1
   - If answered today already: no change
   - If 2+ days since last activity: reset to 1
3. User visits dashboard and sees current streak + longest streak displayed
4. Streak continues building as long as user answers at least one question per day

### Edge Cases
- **Empty state (new user):** Show "Start your streak today!" with 0 current/longest streak
- **Streak broken:** Reset current streak to 0 when 2+ days pass, preserve longest streak
- **Same-day multiple answers:** Only first answer of the day affects streak (subsequent answers don't increment)
- **Timezone handling:** All calculations use UTC date boundaries (consistent globally)
- **Multiple courses:** Any question answered in any course counts toward global streak; each course also tracks its own streak independently

## Functional Requirements

### User Interactions
- Dashboard displays both global streak and per-course streaks
- No user interaction required - streaks update automatically on question answers
- Streaks visible immediately after answering (via SWR revalidation)

### Data Requirements

#### Global Streaks (`user_streaks` table - NEW)
- **Fields:**
  - `user_id` (uuid, required, FK to users, primary key)
  - `current_streak` (integer, required, default: 0)
  - `longest_streak` (integer, required, default: 0)
  - `last_activity_date` (date, required, UTC)
  - `created_at` (timestamp, required, default: now())
  - `updated_at` (timestamp, required, default: now())

- **Validation:**
  - `current_streak` >= 0
  - `longest_streak` >= `current_streak`
  - `last_activity_date` <= current UTC date

- **Relationships:**
  - One-to-one with user (each user has exactly one global streak record)

#### Per-Course Streaks (`course_progress` table - UPDATED)
- **New Fields:**
  - `current_course_streak` (integer, nullable, default: 0)
  - `longest_course_streak` (integer, nullable, default: 0)

- **Validation:**
  - `current_course_streak` >= 0
  - `longest_course_streak` >= `current_course_streak`

- **Relationships:**
  - Uses existing `course_progress` row per user per course

### API Requirements

#### Existing Endpoint Modified
- **Endpoint:** `POST /api/courses/[courseId]/learn/answer`
- **Additional Processing:** After progress updates (phase 4 of answer flow):
  1. Get current UTC date
  2. Fetch or create `user_streaks` record
  3. Calculate streak update based on `last_activity_date`:
     - Same day: no change
     - Yesterday: increment both `current_streak` and update `longest_streak` if exceeded
     - 2+ days ago: reset `current_streak` to 1, keep `longest_streak`
  4. Update `last_activity_date` to today
  5. Update per-course streaks in `course_progress` using same logic
- **Response:** No changes to existing SSE response format
- **Errors:** Streak update failures should log but not block answer processing

#### New Query Endpoint
- **Endpoint:** `GET /api/user/streaks`
- **Authentication:** Required (JWT via Supabase)
- **Request:** None (uses authenticated user_id)
- **Response:**
  ```typescript
  {
    global: {
      current: number,
      longest: number,
      lastActivityDate: string // ISO date
    }
  }
  ```
- **Errors:**
  - 401: Unauthorized
  - 500: Database error

#### New Query for Course Streaks
- **Method:** Extend existing course progress queries
- **Data:** Include `current_course_streak` and `longest_course_streak` in course progress fetches
- **Location:** `src/lib/swr/useCourseProgress.ts` (existing hook)

### UI Requirements

#### Dashboard Display
- **Layout:** Card/widget showing streak information at top of dashboard
- **Components:**
  - Global streak display: "🔥 X Day Streak" with current count
  - Longest streak: "Longest: X days"
  - Per-course streaks: Listed with course names
- **States:**
  - **Empty (new user):** "Start your streak today! Answer your first question to begin."
  - **Active streak:** Current and longest streak numbers
  - **Loading:** Skeleton or spinner
  - **Error:** Graceful fallback (hide widget)
- **Accessibility:**
  - Proper heading hierarchy
  - Screen reader friendly streak announcements
  - Sufficient color contrast
- **Responsive:**
  - Mobile: Stack streak info vertically
  - Desktop: Horizontal layout with icons

#### Progress Sidebar (Learning Sessions)
- **No changes:** Streaks NOT displayed during active learning

## Technical Requirements

### Performance
- Streak calculation: < 50ms (simple date comparison + DB updates)
- Dashboard load: Streak data fetched in parallel with courses (no blocking)
- DB query: Indexed on `user_id` for instant lookups

### Security
- Authentication: Required for all streak endpoints (JWT via Supabase Auth)
- Authorization: RLS policies ensure users only see/update their own streaks
- Data protection: No sensitive data in streaks (just counts and dates)
- Rate limiting: Protected by existing API rate limits

### Integration Points
1. **Answer Endpoint** (`src/app/api/courses/[courseId]/learn/answer/route.ts`): Update streaks during DB operations phase
2. **Dashboard** (`src/app/dashboard/page.tsx`): Display streak data via SWR hook
3. **Course Progress** (`src/lib/swr/useCourseProgress.ts`): Include per-course streak fields
4. **Database** (Supabase): New `user_streaks` table + RLS policies

## Implementation Notes

### Existing Patterns
- **Database client:** Use server-side Supabase client from `@/utils/supabase/server.ts`
- **SWR hooks:** Follow pattern in `src/lib/swr/useCourses.ts` for new `useUserStreaks()` hook
- **Type generation:** Run `pnpm run supabase:types` after schema changes
- **UI components:** Use shadcn/ui components (Card, Badge) for dashboard display
- **Error handling:** Follow pattern in answer endpoint - log errors but don't block primary flow

### Technology Choices
- **UTC dates:** `new Date().toISOString().split('T')[0]` for date comparison (reasoning: timezone-independent, simple)
- **Database types:** Use PostgreSQL `date` type for `last_activity_date` (reasoning: no time component needed)
- **Streak calculation:** Inline logic in answer endpoint (reasoning: simple algorithm, no need for separate module)
- **Initial migration:** All existing users start with 0 streaks (reasoning: retroactive calculation complex and potentially inaccurate)

### Error Handling
- **Streak update failure:** Log error, continue with answer processing (streak is nice-to-have, not critical)
- **Missing user_streaks record:** Create on-the-fly during first answer
- **Dashboard fetch failure:** Show empty state with "Unable to load streaks" message

## Out of Scope

### Deferred for Future Iterations
- Streak recovery/freeze features ("Use 1 freeze to preserve streak")
- Push notifications or email reminders about streak risk
- Leaderboards or social comparison features
- Streak milestones/badges (e.g., "7-day streak unlocked!")
- Historical streak graph/calendar view
- Timezone customization (user's local timezone vs UTC)
- Retroactive streak calculation for existing users

### Explicitly Not Included
- Streak requirements beyond "answer any question" (e.g., minimum time or question count)
- Partial credit for streaks (e.g., "half day" doesn't exist)
- Streak modification/correction by users or admins

## Success Criteria
- [ ] Any question answered updates both global and per-course streaks correctly
- [ ] Streaks increment when answering on consecutive days (UTC)
- [ ] Streaks reset to 0 when 2+ days pass without activity
- [ ] Longest streak preserved separately from current streak
- [ ] Dashboard displays current and longest streaks for global + per-course
- [ ] New users see encouraging "Start your streak today!" message
- [ ] Streak updates don't block or slow down answer processing (< 50ms overhead)
- [ ] All streak data properly secured with RLS policies

## Relevant Files

### Database
- `src/types/database.types.ts` - Type definitions (regenerate after schema changes)
- `supabase/migrations/` - New migration for `user_streaks` table and `course_progress` updates

### Backend
- `src/app/api/courses/[courseId]/learn/answer/route.ts` - Streak update logic
- `src/app/api/user/streaks/route.ts` - New endpoint for global streak fetching
- `src/lib/learning/streak-calculator.ts` - NEW: Streak calculation utility (optional extraction)

### Frontend
- `src/lib/swr/useUserStreaks.ts` - NEW: SWR hook for global streaks
- `src/lib/swr/useCourseProgress.ts` - UPDATE: Include course streak fields
- `src/app/dashboard/page.tsx` - Display streak information
- `src/components/dashboard/streak-card.tsx` - NEW: Streak display component

### Types
- `src/types/streak.ts` - NEW: Streak-related TypeScript types
