#!/bin/bash

# Test API Endpoints for Learn-Fast
# Server should be running on localhost:3000

BASE_URL="http://localhost:3000"

echo "=== Testing Learning Endpoints ==="
echo ""

# First, let's check if there are any existing courses
echo "1. GET /api/courses - List all courses"
COURSES=$(curl -s "$BASE_URL/api/courses")
echo "$COURSES" | jq .
echo ""

# Extract first course ID if exists
COURSE_ID=$(echo "$COURSES" | jq -r '.data[0].id // empty')

if [ -z "$COURSE_ID" ]; then
  echo "⚠️  No courses found. Skipping course-specific tests."
  echo "   Create a course through the UI first, then run this script again."
  exit 0
fi

echo "Using course ID: $COURSE_ID"
echo ""

# Test GET course by ID
echo "2. GET /api/courses/$COURSE_ID - Get course details"
curl -s "$BASE_URL/api/courses/$COURSE_ID" | jq .
echo ""

# Test GET progress
echo "3. GET /api/courses/$COURSE_ID/progress - Get learning progress"
curl -s "$BASE_URL/api/courses/$COURSE_ID/progress" | jq .
echo ""

# Test learning endpoint - get question
echo "4. POST /api/courses/$COURSE_ID/learn - Get next question"
curl -s -X POST "$BASE_URL/api/courses/$COURSE_ID/learn" \
  -H "Content-Type: application/json" \
  -d '{
    "action": "get-question"
  }' | jq .
echo ""

# Save the question response for submit-answer test
QUESTION=$(curl -s -X POST "$BASE_URL/api/courses/$COURSE_ID/learn" \
  -H "Content-Type: application/json" \
  -d '{"action": "get-question"}')

CONCEPT=$(echo "$QUESTION" | jq -r '.concept // empty')
QUESTION_TEXT=$(echo "$QUESTION" | jq -r '.question // empty')
QUESTION_TYPE=$(echo "$QUESTION" | jq -r '.questionType // empty')

if [ -n "$CONCEPT" ] && [ -n "$QUESTION_TEXT" ]; then
  echo "5. POST /api/courses/$COURSE_ID/learn - Submit answer (streaming)"
  echo "   Concept: $CONCEPT"
  echo "   Question: $QUESTION_TEXT"
  echo "   Answer: 'A test answer'"
  echo ""

  curl -s -X POST "$BASE_URL/api/courses/$COURSE_ID/learn" \
    -H "Content-Type: application/json" \
    -d "{
      \"action\": \"submit-answer\",
      \"phase\": \"concept-learning\",
      \"concept\": \"$CONCEPT\",
      \"userAnswer\": \"A test answer\",
      \"questionData\": {
        \"question\": \"$QUESTION_TEXT\",
        \"questionType\": \"$QUESTION_TYPE\"
      }
    }"
  echo ""
  echo ""
else
  echo "⚠️  Could not get question data, skipping submit-answer test"
fi

echo "=== Test Complete ==="
