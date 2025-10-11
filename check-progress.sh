#!/bin/bash
# Script to check progress data for debugging

source .env.local

COURSE_ID="a65ce98a-d4c4-4e29-a5ba-25fc6c5d7d1e"

# Query the progress data
psql "$NEXT_PUBLIC_SUPABASE_URL" -c "
SELECT
  current_phase,
  background_knowledge_progress::text,
  (session_memory->'messages')::jsonb as messages
FROM course_progress
WHERE course_id = '$COURSE_ID'
LIMIT 1;
"
