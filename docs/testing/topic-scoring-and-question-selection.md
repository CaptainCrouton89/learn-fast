# Testing Topic Scoring and Question Selection

This guide documents how to test the adaptive learning system's topic scoring and question selection logic.

## Overview

The learning system tracks comprehension scores per topic within each concept. Understanding how to test this flow is critical for verifying:

1. **Score updates**: Good answers increase topic comprehension scores
2. **Question selection**: Questions target unmastered topics appropriately
3. **Mastery thresholds**: Topics reach 0.8+ comprehension before moving on
4. **Phase transitions**: System progresses through phases based on mastery

## Key Data Structures

### Topic Progress Tracking

Location: `course_progress.concepts_progress[conceptName].topicProgress[topicName]`

```typescript
{
  "topicName": "Integration of moving and stationary parts",
  "currentComprehension": 0.8012,  // EMA (Exponential Moving Average) of attempt scores
  "attempts": [
    {
      "question": "...",
      "timestamp": "2025-10-11T01:47:32.488Z",
      "userAnswer": "...",
      "aiResponse": {
        "response": "...",
        "targetTopic": "Integration of moving and stationary parts",
        "comprehension": 0.1  // AI-scored comprehension (0-1)
      }
    }
  ]
}
```

### Comprehension Calculation

From `src/lib/learning/progress-tracker.ts:290-296`:

```typescript
// Exponential Moving Average (EMA): recent attempts matter more
// New score has 60% weight, previous has 40% - more responsive to recent performance
const alpha = 0.6;
topicProgress.currentComprehension =
  alpha * attempt.aiResponse.comprehension +
  (1 - alpha) * topicProgress.currentComprehension;
```

**Key insight**: The EMA formula gives 60% weight to the most recent answer and 40% to the previous comprehension score. This makes the system highly responsive to recent performance - a poor early answer won't block mastery if followed by good answers.

## Testing Methodology

### 1. Check Current State

**Get topic scores before answering:**

```bash
# Query database for current topic progress
psql <<SQL
SELECT
  current_concept,
  current_phase,
  jsonb_pretty(
    concepts_progress->'Engine Structure and Core Components'->'topicProgress'
  ) as topics
FROM course_progress
WHERE course_id = '<courseId>'
  AND user_id = '<userId>';
SQL
```

**Expected output:**
```json
{
  "Integration of moving and stationary parts": {
    "topicName": "Integration of moving and stationary parts",
    "currentComprehension": 0.8012,
    "attempts": [...]
  },
  "Basic engine block and cylinder configuration": {
    "topicName": "Basic engine block and cylinder configuration",
    "currentComprehension": 0.36,
    "attempts": [...]
  }
}
```

### 2. Get Next Question

**Verify which topic is being asked:**

```bash
curl http://localhost:3000/api/courses/<courseId>/learn/question | jq .
```

**Expected response:**
```json
{
  "question": "In a short paragraph, explain how...",
  "questionType": "concept",
  "targetTopic": "Integration of moving and stationary parts",
  "concept": "Engine Structure and Core Components"
}
```

**Question selection logic** (from `src/lib/learning/question-selector.ts:310-334`):
1. Filter unmastered topics (comprehension < 0.8)
2. If all topics mastered, select randomly from all topics
3. If some unmastered, randomly select from unmastered subset
4. Generate question targeting that specific topic

### 3. Submit Answer and Monitor Scoring

**CRITICAL PITFALL**: The existing `test-answer.sh` script uses hardcoded course IDs and may target the wrong course!

**Correct approach - Use browser or direct API call:**

```bash
# Create payload with exact question data from step 2
cat > /tmp/answer_payload.json << 'EOF'
{
  "userAnswer": "Your comprehensive answer here...",
  "questionData": {
    "question": "...",  // Copy from question endpoint
    "questionType": "concept",
    "targetTopic": "Integration of moving and stationary parts",
    "concept": "Engine Structure and Core Components"
  },
  "phase": "concept-learning",
  "concept": "Engine Structure and Core Components"
}
EOF

# Submit to correct course (MUST match the course you're testing!)
curl -N -X POST "http://localhost:3000/api/courses/<courseId>/learn/answer" \
  -H "Content-Type: application/json" \
  -d @/tmp/answer_payload.json \
  | tee /tmp/answer_stream.txt
```

