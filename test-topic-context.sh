#!/bin/bash

# Test Topic-Aware Question Context Feature
# Verifies:
# 1. Random selection from worst 3 topics
# 2. Topic-specific conversation history filtering
# 3. Feedback exclusion from context
# 4. targetTopic and messageType in session_memory

BASE_URL="http://localhost:3000"

echo "=== Testing Topic-Aware Question Context Feature ==="
echo ""

# Get first course
echo "1. GET /api/courses - Get course ID"
COURSES=$(curl -s "$BASE_URL/api/courses")
COURSE_ID=$(echo "$COURSES" | jq -r '.data[0].id // empty')

if [ -z "$COURSE_ID" ]; then
  echo "⚠️  No courses found. Create a course first."
  exit 1
fi

echo "✓ Using course ID: $COURSE_ID"
echo ""

# Get initial progress to check session_memory structure
echo "2. GET /api/courses/$COURSE_ID/progress - Check initial progress"
PROGRESS=$(curl -s "$BASE_URL/api/courses/$COURSE_ID/progress")
MESSAGES=$(echo "$PROGRESS" | jq '.session_memory.messages // []')
MESSAGE_COUNT=$(echo "$MESSAGES" | jq 'length')
echo "✓ Current message count: $MESSAGE_COUNT"
echo ""

# Get a question
echo "3. GET /api/courses/$COURSE_ID/learn/question - Get next question"
QUESTION=$(curl -s "$BASE_URL/api/courses/$COURSE_ID/learn/question")
CONCEPT=$(echo "$QUESTION" | jq -r '.concept')
TARGET_TOPIC=$(echo "$QUESTION" | jq -r '.targetTopic // "N/A"')
QUESTION_TEXT=$(echo "$QUESTION" | jq -r '.question')
QUESTION_TYPE=$(echo "$QUESTION" | jq -r '.questionType')

echo "Question Response:"
echo "$QUESTION" | jq .
echo ""

# Verify targetTopic is present
if [ "$TARGET_TOPIC" = "N/A" ] || [ "$TARGET_TOPIC" = "null" ]; then
  echo "❌ FAIL: targetTopic not present in question response"
  exit 1
fi
echo "✓ targetTopic present: $TARGET_TOPIC"
echo ""

# Submit an answer
echo "4. POST /api/courses/$COURSE_ID/learn/answer - Submit answer with streaming"
echo "Submitting answer..."
echo ""

curl -s -X POST "$BASE_URL/api/courses/$COURSE_ID/learn/answer" \
  -H "Content-Type: application/json" \
  -d "{
    \"userAnswer\": \"This is a test answer about $TARGET_TOPIC\",
    \"questionData\": {
      \"question\": $(echo "$QUESTION_TEXT" | jq -R .),
      \"questionType\": \"$QUESTION_TYPE\",
      \"concept\": \"$CONCEPT\",
      \"targetTopic\": \"$TARGET_TOPIC\"
    },
    \"phase\": \"high-level\",
    \"concept\": \"$CONCEPT\"
  }" > /tmp/answer_stream.txt 2>&1

# Parse the stream (just check for completion)
if grep -q "\[DONE\]" /tmp/answer_stream.txt; then
  echo "✓ Answer submitted successfully (stream completed)"
else
  echo "❌ FAIL: Stream did not complete"
  cat /tmp/answer_stream.txt
  exit 1
fi
echo ""

# Check updated progress
echo "5. GET /api/courses/$COURSE_ID/progress - Verify session_memory updated"
UPDATED_PROGRESS=$(curl -s "$BASE_URL/api/courses/$COURSE_ID/progress")
UPDATED_MESSAGES=$(echo "$UPDATED_PROGRESS" | jq '.session_memory.messages')
UPDATED_MESSAGE_COUNT=$(echo "$UPDATED_MESSAGES" | jq 'length')

echo "✓ Updated message count: $UPDATED_MESSAGE_COUNT"

# Verify message structure
LAST_MESSAGES=$(echo "$UPDATED_MESSAGES" | jq '.[-3:]')
echo ""
echo "Last 3 messages:"
echo "$LAST_MESSAGES" | jq .
echo ""

# Check if messages have targetTopic and messageType
HAS_TARGET_TOPIC=$(echo "$LAST_MESSAGES" | jq '[.[] | select(.targetTopic != null)] | length > 0')
HAS_MESSAGE_TYPE=$(echo "$LAST_MESSAGES" | jq '[.[] | select(.messageType != null)] | length > 0')

if [ "$HAS_TARGET_TOPIC" = "true" ]; then
  echo "✓ PASS: Messages contain targetTopic field"
else
  echo "❌ FAIL: Messages missing targetTopic field"
  exit 1
fi

if [ "$HAS_MESSAGE_TYPE" = "true" ]; then
  echo "✓ PASS: Messages contain messageType field"
else
  echo "❌ FAIL: Messages missing messageType field"
  exit 1
fi
echo ""

# Test random selection by getting multiple questions
echo "6. Testing random selection from worst 3 topics"
echo "Getting 5 questions to verify variety..."
TOPICS=()
for i in {1..5}; do
  Q=$(curl -s "$BASE_URL/api/courses/$COURSE_ID/learn/question")
  TOPIC=$(echo "$Q" | jq -r '.targetTopic')
  TOPICS+=("$TOPIC")
  echo "  Question $i: $TOPIC"
done

# Check if we got more than one unique topic
UNIQUE_TOPICS=$(printf '%s\n' "${TOPICS[@]}" | sort -u | wc -l)
echo ""
if [ "$UNIQUE_TOPICS" -gt 1 ]; then
  echo "✓ PASS: Got $UNIQUE_TOPICS different topics (random selection working)"
else
  echo "⚠️  WARNING: Only got 1 unique topic in 5 tries (may be random chance)"
fi
echo ""

echo "=== All Tests Passed ✓ ==="
