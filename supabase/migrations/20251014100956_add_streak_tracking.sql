-- Migration: Add daily streak tracking
-- Description: Adds user_streaks table for global streaks and streak fields to course_progress

-- Create user_streaks table for global streak tracking
CREATE TABLE IF NOT EXISTS public.user_streaks (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  current_streak integer NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  longest_streak integer NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
  last_activity_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT longest_gte_current CHECK (longest_streak >= current_streak)
);

-- Add streak columns to course_progress table
ALTER TABLE public.course_progress
  ADD COLUMN IF NOT EXISTS current_course_streak integer DEFAULT 0 CHECK (current_course_streak >= 0),
  ADD COLUMN IF NOT EXISTS longest_course_streak integer DEFAULT 0 CHECK (longest_course_streak >= 0),
  ADD CONSTRAINT course_longest_gte_current CHECK (longest_course_streak >= current_course_streak);

-- Create index on user_id for fast lookups
CREATE INDEX IF NOT EXISTS idx_user_streaks_user_id ON public.user_streaks(user_id);

-- Create index on last_activity_date for date-based queries
CREATE INDEX IF NOT EXISTS idx_user_streaks_last_activity ON public.user_streaks(last_activity_date);

-- Enable RLS on user_streaks
ALTER TABLE public.user_streaks ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can only read their own streak data
CREATE POLICY "Users can view own streaks"
  ON public.user_streaks
  FOR SELECT
  USING (auth.uid() = user_id);

-- RLS Policy: Users can insert their own streak record
CREATE POLICY "Users can insert own streaks"
  ON public.user_streaks
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- RLS Policy: Users can update their own streak data
CREATE POLICY "Users can update own streaks"
  ON public.user_streaks
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_user_streaks_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to auto-update updated_at
CREATE TRIGGER update_user_streaks_updated_at_trigger
  BEFORE UPDATE ON public.user_streaks
  FOR EACH ROW
  EXECUTE FUNCTION public.update_user_streaks_updated_at();

-- Add comment to table
COMMENT ON TABLE public.user_streaks IS 'Tracks global daily learning streaks per user';
COMMENT ON COLUMN public.user_streaks.current_streak IS 'Current consecutive days with learning activity';
COMMENT ON COLUMN public.user_streaks.longest_streak IS 'Longest streak ever achieved by user';
COMMENT ON COLUMN public.user_streaks.last_activity_date IS 'Last date (UTC) user answered a question';
COMMENT ON COLUMN public.course_progress.current_course_streak IS 'Current consecutive days with activity in this course';
COMMENT ON COLUMN public.course_progress.longest_course_streak IS 'Longest streak ever achieved in this course';