**SSE Stream Events to Monitor:**

```
data: {"type":"text-delta","content":"Great answer! "}
data: {"type":"score","score":0.85}  ← AI comprehension score
data: {"type":"question-delta","content":"Next question..."}
data: {"type":"metadata","transitioned":false,"updatedProgress":{...}}
data: [DONE]
```

**Extract score:**
```bash
grep '"type":"score"' /tmp/answer_stream.txt | jq .score
# Output: 0.85
```

### 4. Verify Database Updates

**Check updated topic scores:**

```bash
psql <<SQL
SELECT
  jsonb_pretty(
    concepts_progress->'Engine Structure and Core Components'->'topicProgress'->'Integration of moving and stationary parts'
  ) as topic
FROM course_progress
WHERE course_id = '<courseId>'
  AND user_id = '<userId>';
SQL
```

**Verify:**
1. New attempt added to `attempts` array
2. `currentComprehension` updated using EMA (alpha=0.6)
3. Score increased if answer was good (0.7+)

**Example EMA progression (alpha=0.6):**
- Initial: currentComprehension = 0
- Attempt 1: score 0.1 → currentComprehension: 0.6 × 0.1 + 0.4 × 0.0 = **0.06**
- Attempt 2: score 0.7 → currentComprehension: 0.6 × 0.7 + 0.4 × 0.06 = **0.444**
- Attempt 3: score 0.85 → currentComprehension: 0.6 × 0.85 + 0.4 × 0.444 = **0.688**
- Attempt 4: score 0.9 → currentComprehension: 0.6 × 0.9 + 0.4 × 0.688 = **0.815** (mastered!)

Note: With EMA, you can reach mastery (0.8+) more quickly than with simple averaging, as recent good performance heavily outweighs poor early attempts.

### 5. Monitor Question Selection Changes

**After mastering a topic (0.8+), the next question should target a different unmastered topic:**

```bash
# Get next question
curl http://localhost:3000/api/courses/<courseId>/learn/question | jq .targetTopic

# Should now show different topic:
# "Basic engine block and cylinder configuration"
```

**If all topics mastered:**
- System randomly selects from all topics (maintains knowledge)
- May trigger phase transition to next phase

## Testing Tools

### Browser Network Monitoring

**Most reliable for SSE streams:**

```bash
# Start Chrome with debugging
mcp__browser-tools__start-chrome-debug

# Open learn page
mcp__browser-tools__open-url "http://localhost:3000/learn/<courseId>"

# Query network traffic
mcp__browser-tools__query-network-traffic --urlFilter="*/answer"

# Get request details
mcp__browser-tools__get-network-details --requestId="..."
```

**Advantages:**
- Captures full SSE stream
- Shows all network events in order
- Can inspect request/response headers
- Automatically handles cookies/auth

### Direct SQL Queries

**Check session memory (conversation history):**

```sql
SELECT
  jsonb_array_length(session_memory->'messages') as message_count,
  session_memory->'messages'->-1 as last_message
FROM course_progress
WHERE course_id = '<courseId>'
  AND user_id = '<userId>';
```

**Verify message metadata includes topic:**
```json
{
  "role": "assistant",
  "content": "In a short paragraph, explain...",
  "concept": "Engine Structure and Core Components",
  "targetTopic": "Integration of moving and stationary parts",
  "messageType": "question"
}
```

### Dev Server Logs

**Monitor real-time API calls:**

```bash
# Start dev server in one terminal
pnpm dev

# Watch logs in real-time
tail -f <(pnpm dev 2>&1)

# Look for:
# - GET /api/courses/[courseId]/learn/question 200
# - POST /api/courses/[courseId]/learn/answer 200
# - Compilation errors or runtime errors
```

## Common Testing Pitfalls

### ❌ Wrong Course ID

**Problem**: Test scripts may hardcode old course IDs

