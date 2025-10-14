/**
 * Streak tracking types for daily learning engagement
 */

/**
 * Global user streak data across all courses
 */
export interface UserStreaks {
  userId: string;
  currentStreak: number;
  longestStreak: number;
  lastActivityDate: string; // ISO date string (YYYY-MM-DD)
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
}

/**
 * Per-course streak data
 */
export interface CourseStreaks {
  currentCourseStreak: number;
  longestCourseStreak: number;
}

/**
 * Response from GET /api/user/streaks endpoint
 */
export interface UserStreaksResponse {
  global: {
    current: number;
    longest: number;
    lastActivityDate: string; // ISO date string
  };
}

/**
 * Streak calculation result
 */
export interface StreakUpdate {
  currentStreak: number;
  longestStreak: number;
  lastActivityDate: string; // ISO date string (YYYY-MM-DD)
}

/**
 * Calculate streak update based on last activity date
 * @param lastActivityDate - Last activity date in YYYY-MM-DD format (UTC)
 * @param currentStreak - Current streak count
 * @param longestStreak - Longest streak achieved
 * @returns Updated streak data
 */
export function calculateStreakUpdate(
  lastActivityDate: string | null,
  currentStreak: number,
  longestStreak: number
): StreakUpdate {
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD in UTC

  // First activity ever
  if (!lastActivityDate) {
    return {
      currentStreak: 1,
      longestStreak: Math.max(1, longestStreak),
      lastActivityDate: today,
    };
  }

  // Already answered today - no change
  if (lastActivityDate === today) {
    return {
      currentStreak,
      longestStreak,
      lastActivityDate: today,
    };
  }

  // Calculate days difference
  const lastDate = new Date(lastActivityDate + 'T00:00:00Z');
  const todayDate = new Date(today + 'T00:00:00Z');
  const daysDiff = Math.floor((todayDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));

  // Yesterday - increment streak
  if (daysDiff === 1) {
    const newStreak = currentStreak + 1;
    return {
      currentStreak: newStreak,
      longestStreak: Math.max(newStreak, longestStreak),
      lastActivityDate: today,
    };
  }

  // 2+ days ago - reset streak
  return {
    currentStreak: 1,
    longestStreak,
    lastActivityDate: today,
  };
}
