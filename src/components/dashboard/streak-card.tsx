'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useUserStreaks } from '@/lib/swr/hooks';

export function StreakCard() {
  const { streaks, isLoading, isError } = useUserStreaks();

  if (isError) {
    return null; // Gracefully hide widget on error
  }

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Daily Streak</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse">
            <div className="h-12 bg-zinc-800 rounded w-24 mb-2"></div>
            <div className="h-4 bg-zinc-800 rounded w-32"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const hasStarted = streaks && (streaks.global.current > 0 || streaks.global.longest > 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Daily Streak</CardTitle>
      </CardHeader>
      <CardContent>
        {!hasStarted ? (
          <div className="text-center py-4">
            <p className="text-zinc-400 text-sm mb-2">
              Start your streak today!
            </p>
            <p className="text-zinc-500 text-xs">
              Answer your first question to begin
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-3xl">🔥</span>
              <div>
                <p className="text-2xl font-bold">{streaks.global.current}</p>
                <p className="text-xs text-zinc-400">day{streaks.global.current !== 1 ? 's' : ''}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-xs">
                Longest: {streaks.global.longest} day{streaks.global.longest !== 1 ? 's' : ''}
              </Badge>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