```bash
# test-answer.sh uses hardcoded ID
COURSE_ID="e9023956-966d-4b9e-9aba-70bbfa7b20ab"  # Wrong course!
```

**Solution**: Always verify course ID matches:
```bash
# List all courses for user
psql -c "SELECT id, name FROM courses WHERE user_id = '<userId>'"

# Use correct ID in all API calls
```

### ❌ Missing questionData Fields

**Problem**: Submit answer without full question metadata

```json
{
  "userAnswer": "...",
  "questionData": {
    "question": "..."
    // Missing: targetTopic, concept, questionType
  }
}
```

**Solution**: Copy exact `questionData` from question endpoint response

### ❌ Not Checking Database After Each Answer

**Problem**: Assume API succeeded without verifying database state

**Solution**: Query database after EVERY answer submission:
```bash
# Verify attempt added and score updated
psql -c "SELECT
  jsonb_array_length(
    concepts_progress->'<concept>'->'topicProgress'->'<topic>'->'attempts'
  ) as attempt_count,
  concepts_progress->'<concept>'->'topicProgress'->'<topic>'->'currentComprehension'
FROM course_progress
WHERE course_id = '<courseId>'"
```

### ❌ Curl SSE Parsing Issues

**Problem**: `curl` may have encoding or quote issues with JSON payloads

```bash
# This fails with "blank argument" error
curl -H 'Content-Type: application/json' -d @file.json
```

**Solution**: Use `--data-binary` or escape properly:
```bash
curl -X POST "http://localhost:3000/api/..." \
  -H "Content-Type: application/json" \
  --data-binary @/tmp/payload.json
```

### ❌ Auth Bypass Not Enabled

**Problem**: API returns 401 when testing locally

**Solution**: Ensure `.env.local` has:
```bash
NEXT_PUBLIC_DISABLE_AUTH=true
SUPABASE_SERVICE_ROLE_KEY=<key>
```

Then **restart dev server** (required for env changes).

## Verification Checklist

When testing topic scoring, verify:

- [ ] Current topic scores checked before answering
- [ ] Question endpoint returns correct `targetTopic`
- [ ] Answer payload includes all required fields
- [ ] SSE stream returns `score` event (0-1 range)
- [ ] Database updated with new attempt
- [ ] `currentComprehension` recalculated correctly
- [ ] Next question targets appropriate topic
- [ ] Mastered topics (0.8+) get fewer questions
- [ ] All topics reach mastery before phase transition

## Example Test Session

```bash
# 1. Check current state
psql -c "SELECT current_phase, current_concept,
  concepts_progress->'Engine Structure'->'topicProgress'
  FROM course_progress WHERE course_id='...'"
# Output: phase=concept-learning, topic1=0.36, topic2=0.80

# 2. Get question
curl localhost:3000/api/courses/.../learn/question | jq .targetTopic
# Output: "Basic engine block" (targets low score topic)

# 3. Answer with good response
curl -X POST localhost:3000/api/courses/.../learn/answer \
  -H "Content-Type: application/json" \
  -d '{"userAnswer":"Comprehensive answer...","questionData":{...}}'
# Monitor: score=0.85

# 4. Verify update
psql -c "SELECT
  concepts_progress->'Engine Structure'->'topicProgress'->'Basic engine block'->'currentComprehension'
  FROM course_progress WHERE course_id='...'"
# Output: 0.65 (increased from 0.36)

# 5. Next question
curl localhost:3000/api/courses/.../learn/question | jq .targetTopic
# Output: "Basic engine block" (still unmastered, needs more practice)
```

## Related Files

- **Question selection**: `src/lib/learning/question-selector.ts:310-334`
- **Score calculation**: `src/lib/learning/progress-tracker.ts:230-243`
- **Answer endpoint**: `src/app/api/courses/[courseId]/learn/answer/route.ts`
- **Question endpoint**: `src/app/api/courses/[courseId]/learn/question/route.ts`
- **Database schema**: `src/types/database.types.ts`
- **Progress types**: `src/types/course.ts` (ConceptProgressTracking)
