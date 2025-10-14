import { createClient } from '@/utils/supabase/server';
import { NextResponse } from 'next/server';
import type { UserStreaksResponse } from '@/types/streak';

/**
 * GET /api/user/streaks
 * Fetches the authenticated user's global streak data
 */
export async function GET() {
  const supabase = await createClient();

  // Get authenticated user
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Fetch user's global streak data
  const { data: streakData, error: streakError } = await supabase
    .from('user_streaks')
    .select('current_streak, longest_streak, last_activity_date')
    .eq('user_id', user.id)
    .single();

  if (streakError) {
    // If no record exists yet, return default values
    if (streakError.code === 'PGRST116') {
      const response: UserStreaksResponse = {
        global: {
          current: 0,
          longest: 0,
          lastActivityDate: new Date().toISOString().split('T')[0],
        },
      };
      return NextResponse.json(response);
    }

    console.error('Error fetching user streaks:', streakError);
    return NextResponse.json(
      { error: 'Failed to fetch streak data' },
      { status: 500 }
    );
  }

  const response: UserStreaksResponse = {
    global: {
      current: streakData.current_streak,
      longest: streakData.longest_streak,
      lastActivityDate: streakData.last_activity_date,
    },
  };

  return NextResponse.json(response);
}
